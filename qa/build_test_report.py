# -*- coding: utf-8 -*-
"""生成 API 接口测试报告 DOCX。"""
from pathlib import Path

from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

OUT = str(Path(__file__).resolve().parent / "校帮帮_API接口测试报告.docx")
BLUE = RGBColor(0x1F, 0x3A, 0x5F)
GRAY = RGBColor(0x59, 0x59, 0x59)
DARK = RGBColor(0x1F, 0x1F, 0x1F)


def set_font(run, name="宋体", size=10.5, bold=False, color=None, ascii_font="Times New Roman"):
    run.font.name = ascii_font
    run._element.get_or_add_rPr().rFonts.set(qn("w:eastAsia"), name)
    run.font.size = Pt(size)
    run.font.bold = bold
    if color is not None:
        run.font.color.rgb = color


def shade(cell, hex_color):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:fill"), hex_color)
    tcPr.append(shd)


def cell_text(cell, text, bold=False, size=9, align=WD_ALIGN_PARAGRAPH.LEFT, color=None):
    cell.text = ""
    p = cell.paragraphs[0]
    p.alignment = align
    p.paragraph_format.space_after = Pt(0)
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.line_spacing = 1.15
    run = p.add_run(text)
    set_font(run, size=size, bold=bold, color=color)


def set_row_cant_split(row):
    trPr = row._tr.get_or_add_trPr()
    trPr.append(OxmlElement("w:cantSplit"))


def set_repeat_table_header(row):
    trPr = row._tr.get_or_add_trPr()
    tblHeader = OxmlElement("w:tblHeader")
    tblHeader.set(qn("w:val"), "true")
    trPr.append(tblHeader)


def add_table(doc, headers, rows, widths=None, header_fill="D9E2F3"):
    table = doc.add_table(rows=1, cols=len(headers))
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = True
    for i, h in enumerate(headers):
        cell = table.rows[0].cells[i]
        shade(cell, header_fill)
        cell_text(cell, h, bold=True, size=9, align=WD_ALIGN_PARAGRAPH.CENTER, color=BLUE)
    set_repeat_table_header(table.rows[0])
    set_row_cant_split(table.rows[0])
    for row in rows:
        tr = table.add_row()
        set_row_cant_split(tr)
        cells = tr.cells
        for i, value in enumerate(row):
            cell_text(cells[i], str(value), size=9)
    if widths:
        for row in table.rows:
            for i, w in enumerate(widths):
                row.cells[i].width = Cm(w)
    return table


def add_heading(doc, text):
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.space_before = Pt(12)
    pf.space_after = Pt(4)
    pf.keep_with_next = True
    # bottom border
    pPr = p._p.get_or_add_pPr()
    pBdr = OxmlElement("w:pBdr")
    bottom = OxmlElement("w:bottom")
    bottom.set(qn("w:val"), "single")
    bottom.set(qn("w:sz"), "6")
    bottom.set(qn("w:space"), "2")
    bottom.set(qn("w:color"), "1F3A5F")
    pBdr.append(bottom)
    spacing = pPr.find(qn("w:spacing"))
    if spacing is not None:
        spacing.addprevious(pBdr)
    else:
        pPr.append(pBdr)
    run = p.add_run(text)
    set_font(run, name="微软雅黑", size=14, bold=True, color=BLUE, ascii_font="微软雅黑")
    return p


def add_body(doc, text, bold_prefix=None, space_after=4):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.line_spacing = 1.4
    if bold_prefix:
        r1 = p.add_run(bold_prefix)
        set_font(r1, size=10.5, bold=True)
    run = p.add_run(text)
    set_font(run, size=10.5)
    return p


def add_bullet(doc, text, bold_prefix=None):
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.left_indent = Pt(12)
    pf.first_line_indent = Pt(-12)
    pf.space_before = Pt(0)
    pf.space_after = Pt(3)
    pf.line_spacing = 1.35
    r0 = p.add_run("• ")
    set_font(r0, size=10.5)
    if bold_prefix:
        r1 = p.add_run(bold_prefix)
        set_font(r1, size=10.5, bold=True)
    run = p.add_run(text)
    set_font(run, size=10.5)
    return p


def add_code_block(doc, lines):
    table = doc.add_table(rows=1, cols=1)
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    cell = table.rows[0].cells[0]
    shade(cell, "F2F2F2")
    cell.text = ""
    for i, line in enumerate(lines):
        p = cell.paragraphs[0] if i == 0 else cell.add_paragraph()
        p.paragraph_format.space_before = Pt(0)
        p.paragraph_format.space_after = Pt(0)
        p.paragraph_format.line_spacing = 1.1
        run = p.add_run(line)
        set_font(run, name="等线", size=8.5, ascii_font="Consolas")
    doc.add_paragraph().paragraph_format.space_after = Pt(0)


