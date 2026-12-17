/**
 * 缺陷探测脚本（针对测试库，不要对生产库运行）
 * 用法：node probe-defects.js http://127.0.0.1:3100
 *
 * 输出 4 个边界问题的实际表现，供测试报告/缺陷记录使用。
 */
const BASE = process.argv[2] || 'http://127.0.0.1:3100';

async function api(method, path, { token, body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, body: json };
}

async function newUser(prefix) {
  const res = await api('POST', '/api/auth/login', {
    body: { code: `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, nickname: prefix },
  });
  return { token: res.body.data.token, user: res.body.data.user };
}

(async () => {
  console.log('===== 缺陷探测 @ %s =====', BASE);

  /* 1. 非法分类 ID 是否被校验 */
  const p1 = await newUser('qa_cat');
  const invalidCategory = await api('POST', '/api/tasks', {
    token: p1.token,
    body: {
      title: '分类边界测试任务',
      content: '用于验证分类不存在的处理',
      reward: 1,
      categoryId: 9999,
    },
  });
  console.log('[1] 发布不存在的分类 ->', invalidCategory.status, JSON.stringify(invalidCategory.body));

  /* 2. 非法 deadline 是否被校验 */
  const p2 = await newUser('qa_date');
  const invalidDate = await api('POST', '/api/tasks', {
    token: p2.token,
    body: {
      title: '时间边界测试任务',
      content: '用于验证非法截止时间的处理',
      reward: 1,
      categoryId: 1,
      deadline: 'not-a-date',
    },
  });
  console.log('[2] 发布非法截止时间 ->', invalidDate.status, JSON.stringify(invalidDate.body));

  /* 3. 非法 status 查询参数是否被拒绝或回退为 pending */
  const p3 = await newUser('qa_status');
  const invalidStatusQuery = await api('GET', '/api/tasks?status=invalid_status', { token: p3.token });
  const statuses = [...new Set((invalidStatusQuery.body.data?.list || []).map((t) => t.status))];
  console.log(
    '[3] status=invalid_status ->',
    invalidStatusQuery.status,
    'total=' + (invalidStatusQuery.body.data?.total ?? '-'),
    'statuses=' + JSON.stringify(statuses)
  );

  /* 4. 已接单任务被管理员下架后，冻结的悬赏币是否退回/结算 */
  const pub = await newUser('qa_pub');
  const acc = await newUser('qa_acc');
  const adminLogin = await api('POST', '/api/auth/dev-login', { body: { account: 'admin' } });
  const adminToken = adminLogin.body.data.token;

  const pubBefore = await api('GET', '/api/users/me', { token: pub.token });
  const accBefore = await api('GET', '/api/users/me', { token: acc.token });
  const publish = await api('POST', '/api/tasks', {
    token: pub.token,
    body: {
      title: '已接单下架资金测试',
      content: '验证已接单任务被管理员下架后的资金处理',
      reward: 5,
      categoryId: 1,
    },
  });
  const taskId = publish.body.data?.id;
  const accept = await api('POST', `/api/tasks/${taskId}/accept`, { token: acc.token });
  const takedown = await api('POST', `/api/admin/tasks/${taskId}/takedown`, { token: adminToken });
  const pubAfter = await api('GET', '/api/users/me', { token: pub.token });
  const accAfter = await api('GET', '/api/users/me', { token: acc.token });
  const detail = await api('GET', `/api/tasks/${taskId}`, { token: pub.token });

  console.log('[4] 已接单任务下架 ->', {
    publish: publish.status,
    accept: accept.status,
    takedown: takedown.status,
    taskStatus: detail.body.data?.status,
    publisherBalance: [pubBefore.body.data.user.coinBalance, pubAfter.body.data.user.coinBalance],
    accepterBalance: [accBefore.body.data.user.coinBalance, accAfter.body.data.user.coinBalance],
  });
})().catch((e) => {
  console.error('探测异常：', e);
  process.exit(1);
});
