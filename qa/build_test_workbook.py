# -*- coding: utf-8 -*-
"""生成接口测试用例与缺陷记录工作簿。"""
from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

OUT = str(Path(__file__).resolve().parent / "校帮帮_API接口测试用例与缺陷记录.xlsx")

DARK = "1F3A5F"
LIGHT = "D9E2F3"
GREEN = "C6EFCE"
RED = "FFC7CE"
ORANGE = "FFE699"
GRAY = "F2F2F2"

thin = Side(style="thin", color="BFBFBF")
BORDER = Border(left=thin, right=thin, top=thin, bottom=thin)
FONT = "微软雅黑"

CENTER = Alignment(horizontal="center", vertical="center", wrap_text=True)
LEFT = Alignment(horizontal="left", vertical="center", wrap_text=True)


def title_row(ws, text, ncols, row=1, size=14):
    ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=ncols)
    c = ws.cell(row=row, column=1, value=text)
    c.font = Font(name=FONT, size=size, bold=True, color="FFFFFF")
    c.fill = PatternFill("solid", fgColor=DARK)
    c.alignment = CENTER
    ws.row_dimensions[row].height = 32


def header_row(ws, headers, row=2):
    for i, h in enumerate(headers, 1):
        c = ws.cell(row=row, column=i, value=h)
        c.font = Font(name=FONT, size=10, bold=True, color=DARK)
        c.fill = PatternFill("solid", fgColor=LIGHT)
        c.alignment = CENTER
        c.border = BORDER
    ws.row_dimensions[row].height = 30


def style_data(ws, first_row, last_row, ncols, center_cols=()):
    for r in range(first_row, last_row + 1):
        for c in range(1, ncols + 1):
            cell = ws.cell(row=r, column=c)
            cell.font = Font(name=FONT, size=9.5)
            cell.border = BORDER
            cell.alignment = CENTER if c in center_cols else LEFT
        ws.row_dimensions[r].height = 38


wb = Workbook()

# ---------------- 测试概览 ----------------
ws = wb.active
ws.title = "测试概览"
ws.sheet_view.showGridLines = False
widths = {"A": 16, "B": 34, "C": 20, "D": 22, "E": 18, "F": 18}
for col, w in widths.items():
    ws.column_dimensions[col].width = w

title_row(ws, "校园 C2C 互助跑腿悬赏平台 · API 接口测试概览", 6, row=1)
rows = [
    ("项目名称", "校帮帮 —— 校园 C2C 互助跑腿悬赏小程序", "被测版本", "本地源码（Node.js + Express + SQLite）"),
    ("测试类型", "接口测试 / 功能测试 / 异常与权限测试 / 数据一致性", "测试日期", "2026-12-17"),
    ("测试环境", "Node.js 24.21.0、Express 4、SQLite、端口 3100", "测试工具", "Node.js 脚本、Postman、Git"),
    ("测试方式", "独立测试库，自动化脚本回归", "测试人", "程明浩"),
]
r = 2
for a, b, c, d in rows:
    ws.cell(row=r, column=1, value=a).font = Font(name=FONT, size=10, bold=True)
    ws.cell(row=r, column=1).fill = PatternFill("solid", fgColor=GRAY)
    ws.merge_cells(start_row=r, start_column=2, end_row=r, end_column=3)
    ws.cell(row=r, column=2, value=b).alignment = LEFT
    ws.cell(row=r, column=4, value=c).font = Font(name=FONT, size=10, bold=True)
    ws.cell(row=r, column=4).fill = PatternFill("solid", fgColor=GRAY)
    ws.merge_cells(start_row=r, start_column=5, end_row=r, end_column=6)
    ws.cell(row=r, column=5, value=d).alignment = LEFT
    for col in range(1, 7):
        ws.cell(row=r, column=col).border = BORDER
        if col in (2, 5):
            ws.cell(row=r, column=col).font = Font(name=FONT, size=10)
    ws.row_dimensions[r].height = 28
    r += 1

