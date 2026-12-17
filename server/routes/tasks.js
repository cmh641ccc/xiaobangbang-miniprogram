/**
 * 悬赏任务接口
 *  GET  /api/tasks/categories   任务分类
 *  GET  /api/tasks              任务大厅（分页 + 分类 + 关键字）
 *  GET  /api/tasks/mine         我的任务（type=published|accepted）
 *  GET  /api/tasks/:id          任务详情
 *  POST /api/tasks              发布悬赏任务
 *  POST /api/tasks/:id/accept   接单
 *  POST /api/tasks/:id/complete 确认完成
 *  POST /api/tasks/:id/cancel   取消任务
 *  POST /api/tasks/:id/abandon  放弃任务
 *  POST /api/tasks/:id/review   提交评价
 */
const express = require('express');
const router = express.Router();

const db = require('../config/db');
const { authRequired } = require('../middleware/auth');
const taskService = require('../services/taskService');
const {
  asyncHandler,
  badRequest,
  notFound,
  conflict,
  forbidden,
} = require('../utils/errors');
const { ok } = require('../utils/response');

router.use(authRequired);

const STATUS_LIST = ['pending', 'accepted', 'completed', 'cancelled'];

const BASE_SELECT = `
  SELECT t.id, t.publisher_id, t.accepter_id, t.category_id, t.title, t.content,
         t.reward, t.status, t.address, t.contact, t.deadline, t.images,
         t.accepted_at, t.finished_at, t.cancelled_at, t.created_at,
         c.name AS category_name,
         p.nickname AS publisher_nickname, p.avatar AS publisher_avatar,
         p.credit_score AS publisher_credit,
         a.nickname AS accepter_nickname,  a.avatar AS accepter_avatar,
         a.credit_score AS accepter_credit
    FROM tasks t
    LEFT JOIN categories c ON c.id = t.category_id
    LEFT JOIN users p ON p.id = t.publisher_id
    LEFT JOIN users a ON a.id = t.accepter_id
`;

function mapTask(row) {
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    reward: Number(row.reward),
    status: row.status,
    address: row.address,
    contact: row.contact,
    deadline: row.deadline,
    images: row.images ? String(row.images).split(',').filter(Boolean) : [],
    categoryId: row.category_id,
    categoryName: row.category_name,
    createdAt: row.created_at,
    acceptedAt: row.accepted_at,
    finishedAt: row.finished_at,
    publisher: {
      id: row.publisher_id,
      nickname: row.publisher_nickname,
      avatar: row.publisher_avatar,
      creditScore: Number(row.publisher_credit || 0),
    },
    accepter: row.accepter_id
      ? {
          id: row.accepter_id,
          nickname: row.accepter_nickname,
          avatar: row.accepter_avatar,
          creditScore: Number(row.accepter_credit || 0),
        }
      : null,
  };
}

/* ---------------- 分类 ---------------- */
router.get(
  '/categories',
  asyncHandler(async (req, res) => {
    const { rows } = await db.query('SELECT id, name FROM categories ORDER BY sort ASC, id ASC');
    ok(res, rows);
  })
);

/* ---------------- 任务大厅 ---------------- */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize) || 10));
    const offset = (page - 1) * pageSize;

    const where = [];
    const params = [];

    const status = String(req.query.status || 'pending');
    if (STATUS_LIST.includes(status)) {
      where.push('t.status = ?');
      params.push(status);
    }

    const categoryId = Number(req.query.categoryId);
    if (Number.isInteger(categoryId) && categoryId > 0) {
      where.push('t.category_id = ?');
      params.push(categoryId);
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
    const total = Number(countRows[0].total || 0);

    const { rows } = await db.query(
      `${BASE_SELECT} ${whereSql} ORDER BY t.id DESC LIMIT ? OFFSET ?`,
      [...params, pageSize, offset]
    );

    ok(res, {
      list: rows.map(mapTask),
      page,
      pageSize,
      total,
      hasMore: offset + rows.length < total,
    });
  })
);

/* ---------------- 我的任务 ---------------- */
router.get(
  '/mine',
  asyncHandler(async (req, res) => {
    const type = String(req.query.type || 'published');
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize) || 10));
    const offset = (page - 1) * pageSize;

    const where = [];
    const params = [];

    if (type === 'accepted') {
      where.push('t.accepter_id = ?');
      params.push(req.user.id);
    } else {
      where.push('t.publisher_id = ?');
      params.push(req.user.id);
    }

    const status = String(req.query.status || '');
    if (STATUS_LIST.includes(status)) {
      where.push('t.status = ?');
      params.push(status);
    }

    const whereSql = `WHERE ${where.join(' AND ')}`;

    const { rows: countRows } = await db.query(
      `SELECT COUNT(*) AS total FROM tasks t ${whereSql}`,
      params
    );
    const total = Number(countRows[0].total || 0);

    const { rows } = await db.query(
      `${BASE_SELECT} ${whereSql} ORDER BY t.id DESC LIMIT ? OFFSET ?`,
      [...params, pageSize, offset]
    );

    ok(res, {
      list: rows.map(mapTask),
      page,
      pageSize,
      total,
      hasMore: offset + rows.length < total,
    });
  })
);

