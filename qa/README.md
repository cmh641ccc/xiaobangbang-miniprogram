# 校帮帮 · API 接口测试材料

本目录是 `campus-helper` 后端 RESTful API 的测试作品，包含测试用例、测试报告、缺陷记录和可复现的自动化脚本。测试在独立的 SQLite 测试库上执行，不修改正式库。

## 文件

| 文件 | 说明 |
| --- | --- |
| `校帮帮_API接口测试用例与缺陷记录.xlsx` | 35 条接口测试用例、4 条缺陷记录、测试概览与环境说明 |
| `校帮帮_API接口测试报告.docx` / `.pdf` | 3 页测试报告：范围、环境、方法、执行结果、缺陷、结论与局限 |
| `extended-tests.js` | 扩展接口测试：资金/权限/边界共 12 项检查 |
| `probe-defects.js` | 缺陷探测脚本：复现 4 个问题 |
| `测试执行结果.txt` | 本轮实际执行输出 |
| `build_test_workbook.py` / `build_test_report.py` | 生成 Excel 与报告 DOCX 的脚本（便于复现/修改） |

核心冒烟脚本位于 `../server/scripts/smoke-test.js`。

## 测试结果

| 阶段 | 检查数 | 结果 |
| --- | --- | --- |
| 核心主流程冒烟 | 19 | 19 通过 |
| 扩展接口测试 | 12 | 12 通过 |
| 缺陷探测 | 4 | 4 个问题复现 |
| 合计 | 35 | 31 通过，4 失败，通过率 88.6% |

发现的问题：

| 编号 | 问题 | 严重程度 | 状态 |
| --- | --- | --- | --- |
| DEF-01 | 发布任务时分类不存在，接口返回 500 | 中 | 待修复 |
| DEF-02 | `deadline` 非法字符串仍创建成功 | 中 | 待修复 |
| DEF-03 | 任务大厅非法 `status` 参数返回全部状态任务 | 低 | 待修复 |
| DEF-04 | 已接单任务被管理员下架后，悬赏币未退款也未结算 | 高 | 待修复 |

## 复现

在 `campus-helper/server` 目录：

```powershell
$env:DB_DRIVER='sqlite'
$env:SQLITE_FILE='./data/qa_resume_test.db'
node scripts/init-db.js

$env:PORT='3100'
node app.js
```

另开终端，在 `campus-helper` 目录：

```powershell
# 核心冒烟（在 server 目录）
node server/scripts/smoke-test.js http://127.0.0.1:3100

# 扩展测试
node qa/extended-tests.js http://127.0.0.1:3100 server/data/qa_resume_test.db

# 缺陷探测
node qa/probe-defects.js http://127.0.0.1:3100
```

> 脚本仅针对本地测试库；不要在正式/生产数据库上运行 `probe-defects.js` 或 `extended-tests.js`。

## 测试方法说明

- 场景法：发布 → 接单 → 完成 → 评价 → 结算；取消、放弃、申诉、举报、后台处理。
- 等价类：标题长度、悬赏金额、评分、信用分、任务状态等有效/无效输入。
- 边界值：标题 3/81 字、悬赏 0/超余额、评分 6、信用 59。
- 错误推测：非法 JSON、无效 token、越权、不存在的任务/分类。
- 权限校验：未登录、普通用户、任务发布者/接单者/无关用户、管理员。

## 局限

本轮只覆盖 SQLite 与接口层，未做 MySQL 模式回归、并发/性能压测、浏览器兼容和 UI 自动化。并发重复接单、重复评价和跨进程资金竞争可作为下一轮测试点。