r += 1
ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=6)
c = ws.cell(row=r, column=1, value="执行统计")
c.font = Font(name=FONT, size=11, bold=True, color=DARK)
c.fill = PatternFill("solid", fgColor=LIGHT)
c.alignment = LEFT
r += 1
stats = [
    ("用例总数", "35 条", "通过", "31 条"),
    ("失败", "4 条", "通过率", "88.6%"),
    ("发现缺陷", "4 个", "核心主流程", "19/19 通过"),
]
for a, b, c2, d in stats:
    ws.cell(row=r, column=1, value=a).font = Font(name=FONT, size=10, bold=True)
    ws.cell(row=r, column=1).fill = PatternFill("solid", fgColor=GRAY)
    ws.merge_cells(start_row=r, start_column=2, end_row=r, end_column=3)
    ws.cell(row=r, column=2, value=b).font = Font(name=FONT, size=10)
    ws.cell(row=r, column=4, value=c2).font = Font(name=FONT, size=10, bold=True)
    ws.cell(row=r, column=4).fill = PatternFill("solid", fgColor=GRAY)
    ws.merge_cells(start_row=r, start_column=5, end_row=r, end_column=6)
    ws.cell(row=r, column=5, value=d).font = Font(name=FONT, size=10)
    for col in range(1, 7):
        ws.cell(row=r, column=col).border = BORDER
        ws.cell(row=r, column=col).alignment = LEFT
    ws.row_dimensions[r].height = 24
    r += 1

r += 1
ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=6)
c = ws.cell(row=r, column=1, value="测试方法")
c.font = Font(name=FONT, size=11, bold=True, color=DARK)
c.fill = PatternFill("solid", fgColor=LIGHT)
c.alignment = LEFT
r += 1
ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=6)
c = ws.cell(
    row=r,
    column=1,
    value="场景法（发布→接单→完成→评价→结算；取消/放弃/申诉/举报）、等价类（标题、悬赏、评分、信用分）、"
    "边界值（标题 3/81 字、悬赏 0/超余额、评分 6、信用 59）、错误推测（非法 JSON、无效 token、越权）、权限校验。",
)
c.alignment = LEFT
c.border = BORDER
c.font = Font(name=FONT, size=10)
ws.row_dimensions[r].height = 58
r += 2

ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=6)
c = ws.cell(row=r, column=1, value="测试结论")
c.font = Font(name=FONT, size=11, bold=True, color=DARK)
c.fill = PatternFill("solid", fgColor=LIGHT)
c.alignment = LEFT
r += 1
ws.merge_cells(start_row=r, start_column=1, end_row=r + 2, end_column=6)
c = ws.cell(
    row=r,
    column=1,
    value="核心主流程 19 项冒烟断言全部通过，扩展的 12 项资金/权限/边界用例通过；发现 4 个边界与资金处理问题，"
    "其中“已接单任务被管理员下架后悬赏币挂起”影响资金一致性，建议优先修复。详细用例见“测试用例”，"
    "问题复现与建议见“缺陷记录”。",
)
c.alignment = LEFT
c.border = BORDER
c.font = Font(name=FONT, size=10)
ws.row_dimensions[r].height = 26
for i in range(1, 3):
    ws.row_dimensions[r + i].height = 26

# ---------------- 测试用例 ----------------
ws2 = wb.create_sheet("测试用例")
ws2.sheet_view.showGridLines = False
headers = ["编号", "模块", "测试点", "前置条件", "请求方法 / 路径", "测试数据 / 步骤", "预期结果", "实际结果", "结论", "缺陷编号"]
title_row(ws2, "校帮帮 API 接口测试用例（35 条）", len(headers), row=1)
header_row(ws2, headers, row=2)

