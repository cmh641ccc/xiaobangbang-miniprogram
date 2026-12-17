/**
 * 悬赏任务核心业务
 * 关键点：悬赏币“发布冻结 → 完成结算 / 取消退回”，全部放在数据库事务里，
 *        保证资金流水与任务状态一致。
 */
const db = require('../config/db');
const {
  badRequest,
  notFound,
  conflict,
  forbidden,
} = require('../utils/errors');

const MIN_REWARD = 1;          // 最低悬赏
const MIN_CREDIT_TO_ACCEPT = 60; // 低于该信用分不能接单

/** 规范化时间字符串：'2026-12-01T10:00' -> '2026-12-01 10:00:00' */
function normalizeDate(value) {
  if (!value) return null;
  const s = String(value).replace('T', ' ').replace(/\.\d+Z?$/, '').replace(/Z$/, '');
  return /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(s) ? `${s}:00` : s;
}

/** 发布任务：校验参数 + 冻结悬赏币 */
async function publish(userId, body) {
  const title = String(body.title || '').trim();
  const content = String(body.content || '').trim();
  const reward = Number(body.reward);
  const categoryId = Number(body.categoryId || 1);

  if (title.length < 4) throw badRequest('任务标题至少 4 个字');
  if (title.length > 80) throw badRequest('任务标题不能超过 80 个字');
  if (!content) throw badRequest('请填写任务描述');
  if (!Number.isFinite(reward) || reward < MIN_REWARD) {
    throw badRequest(`悬赏金额不能少于 ${MIN_REWARD} 悬赏币`);
  }
  if (reward > 10000) throw badRequest('悬赏金额过大');

  return db.withTransaction(async (tx) => {
    const { rows } = await tx.query(
      'SELECT coin_balance FROM users WHERE id = ?',
      [userId]
    );
    const balance = Number(rows[0].coin_balance);
    if (balance < reward) {
      throw badRequest(
        `悬赏币不足：当前余额 ${balance}，本次需要 ${reward}`
      );
    }

    // 1. 扣减余额（相当于冻结进平台托管）
    await tx.query('UPDATE users SET coin_balance = coin_balance - ? WHERE id = ?', [
      reward,
      userId,
    ]);

    // 2. 写入任务
    const inserted = await tx.query(
      `INSERT INTO tasks
         (publisher_id, category_id, title, content, reward, status, address, contact, deadline, images)
       VALUES (?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?)`,
      [
        userId,
        categoryId,
        title,
        content,
        reward,
        String(body.address || '').slice(0, 120),
        String(body.contact || '').slice(0, 50),
        normalizeDate(body.deadline),
        String(body.images || '').slice(0, 500),
      ]
    );

    // 3. 记流水
    await tx.query(
      `INSERT INTO wallet_logs (user_id, task_id, type, amount, balance_after, remark)
       VALUES (?, ?, 'freeze', ?, ?, ?)`,
      [userId, inserted.insertId, -reward, balance - reward, '发布悬赏任务，冻结悬赏币']
    );

    return inserted.insertId;
  });
}

/** 接单：条件更新保证并发下只有一个人能抢到 */
async function accept(taskId, userId) {
  return db.withTransaction(async (tx) => {
    const { rows } = await tx.query('SELECT * FROM tasks WHERE id = ?', [taskId]);
    const task = rows[0];
    if (!task) throw notFound('任务不存在');
    if (Number(task.publisher_id) === Number(userId)) {
      throw badRequest('不能接自己发布的任务');
    }
    if (task.status !== 'pending') {
      throw conflict('该任务已被接单或已结束');
    }

    const { rows: userRows } = await tx.query(
      'SELECT credit_score FROM users WHERE id = ?',
      [userId]
    );
    if (Number(userRows[0].credit_score) < MIN_CREDIT_TO_ACCEPT) {
      throw forbidden(`信用积分低于 ${MIN_CREDIT_TO_ACCEPT} 分，暂时无法接单`);
    }

    // 带 status 条件，避免并发重复接单
    const updated = await tx.query(
      `UPDATE tasks
          SET status = 'accepted', accepter_id = ?, accepted_at = CURRENT_TIMESTAMP
        WHERE id = ? AND status = 'pending'`,
      [userId, taskId]
    );
    if (updated.affectedRows !== 1) {
      throw conflict('手慢了，任务已被其他同学接走');
    }
  });
}

