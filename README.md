# 基于微信小程序的校园 C2C 互助跑腿与悬赏平台

> 毕业设计（论文）配套源码 · 新乡职业技术学院 信息工程系 · 24 移动互联一班 · 程明浩

一套面向高校封闭场景的轻量级 C2C 互助服务平台。学生在小程序里**发布悬赏任务**（代取快递、代买跑腿、打印复印等），
其他同学**接单赚取悬赏币**。平台通过**悬赏币预冻结**保障接单者酬劳、通过**双向信用积分**约束违约行为、
通过**申诉仲裁 + 后台管理**维护交易秩序，解决微信群、表白墙发悬赏"没人担保、放鸽子、赖账"的问题。

> 本项目包含三个可展示部分：
> - `miniprogram/`：微信小程序（毕业设计主项目）
> - `web/`：原生 HTML/CSS/JS 的 Web 端任务大厅（前端练习/作品）
> - `qa/`：接口测试用例、测试报告、缺陷记录与自动化脚本

---

## 一、技术栈（与开题报告一致）

| 层次 | 技术选型 |
|---|---|
| 前端 | 微信小程序原生开发（WXML / WXSS / JavaScript） |
| 后端 | Node.js + Express，RESTful API |
| 数据库 | MySQL 8.0（答辩/正式部署），本地演示可切换 SQLite |
| 鉴权 | 微信 `code2Session` 换 openid + JWT 令牌 |
| 其他 | Postman（接口测试）、微信开发者工具（页面联调） |

前后端完全分离：小程序只负责渲染与交互，全部业务规则、状态流转和资金结算都在后端接口中实现。

---

## 二、目录结构

```
campus-helper/
├── server/                        # 后端服务
│   ├── app.js                     # 服务入口
│   ├── config/
│   │   ├── index.js               # 读取 .env 配置
│   │   └── db.js                  # 数据库访问层（MySQL / SQLite 双驱动）
│   ├── middleware/auth.js         # JWT 鉴权、管理员校验
│   ├── services/taskService.js    # 悬赏任务核心业务（冻结/结算/取消）
│   ├── routes/
│   │   ├── auth.js                # 登录
│   │   ├── users.js               # 个人中心、钱包、评价
│   │   ├── tasks.js               # 任务发布/接单/完成/评价
│   │   ├── appeals.js             # 申诉
│   │   ├── reports.js             # 举报
│   │   └── admin.js               # 管理后台
│   ├── sql/
│   │   ├── schema.mysql.sql       # MySQL 建表脚本
│   │   └── schema.sqlite.sql      # SQLite 建表脚本
│   ├── scripts/
│   │   ├── init-db.js             # 一键建库建表 + 基础数据
│   │   ├── smoke-test.js          # 接口全流程冒烟测试
│   │   └── check-miniprogram.js   # 小程序静态自检
│   └── .env.example               # 环境变量模板
│
├── miniprogram/                   # 微信小程序
│   ├── app.js / app.json / app.wxss
│   ├── config.js                  # 后端接口地址（改这里）
│   ├── project.config.json
│   ├── utils/
│   │   ├── request.js             # 统一请求封装、401 自动跳登录
│   │   ├── auth.js                # 登录、登录态校验
│   │   └── util.js                # 时间格式化、状态文案
│   └── pages/
│       ├── login/                 # 登录（微信登录 / 体验账号）
│       ├── index/                 # 任务大厅（分类、搜索、下拉刷新、上拉加载）
│       ├── publish/               # 发布悬赏
│       ├── detail/                # 任务详情（接单/完成/评价/申诉/举报）
│       ├── orders/                # 我的任务（我发布的 / 我接的单）
│       ├── mine/                  # 个人中心（信用分、评价、申诉记录）
│       ├── wallet/                # 悬赏币收支明细
│       └── admin/                 # 管理后台（任务、申诉、举报）
│
├── web/                           # Web 端任务大厅（原生 HTML/CSS/JS）
│   ├── index.html
│   ├── css/style.css
│   ├── js/store.js / app.js
│   └── screenshots/               # 桌面/移动端/弹窗截图
│
└── qa/                            # 接口测试材料
    ├── 校帮帮_API接口测试用例与缺陷记录.xlsx
    ├── 校帮帮_API接口测试报告.docx / .pdf
    ├── extended-tests.js          # 扩展接口测试
    ├── probe-defects.js           # 缺陷探测
    └── 测试执行结果.txt
```

---

## 三、功能模块

### 1. 用户身份认证
- `wx.login` 获取 code，后端调用微信 `auth.code2Session` 换取 `openid`
- 首次登录自动注册并赠送 100 悬赏币
- 签发 JWT 令牌，每次请求携带 `Authorization: Bearer <token>`
- 区分普通学生（`user`）与管理员（`admin`）

