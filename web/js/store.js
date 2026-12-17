/**
 * 校帮帮 Web 任务大厅 —— 数据层
 * 纯前端演示项目：任务、余额、信用分、钱包流水全部保存在 localStorage。
 */

export const STORAGE_KEY = 'campus_helper_web_v1';
export const MIN_CREDIT_TO_ACCEPT = 60;
export const MIN_REWARD = 1;
export const CATEGORIES = ['代取快递', '代买跑腿', '打印复印', '图书借还', '学习辅导', '其他'];

export const STATUS_TEXT = {
  pending: '待接单',
  accepted: '已接单',
  completed: '已完成',
  cancelled: '已取消',
};

function pad(n) {
  return String(n).padStart(2, '0');
}

export function formatDateTime(date) {
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

function ago({ days = 0, hours = 0, minutes = 0 } = {}) {
  return formatDateTime(
    new Date(Date.now() - days * 86400000 - hours * 3600000 - minutes * 60000)
  );
}

function later({ days = 0, hours = 0 } = {}) {
  return formatDateTime(new Date(Date.now() + days * 86400000 + hours * 3600000));
}

export function getUser(state, userId) {
  return state.users.find((u) => u.id === userId);
}

export function getTask(state, taskId) {
  return state.tasks.find((t) => t.id === Number(taskId));
}

export function addWalletLog(state, userId, type, amount, remark, createdAt = formatDateTime(new Date())) {
  const user = getUser(state, userId);
  user.balance = Math.round((user.balance + amount) * 100) / 100;
  state.walletLogs.push({
    id: state.nextLogId++,
    userId,
    type,
    amount,
    balanceAfter: user.balance,
    remark,
    createdAt,
  });
}

/**
 * 创建演示数据。
 * 初始余额 200，历史任务会生成对应的冻结/结算/退款流水，保证演示数据自洽。
 */
export function createSeedState() {
  const users = [
    { id: 'u1', name: '小明', credit: 100, balance: 0 },
    { id: 'u2', name: '小红', credit: 100, balance: 0 },
  ];

  const state = {
    version: 1,
    currentUserId: 'u1',
    users,
    tasks: [],
    walletLogs: [],
    nextTaskId: 11,
    nextLogId: 1,
  };

  // 注册赠送
  addWalletLog(state, 'u1', 'income', 200, '新用户注册赠送', ago({ days: 30 }));
  addWalletLog(state, 'u2', 'income', 200, '新用户注册赠送', ago({ days: 30 }));

  const seedTasks = [
    {
      id: 1,
      title: '帮忙代取中通快递',
      content: '快递在菜鸟驿站 3 号柜，取到后送到 5 号宿舍楼下，谢谢！',
      category: '代取快递',
      reward: 15,
      status: 'pending',
      publisherId: 'u1',
      accepterId: null,
      address: '菜鸟驿站 → 5 号宿舍楼',
      contact: '微信联系',
      deadline: later({ days: 2 }),
      createdAt: ago({ days: 2 }),
    },
    {
      id: 2,
      title: '食堂二楼带份饭',
      content: '中午 12 点前送到图书馆二楼自习室，备注不要辣。',
      category: '代买跑腿',
      reward: 10,
      status: 'pending',
      publisherId: 'u2',
      accepterId: null,
      address: '二食堂 → 图书馆',
      contact: '电话联系',
      deadline: later({ days: 1 }),
      createdAt: ago({ days: 1 }),
    },
    {
      id: 3,
      title: '打印实验报告两份',
      content: 'A4 双面打印，下午 3 点前送到实验楼 302。',
      category: '打印复印',
      reward: 8,
      status: 'pending',
      publisherId: 'u1',
      accepterId: null,
      address: '打印店 → 实验楼 302',
      contact: '微信联系',
      deadline: later({ hours: 20 }),
      createdAt: ago({ days: 3 }),
    },
    {
      id: 4,
      title: '单片机课程设计辅导',
      content: '需要讲一下定时器和串口通信部分，时间约 1 小时。',
      category: '学习辅导',
      reward: 20,
      status: 'pending',
      publisherId: 'u2',
      accepterId: null,
      address: '图书馆研讨室',
      contact: 'QQ 联系',
      deadline: later({ days: 3 }),
      createdAt: ago({ hours: 5 }),
    },
    {
      id: 5,
      title: '帮忙去图书馆还书',
      content: '两本专业书，借阅证在书里，麻烦帮忙还到自助还书机。',
      category: '图书借还',
      reward: 12,
      status: 'accepted',
      publisherId: 'u1',
      accepterId: 'u2',
      address: '宿舍 → 图书馆',
      contact: '微信联系',
      deadline: later({ days: 2 }),
      createdAt: ago({ days: 4 }),
      acceptedAt: ago({ days: 3 }),
    },
    {
      id: 6,
      title: '帮忙取快递',
      content: '顺丰快递，取件码已私聊。',
      category: '代取快递',
      reward: 5,
      status: 'completed',
      publisherId: 'u2',
      accepterId: 'u1',
      address: '快递点 → 宿舍楼下',
      contact: '微信联系',
      deadline: ago({ days: 5 }),
      createdAt: ago({ days: 6 }),
      acceptedAt: ago({ days: 5 }),
      finishedAt: ago({ days: 5 }),
    },
    {
      id: 7,
      title: '借一本高数课本',
      content: '下周考试急用，愿意支付押金，用完即还。',
      category: '图书借还',
      reward: 6,
      status: 'pending',
      publisherId: 'u2',
      accepterId: null,
      address: '教学楼 A 座 201',
      contact: 'QQ 联系',
      deadline: later({ days: 4 }),
      createdAt: ago({ days: 2 }),
    },
    {
      id: 8,
      title: '代买两杯奶茶',
      content: '校门口奶茶店，少冰，三分糖。',
      category: '代买跑腿',
      reward: 30,
      status: 'cancelled',
      publisherId: 'u1',
      accepterId: null,
      address: '校门口奶茶店 → 3 号宿舍楼',
      contact: '微信联系',
      deadline: ago({ days: 5 }),
      createdAt: ago({ days: 7 }),
      cancelledAt: ago({ days: 6 }),
    },
    {
      id: 9,
      title: '周末搬宿舍',
      content: '主要搬书和行李，从 3 号楼到 6 号楼，需要两个人帮忙。',
      category: '其他',
      reward: 25,
      status: 'pending',
      publisherId: 'u1',
      accepterId: null,
      address: '3 号宿舍楼 → 6 号宿舍楼',
      contact: '微信联系',
      deadline: later({ days: 3 }),
      createdAt: ago({ days: 1 }),
    },
    {
      id: 10,
      title: '打印简历五份',
      content: '彩色打印，晚上 7 点前送到宿舍楼下。',
      category: '打印复印',
      reward: 9,
      status: 'completed',
      publisherId: 'u1',
      accepterId: 'u2',
      address: '打印店 → 宿舍楼下',
      contact: '微信联系',
      deadline: ago({ days: 7 }),
      createdAt: ago({ days: 8 }),
      acceptedAt: ago({ days: 7 }),
      finishedAt: ago({ days: 7 }),
    },
  ];

  // 按创建时间顺序处理历史任务，生成自洽的钱包流水
  const ordered = [...seedTasks].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  for (const t of ordered) {
    const task = { ...t };
    state.tasks.push(task);

    addWalletLog(
      state,
      task.publisherId,
      'freeze',
      -task.reward,
      `发布悬赏「${task.title}」`,
      task.createdAt
    );

    if (task.status === 'completed' && task.accepterId) {
      addWalletLog(
        state,
        task.accepterId,
        'settle',
        task.reward,
        `完成任务「${task.title}」获得悬赏`,
        task.finishedAt || task.createdAt
      );
    }

    if (task.status === 'cancelled') {
      addWalletLog(
        state,
        task.publisherId,
        'refund',
        task.reward,
        `取消任务「${task.title}」退回悬赏币`,
        task.cancelledAt || task.createdAt
      );
    }
  }

  state.walletLogs.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return state;
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.tasks)) {
      return createSeedState();
    }
    return parsed;
  } catch (err) {
    return createSeedState();
  }
}