/** 发布者确认完成：悬赏币解冻并结算给接单者 */
async function complete(taskId, userId) {
  return db.withTransaction(async (tx) => {
    const { rows } = await tx.query('SELECT * FROM tasks WHERE id = ?', [taskId]);
    const task = rows[0];
    if (!task) throw notFound('任务不存在');
    if (Number(task.publisher_id) !== Number(userId)) {
      throw forbidden('只有发布者可以确认完成');
    }
    if (task.status !== 'accepted') {
      throw conflict('当前任务状态不能确认完成');
    }

    const updated = await tx.query(
      `UPDATE tasks
          SET status = 'completed', finished_at = CURRENT_TIMESTAMP
        WHERE id = ? AND status = 'accepted'`,
      [taskId]
    );
    if (updated.affectedRows !== 1) throw conflict('任务状态已变化，请刷新后重试');

    const reward = Number(task.reward);
    const accepterId = Number(task.accepter_id);
    if (!accepterId) throw conflict('任务缺少接单者信息');

    await tx.query('UPDATE users SET coin_balance = coin_balance + ? WHERE id = ?', [
      reward,
      accepterId,
    ]);
    const { rows: accRows } = await tx.query(
      'SELECT coin_balance FROM users WHERE id = ?',
      [accepterId]
    );
    await tx.query(
      `INSERT INTO wallet_logs (user_id, task_id, type, amount, balance_after, remark)
       VALUES (?, ?, 'settle', ?, ?, ?)`,
      [accepterId, taskId, reward, Number(accRows[0].coin_balance), '任务完成，获得悬赏']
    );
  });
}

/** 发布者取消（仅待接单状态）：退回冻结的悬赏币 */
async function cancel(taskId, userId) {
  return db.withTransaction(async (tx) => {
    const { rows } = await tx.query('SELECT * FROM tasks WHERE id = ?', [taskId]);
    const task = rows[0];
    if (!task) throw notFound('任务不存在');
    if (Number(task.publisher_id) !== Number(userId)) {
      throw forbidden('只有发布者可以取消任务');
    }
    if (task.status !== 'pending') {
      throw conflict('任务已被接单，不能直接取消，如有争议请发起申诉');
    }

    const updated = await tx.query(
      `UPDATE tasks
          SET status = 'cancelled', cancelled_at = CURRENT_TIMESTAMP
        WHERE id = ? AND status = 'pending'`,
      [taskId]
    );
    if (updated.affectedRows !== 1) throw conflict('任务状态已变化，请刷新后重试');

    const reward = Number(task.reward);
    await tx.query('UPDATE users SET coin_balance = coin_balance + ? WHERE id = ?', [
      reward,
      userId,
    ]);
    const { rows: uRows } = await tx.query(
      'SELECT coin_balance FROM users WHERE id = ?',
      [userId]
    );
    await tx.query(
      `INSERT INTO wallet_logs (user_id, task_id, type, amount, balance_after, remark)
       VALUES (?, ?, 'refund', ?, ?, ?)`,
      [userId, taskId, reward, Number(uRows[0].coin_balance), '取消任务，退回冻结悬赏币']
    );
  });
}

/** 接单者放弃任务：任务回到待接单，扣 3 点信用分 */
async function abandon(taskId, userId) {
  return db.withTransaction(async (tx) => {
    const { rows } = await tx.query('SELECT * FROM tasks WHERE id = ?', [taskId]);
    const task = rows[0];
    if (!task) throw notFound('任务不存在');
    if (Number(task.accepter_id) !== Number(userId)) {
      throw forbidden('只有接单者可以放弃任务');
    }
    if (task.status !== 'accepted') {
      throw conflict('当前任务状态不能放弃');
    }

    const updated = await tx.query(
      `UPDATE tasks
          SET status = 'pending', accepter_id = NULL, accepted_at = NULL
        WHERE id = ? AND status = 'accepted'`,
      [taskId]
    );
    if (updated.affectedRows !== 1) throw conflict('任务状态已变化，请刷新后重试');

    // 扣信用分（不低于 0）
    const { rows: uRows } = await tx.query(
      'SELECT credit_score FROM users WHERE id = ?',
      [userId]
    );
    const credit = Math.max(0, Number(uRows[0].credit_score) - 3);
    await tx.query('UPDATE users SET credit_score = ? WHERE id = ?', [credit, userId]);
  });
}

module.exports = {
  publish,
  accept,
  complete,
  cancel,
  abandon,
  MIN_REWARD,
  MIN_CREDIT_TO_ACCEPT,
};
