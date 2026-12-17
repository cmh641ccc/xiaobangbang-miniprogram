/**
 * 校园C2C互助跑腿与悬赏平台 —— 后端服务入口
 * 技术栈：Node.js + Express + RESTful API + MySQL / SQLite + JWT
 */
const express = require('express');
const cors = require('cors');

const config = require('./config');
const db = require('./config/db');
const { ApiError } = require('./utils/errors');

const app = express();

app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// 简易访问日志
app.use((req, res, next) => {
  const started = Date.now();
  res.on('finish', () => {
    console.log(
      `${req.method} ${req.originalUrl} -> ${res.statusCode} (${Date.now() - started}ms)`
    );
  });
  next();
});

/* ---------------- 基础路由 ---------------- */
app.get('/', (req, res) => {
  res.json({
    name: '校园C2C互助跑腿与悬赏平台 API',
    version: '1.0.0',
    driver: db.driver,
    docs: [
      'POST /api/auth/login',
      'POST /api/auth/dev-login',
      'GET  /api/users/me',
      'GET  /api/tasks',
      'POST /api/tasks',
      'GET  /api/admin/stats',
    ],
  });
});

app.get('/api/health', async (req, res) => {
  try {
    await db.query('SELECT 1 AS ok');
    res.json({ code: 0, message: 'ok', data: { db: db.driver, status: 'up' } });
  } catch (e) {
    res.status(500).json({ code: 500, message: `数据库连接异常：${e.message}` });
  }
});

/* ---------------- 业务路由 ---------------- */
app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/tasks', require('./routes/tasks'));
app.use('/api/appeals', require('./routes/appeals'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api/admin', require('./routes/admin'));

/* ---------------- 404 ---------------- */
app.use((req, res) => {
  res.status(404).json({ code: 404, message: `接口不存在：${req.method} ${req.originalUrl}` });
});

/* ---------------- 全局错误处理 ---------------- */
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err instanceof ApiError) {
    return res.status(err.status).json({ code: err.status, message: err.message });
  }
  if (err && err.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({ code: 409, message: '数据已存在，请勿重复提交' });
  }
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ code: 400, message: '请求体不是合法的 JSON' });
  }
  console.error('[未捕获异常]', err);
  res.status(500).json({ code: 500, message: '服务器内部错误，请稍后重试' });
});

/* ---------------- 启动 ---------------- */
async function bootstrap() {
  try {
    await db.query('SELECT 1 AS ok');
    console.log(`[数据库] 连接成功（驱动：${db.driver}）`);
  } catch (e) {
    console.error('[数据库] 连接失败：', e.message);
    console.error('请检查 .env 配置，或先执行：npm run init:db');
    process.exit(1);
  }

  const server = app.listen(config.port, () => {
    console.log('--------------------------------------------------');
    console.log(` 服务已启动：http://127.0.0.1:${config.port}`);
    console.log(` 接口前缀：  /api`);
    console.log(` 数据库驱动：${db.driver}`);
    console.log(` 开发模式登录：${config.allowDevLogin ? '开启' : '关闭'}`);
    console.log('--------------------------------------------------');
  });

  const shutdown = async (signal) => {
    console.log(`\n收到 ${signal}，正在关闭服务...`);
    server.close(async () => {
      await db.close();
      process.exit(0);
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap();

module.exports = app;
