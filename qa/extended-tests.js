/**
 * 扩展接口测试：在 smoke-test 之外覆盖边界、异常、权限和资金流转。
 * 仅用于本地测试库。
 * 用法：node extended-tests.js [baseUrl] [sqliteFile]
 */
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const BASE = process.argv[2] || 'http://127.0.0.1:3100';
const DB_FILE = path.resolve(process.argv[3] || './server/data/qa_resume_test.db');

let pass = 0;
let fail = 0;

function check(name, cond, detail) {
  if (cond) {
    pass++;
    console.log(`  ✔ ${name}`);
  } else {
    fail++;
    console.log(`  ✘ ${name}`, detail === undefined ? '' : JSON.stringify(detail));
  }
}

async function api(method, url, { token, body, rawBody } = {}) {
  const res = await fetch(BASE + url, {
    method,
    headers: {
      ...(rawBody === undefined ? { 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: rawBody !== undefined ? rawBody : body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, body: json };
}

let userSeq = 0;
async function newUser(prefix) {
  userSeq++;
  const res = await api('POST', '/api/auth/login', {
    body: {
      code: `${prefix}_${Date.now()}_${userSeq}`,
      nickname: `${prefix}${userSeq}`,
    },
  });
  return { token: res.body.data.token, user: res.body.data.user };
}

async function createTask(token, overrides = {}) {
  return api('POST', '/api/tasks', {
    token,
    body: {
      title: '测试任务标题',
      content: '这是一条用于接口测试的任务描述',
      reward: 3,
      categoryId: 1,
      ...overrides,
    },
  });
}

async function adminLogin() {
  const res = await api('POST', '/api/auth/dev-login', { body: { account: 'admin' } });
  return res.body.data.token;
}

async function makeCompletedTask() {
  const pub = await newUser('done_pub');
  const acc = await newUser('done_acc');
  const t = await createTask(pub.token, { title: '评价测试用已完成任务', reward: 2 });
  const id = t.body.data.id;
  await api('POST', `/api/tasks/${id}/accept`, { token: acc.token });
  await api('POST', `/api/tasks/${id}/complete`, { token: pub.token });
  return { pub, acc, id };
}

(async () => {
  console.log('===== 扩展接口测试 @ %s =====', BASE);
  const admin = await adminLogin();

  /* ---------- 资金 / 状态流转 ---------- */
  {
    const p = await newUser('cancel');
    const t = await createTask(p.token, { title: '取消退款测试任务', reward: 4 });
    const id = t.body.data.id;
    const cancel = await api('POST', `/api/tasks/${id}/cancel`, { token: p.token });
    const me = await api('GET', '/api/users/me', { token: p.token });
    const detail = await api('GET', `/api/tasks/${id}`, { token: p.token });
    check(
      '待接单任务取消后退回悬赏币',
      cancel.status === 200 && me.body.data.user.coinBalance === 100 && detail.body.data.status === 'cancelled',
      { cancel: cancel.status, balance: me.body.data.user.coinBalance, status: detail.body.data.status }
    );
  }

  {
    const p = await newUser('abandon_pub');
    const a = await newUser('abandon_acc');
    const t = await createTask(p.token, { title: '放弃任务扣分测试任务', reward: 4 });
    const id = t.body.data.id;
    await api('POST', `/api/tasks/${id}/accept`, { token: a.token });
    const abandon = await api('POST', `/api/tasks/${id}/abandon`, { token: a.token });
    const me = await api('GET', '/api/users/me', { token: a.token });
    const detail = await api('GET', `/api/tasks/${id}`, { token: a.token });
    check(
      '接单者放弃后任务回到待接单且信用 -3',
      abandon.status === 200 &&
        detail.body.data.status === 'pending' &&
        detail.body.data.accepter === null &&
        me.body.data.user.creditScore === 97,
      {
        abandon: abandon.status,
        status: detail.body.data.status,
        accepter: detail.body.data.accepter,
        credit: me.body.data.user.creditScore,
      }
    );
  }

  {
    const p = await newUser('takedown_pub');
    const t = await createTask(p.token, { title: '管理员下架待接单测试', reward: 4 });
    const id = t.body.data.id;
    const takedown = await api('POST', `/api/admin/tasks/${id}/takedown`, { token: admin });
    const me = await api('GET', '/api/users/me', { token: p.token });
    const detail = await api('GET', `/api/tasks/${id}`, { token: p.token });
    check(
      '管理员下架待接单任务后退款',
      takedown.status === 200 && me.body.data.user.coinBalance === 100 && detail.body.data.status === 'cancelled',
      { takedown: takedown.status, balance: me.body.data.user.coinBalance, status: detail.body.data.status }
    );
  }

  /* ---------- 申诉 / 举报 ---------- */
  {
    const p = await newUser('appeal_pub');
    const a = await newUser('appeal_acc');
    const t = await createTask(p.token, { title: '申诉流程测试任务', reward: 4 });
    const id = t.body.data.id;
    await api('POST', `/api/tasks/${id}/accept`, { token: a.token });
    const appeal = await api('POST', '/api/appeals', {
      token: a.token,
      body: { taskId: id, reason: '对方要求线下交易，我申请平台介入处理。' },
    });
    const handled = await api('POST', `/api/admin/appeals/${appeal.body.data.id}/handle`, {
      token: admin,
      body: { action: 'resolve', result: '按平台规则处理，任务保持当前状态。' },
    });
    const mine = await api('GET', '/api/appeals/mine', { token: a.token });
    check(
      '申诉提交并由管理员处理',
      appeal.status === 200 && handled.status === 200 && mine.body.data[0].status === 'resolved',
      { appeal: appeal.status, handled: handled.status, result: mine.body.data[0]?.status }
    );
  }

  {
    const p = await newUser('report_pub');
    const reporter = await newUser('report_user');
    const t = await createTask(p.token, { title: '举报流程测试任务', reward: 4 });
    const id = t.body.data.id;
    const report = await api('POST', '/api/reports', {
      token: reporter.token,
      body: { taskId: id, reason: '任务描述与实际情况不符，疑似虚假任务。' },
    });
    const list = await api('GET', '/api/admin/reports', { token: admin });
    const reportId = list.body.data.find((r) => r.taskId === id)?.id;
    const handled = await api('POST', `/api/admin/reports/${reportId}/handle`, { token: admin });
    const after = await api('GET', '/api/admin/reports', { token: admin });
    check(
      '举报提交并由管理员标记处理',
      report.status === 200 &&
        handled.status === 200 &&
        after.body.data.find((r) => r.id === reportId)?.status === 'handled',
      { report: report.status, handled: handled.status }
    );
  }

  /* ---------- 权限 / 信用 ---------- */
  {
    const p = await newUser('credit_pub');
    const a = await newUser('credit_acc');
    const t = await createTask(p.token, { title: '低信用分接单测试', reward: 3 });
    const id = t.body.data.id;
    const db = new DatabaseSync(DB_FILE);
    db.prepare('UPDATE users SET credit_score = ? WHERE id = ?').run(59, a.user.id);
    db.close();
    const accept = await api('POST', `/api/tasks/${id}/accept`, { token: a.token });
    check('信用分低于 60 不能接单', accept.status === 403, { status: accept.status });
  }

  {
    const p = await newUser('forbidden_pub');
    const outsider = await newUser('forbidden_user');
    const t = await createTask(p.token, { title: '越权操作测试任务', reward: 3 });
    const id = t.body.data.id;
    const complete = await api('POST', `/api/tasks/${id}/complete`, { token: outsider.token });
    const cancel = await api('POST', `/api/tasks/${id}/cancel`, { token: outsider.token });
    check('非发布者不能确认完成/取消', complete.status === 403 && cancel.status === 403, {
      complete: complete.status,
      cancel: cancel.status,
    });
  }

  {
    const badToken = await api('GET', '/api/tasks', { token: 'not-a-real-token' });
    check('无效 token 返回 401', badToken.status === 401, { status: badToken.status });
  }

  /* ---------- 参数边界 / 异常 ---------- */
  {
    const p = await newUser('boundary');
    const shortTitle = await createTask(p.token, { title: '三字题' });
    const zeroReward = await createTask(p.token, { reward: 0 });
    const tooMuch = await createTask(p.token, { reward: 200 });
    const emptyContent = await createTask(p.token, { content: '' });
    const longTitle = await createTask(p.token, { title: '长'.repeat(81) });
    check(
      '发布参数边界校验（标题/悬赏/描述）',
      shortTitle.status === 400 &&
        zeroReward.status === 400 &&
        tooMuch.status === 400 &&
        emptyContent.status === 400 &&
        longTitle.status === 400,
      {
        shortTitle: shortTitle.status,
        zeroReward: zeroReward.status,
        tooMuch: tooMuch.status,
        emptyContent: emptyContent.status,
        longTitle: longTitle.status,
      }
    );
  }

  {
    const badJson = await api('POST', '/api/auth/login', { rawBody: '{bad json' });
    check('非法 JSON 返回 400', badJson.status === 400, { status: badJson.status });
  }

  {
    const p = await newUser('taskid_pub');
    const notFound = await api('POST', '/api/tasks/99999999/accept', { token: p.token });
    check('接单不存在的任务返回 404', notFound.status === 404, { status: notFound.status });
  }

  {
    const { pub, acc, id } = await makeCompletedTask();
    const badRating = await api('POST', `/api/tasks/${id}/review`, {
      token: pub.token,
      body: { rating: 6 },
    });
    const outsider = await newUser('review_user');
    const notParty = await api('POST', `/api/tasks/${id}/review`, {
      token: outsider.token,
      body: { rating: 5 },
    });
    check('评价评分范围与参与人校验', badRating.status === 400 && notParty.status === 403, {
      badRating: badRating.status,
      notParty: notParty.status,
    });
  }

  console.log('---------------------------------------------');
  console.log(`通过 ${pass} 项，失败 ${fail} 项`);
  process.exit(fail === 0 ? 0 : 1);
})().catch((e) => {
  console.error('测试异常：', e);
  process.exit(1);
});