/* ---------------- 任务详情 ---------------- */
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const taskId = Number(req.params.id);
    if (!Number.isInteger(taskId) || taskId <= 0) throw badRequest('任务ID不合法');

    const { rows } = await db.query(`${BASE_SELECT} WHERE t.id = ?`, [taskId]);
    if (rows.length === 0) throw notFound('任务不存在或已被删除');

    const { rows: reviews } = await db.query(
      `SELECT r.id, r.from_user_id, r.to_user_id, r.rating, r.content, r.created_at,
              u.nickname AS from_nickname
         FROM reviews r
         LEFT JOIN users u ON u.id = r.from_user_id
        WHERE r.task_id = ?
        ORDER BY r.id ASC`,
      [taskId]
    );

    const myReview = reviews.find((r) => Number(r.from_user_id) === Number(req.user.id));

    ok(res, {
      ...mapTask(rows[0]),
      reviews: reviews.map((r) => ({
        id: r.id,
        fromUserId: r.from_user_id,
        toUserId: r.to_user_id,
        fromNickname: r.from_nickname,
        rating: Number(r.rating),
        content: r.content,
        createdAt: r.created_at,
      })),
      hasReviewed: Boolean(myReview),
    });
  })
);

/* ---------------- 发布任务 ---------------- */
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const taskId = await taskService.publish(req.user.id, req.body || {});
    ok(res, { id: taskId }, '发布成功，悬赏币已冻结');
  })
);

/* ---------------- 接单 ---------------- */
router.post(
  '/:id/accept',
  asyncHandler(async (req, res) => {
    await taskService.accept(Number(req.params.id), req.user.id);
    ok(res, null, '接单成功，请及时完成任务');
  })
);

/* ---------------- 确认完成 ---------------- */
router.post(
  '/:id/complete',
  asyncHandler(async (req, res) => {
    await taskService.complete(Number(req.params.id), req.user.id);
    ok(res, null, '已确认完成，悬赏币已结算给接单同学');
  })
);

/* ---------------- 取消任务 ---------------- */
router.post(
  '/:id/cancel',
  asyncHandler(async (req, res) => {
    await taskService.cancel(Number(req.params.id), req.user.id);
    ok(res, null, '任务已取消，悬赏币已退回');
  })
);

/* ---------------- 放弃任务 ---------------- */
router.post(
  '/:id/abandon',
  asyncHandler(async (req, res) => {
    await taskService.abandon(Number(req.params.id), req.user.id);
    ok(res, null, '已放弃该任务，信用积分 -3');
  })
);

/* ---------------- 提交评价 ---------------- */
router.post(
  '/:id/review',
  asyncHandler(async (req, res) => {
    const taskId = Number(req.params.id);
    const rating = Number((req.body || {}).rating);
    const content = String((req.body || {}).content || '').slice(0, 300);

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw badRequest('评分需为 1-5 的整数');
    }

    const { rows } = await db.query('SELECT * FROM tasks WHERE id = ?', [taskId]);
    const task = rows[0];
    if (!task) throw notFound('任务不存在');
    if (task.status !== 'completed') throw conflict('任务完成后才能评价');

    const uid = Number(req.user.id);
    const publisherId = Number(task.publisher_id);
    const accepterId = Number(task.accepter_id);

    let toUserId;
    if (uid === publisherId) toUserId = accepterId;
    else if (uid === accepterId) toUserId = publisherId;
    else throw forbidden('只有任务双方可以评价');

    if (!toUserId) throw conflict('任务缺少对方用户信息');

    const { rows: exist } = await db.query(
      'SELECT id FROM reviews WHERE task_id = ? AND from_user_id = ?',
      [taskId, uid]
    );
    if (exist.length > 0) throw conflict('你已经评价过这个任务了');

    await db.query(
      `INSERT INTO reviews (task_id, from_user_id, to_user_id, rating, content)
       VALUES (?, ?, ?, ?, ?)`,
      [taskId, uid, toUserId, rating, content]
    );

    // 信用分调整：好评加分、差评扣分，范围 0-150
    const delta = { 5: 2, 4: 1, 3: 0, 2: -2, 1: -4 }[rating];
    if (delta !== 0) {
      const { rows: target } = await db.query(
        'SELECT credit_score FROM users WHERE id = ?',
        [toUserId]
      );
      const credit = Math.min(150, Math.max(0, Number(target[0].credit_score) + delta));
      await db.query('UPDATE users SET credit_score = ? WHERE id = ?', [credit, toUserId]);
    }

    ok(res, null, '评价成功，感谢你的反馈');
  })
);

module.exports = router;