doc = Document()
section = doc.sections[0]
section.page_height = Cm(29.7)
section.page_width = Cm(21.0)
section.left_margin = Cm(2.2)
section.right_margin = Cm(2.2)
section.top_margin = Cm(2.0)
section.bottom_margin = Cm(2.0)

style = doc.styles["Normal"]
style.font.name = "Times New Roman"
style.font.size = Pt(10.5)
style._element.rPr.rFonts.set(qn("w:eastAsia"), "宋体")

# Footer
footer = section.footer.paragraphs[0]
footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
fr = footer.add_run("校帮帮 API 接口测试报告  ·  程明浩  ·  2026-12-17")
set_font(fr, size=8, color=GRAY)

# Title
p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
p.paragraph_format.space_before = Pt(6)
p.paragraph_format.space_after = Pt(2)
r = p.add_run("校园 C2C 互助跑腿悬赏平台")
set_font(r, name="微软雅黑", size=20, bold=True, color=BLUE, ascii_font="微软雅黑")
p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
p.paragraph_format.space_after = Pt(10)
r = p.add_run("API 接口测试报告")
set_font(r, name="微软雅黑", size=18, bold=True, color=BLUE, ascii_font="微软雅黑")

p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
p.paragraph_format.space_after = Pt(4)
r = p.add_run("测试人：程明浩    版本：V1.0    测试日期：2026-12-17")
set_font(r, size=9.5, color=GRAY)

# 1. 测试概述
add_heading(doc, "1. 测试概述")
add_body(
    doc,
    "本项目为基于微信小程序的校园 C2C 互助跑腿与悬赏平台，前端负责页面渲染与交互，后端采用 Node.js + Express 提供 RESTful API，"
    "使用 JWT 鉴权，数据库支持 MySQL 与 SQLite。核心业务流程为：发布悬赏（冻结悬赏币）→ 接单 → 完成（结算）→ 评价，"
    "并包含取消、放弃、申诉、举报和管理后台等分支流程。",
)
add_body(
    doc,
    "本轮测试针对后端 RESTful API，在独立的 SQLite 测试库上执行，目标是验证主流程可用性、接口参数与权限校验、资金与任务状态一致性，"
    "并沉淀可复用的接口测试用例和缺陷记录。",
)

# 2. 测试范围
add_heading(doc, "2. 测试范围")
add_table(
    doc,
    ["模块", "测试内容"],
    [
        ("登录与权限", "体验账号登录、新用户注册、无效 token、未登录访问、普通用户访问管理后台"),
        ("任务", "发布、列表查询、详情、接单、确认完成、取消、放弃、重复接单、接自己的单"),
        ("资金", "发布冻结、完成结算、取消退款、放弃扣信用分、下架退款"),
        ("评价", "提交评价、重复评价、评分范围、非任务双方评价"),
        ("申诉与举报", "提交申诉、申诉列表、后台处理；提交举报、举报列表、后台标记处理"),
        ("管理后台", "数据概览、任务下架、申诉处理、举报处理"),
        ("异常与参数", "标题/悬赏/内容边界、非法 JSON、无效 token、不存在的任务、非法分类、非法时间、非法状态参数"),
    ],
    widths=[3.2, 13.2],
)

# 3. 环境与工具
add_heading(doc, "3. 测试环境与工具")
add_table(
    doc,
    ["项目", "说明"],
    [
        ("操作系统", "Windows"),
        ("运行时", "Node.js v24.21.0"),
        ("后端服务", "Express 4.x，本地端口 3100"),
        ("数据库", "SQLite（独立测试库 server/data/qa_resume_test.db，不修改正式库）"),
        ("测试工具", "Node.js fetch 脚本（自动化回归）、PowerShell、Postman（接口调试）、Git（版本管理）"),
        ("测试日期", "2026-12-17"),
    ],
    widths=[3.2, 13.2],
)

# 4. 测试策略与方法
add_heading(doc, "4. 测试策略与方法")
add_bullet(doc, "发布 → 接单 → 完成 → 评价 → 结算；取消、放弃、申诉、举报、后台处理。", bold_prefix="场景法：")
add_bullet(doc, "标题长度、悬赏金额、评分范围、信用分、任务状态等有效/无效输入。", bold_prefix="等价类：")
add_bullet(doc, "标题 3/81 字、悬赏 0/超余额、评分 6、信用 59 等边界值。", bold_prefix="边界值：")
add_bullet(doc, "非法 JSON、无效 token、越权操作、不存在的资源。", bold_prefix="错误推测：")
add_bullet(doc, "未登录、普通用户、任务发布者/接单者/无关用户、管理员等不同角色。", bold_prefix="权限校验：")
add_body(
    doc,
    "准入条件：服务启动、测试库初始化完成、测试账号可登录；退出条件：既定 35 条用例全部执行，缺陷均已记录并分级。",
)

