/**
 * 管理后台接口（需管理员权限）
 *  GET  /api/admin/stats                数据概览
 *  GET  /api/admin/tasks                任务管理
 *  POST /api/admin/tasks/:id/takedown   下架违规任务
 *  GET  /api/admin/appeals              申诉列表
 *  POST /api/admin/appeals/:id/handle   处理申诉
 *  GET  /api/admin/reports              举报列表
 *  POST /api/admin/reports/:id/handle   处理举报
 *  GET  /api/admin/users                用户列表
 */
const express = require('express');
const router = express.Router();

const db = require('../config/db');
const { authRequired, adminRequired } = require('../middleware/auth');
const { asyncHandler, badRequest, notFound, conflict } = require('../utils/errors');
const { ok } = require('../utils/response');

router.use(authRequired, adminRequired);

/* ---------------- 数据概览 ---------------- */
router.get(
  '/stats',
  asyncHandler(async (req, res) => {
    const { rows } = await db.query(
      `SELECT
         (SELECT COUNT(*) FROM users)                                   AS user_total,
         (SELECT COUNT(*) FROM tasks)                                   AS task_total,
         (SELECT COUNT(*) FROM tasks WHERE status = 'pending')          AS pending_total,
         (SELECT COUNT(*) FROM tasks WHERE status = 'accepted')         AS accepted_total,
         (SELECT COUNT(*) FROM tasks WHERE status = 'completed')        AS completed_total,
         (SELECT IFNULL(SUM(reward), 0) FROM tasks WHERE status = 'completed') AS settled_amount,
         (SELECT COUNT(*) FROM appeals WHERE status = 'pending')        AS appeal_pending,
         (SELECT COUNT(*) FROM reports WHERE status = 'pending')        AS report_pending`
    );
    const s = rows[0] || {};
    ok(res, {
      userTotal: Number(s.user_total || 0),
      taskTotal: Number(s.task_total || 0),
      pendingTotal: Number(s.pending_total || 0),
      acceptedTotal: Number(s.accepted_total || 0),
      completedTotal: Number(s.completed_total || 0),
      settledAmount: Number(s.settled_amount || 0),
      appealPending: Number(s.appeal_pending || 0),
      reportPending: Number(s.report_pending || 0),
    });
  })
);

/* ---------------- 任务管理 ---------------- */
router.get(
  '/tasks',
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize) || 10));
    const offset = (page - 1) * pageSize;

    const where = [];
    const params = [];
    const status = String(req.query.status || '');
    if (['pending', 'accepted', 'completed', 'cancelled'].includes(status)) {
      where.push('t.status = ?');
      params.push(status);
    }
    const keyword = String(req.query.keyword || '').trim();
    if (keyword) {
      where.push('(t.title LIKE ? OR t.content LIKE ?)');
      params.push(`%${keyword}%`, `%${keyword}%`);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const { rows: countRows } = await db.query(
      `SELECT COUNT(*) AS total FROM tasks t ${whereSql}`,
      params
    );

    const { rows } = await db.query(
      `SELECT t.id, t.title, t.reward, t.status, t.created_at,
              p.nickname AS publisher_nickname, a.nickname AS accepter_nickname,
              (SELECT COUNT(*) FROM reports r WHERE r.task_id = t.id) AS report_count
         FROM tasks t
         LEFT JOIN users p ON p.id = t.publisher_id
         LEFT JOIN users a ON a.id = t.accepter_id
         ${whereSql}
        ORDER BY t.id DESC
        LIMIT ? OFFSET ?`,
      [...params, pageSize, offset]
    );

    ok(res, {
      list: rows.map((r) => ({
        id: r.id,
        title: r.title,
        reward: Number(r.reward),
        status: r.status,
        publisherNickname: r.publisher_nickname,
        accepterNickname: r.accepter_nickname,
        reportCount: Number(r.report_count || 0),
        createdAt: r.created_at,
      })),
      total: Number(countRows[0].total || 0),
      page,
      pageSize,
    });
  })
);

router.post(
  '/tasks/:id/takedown',
  asyncHandler(async (req, res) => {
    const taskId = Number(req.params.id);
    const { rows } = await db.query('SELECT * FROM tasks WHERE id = ?', [taskId]);
    const task = rows[0];
    if (!task) throw notFound('任务不存在');
    if (task.status === 'cancelled') throw conflict('该任务已下架');

    await db.withTransaction(async (tx) => {
      await tx.query(
        `UPDATE tasks SET status = 'cancelled', cancelled_at = CURRENT_TIMESTAMP
          WHERE id = ?`,
        [taskId]
      );

      // 未接单的任务被下架，冻结的悬赏币退回发布者
      if (task.status === 'pending') {
        const reward = Number(task.reward);
        await tx.query('UPDATE users SET coin_balance = coin_balance + ? WHERE id = ?', [
          reward,
          task.publisher_id,
        ]);
        const { rows: uRows } = await tx.query(
          'SELECT coin_balance FROM users WHERE id = ?',
          [task.publisher_id]
        );
        await tx.query(
          `INSERT INTO wallet_logs (user_id, task_id, type, amount, balance_after, remark)
           VALUES (?, ?, 'refund', ?, ?, ?)`,
          [task.publisher_id, taskId, reward, Number(uRows[0].coin_balance), '任务违规下架，退回悬赏币']
        );
      }

      await tx.query(
        `UPDATE reports SET status = 'handled', handled_at = CURRENT_TIMESTAMP
          WHERE task_id = ? AND status = 'pending'`,
        [taskId]
      );
    });

    ok(res, null, '任务已下架');
  })
);

