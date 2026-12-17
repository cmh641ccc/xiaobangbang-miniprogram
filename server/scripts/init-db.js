/**
 * 初始化数据库：建库建表 + 写入基础数据
 * 用法：
 *   node scripts/init-db.js            # 按 .env 中的 DB_DRIVER 执行
 *   DB_DRIVER=sqlite node scripts/init-db.js
 */
const fs = require('fs');
const path = require('path');
const config = require('../config');

const SQL_DIR = path.join(__dirname, '..', 'sql');
const CATEGORIES = ['代取快递', '代买跑腿', '打印复印', '图书借还', '学习辅导', '其他'];

async function seed(exec) {
  // 分类
  const { rows: catRows } = await exec.query('SELECT COUNT(*) AS c FROM categories');
  if (Number(catRows[0].c) === 0) {
    for (let i = 0; i < CATEGORIES.length; i++) {
      await exec.query('INSERT INTO categories (name, sort) VALUES (?, ?)', [
        CATEGORIES[i],
        i + 1,
      ]);
    }
    console.log('  ✔ 已写入 %d 个任务分类', CATEGORIES.length);
  }

  // 管理员
  const { rows: adminRows } = await exec.query(
    'SELECT id FROM users WHERE openid = ?',
    ['admin']
  );
  if (adminRows.length === 0) {
    await exec.query(
      `INSERT INTO users (openid, nickname, role, credit_score, coin_balance)
       VALUES (?, ?, ?, ?, ?)`,
      ['admin', '平台管理员', 'admin', 100, 0]
    );
    console.log('  ✔ 已创建管理员账号（openid=admin）');
  }

  // 体验账号
  const { rows: demoRows } = await exec.query(
    'SELECT id FROM users WHERE openid = ?',
    ['demo_student']
  );
  if (demoRows.length === 0) {
    await exec.query(
      `INSERT INTO users (openid, nickname, role, credit_score, coin_balance, student_no)
       VALUES (?, ?, ?, ?, ?, ?)`,
      ['demo_student', '体验同学', 'user', 100, 200, '2413994']
    );
    console.log('  ✔ 已创建体验账号（openid=demo_student，余额 200 悬赏币）');
  }
}

async function runMysql() {
  const mysql = require('mysql2/promise');
  const conn = await mysql.createConnection({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    multipleStatements: true,
    charset: 'utf8mb4',
  });
  console.log('已连接 MySQL %s:%s', config.db.host, config.db.port);

  await conn.query(
    `CREATE DATABASE IF NOT EXISTS \`${config.db.database}\` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci`
  );
  await conn.query(`USE \`${config.db.database}\``);
  console.log('  ✔ 数据库 %s 就绪', config.db.database);

  const sql = fs.readFileSync(path.join(SQL_DIR, 'schema.mysql.sql'), 'utf8');
  await conn.query(sql);
  console.log('  ✔ 数据表创建完成');

  const exec = {
    async query(text, params = []) {
      const [rows] = await conn.query(text, params);
      return { rows: Array.isArray(rows) ? rows : [] };
    },
  };
  await seed(exec);
  await conn.end();
}

async function runSqlite() {
  const { DatabaseSync } = require('node:sqlite');
  fs.mkdirSync(path.dirname(config.db.sqliteFile), { recursive: true });
  const db = new DatabaseSync(config.db.sqliteFile);

  const sql = fs.readFileSync(path.join(SQL_DIR, 'schema.sqlite.sql'), 'utf8');
  db.exec(sql);
  console.log('  ✔ 数据表创建完成 -> %s', config.db.sqliteFile);

  const exec = {
    async query(text, params = []) {
      const stmt = db.prepare(text);
      if (/^\s*select/i.test(text)) {
        return { rows: params.length ? stmt.all(...params) : stmt.all() };
      }
      if (params.length) stmt.run(...params);
      else stmt.run();
      return { rows: [] };
    },
  };
  await seed(exec);
  db.close();
}

(async () => {
  console.log('===== 初始化数据库（驱动：%s） =====', config.db.driver);
  if (config.db.driver === 'sqlite') await runSqlite();
  else await runMysql();
  console.log('===== 初始化完成 =====');
})().catch((err) => {
  console.error('初始化失败：', err.message);
  process.exit(1);
});