# 5. 测试执行与结果
add_heading(doc, "5. 测试执行与结果")
add_body(doc, "测试用例与缺陷记录详见附件 Excel；以下为执行汇总。")
add_table(
    doc,
    ["指标", "结果", "指标", "结果"],
    [
        ("用例总数", "35 条", "通过", "31 条"),
        ("失败", "4 条", "通过率", "88.6%"),
        ("发现缺陷", "4 个", "核心冒烟", "19/19 通过"),
    ],
    widths=[3.6, 4.6, 3.6, 4.6],
)
add_body(doc, "分阶段执行情况：", space_after=2)
add_table(
    doc,
    ["阶段", "用例范围", "执行结果"],
    [
        ("核心主流程冒烟", "登录/发布/接单/完成/评价/结算/权限等 19 项断言", "19 项通过，0 项失败"),
        ("扩展接口测试", "取消退款、放弃扣分、申诉、举报、低信用分、参数边界等 12 项", "12 项通过，0 项失败"),
        ("缺陷探测", "非法分类、非法时间、非法状态参数、已接单任务下架", "4 项复现问题，记录 4 个缺陷"),
    ],
    widths=[3.6, 9.6, 3.2],
)
add_body(doc, "自动化回归命令（本地测试库）：", space_after=2)
add_code_block(
    doc,
    [
        "# 1. 冒烟：核心链路 19 项断言",
        "node scripts/smoke-test.js http://127.0.0.1:3100",
        "",
        "# 2. 扩展：资金、权限、参数边界",
        "node qa/extended-tests.js http://127.0.0.1:3100 server/data/qa_resume_test.db",
        "",
        "# 3. 缺陷探测：复现 4 个问题",
        "node qa/probe-defects.js http://127.0.0.1:3100",
    ],
)

# 6. 缺陷汇总
add_heading(doc, "6. 缺陷汇总")
add_table(
    doc,
    ["编号", "标题", "严重程度", "状态", "影响"],
    [
        ("DEF-01", "发布任务时分类不存在，接口返回 500", "中", "待修复", "参数错误未被友好处理，前端只能看到通用 500"),
        ("DEF-02", "deadline 非法字符串仍创建成功", "中", "待修复", "任务时间数据不可信，影响排序/截止判断"),
        ("DEF-03", "任务大厅 status 非法时返回全部状态任务", "低", "待修复", "接口筛选行为与预期不一致"),
        ("DEF-04", "已接单任务被下架后悬赏币挂起", "高", "待修复", "发布者余额被扣、接单者未收到，资金不一致"),
    ],
    widths=[1.5, 6.4, 1.8, 1.6, 5.0],
)
add_body(
    doc,
    "DEF-04 复现：用户 A 发布 reward=5 的任务，余额 100→95；用户 B 接单；管理员调用下架接口。"
    "实际任务状态变为 cancelled，A 余额仍为 95，B 余额仍为 100，5 个悬赏币既未退回也未结算。"
    "该问题影响资金一致性，建议优先修复：限制仅待接单任务可直接下架，已接单任务走申诉流程；"
    "或明确已接单任务的资金处理规则并补充对应流水。",
    bold_prefix="重点缺陷：",
)

# 7. 结论与建议
add_heading(doc, "7. 测试结论与建议")
add_body(
    doc,
    "核心主流程稳定：登录、发布、接单、完成、评价、结算和主要权限控制在 19 项冒烟断言中全部通过；"
    "取消/放弃/申诉/举报等扩展流程和参数边界测试也通过。共发现 4 个缺陷，其中 3 个为参数校验与接口行为问题，"
    "1 个为资金处理问题，需优先处理。",
)
add_bullet(doc, "优先修复 DEF-04（资金挂起），其次处理 DEF-01/DEF-02 的参数校验，统一异常响应。", bold_prefix="修复建议：")
add_bullet(doc, "补充并发接单、并发发布、重复评价、MySQL 模式回归；增加接口鉴权与敏感操作审计。", bold_prefix="补充测试：")
add_bullet(doc, "本轮仅覆盖 SQLite 与接口层，未做性能压测、浏览器兼容和 UI 自动化，结论需结合后续测试完善。", bold_prefix="测试局限：")

# 8. 附件
add_heading(doc, "8. 附件与复现材料")
add_table(
    doc,
    ["文件", "说明"],
    [
        ("qa/校帮帮_API接口测试用例与缺陷记录.xlsx", "35 条测试用例、4 条缺陷记录、测试概览与环境说明"),
        ("server/scripts/smoke-test.js", "核心流程冒烟脚本（19 项断言）"),
        ("qa/extended-tests.js", "扩展接口测试脚本（12 项检查）"),
        ("qa/probe-defects.js", "缺陷探测脚本（复现 DEF-01~DEF-04）"),
        ("qa/测试执行结果.txt", "本轮实际执行输出"),
        ("qa/校帮帮_API接口测试报告.pdf", "本报告 PDF 版"),
    ],
    widths=[7.8, 8.6],
)

doc.save(OUT)
print("saved", OUT)
