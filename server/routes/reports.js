/**
 * 举报接口
 *  POST /api/reports  举报违规任务
 */
const express = require('express');
const router = express.Router();

const db = require('../config/db');
const { authRequired } = require('../middleware/auth');
const { asyncHandler, badRequest, notFound } = require('../utils/errors');
const { ok } = require('../utils/response');

router.use(authRequired);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const taskId = Number((req.body || {}).taskId);
    const reason = String((req.body || {}).reason || '').trim();

    if (!Number.isInteger(taskId) || taskId <= 0) throw badRequest('任务ID不合法');
    if (reason.length < 5) throw badRequest('请至少填写 5 个字说明举报理由');

    const { rows } = await db.query('SELECT id FROM tasks WHERE id = ?', [taskId]);
    if (rows.length === 0) throw notFound('任务不存在');

    const { rows: exist } = await db.query(
      'SELECT id FROM reports WHERE task_id = ? AND reporter_id = ?',
      [taskId, req.user.id]
    );
    if (exist.length > 0) throw badRequest('你已经举报过该任务');

    await db.query('INSERT INTO reports (task_id, reporter_id, reason) VALUES (?, ?, ?)', [
      taskId,
      req.user.id,
      reason.slice(0, 300),
    ]);

    ok(res, null, '举报已提交，管理员会尽快核实');
  })
);

module.exports = router;
