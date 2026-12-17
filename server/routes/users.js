/**
 * 用户中心接口
 *  - GET    /api/users/me          当前登录用户资料
 *  - PUT    /api/users/me          修改资料
 *  - GET    /api/users/me/wallet   悬赏币余额与流水
 *  - GET    /api/users/:id/reviews 某用户收到的评价
 */
const express = require('express');
const router = express.Router();

const db = require('../config/db');
const { authRequired } = require('../middleware/auth');
const { asyncHandler, badRequest, notFound } = require('../utils/errors');
const { ok } = require('../utils/response');

router.use(authRequired);

router.get(
  '/me',
  asyncHandler(async (req, res) => {
    const { rows } = await db.query(
      `SELECT
         (SELECT COUNT(*) FROM tasks WHERE publisher_id = ?) AS published_count,
         (SELECT COUNT(*) FROM tasks WHERE accepter_id  = ?) AS accepted_count,
         (SELECT COUNT(*) FROM tasks WHERE accepter_id  = ? AND status = 'completed') AS finished_count,
         (SELECT IFNULL(AVG(rating), 0) FROM reviews WHERE to_user_id = ?) AS avg_rating`,
      [req.user.id, req.user.id, req.user.id, req.user.id]
    );
    const stat = rows[0] || {};

    ok(res, {
      user: {
        id: req.user.id,
        nickname: req.user.nickname,
        avatar: req.user.avatar,
        studentNo: req.user.student_no,
        phone: req.user.phone,
        creditScore: Number(req.user.credit_score),
        coinBalance: Number(req.user.coin_balance),
        role: req.user.role,
      },
      stats: {
        publishedCount: Number(stat.published_count || 0),
        acceptedCount: Number(stat.accepted_count || 0),
        finishedCount: Number(stat.finished_count || 0),
        avgRating: Number(Number(stat.avg_rating || 0).toFixed(1)),
      },
    });
  })
);

router.put(
  '/me',
  asyncHandler(async (req, res) => {
    const { nickname, avatar, studentNo, phone } = req.body || {};
    const fields = [];
    const params = [];

    if (nickname !== undefined) {
      const name = String(nickname).trim();
      if (name.length < 1 || name.length > 20) throw badRequest('昵称长度需为 1-20 个字');
      fields.push('nickname = ?');
      params.push(name);
    }
    if (avatar !== undefined) {
      fields.push('avatar = ?');
      params.push(String(avatar).slice(0, 255));
    }
    if (studentNo !== undefined) {
      fields.push('student_no = ?');
      params.push(String(studentNo).slice(0, 30));
    }
    if (phone !== undefined) {
      fields.push('phone = ?');
      params.push(String(phone).slice(0, 20));
    }
    if (fields.length === 0) throw badRequest('没有需要修改的内容');

    params.push(req.user.id);
    await db.query(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, params);

    ok(res, null, '资料已更新');
  })
);

router.get(
  '/me/wallet',
  asyncHandler(async (req, res) => {
    const { rows: userRows } = await db.query(
      'SELECT coin_balance FROM users WHERE id = ?',
      [req.user.id]
    );
    const { rows } = await db.query(
      `SELECT id, task_id, type, amount, balance_after, remark, created_at
         FROM wallet_logs
        WHERE user_id = ?
        ORDER BY id DESC
        LIMIT 50`,
      [req.user.id]
    );

    ok(res, {
      balance: Number(userRows[0].coin_balance),
      logs: rows.map((r) => ({
        id: r.id,
        taskId: r.task_id,
        type: r.type,
        amount: Number(r.amount),
        balanceAfter: Number(r.balance_after),
        remark: r.remark,
        createdAt: r.created_at,
      })),
    });
  })
);

router.get(
  '/:id/reviews',
  asyncHandler(async (req, res) => {
    const userId = Number(req.params.id);
    if (!Number.isInteger(userId) || userId <= 0) throw badRequest('用户ID不合法');

    const { rows: userRows } = await db.query('SELECT id FROM users WHERE id = ?', [userId]);
    if (userRows.length === 0) throw notFound('用户不存在');

    const { rows } = await db.query(
      `SELECT r.id, r.task_id, r.rating, r.content, r.created_at,
              u.nickname AS from_nickname, t.title AS task_title
         FROM reviews r
         LEFT JOIN users u ON u.id = r.from_user_id
         LEFT JOIN tasks t ON t.id = r.task_id
        WHERE r.to_user_id = ?
        ORDER BY r.id DESC
        LIMIT 30`,
      [userId]
    );

    ok(
      res,
      rows.map((r) => ({
        id: r.id,
        taskId: r.task_id,
        taskTitle: r.task_title,
        rating: Number(r.rating),
        content: r.content,
        fromNickname: r.from_nickname,
        createdAt: r.created_at,
      }))
    );
  })
);

module.exports = router;
