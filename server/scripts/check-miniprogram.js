/**
 * 小程序静态自检：
 *  1. 所有 .js 语法检查（node --check 等价）
 *  2. 所有 .json 可解析
 *  3. app.json 中登记的页面文件是否齐全
 *  4. WXML 标签是否配对
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..', '..', 'miniprogram');
let errors = 0;
let checked = 0;

function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const files = walk(ROOT);

/* ---------- 1. JS 语法 ---------- */
for (const f of files.filter((f) => f.endsWith('.js'))) {
  checked++;
  const code = fs.readFileSync(f, 'utf8');
  try {
    new vm.Script(code, { filename: f });
  } catch (e) {
    errors++;
    console.log(`✘ JS 语法错误：${path.relative(ROOT, f)} -> ${e.message}`);
  }
}

/* ---------- 2. JSON ---------- */
for (const f of files.filter((f) => f.endsWith('.json'))) {
  checked++;
  try {
    JSON.parse(fs.readFileSync(f, 'utf8'));
  } catch (e) {
    errors++;
    console.log(`✘ JSON 解析失败：${path.relative(ROOT, f)} -> ${e.message}`);
  }
}

/* ---------- 3. 页面文件完整性 ---------- */
const appJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'app.json'), 'utf8'));
for (const page of appJson.pages) {
  for (const ext of ['.js', '.wxml', '.wxss', '.json']) {
    const p = path.join(ROOT, page + ext);
    checked++;
    if (!fs.existsSync(p)) {
      errors++;
      console.log(`✘ 缺少页面文件：${page + ext}`);
    }
  }
}

/* ---------- 4. WXML 标签配对 ---------- */
const VOID = new Set(['input', 'image', 'import', 'include', 'wxs', 'icon', 'progress']);
const TAG_RE = /<\/?([a-zA-Z][\w-]*)([^>]*?)(\/?)>/g;

for (const f of files.filter((f) => f.endsWith('.wxml'))) {
  checked++;
  const src = fs.readFileSync(f, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const stack = [];
  let m;
  let bad = false;

  while ((m = TAG_RE.exec(src))) {
    const raw = m[0];
    const name = m[1];
    const selfClose = m[3] === '/';
    const isClose = raw.startsWith('</');

    if (VOID.has(name) || selfClose) continue;

    if (isClose) {
      const top = stack.pop();
      if (top !== name) {
        errors++;
        bad = true;
        console.log(
          `✘ WXML 标签不匹配：${path.relative(ROOT, f)} 期望 </${top}> 实际 </${name}>`
        );
        break;
      }
    } else {
      stack.push(name);
    }
  }

  if (!bad && stack.length > 0) {
    errors++;
    console.log(`✘ WXML 存在未闭合标签：${path.relative(ROOT, f)} -> ${stack.join(', ')}`);
  }
}

console.log('---------------------------------------------');
console.log(`共检查 ${checked} 项，发现 ${errors} 个问题`);
process.exit(errors === 0 ? 0 : 1);