cases = [
    ("TC-01", "系统", "健康检查", "服务已启动", "GET /api/health", "无", "200，data.status=up", "200，status=up", "通过", "—"),
    ("TC-02", "登录", "体验账号登录", "已初始化测试库", "POST /api/auth/dev-login", '{"account":"student"}', "200，返回 token", "200，返回 token", "通过", "—"),
    ("TC-03", "登录", "新用户注册登录", "使用唯一 code", "POST /api/auth/login", "code=唯一值，nickname=测试用户", "200，返回 token", "200，返回 token", "通过", "—"),
    ("TC-04", "任务", "获取任务分类", "已登录", "GET /api/tasks/categories", "携带 token", "200，分类数≥1", "200，返回 6 个分类", "通过", "—"),
    ("TC-05", "任务", "发布正常任务", "账户余额 200", "POST /api/tasks", "title/content/reward=20/categoryId=1", "200，返回任务 id", "200，id 有效", "通过", "—"),
    ("TC-06", "资金", "发布后冻结悬赏币", "已发布 reward=20 的任务", "GET /api/users/me", "携带发布者 token", "余额减少 20", "200→180", "通过", "—"),
    ("TC-07", "任务", "任务大厅可查到新任务", "任务状态 pending", "GET /api/tasks?status=pending", "携带接单者 token", "列表包含该任务", "列表包含该任务", "通过", "—"),
    ("TC-08", "任务", "不能接自己发布的任务", "任务待接单", "POST /api/tasks/{id}/accept", "发布者 token", "400", "400", "通过", "—"),
    ("TC-09", "任务", "正常接单", "任务待接单", "POST /api/tasks/{id}/accept", "另一用户 token", "200", "200", "通过", "—"),
    ("TC-10", "任务", "重复接单被拦截", "任务已被接单", "POST /api/tasks/{id}/accept", "同一接单者 token", "409", "409", "通过", "—"),
    ("TC-11", "权限", "非发布者不能确认完成", "任务已接单", "POST /api/tasks/{id}/complete", "接单者 token", "403", "403", "通过", "—"),
    ("TC-12", "任务", "发布者确认完成", "任务已接单", "POST /api/tasks/{id}/complete", "发布者 token", "200", "200", "通过", "—"),
    ("TC-13", "资金", "接单者收到悬赏", "任务已完成", "GET /api/users/me/wallet", "接单者 token", "余额 120，含 settle 流水 20", "余额 120，settle=20", "通过", "—"),
    ("TC-14", "评价", "提交评价", "任务已完成", "POST /api/tasks/{id}/review", "发布者 token，rating=5", "200", "200", "通过", "—"),
    ("TC-15", "评价", "重复评价被拦截", "发布者已评价", "POST /api/tasks/{id}/review", "发布者 token，rating=5", "409", "409", "通过", "—"),
    ("TC-16", "任务", "任务详情含评价与状态", "任务已完成且已有评价", "GET /api/tasks/{id}", "接单者 token", "status=completed，reviews 长度 1", "status=completed，reviews=1", "通过", "—"),
    ("TC-17", "后台", "管理员查看数据概览", "admin 已登录", "GET /api/admin/stats", "admin token", "200，completedTotal≥1", "200，completedTotal≥1", "通过", "—"),
    ("TC-18", "权限", "普通用户访问后台被拒", "普通用户已登录", "GET /api/admin/stats", "普通用户 token", "403", "403", "通过", "—"),
    ("TC-19", "权限", "未登录访问被拒", "不携带 token", "GET /api/tasks", "无", "401", "401", "通过", "—"),
    ("TC-20", "资金", "取消待接单任务退款", "任务待接单", "POST /api/tasks/{id}/cancel", "发布者 token", "200，余额退回，status=cancelled", "200，余额 100，status=cancelled", "通过", "—"),
    ("TC-21", "资金/信用", "接单者放弃任务", "任务已接单", "POST /api/tasks/{id}/abandon", "接单者 token", "200，任务回 pending，信用 97", "200，status=pending，信用 97", "通过", "—"),
    ("TC-22", "后台", "管理员下架待接单任务退款", "任务待接单", "POST /api/admin/tasks/{id}/takedown", "admin token", "200，余额退回，status=cancelled", "200，余额 100，status=cancelled", "通过", "—"),
    ("TC-23", "申诉", "提交申诉并由管理员处理", "任务已接单", "POST /api/appeals + POST /api/admin/appeals/{id}/handle", "接单者申诉，admin 支持和处理", "200，申诉状态 resolved", "200，status=resolved", "通过", "—"),
    ("TC-24", "举报", "提交举报并由管理员处理", "任务存在，未被举报过", "POST /api/reports + POST /api/admin/reports/{id}/handle", "举报人提交，admin 标记处理", "200，举报状态 handled", "200，status=handled", "通过", "—"),
    ("TC-25", "权限/信用", "信用分低于 60 不能接单", "接单者信用分设为 59", "POST /api/tasks/{id}/accept", "接单者 token", "403", "403", "通过", "—"),
    ("TC-26", "权限", "非发布者不能完成/取消", "任务待接单", "POST /api/tasks/{id}/complete 与 /cancel", "无关用户 token", "均为 403", "均为 403", "通过", "—"),
    ("TC-27", "权限", "无效 token 被拒绝", "使用伪造 token", "GET /api/tasks", "Authorization=Bearer not-a-real-token", "401", "401", "通过", "—"),
    ("TC-28", "参数", "发布参数边界校验", "已登录", "POST /api/tasks", "标题 3 字；悬赏 0；悬赏 200；内容为空；标题 81 字", "均为 400", "均为 400", "通过", "—"),
    ("TC-29", "异常", "非法 JSON 请求体", "无", "POST /api/auth/login", '{bad json', "400", "400", "通过", "—"),
    ("TC-30", "异常", "接单不存在的任务", "无效任务 ID", "POST /api/tasks/99999999/accept", "任意用户 token", "404", "404", "通过", "—"),
    ("TC-31", "评价", "评分范围与参与人校验", "任务已完成", "POST /api/tasks/{id}/review", "rating=6；无关用户 rating=5", "400；403", "400；403", "通过", "—"),
    ("TC-32", "参数", "发布不存在的分类", "已登录", "POST /api/tasks", "categoryId=9999", "400，提示分类不存在", "500，服务器内部错误", "失败", "DEF-01"),
    ("TC-33", "参数", "发布非法截止时间", "已登录", "POST /api/tasks", 'deadline="not-a-date"', "400，提示时间格式错误", "200，任务创建成功", "失败", "DEF-02"),
    ("TC-34", "参数", "任务大厅非法 status 查询", "已登录且库中存在多状态任务", "GET /api/tasks?status=invalid_status", "无", "400；或只返回待接单任务", "200，返回 pending/completed/accepted/cancelled 多种状态", "失败", "DEF-03"),
    ("TC-35", "资金", "已接单任务被管理员下架", "任务已接单", "POST /api/admin/tasks/{id}/takedown", "admin token", "拒绝下架（建议走申诉），或正确处理冻结资金", "200，任务 cancelled；发布者 100→95，接单者 100→100", "失败", "DEF-04"),
]

