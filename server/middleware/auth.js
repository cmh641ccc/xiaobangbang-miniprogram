/**
 * JWT 鉴权中间件
 */
const jwt = require('jsonwebtoken');
const config = require('../config');
const db = require('../config/db');
const { unauthorized, forbidden, asyncHandler } = require('../utils/errors');

/** 签发令牌 */
function signToken(user) {
  return jwt.sign(
    { uid: user.id, role: user.role },
    config.jwt.secret,
    { expiresIn: config.jwt.expiresIn }
  );
}

/**
 * 必须登录：解析 Authorization: Bearer <token>，
 * 校验通过后把最新的用户记录挂到 req.user
 */
const authRequired = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) throw unauthorized();

  let payload;
  try {
    payload = jwt.verify(token, config.jwt.secret);
  } catch (e) {
    throw unauthorized('登录已过期，请重新登录');
  }

  const { rows } = await db.query(
    'SELECT id, openid, nickname, avatar, student_no, phone, credit_score, coin_balance, role, status FROM users WHERE id = ?',
    [payload.uid]
  );
  const user = rows[0];
  if (!user) throw unauthorized('用户不存在');
  if (Number(user.status) !== 1) throw forbidden('账号已被禁用');

  user.credit_score = Number(user.credit_score);
  user.coin_balance = Number(user.coin_balance);
  req.user = user;
  next();
});

/** 必须是管理员 */
function adminRequired(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return next(forbidden('仅管理员可操作'));
  }
  next();
}

module.exports = { signToken, authRequired, adminRequired };