### 2. 悬赏跑腿核心
- **发布**：填写标题、分类、悬赏金额、描述、地址、联系方式、截止时间
- **冻结**：发布时在数据库事务中扣减余额，悬赏币进入平台托管
- **接单**：条件更新 `WHERE status='pending'`，并发下只有一人能抢到
- **完成**：发布者确认后，悬赏币从托管结算给接单者
- **取消**：仅待接单状态可取消，冻结的悬赏币原路退回

### 3. 信用与评价
- 任务完成后双方**双向互评**（1–5 星），同一任务每人只能评价一次
- 信用分规则：5 星 +2、4 星 +1、3 星 0、2 星 −2、1 星 −4，区间 0–150
- 接单者放弃任务扣 3 分；**信用分低于 60 不能接单**

### 4. 申诉与后台管理
- 任务双方可对已接单任务发起申诉，写明理由
- 管理员查看全量任务、下架违规内容（未接单的下架自动退款）
- 处理用户举报，标记处理状态
- 数据概览：用户数、任务数、已完成数、已结算悬赏币、待处理申诉/举报

---

## 四、数据库设计

| 表名 | 说明 | 关键字段 |
|---|---|---|
| `users` | 用户 | openid、nickname、credit_score、coin_balance、role |
| `categories` | 任务分类 | name、sort |
| `tasks` | 悬赏任务 | publisher_id、accepter_id、reward、status、deadline |
| `reviews` | 双向评价 | task_id、from_user_id、to_user_id、rating |
| `appeals` | 申诉 | task_id、user_id、reason、status、result |
| `reports` | 举报 | task_id、reporter_id、reason |
| `wallet_logs` | 悬赏币流水 | user_id、task_id、type、amount、balance_after |

**实体关系**：一个用户可发布多条任务（1:N）、可接多条任务（1:N）；
一条任务对应多条评价（1:N）、多条申诉（1:N）、多条举报（1:N）；
一个用户对应多条钱包流水（1:N）。完整 ER 图可参考 `server/sql/schema.mysql.sql` 中的外键约束。

`tasks.status` 状态流转：

```
        ┌─────────── 取消（退回悬赏币）───────────┐
        │                                        ↓
   待接单 pending ──接单──> 已接单 accepted ──确认完成──> 已完成 completed
                              │
                              └── 放弃（回到待接单，接单者信用 -3）
```

---

## 五、快速开始

### 1. 启动后端（MySQL 方式，答辩使用）

```bash
cd server
cp .env.example .env          # Windows: copy .env.example .env
# 编辑 .env，把 DB_USER / DB_PASSWORD 改成自己的 MySQL 账号
npm install
npm run init:db               # 自动建库 campus_helper、建表、写基础数据
npm start
```

看到 `服务已启动：http://127.0.0.1:3000` 即成功。

### 2. 启动后端（SQLite 方式，不想装 MySQL 时使用）

```bash
cd server
npm install
set DB_DRIVER=sqlite         # PowerShell: $env:DB_DRIVER='sqlite'
npm run init:db
npm start
```

### 3. 打开小程序

1. 用微信开发者工具「导入项目」，目录选择 `miniprogram/`
   - AppID 可选择「测试号」或填入自己的小程序 AppID
2. 右上角「详情 → 本地设置」勾选 **不校验合法域名、web-view（业务域名）、TLS 版本以及 HTTPS 证书**
3. 若后端不是 `http://127.0.0.1:3000`，修改 `miniprogram/config.js` 中的 `baseUrl`
4. 编译运行，进入登录页

### 4. 登录方式

| 方式 | 说明 |
|---|---|
| 微信一键登录 | 需在 `.env` 填 `WX_APPID` 与 `WX_SECRET`；未填时自动降级为开发模式，用本机设备号代替 openid（同一台电脑登录状态稳定） |
| 体验学生账号 | 直接登录预置的 `demo_student`（余额 200） |
| 体验管理员 | 直接登录预置的 `admin`，可进入管理后台 |

---

