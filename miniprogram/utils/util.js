/** 通用工具 */

const STATUS_TEXT = {
  pending: '待接单',
  accepted: '进行中',
  completed: '已完成',
  cancelled: '已取消',
};

const STATUS_CLASS = {
  pending: 'tag-pending',
  accepted: 'tag-accepted',
  completed: 'tag-completed',
  cancelled: 'tag-cancelled',
};

/** '2026-12-01 10:00:00' -> '12-01 10:00' */
function formatTime(value) {
  if (!value) return '';
  const s = String(value).replace('T', ' ');
  const m = s.match(/(\d{4})-(\d{2})-(\d{2})[ ]?(\d{2}):(\d{2})/);
  if (!m) return s;
  return `${m[2]}-${m[3]} ${m[4]}:${m[5]}`;
}

/** 取昵称首字作为头像文字 */
function initial(name) {
  const s = String(name || '同学').trim();
  return s ? s.charAt(0) : '同';
}

/** 给任务补充展示字段 */
function decorateTask(task) {
  return Object.assign({}, task, {
    statusText: STATUS_TEXT[task.status] || task.status,
    statusClass: STATUS_CLASS[task.status] || 'tag-cancelled',
    timeText: formatTime(task.createdAt),
    deadlineText: task.deadline ? formatTime(task.deadline) : '不限',
    publisherInitial: initial(task.publisher && task.publisher.nickname),
    accepterInitial: initial(task.accepter && task.accepter.nickname),
  });
}

function decorateTasks(list) {
  return (list || []).map(decorateTask);
}

module.exports = {
  STATUS_TEXT,
  STATUS_CLASS,
  formatTime,
  initial,
  decorateTask,
  decorateTasks,
};