for row in cases:
    ws2.append(row)
style_data(ws2, 3, 2 + len(cases), len(headers), center_cols=(1, 9, 10))
for r in range(3, 3 + len(cases)):
    ws2.row_dimensions[r].height = 52
for r in range(3, 3 + len(cases)):
    result = ws2.cell(row=r, column=9).value
    fill = PatternFill("solid", fgColor=GREEN if result == "通过" else RED)
    ws2.cell(row=r, column=9).fill = fill
    ws2.cell(row=r, column=9).font = Font(name=FONT, size=9.5, bold=True)
    if result == "失败":
        ws2.cell(row=r, column=10).fill = PatternFill("solid", fgColor=RED)

for i, w in enumerate([9, 12, 22, 18, 30, 32, 32, 32, 8, 10], 1):
    ws2.column_dimensions[get_column_letter(i)].width = w
ws2.freeze_panes = "A3"
ws2.auto_filter.ref = f"A2:J{2 + len(cases)}"
ws2.page_setup.orientation = "landscape"
ws2.page_setup.fitToWidth = 1
ws2.sheet_properties.pageSetUpPr.fitToPage = True
ws2.print_title_rows = "1:2"

# ---------------- 缺陷记录 ----------------
ws3 = wb.create_sheet("缺陷记录")
ws3.sheet_view.showGridLines = False
headers3 = ["缺陷编号", "标题", "模块", "严重程度", "复现步骤", "预期结果", "实际结果", "原因分析", "修复建议", "状态"]
title_row(ws3, "缺陷记录（4 个，均待修复）", len(headers3), row=1)
header_row(ws3, headers3, row=2)

defects = [
    (
        "DEF-01",
        "发布任务时 categoryId 不存在，接口返回 500",
        "任务发布 / taskService.publish",
        "中",
        "1. 登录获取 token；2. POST /api/tasks，categoryId=9999，其余字段正常；3. 观察响应",
        "400，提示任务分类不存在",
        "500，{\"code\":500,\"message\":\"服务器内部错误，请稍后重试\"}",
        "publish 未先校验分类是否存在，INSERT 触发外键约束，全局错误处理未映射该异常",
        "发布前查询 categories 校验 categoryId，并将外键异常映射为 400",
        "待修复",
    ),
    (
        "DEF-02",
        "deadline 传入非法字符串仍创建成功",
        "任务发布 / normalizeDate",
        "中",
        "1. 登录；2. POST /api/tasks，deadline=\"not-a-date\"；3. 查看新任务详情",
        "400，提示时间格式错误",
        "200，任务创建成功，deadline 保存为 not-a-date",
        "normalizeDate 只做 T/Z 替换，没有格式与日期有效性校验",
        "用正则校验 YYYY-MM-DD HH:mm(:ss)，再用 Date 校验有效性；建议同时校验是否早于当前时间",
        "待修复",
    ),
    (
        "DEF-03",
        "任务大厅 status 参数非法时忽略过滤，返回全部状态任务",
        "任务大厅 / GET /api/tasks",
        "低",
        "1. 保证库中同时存在 pending 和 completed 任务；2. GET /api/tasks?status=invalid_status",
        "400；或按默认值只返回 pending",
        "200，返回结果同时包含 pending、completed、accepted、cancelled 等多种状态",
        "status 不在白名单时直接不拼接 WHERE 条件，导致无状态过滤",
        "对非法 status 返回 400；或只接受白名单并默认 pending",
        "待修复",
    ),
    (
        "DEF-04",
        "已接单任务被管理员下架后，悬赏币未退款也未结算",
        "管理后台 / 下架 / 资金处理",
        "高",
        "1. 用户 A 发布 reward=5 的任务，余额 100→95；2. 用户 B 接单；3. 管理员调用 takedown；4. 查看 A/B 余额与任务状态",
        "拒绝下架（已接单走申诉），或按业务规则退款/结算，资金不得挂起",
        "200，任务 status=cancelled；A 余额仍为 95（5 币冻结未退），B 余额仍为 100",
        "下架逻辑只对 pending 任务退款；accepted 任务直接改成 cancelled，未处理已冻结资金",
        "限制仅 pending 可下架；或为 accepted 任务定义退款/结算规则并写入 wallet_logs，补充回归用例",
        "待修复",
    ),
]
for d in defects:
    ws3.append(d)
