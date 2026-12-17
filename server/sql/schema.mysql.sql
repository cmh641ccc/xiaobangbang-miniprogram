-- ============================================================
--  校园C2C互助跑腿与悬赏平台  数据库结构（MySQL 8.0）
--  执行方式：node scripts/init-db.js   或   mysql -u root -p < schema.mysql.sql
-- ============================================================

CREATE TABLE IF NOT EXISTS users (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '用户ID',
  openid        VARCHAR(64)  NOT NULL COMMENT '微信openid',
  nickname      VARCHAR(50)  NOT NULL DEFAULT '' COMMENT '昵称',
  avatar        VARCHAR(255) NOT NULL DEFAULT '' COMMENT '头像地址',
  student_no    VARCHAR(30)  NOT NULL DEFAULT '' COMMENT '学号',
  phone         VARCHAR(20)  NOT NULL DEFAULT '' COMMENT '联系方式',
  credit_score  INT          NOT NULL DEFAULT 100 COMMENT '信用积分，默认100',
  coin_balance  DECIMAL(10,2) NOT NULL DEFAULT 0.00 COMMENT '悬赏币可用余额',
  role          ENUM('user','admin') NOT NULL DEFAULT 'user' COMMENT '角色',
  status        TINYINT      NOT NULL DEFAULT 1 COMMENT '1正常 0禁用',
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_openid (openid),
  KEY idx_credit (credit_score)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户表';

CREATE TABLE IF NOT EXISTS categories (
  id    INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name  VARCHAR(30) NOT NULL COMMENT '分类名称',
  sort  INT NOT NULL DEFAULT 0 COMMENT '排序号，越小越靠前',
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='任务分类表';

CREATE TABLE IF NOT EXISTS tasks (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '任务ID',
  publisher_id  INT UNSIGNED NOT NULL COMMENT '发布者ID',
  accepter_id   INT UNSIGNED NULL COMMENT '接单者ID',
  category_id   INT UNSIGNED NOT NULL DEFAULT 1 COMMENT '分类ID',
  title         VARCHAR(80)  NOT NULL COMMENT '任务标题',
  content       TEXT         NOT NULL COMMENT '任务描述',
  reward        DECIMAL(10,2) NOT NULL COMMENT '悬赏金额（悬赏币）',
  status        ENUM('pending','accepted','completed','cancelled') NOT NULL DEFAULT 'pending' COMMENT '任务状态',
  address       VARCHAR(120) NOT NULL DEFAULT '' COMMENT '取送地址',
  contact       VARCHAR(50)  NOT NULL DEFAULT '' COMMENT '联系方式',
  deadline      DATETIME     NULL COMMENT '截止时间',
  images        VARCHAR(500) NOT NULL DEFAULT '' COMMENT '图片地址，逗号分隔',
  accepted_at   DATETIME     NULL,
  finished_at   DATETIME     NULL,
  cancelled_at  DATETIME     NULL,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_status (status),
  KEY idx_publisher (publisher_id),
  KEY idx_accepter (accepter_id),
  KEY idx_category (category_id),
  CONSTRAINT fk_task_publisher FOREIGN KEY (publisher_id) REFERENCES users (id),
  CONSTRAINT fk_task_accepter  FOREIGN KEY (accepter_id)  REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='悬赏任务表';

CREATE TABLE IF NOT EXISTS reviews (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  task_id       INT UNSIGNED NOT NULL COMMENT '任务ID',
  from_user_id  INT UNSIGNED NOT NULL COMMENT '评价人',
  to_user_id    INT UNSIGNED NOT NULL COMMENT '被评价人',
  rating        TINYINT NOT NULL COMMENT '1-5星',
  content       VARCHAR(300) NOT NULL DEFAULT '' COMMENT '评价内容',
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_task_from (task_id, from_user_id),
  KEY idx_to_user (to_user_id),
  CONSTRAINT fk_review_task FOREIGN KEY (task_id) REFERENCES tasks (id),
  CONSTRAINT fk_review_from FOREIGN KEY (from_user_id) REFERENCES users (id),
  CONSTRAINT fk_review_to   FOREIGN KEY (to_user_id)   REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='双向评价表';

CREATE TABLE IF NOT EXISTS appeals (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  task_id     INT UNSIGNED NOT NULL COMMENT '任务ID',
  user_id     INT UNSIGNED NOT NULL COMMENT '申诉人',
  reason      VARCHAR(500) NOT NULL COMMENT '申诉理由',
  status      ENUM('pending','resolved','rejected') NOT NULL DEFAULT 'pending' COMMENT '处理状态',
  result      VARCHAR(500) NOT NULL DEFAULT '' COMMENT '处理结果',
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  handled_at  DATETIME NULL,
  PRIMARY KEY (id),
  KEY idx_status (status),
  CONSTRAINT fk_appeal_task FOREIGN KEY (task_id) REFERENCES tasks (id),
  CONSTRAINT fk_appeal_user FOREIGN KEY (user_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='申诉表';

CREATE TABLE IF NOT EXISTS reports (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  task_id      INT UNSIGNED NOT NULL COMMENT '被举报任务',
  reporter_id  INT UNSIGNED NOT NULL COMMENT '举报人',
  reason       VARCHAR(300) NOT NULL COMMENT '举报理由',
  status       ENUM('pending','handled') NOT NULL DEFAULT 'pending',
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  handled_at   DATETIME NULL,
  PRIMARY KEY (id),
  KEY idx_status (status),
  CONSTRAINT fk_report_task FOREIGN KEY (task_id) REFERENCES tasks (id),
  CONSTRAINT fk_report_user FOREIGN KEY (reporter_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='举报表';

CREATE TABLE IF NOT EXISTS wallet_logs (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id       INT UNSIGNED NOT NULL COMMENT '用户ID',
  task_id       INT UNSIGNED NULL COMMENT '关联任务',
  type          ENUM('freeze','refund','settle','income','penalty') NOT NULL COMMENT '流水类型',
  amount        DECIMAL(10,2) NOT NULL COMMENT '变动金额，正为收入负为支出',
  balance_after DECIMAL(10,2) NOT NULL COMMENT '变动后余额',
  remark        VARCHAR(120) NOT NULL DEFAULT '',
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_user (user_id),
  CONSTRAINT fk_wallet_user FOREIGN KEY (user_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='悬赏币流水表';