/* ---------------- 申诉管理 ---------------- */
router.get(
  '/appeals',
  asyncHandler(async (req, res) => {
    const where = [];
    const params = [];
    const status = String(req.query.status || '');
    if (['pending', 'resolved', 'rejected'].includes(status)) {
      where.push('a.status = ?');
      params.push(status);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const { rows } = await db.query(
      `SELECT a.id, a.task_id, a.reason, a.status, a.result, a.created_at, a.handled_at,
              t.title AS task_title, t.status AS task_status, t.reward,
              u.nickname AS user_nickname, u.credit_score
         FROM appeals a
         LEFT JOIN tasks t ON t.id = a.task_id
         LEFT JOIN users u ON u.id = a.user_id
         ${whereSql}
        ORDER BY a.id DESC
        LIMIT 100`,
      params
    );

    ok(
      res,
      rows.map((r) => ({
        id: r.id,
        taskId: r.task_id,
        taskTitle: r.task_title,
        taskStatus: r.task_status,
        reward: Number(r.reward || 0),
        userNickname: r.user_nickname,
        creditScore: Number(r.credit_score || 0),
        reason: r.reason,
        status: r.status,
        result: r.result,
        createdAt: r.created_at,
        handledAt: r.handled_at,
      }))
    );
  })
);

router.post(
  '/appeals/:id/handle',
  asyncHandler(async (req, res) => {
    const appealId = Number(req.params.id);
    const action = String((req.body || {}).action || '');
    const result = String((req.body || {}).result || '').slice(0, 500);

    if (!['resolve', 'reject'].includes(action)) throw badRequest('处理动作不合法');
    if (!result) throw badRequest('请填写处理结果说明');

    const { rows } = await db.query('SELECT * FROM appeals WHERE id = ?', [appealId]);
    const appeal = rows[0];
    if (!appeal) throw notFound('申诉记录不存在');
    if (appeal.status !== 'pending') throw conflict('该申诉已处理');

    await db.query(
      `UPDATE appeals
          SET status = ?, result = ?, handled_at = CURRENT_TIMESTAMP
        WHERE id = ? AND status = 'pending'`,
      [action === 'resolve' ? 'resolved' : 'rejected', result, appealId]
    );

    ok(res, null, '处理完成');
  })
);

/* ---------------- 举报管理 ---------------- */
router.get(
  '/reports',
  asyncHandler(async (req, res) => {
    const { rows } = await db.query(
      `SELECT r.id, r.task_id, r.reason, r.status, r.created_at, r.handled_at,
              t.title AS task_title, t.status AS task_status,
              u.nickname AS reporter_nickname
         FROM reports r
         LEFT JOIN tasks t ON t.id = r.task_id
         LEFT JOIN users u ON u.id = r.reporter_id
        ORDER BY r.status ASC, r.id DESC
        LIMIT 100`
    );

    ok(
      res,
      rows.map((r) => ({
        id: r.id,
        taskId: r.task_id,
        taskTitle: r.task_title,
        taskStatus: r.task_status,
        reporterNickname: r.reporter_nickname,
        reason: r.reason,
        status: r.status,
        createdAt: r.created_at,
        handledAt: r.handled_at,
      }))
    );
  })
);

router.post(
  '/reports/:id/handle',
  asyncHandler(async (req, res) => {
    const reportId = Number(req.params.id);
    const { rows } = await db.query('SELECT * FROM reports WHERE id = ?', [reportId]);
    if (rows.length === 0) throw notFound('举报记录不存在');

    await db.query(
      `UPDATE reports SET status = 'handled', handled_at = CURRENT_TIMESTAMP
        WHERE id = ?`,
      [reportId]
    );
    ok(res, null, '已标记为处理完毕');
  })
);

/* ---------------- 用户管理 ---------------- */
router.get(
  '/users',
  asyncHandler(async (req, res) => {
    const { rows } = await db.query(
      `SELECT id, nickname, student_no, credit_score, coin_balance, role, status, created_at
         FROM users
        ORDER BY id DESC
        LIMIT 200`
    );
    ok(
      res,
      rows.map((r) => ({
        id: r.id,
        nickname: r.nickname,
        studentNo: r.student_no,
        creditScore: Number(r.credit_score),
        coinBalance: Number(r.coin_balance),
        role: r.role,
        status: Number(r.status),
        createdAt: r.created_at,
      }))
    );
  })
);

module.exports = router;
