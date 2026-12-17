-- ============================================================
--  校园C2C互助跑腿与悬赏平台  数据库结构（SQLite，本机演示用）
--  执行方式：node scripts/init-db.js （DB_DRIVER=sqlite）
-- ============================================================

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  openid        TEXT    NOT NULL UNIQUE,
  nickname      TEXT    NOT NULL DEFAULT '',
  avatar        TEXT    NOT NULL DEFAULT '',
  student_no    TEXT    NOT NULL DEFAULT '',
  phone         TEXT    NOT NULL DEFAULT '',
  credit_score  INTEGER NOT NULL DEFAULT 100,
  coin_balance  REAL    NOT NULL DEFAULT 0,
  role          TEXT    NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin')),
  status        INTEGER NOT NULL DEFAULT 1,
  created_at    TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS categories (
  id    INTEGER PRIMARY KEY AUTOINCREMENT,
  name  TEXT NOT NULL,
  sort  INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS tasks (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  publisher_id  INTEGER NOT NULL REFERENCES users(id),
  accepter_id   INTEGER NULL REFERENCES users(id),
  category_id   INTEGER NOT NULL DEFAULT 1 REFERENCES categories(id),
  title         TEXT    NOT NULL,
  content       TEXT    NOT NULL,
  reward        REAL    NOT NULL,
  status        TEXT    NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending','accepted','completed','cancelled')),
  address       TEXT    NOT NULL DEFAULT '',
  contact       TEXT    NOT NULL DEFAULT '',
  deadline      TEXT    NULL,
  images        TEXT    NOT NULL DEFAULT '',
  accepted_at   TEXT    NULL,
  finished_at   TEXT    NULL,
  cancelled_at  TEXT    NULL,
  created_at    TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_task_status    ON tasks(status);
CREATE INDEX IF NOT EXISTS idx_task_publisher ON tasks(publisher_id);
CREATE INDEX IF NOT EXISTS idx_task_accepter  ON tasks(accepter_id);

CREATE TABLE IF NOT EXISTS reviews (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id       INTEGER NOT NULL REFERENCES tasks(id),
  from_user_id  INTEGER NOT NULL REFERENCES users(id),
  to_user_id    INTEGER NOT NULL REFERENCES users(id),
  rating        INTEGER NOT NULL,
  content       TEXT    NOT NULL DEFAULT '',
  created_at    TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (task_id, from_user_id)
);

CREATE TABLE IF NOT EXISTS appeals (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id     INTEGER NOT NULL REFERENCES tasks(id),
  user_id     INTEGER NOT NULL REFERENCES users(id),
  reason      TEXT    NOT NULL,
  status      TEXT    NOT NULL DEFAULT 'pending'
              CHECK (status IN ('pending','resolved','rejected')),
  result      TEXT    NOT NULL DEFAULT '',
  created_at  TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  handled_at  TEXT    NULL
);

CREATE TABLE IF NOT EXISTS reports (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id      INTEGER NOT NULL REFERENCES tasks(id),
  reporter_id  INTEGER NOT NULL REFERENCES users(id),
  reason       TEXT    NOT NULL,
  status       TEXT    NOT NULL DEFAULT 'pending'
               CHECK (status IN ('pending','handled')),
  created_at   TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  handled_at   TEXT    NULL
);

CREATE TABLE IF NOT EXISTS wallet_logs (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id       INTEGER NOT NULL REFERENCES users(id),
  task_id       INTEGER NULL,
  type          TEXT    NOT NULL
                CHECK (type IN ('freeze','refund','settle','income','penalty')),
  amount        REAL    NOT NULL,
  balance_after REAL    NOT NULL,
  remark        TEXT    NOT NULL DEFAULT '',
  created_at    TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_wallet_user ON wallet_logs(user_id);