## 六、接口清单

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/api/auth/login` | 微信登录 |
| POST | `/api/auth/dev-login` | 体验账号登录 |
| GET | `/api/users/me` | 当前用户资料 + 统计 |
| PUT | `/api/users/me` | 修改资料 |
| GET | `/api/users/me/wallet` | 悬赏币余额与流水 |
| GET | `/api/users/:id/reviews` | 某用户收到的评价 |
| GET | `/api/tasks/categories` | 任务分类 |
| GET | `/api/tasks?status=&categoryId=&keyword=&page=&pageSize=` | 任务大厅 |
| GET | `/api/tasks/mine?type=published\|accepted` | 我的任务 |
| GET | `/api/tasks/:id` | 任务详情 |
| POST | `/api/tasks` | 发布任务（冻结悬赏币） |
| POST | `/api/tasks/:id/accept` | 接单 |
| POST | `/api/tasks/:id/complete` | 确认完成（结算） |
| POST | `/api/tasks/:id/cancel` | 取消任务（退款） |
| POST | `/api/tasks/:id/abandon` | 放弃任务（扣信用分） |
| POST | `/api/tasks/:id/review` | 提交评价 |
| POST | `/api/appeals` | 发起申诉 |
| GET | `/api/appeals/mine` | 我的申诉 |
| POST | `/api/reports` | 举报任务 |
| GET | `/api/admin/stats` | 后台数据概览 |
| GET | `/api/admin/tasks` | 任务管理 |
| POST | `/api/admin/tasks/:id/takedown` | 下架任务 |
| GET | `/api/admin/appeals` | 申诉列表 |
| POST | `/api/admin/appeals/:id/handle` | 处理申诉 |
| GET | `/api/admin/reports` | 举报列表 |
| POST | `/api/admin/reports/:id/handle` | 处理举报 |
| GET | `/api/admin/users` | 用户列表 |

统一响应格式：

```json
{ "code": 0, "message": "ok", "data": {} }
```

---

## 七、测试

```bash
cd server

# 接口全流程冒烟测试（需先启动服务，默认 http://127.0.0.1:3100）
node scripts/smoke-test.js http://127.0.0.1:3100

# 小程序静态自检：JS 语法、JSON 格式、页面文件完整性、WXML 标签配对
node scripts/check-miniprogram.js
```

冒烟测试覆盖 19 个断言：登录 → 发布 → 余额冻结 → 大厅列表 → 拦截接自己的单 →
接单 → 拦截重复接单 → 拦截越权确认 → 确认完成 → 接单者收款 → 评价 → 拦截重复评价 →
任务详情 → 管理员统计 → 拦截普通用户访问后台 → 拦截未登录。

---

## 八、答辩演示建议流程

1. 用「体验学生账号」登录，展示任务大厅、分类筛选、搜索
2. 发布一条悬赏，指出余额被冻结（钱包明细出现"冻结悬赏"）
3. 退出，换第二个学生账号登录，在任务大厅接单
4. 切回发布者，确认完成 → 接单者钱包出现"+20 完成悬赏"
5. 双方互评，展示信用分变化与"我收到的评价"
6. 演示一次申诉：接单者放弃任务 → 信用分 −3；或发起申诉 → 管理员后台处理
7. 用「体验管理员」登录，展示数据概览、下架违规任务、处理举报

---

## 九、注意事项

- `.env` 不要提交到代码仓库（已在 `.gitignore` 中忽略）
- 生产环境请把 `JWT_SECRET` 改成足够长的随机字符串
- 小程序正式发布需要在微信公众平台配置 `request 合法域名`，并使用 HTTPS
- 本项目为教学用途，悬赏币为虚拟货币，不涉及真实支付

---

## 十、Web 端任务大厅（前端作品）

`web/` 是一个用原生 HTML / CSS / JavaScript 实现的任务大厅，和本仓库共用同一套“悬赏任务 / 悬赏币 / 信用分”业务概念，但数据使用 `localStorage` 模拟，适合作为前端练习与作品展示。

- 功能：搜索、分类/状态筛选、「只看我的」、分页、发布表单校验、接单/完成/取消/放弃、钱包流水、响应式布局
- 技术：HTML5、CSS3（Grid/Flex/媒体查询）、ES Modules、localStorage、无框架依赖
- 截图：`web/screenshots/`（桌面端、发布弹窗、详情弹窗、钱包、移动端）
- 部署：`.github/workflows/deploy-web.yml` 可在 GitHub Pages 自动发布 `web/`
- 详细说明：[web/README.md](web/README.md)

## 十一、接口测试材料（QA 作品）

`qa/` 保存了基于本仓库后端的接口测试材料，可用于展示测试用例设计、缺陷记录和自动化回归能力。

- 测试用例与缺陷记录：`qa/校帮帮_API接口测试用例与缺陷记录.xlsx`（35 条用例、4 条缺陷）
- 测试报告：`qa/校帮帮_API接口测试报告.docx` / `.pdf`
- 自动化脚本：`server/scripts/smoke-test.js`、`qa/extended-tests.js`、`qa/probe-defects.js`
- 执行结果：`qa/测试执行结果.txt`
- 详细说明：[qa/README.md](qa/README.md)
- 说明：测试在独立 SQLite 测试库执行，未改动 MySQL 正式库；本轮覆盖接口层，不含并发、性能和 UI 自动化。