export function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function resetDemo() {
  localStorage.removeItem(STORAGE_KEY);
}

/* ---------------- 业务动作 ---------------- */

function fail(error) {
  return { ok: false, error };
}

function validDeadline(value) {
  if (!value || typeof value !== 'string') return false;
  const date = new Date(value.replace(' ', 'T'));
  return !Number.isNaN(date.getTime()) && date.getTime() > Date.now();
}

export const actions = {
  publish(state, userId, data) {
    const user = getUser(state, userId);
    const title = String(data.title || '').trim();
    const content = String(data.content || '').trim();
    const reward = Number(data.reward);
    const category = String(data.category || '');
    const deadline = String(data.deadline || '').trim();

    if (title.length < 4 || title.length > 80) return fail('标题需要 4-80 个字');
    if (content.length < 5) return fail('任务描述至少写 5 个字');
    if (!Number.isInteger(reward) || reward < MIN_REWARD) return fail('悬赏金额需为大于 0 的整数');
    if (!CATEGORIES.includes(category)) return fail('请选择任务分类');
    if (!validDeadline(deadline)) return fail('截止时间需要晚于当前时间');
    if (reward > user.balance) {
      return fail(`悬赏币不足，当前余额为 ${user.balance}`);
    }

    const now = formatDateTime(new Date());
    const task = {
      id: state.nextTaskId++,
      title,
      content,
      category,
      reward,
      status: 'pending',
      publisherId: userId,
      accepterId: null,
      address: String(data.address || '').trim().slice(0, 120),
      contact: String(data.contact || '').trim().slice(0, 50),
      deadline,
      createdAt: now,
    };

    addWalletLog(state, userId, 'freeze', -reward, `发布悬赏「${title}」`, now);
    state.tasks.push(task);
    return { ok: true, task };
  },

  accept(state, userId, taskId) {
    const task = getTask(state, taskId);
    const user = getUser(state, userId);
    if (!task) return fail('任务不存在');
    if (task.publisherId === userId) return fail('不能接自己发布的任务');
    if (task.status !== 'pending') return fail('该任务已被接单或已结束');
    if (user.credit < MIN_CREDIT_TO_ACCEPT) {
      return fail(`信用分低于 ${MIN_CREDIT_TO_ACCEPT}，暂时无法接单`);
    }

    task.status = 'accepted';
    task.accepterId = userId;
    task.acceptedAt = formatDateTime(new Date());
    return { ok: true, task };
  },

  complete(state, userId, taskId) {
    const task = getTask(state, taskId);
    if (!task) return fail('任务不存在');
    if (task.status !== 'accepted') return fail('当前任务状态不能确认完成');
    if (task.publisherId !== userId) return fail('只有发布者可以确认完成');

    const now = formatDateTime(new Date());
    task.status = 'completed';
    task.finishedAt = now;
    addWalletLog(state, task.accepterId, 'settle', task.reward, `完成任务「${task.title}」获得悬赏`, now);
    return { ok: true, task };
  },

  cancel(state, userId, taskId) {
    const task = getTask(state, taskId);
    if (!task) return fail('任务不存在');
    if (task.publisherId !== userId) return fail('只有发布者可以取消任务');
    if (task.status !== 'pending') return fail('任务已被接单或已结束，不能直接取消');

    const now = formatDateTime(new Date());
    task.status = 'cancelled';
    task.cancelledAt = now;
    addWalletLog(state, userId, 'refund', task.reward, `取消任务「${task.title}」退回悬赏币`, now);
    return { ok: true, task };
  },

  abandon(state, userId, taskId) {
    const task = getTask(state, taskId);
    const user = getUser(state, userId);
    if (!task) return fail('任务不存在');
    if (task.status !== 'accepted') return fail('当前任务状态不能放弃');
    if (task.accepterId !== userId) return fail('只有接单者可以放弃任务');

    task.status = 'pending';
    task.accepterId = null;
    task.acceptedAt = null;
    user.credit = Math.max(0, user.credit - 3);
    return { ok: true, task };
  },
};
