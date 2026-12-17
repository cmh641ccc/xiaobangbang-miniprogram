/**
 * 数据库访问层
 * 对外统一暴露 query / withTransaction，屏蔽 MySQL 与 SQLite 的差异。
 * - DB_DRIVER=mysql  ：使用 mysql2 连接池（正式环境、答辩演示）
 * - DB_DRIVER=sqlite ：使用 Node 内置 node:sqlite（本机零安装快速预览）
 */
const fs = require('fs');
const path = require('path');
const config = require('./index');

const isSelect = (sql) => /^\s*(select|with)\b/i.test(sql);

let executor;
let closeFn = () => {};

/* ---------------- MySQL ---------------- */
function buildMysql() {
  const mysql = require('mysql2/promise');
  const pool = mysql.createPool({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    database: config.db.database,
    waitForConnections: true,
    connectionLimit: 10,
    charset: 'utf8mb4',
    dateStrings: true,
    supportBigNumbers: true,
  });

  const wrap = (conn) => ({
    async query(sql, params = []) {
      const [rows] = await conn.query(sql, params);
      if (Array.isArray(rows)) return { rows, insertId: 0, affectedRows: rows.length };
      return { rows: [], insertId: rows.insertId || 0, affectedRows: rows.affectedRows || 0 };
    },
  });

  executor = wrap(pool);

  let mutex = Promise.resolve();
  const serial = (fn) => {
    const run = mutex.then(fn, fn);
    mutex = run.catch(() => {});
    return run;
  };

  executor.withTransaction = (fn) =>
    serial(async () => {
      const conn = await pool.getConnection();
      const tx = wrap(conn);
      try {
        await conn.beginTransaction();
        const result = await fn(tx);
        await conn.commit();
        return result;
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
    });

  closeFn = () => pool.end();
}

/* ---------------- SQLite ---------------- */
function buildSqlite() {
  const { DatabaseSync } = require('node:sqlite');
  fs.mkdirSync(path.dirname(config.db.sqliteFile), { recursive: true });
  const db = new DatabaseSync(config.db.sqliteFile);
  db.exec('PRAGMA foreign_keys = ON');

  const wrap = (handle) => ({
    async query(sql, params = []) {
      const stmt = handle.prepare(sql);
      if (isSelect(sql)) {
        const rows = params.length ? stmt.all(...params) : stmt.all();
        return { rows, insertId: 0, affectedRows: rows.length };
      }
      const info = params.length ? stmt.run(...params) : stmt.run();
      return {
        rows: [],
        insertId: Number(info.lastInsertRowid || 0),
        affectedRows: Number(info.changes || 0),
      };
    },
  });

  executor = wrap(db);

  // SQLite 单连接，事务必须串行执行，避免嵌套 BEGIN
  let mutex = Promise.resolve();
  executor.withTransaction = (fn) => {
    const run = mutex.then(async () => {
      db.exec('BEGIN');
      try {
        const result = await fn(executor);
        db.exec('COMMIT');
        return result;
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    });
    mutex = run.catch(() => {});
    return run;
  };

  closeFn = () => db.close();
}

if (config.db.driver === 'sqlite') buildSqlite();
else buildMysql();

module.exports = {
  driver: config.db.driver,
  query: (sql, params) => executor.query(sql, params),
  withTransaction: (fn) => executor.withTransaction(fn),
  close: () => closeFn(),
};
