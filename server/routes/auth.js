/**
 * 登录相关接口
 *  - POST /api/auth/login      微信 code 登录（未配置 AppID 时为开发模式）
 *  - POST /api/auth/dev-login  体验账号一键登录（演示用）
 */
const express = require('express');
const https = require('https');
const router = express.Router();

const db = require('../config/db');
const config = require('../config');
const { signToken } = require('../middleware/auth');
const { asyncHandler, badRequest, notFound } = require('../utils/errors');
const { ok } = require('../utils/response');

/** 调用微信 auth.code2Session 换取 openid */
function code2Session(jsCode) {
  const url =
    'https://api.weixin.qq.com/sns/jscode2session' +
    `?appid=${encodeURIComponent(config.wx.appid)}` +
    `&secret=${encodeURIComponent(config.wx.secret)}` +
    `&js_code=${encodeURIComponent(jsCode)}` +
    '&grant_type=authorization_code';

  return new Promise((resolve, reject) => {
    https
      .get(url, (res) => {
        let raw = '';
        res.on('data', (chunk) => (raw += chunk));
        res.on('end', () => {
          try {
            const data = JSON.parse(raw);
            if (data.openid) resolve(data);
            else reject(badRequest(`微信登录失败：${data.errmsg || '未知错误'}`));
          } catch (e) {
            reject(badRequest('微信登录失败：返回数据解析异常'));
          }
        });
      })
      .on('error', (e) => reject(badRequest(`微信登录失败：${e.message}`)));
  });
}

/** 按 openid 查找用户，不存在则注册并赠送初始悬赏币 */
async function findOrCreateUser(openid, nickname, avatar) {
  const { rows } = await db.query('SELECT * FROM users WHERE openid = ?', [openid]);
  if (rows.length > 0) return { user: rows[0], isNew: false };

  const bonus = config.registerBonus;
  const inserted = await db.query(
    `INSERT INTO users (openid, nickname, avatar, credit_score, coin_balance, role)
     VALUES (?, ?, ?, 100, ?, 'user')`,
    [openid, nickname || '新同学', avatar || '', bonus]
  );

  if (bonus > 0) {
    await db.query(
      `INSERT INTO wallet_logs (user_id, type, amount, balance_after, remark)
       VALUES (?, 'income', ?, ?, '新用户注册赠送')`,
      [inserted.insertId, bonus, bonus]
    );
  }

  const created = await db.query('SELECT * FROM users WHERE id = ?', [inserted.insertId]);
  return { user: created.rows[0], isNew: true };
}

function publicUser(user) {
  return {
    id: user.id,
    nickname: user.nickname,
    avatar: user.avatar,
    studentNo: user.student_no,
    phone: user.phone,
    creditScore: Number(user.credit_score),
    coinBalance: Number(user.coin_balance),
    role: user.role,
  };
}

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { code, deviceId, nickname, avatar } = req.body || {};
    if (!code) throw badRequest('缺少登录凭证 code');

    let openid;
    if (config.wx.appid && config.wx.secret) {
      const session = await code2Session(code);
      openid = session.openid;
    } else {
      // 开发模式：用小程序本机持久化的设备号代替 openid，
      // 若前端未传 deviceId 则退回使用 code（仅用于接口测试）
      openid = `dev_${String(deviceId || code).slice(0, 40)}`;
    }

    const { user, isNew } = await findOrCreateUser(openid, nickname, avatar);
    if (Number(user.status) !== 1) throw badRequest('账号已被禁用，请联系管理员');

    ok(res, {
      token: signToken(user),
      user: publicUser(user),
      isNew,
      devMode: !(config.wx.appid && config.wx.secret),
    });
  })
);

router.post(
  '/dev-login',
  asyncHandler(async (req, res) => {
    if (!config.allowDevLogin) throw badRequest('未开启体验登录');

    const account = String((req.body || {}).account || '');
    const allowed = { student: 'demo_student', admin: 'admin' };
    const openid = allowed[account];
    if (!openid) throw badRequest('体验账号参数不合法');

    const { rows } = await db.query('SELECT * FROM users WHERE openid = ?', [openid]);
    if (rows.length === 0) throw notFound('体验账号不存在，请先执行 npm run init:db');

    ok(res, { token: signToken(rows[0]), user: publicUser(rows[0]), devMode: true });
  })
);

module.exports = router;