style_data(ws3, 3, 2 + len(defects), len(headers3), center_cols=(1, 4, 10))
for r in range(3, 3 + len(defects)):
    sev = ws3.cell(row=r, column=4).value
    color = {"高": RED, "中": ORANGE, "低": GREEN}.get(sev, GRAY)
    ws3.cell(row=r, column=4).fill = PatternFill("solid", fgColor=color)
    ws3.cell(row=r, column=4).font = Font(name=FONT, size=9.5, bold=True)
    ws3.cell(row=r, column=1).font = Font(name=FONT, size=9.5, bold=True)

for i, w in enumerate([10, 32, 24, 10, 40, 28, 36, 36, 40, 10], 1):
    ws3.column_dimensions[get_column_letter(i)].width = w
for r in range(3, 3 + len(defects)):
    ws3.row_dimensions[r].height = 100
ws3.freeze_panes = "A3"
ws3.auto_filter.ref = f"A2:J{2 + len(defects)}"
ws3.page_setup.orientation = "landscape"
ws3.page_setup.fitToWidth = 1
ws3.sheet_properties.pageSetUpPr.fitToPage = True

# ---------------- 环境与执行 ----------------
ws4 = wb.create_sheet("环境与执行")
ws4.sheet_view.showGridLines = False
ws4.column_dimensions["A"].width = 10
ws4.column_dimensions["B"].width = 100
title_row(ws4, "测试环境、命令与执行结果", 2, row=1)
ws4.append(["序号", "内容"])
header_row(ws4, ["序号", "内容"], row=2)
env_rows = [
    ("1", "测试库：campus-helper/server/data/qa_resume_test.db；独立于正式库，不影响 MySQL 数据。"),
    ("2", "初始化：在 campus-helper/server 目录执行 $env:DB_DRIVER='sqlite'; $env:SQLITE_FILE='./data/qa_resume_test.db'; node scripts/init-db.js"),
    ("3", "启动：在 campus-helper/server 目录执行 $env:PORT='3100'; $env:DB_DRIVER='sqlite'; $env:SQLITE_FILE='./data/qa_resume_test.db'; node app.js"),
    ("4", "冒烟测试：node scripts/smoke-test.js http://127.0.0.1:3100 → 通过 19 项，失败 0 项。"),
    ("5", "扩展测试：在 campus-helper 目录执行 node qa/extended-tests.js http://127.0.0.1:3100 server/data/qa_resume_test.db → 通过 12 项，失败 0 项。"),
    ("6", "缺陷探测：在 campus-helper 目录执行 node qa/probe-defects.js http://127.0.0.1:3100 → 复现 DEF-01~DEF-04 四个问题。"),
    ("7", "说明：本轮只验证 SQLite 模式；MySQL 模式、并发与性能未在本轮范围。"),
]
for row in env_rows:
    ws4.append(row)
style_data(ws4, 3, 2 + len(env_rows), 2, center_cols=(1,))
ws4.freeze_panes = "A3"
ws4.page_setup.orientation = "landscape"
ws4.page_setup.fitToWidth = 1
ws4.sheet_properties.pageSetUpPr.fitToPage = True

wb.save(OUT)
print("saved", OUT)
print("cases", len(cases), "defects", len(defects))
