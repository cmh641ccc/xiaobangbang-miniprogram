/**
 * 申诉接口
 *  POST /api/appeals       发起申诉
 *  GET  /api/appeals/mine  我的申诉记录
 */
const express = require('express');
const router = express.Router();

const db = require('../config/db');
const { authRequired } = require('../middleware/auth');
const { asyncHandler, badRequest, notFound, conflict, forbidden } = require('../utils/errors');
const { ok } = require('../utils/response');

router.use(authRequired);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const taskId = Number((req.body || {}).taskId);
    const reason = String((req.body || {}).reason || '').trim();

    if (!Number.isInteger(taskId) || taskId <= 0) throw badRequest('任务ID不合法');
    if (reason.length < 10) throw badRequest('请至少填写 10 个字说明申诉理由');
    if (reason.length > 500) throw badRequest('申诉理由不能超过 500 字');

    const { rows } = await db.query('SELECT * FROM tasks WHERE id = ?', [taskId]);
    const task = rows[0];
    if (!task) throw notFound('任务不存在');

    const uid = Number(req.user.id);
    if (Number(task.publisher_id) !== uid && Number(task.accepter_id) !== uid) {
      throw forbidden('只有任务双方可以发起申诉');
    }
    if (task.status === 'pending') throw conflict('任务尚未接单，可直接取消，无需申诉');

    const { rows: exist } = await db.query(
      `SELECT id FROM appeals WHERE task_id = ? AND user_id = ? AND status = 'pending'`,
      [taskId, uid]
    );
    if (exist.length > 0) throw conflict('该任务已有待处理的申诉，请耐心等待');

    const inserted = await db.query(
      'INSERT INTO appeals (task_id, user_id, reason) VALUES (?, ?, ?)',
      [taskId, uid, reason]
    );

    ok(res, { id: inserted.insertId }, '申诉已提交，管理员会尽快处理');
  })
);

router.get(
  '/mine',
  asyncHandler(async (req, res) => {
    const { rows } = await db.query(
      `SELECT a.id, a.task_id, a.reason, a.status, a.result, a.created_at, a.handled_at,
              t.title AS task_title, t.status AS task_status
         FROM appeals a
         LEFT JOIN tasks t ON t.id = a.task_id
        WHERE a.user_id = ?
        ORDER BY a.id DESC`,
      [req.user.id]
    );

    ok(
      res,
      rows.map((r) => ({
        id: r.id,
        taskId: r.task_id,
        taskTitle: r.task_title,
        taskStatus: r.task_status,
        reason: r.reason,
        status: r.status,
        result: r.result,
        createdAt: r.created_at,
        handledAt: r.handled_at,
      }))
    );
  })
);

module.exports = router;
