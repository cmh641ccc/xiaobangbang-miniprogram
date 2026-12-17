/**
 * 接口冒烟测试：串起“登录 → 发布 → 接单 → 完成 → 评价 → 钱包 → 后台”全流程
 * 用法：node scripts/smoke-test.js [baseUrl]
 */
const BASE = process.argv[2] || 'http://127.0.0.1:3100';

let pass = 0;
let fail = 0;

function check(name, cond, extra) {
  if (cond) {
    pass++;
    console.log(`  ✔ ${name}`);
  } else {
    fail++;
    console.log(`  ✘ ${name}`, extra !== undefined ? JSON.stringify(extra) : '');
  }
}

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

(async () => {
  console.log('===== 接口冒烟测试 @ %s =====', BASE);

  // 1. 健康检查
  const health = await api('GET', '/api/health');
  check('健康检查', health.status === 200 && health.body.data.status === 'up', health.body);

  // 2. 体验账号登录
  const loginA = await api('POST', '/api/auth/dev-login', { body: { account: 'student' } });
  check('体验账号登录', loginA.status === 200 && !!loginA.body.data.token, loginA.body);
  const tokenA = loginA.body.data.token;
  const userA = loginA.body.data.user;

  // 3. 第二个普通用户（模拟接单同学，每次运行用不同设备号，保证是全新用户）
  const loginB = await api('POST', '/api/auth/login', {
    body: { code: `smoke_tester_${Date.now()}`, nickname: '测试接单员' },
  });
  check('新用户注册登录', loginB.status === 200 && !!loginB.body.data.token, loginB.body);
  const tokenB = loginB.body.data.token;

  // 4. 分类
  const cats = await api('GET', '/api/tasks/categories', { token: tokenA });
  check('获取任务分类', cats.status === 200 && cats.body.data.length >= 1, cats.body);

  const meBefore = await api('GET', '/api/users/me', { token: tokenA });
  const balanceBefore = meBefore.body.data.user.coinBalance;

  // 5. 发布任务（冻结悬赏币）
  const publish = await api('POST', '/api/tasks', {
    token: tokenA,
    body: {
      title: '帮忙代取一个中通快递',
      content: '快递在菜鸟驿站 3 号柜，取到后送到 5 号宿舍楼下，谢谢！',
      reward: 20,
      categoryId: 1,
      address: '菜鸟驿站 → 5号宿舍楼',
      contact: '微信联系',
      deadline: '2026-12-31 18:00',
    },
  });
  check('发布悬赏任务', publish.status === 200 && publish.body.data.id > 0, publish.body);
  const taskId = publish.body.data.id;

  // 6. 余额已扣减
  const meA = await api('GET', '/api/users/me', { token: tokenA });
  check(
    `发布后余额扣减（${balanceBefore} -> ${balanceBefore - 20}）`,
    meA.body.data.user.coinBalance === balanceBefore - 20,
    meA.body.data.user
  );

  // 7. 任务大厅能查到
  const hall = await api('GET', '/api/tasks?status=pending', { token: tokenB });
  check(
    '任务大厅列表',
    hall.status === 200 && hall.body.data.list.some((t) => t.id === taskId),
    hall.body.data && hall.body.data.total
  );

  // 8. 不能接自己的单
  const selfAccept = await api('POST', `/api/tasks/${taskId}/accept`, { token: tokenA });
  check('拦截接自己的任务', selfAccept.status === 400, selfAccept.body);

  // 9. 接单
  const accept = await api('POST', `/api/tasks/${taskId}/accept`, { token: tokenB });
  check('接单成功', accept.status === 200, accept.body);

  // 10. 重复接单被拦截
  const acceptAgain = await api('POST', `/api/tasks/${taskId}/accept`, { token: tokenB });
  check('拦截重复接单', acceptAgain.status === 409, acceptAgain.body);

  // 11. 非发布者不能确认完成
  const wrongComplete = await api('POST', `/api/tasks/${taskId}/complete`, { token: tokenB });
  check('拦截非发布者确认完成', wrongComplete.status === 403, wrongComplete.body);

  // 12. 发布者确认完成
  const complete = await api('POST', `/api/tasks/${taskId}/complete`, { token: tokenA });
  check('确认完成', complete.status === 200, complete.body);

  // 13. 接单者收到悬赏
  const walletB = await api('GET', '/api/users/me/wallet', { token: tokenB });
  const settleLog = walletB.body.data.logs.find((l) => l.type === 'settle');
  check(
    '接单者钱包收到悬赏 20',
    walletB.body.data.balance === 120 && settleLog && settleLog.amount === 20,
    walletB.body.data
  );

  // 14. 评价
  const review = await api('POST', `/api/tasks/${taskId}/review`, {
    token: tokenA,
    body: { rating: 5, content: '送得很快，态度很好' },
  });
  check('提交评价', review.status === 200, review.body);

  const reviewAgain = await api('POST', `/api/tasks/${taskId}/review`, {
    token: tokenA,
    body: { rating: 5 },
  });
  check('拦截重复评价', reviewAgain.status === 409, reviewAgain.body);

  // 15. 任务详情含评价
  const detail = await api('GET', `/api/tasks/${taskId}`, { token: tokenB });
  check(
    '任务详情返回评价与状态',
    detail.body.data.status === 'completed' && detail.body.data.reviews.length === 1,
    detail.body.data && detail.body.data.reviews
  );

  // 16. 管理员登录 + 统计
  const loginAdmin = await api('POST', '/api/auth/dev-login', { body: { account: 'admin' } });
  const tokenAdmin = loginAdmin.body.data.token;
  const stats = await api('GET', '/api/admin/stats', { token: tokenAdmin });
  check(
    '管理员查看数据概览',
    stats.status === 200 && stats.body.data.completedTotal >= 1,
    stats.body
  );

  // 17. 普通用户访问后台被拒
  const forbidden = await api('GET', '/api/admin/stats', { token: tokenB });
  check('拦截普通用户访问后台', forbidden.status === 403, forbidden.body);

  // 18. 未登录访问被拒
  const noAuth = await api('GET', '/api/tasks');
  check('未登录访问被拒', noAuth.status === 401, noAuth.body);

  console.log('---------------------------------------------');
  console.log(`通过 ${pass} 项，失败 ${fail} 项`);
  process.exit(fail === 0 ? 0 : 1);
})().catch((e) => {
  console.error('测试异常：', e);
  process.exit(1);
});
