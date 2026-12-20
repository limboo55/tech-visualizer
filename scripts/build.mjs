// scripts/build.mjs (Node 20+, 零外部依赖)
// 职责：校验 demos/ → 生成 manifest.json →（--dist 时）打包干净的 dist/
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DEMOS_DIR = path.join(ROOT, "demos");
const DIST_DIR = path.join(ROOT, "dist");
const SHOULD_DIST = process.argv.includes("--dist");

const REQUIRED_FIELDS = ["slug", "title", "category", "summary"];
const errors = [];
const warnings = [];
const manifest = [];
const seenSlugs = new Set();

if (!fs.existsSync(DEMOS_DIR)) {
  console.error(`❌ 找不到 demos/ 目录：${DEMOS_DIR}`);
  process.exit(1);
}

const files = fs
  .readdirSync(DEMOS_DIR)
  .filter((file) => file.endsWith(".html"))
  .sort();

for (const file of files) {
  const fullPath = path.join(DEMOS_DIR, file);
  const raw = fs.readFileSync(fullPath, "utf8");
  const expectedSlug = path.basename(file, ".html");

  // 1. 校验 META 必须位于文件头部且 JSON 合法
  const match = raw.match(/^\s*<!--\s*META\s*([\s\S]*?)\s*-->/);
  if (!match) {
    errors.push(`[${file}] 缺少位于文件顶部的 <!-- META { ... } -->`);
    continue;
  }

  let meta;
  try {
    meta = JSON.parse(match[1]);
  } catch (error) {
    errors.push(`[${file}] META JSON 解析失败: ${error.message}`);
    continue;
  }

  // 2. 校验必填字段与 slug 一致性
  for (const field of REQUIRED_FIELDS) {
    if (!meta[field] || typeof meta[field] !== "string") {
      errors.push(`[${file}] META 缺少合法字符串字段: ${field}`);
    }
  }

  if (meta.slug && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(meta.slug)) {
    errors.push(`[${file}] META.slug 只能包含小写字母、数字和连字符: "${meta.slug}"`);
  }

  if (meta.slug !== expectedSlug) {
    errors.push(`[${file}] META.slug ("${meta.slug}") 与文件名 ("${expectedSlug}") 不一致`);
  }

  if (seenSlugs.has(meta.slug)) {
    errors.push(`[${file}] 存在重复 slug: ${meta.slug}`);
  }
  seenSlugs.add(meta.slug);

  if (!meta.date) {
    warnings.push(`[${file}] 建议补充 META.date（YYYY-MM-DD），首页排序会用到`);
  } else if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.date)) {
    errors.push(`[${file}] META.date 必须是 YYYY-MM-DD 格式: "${meta.date}"`);
  }

  // 3. 静态规范检查（拦截外链资源 & 根路径写法）
  const hasExternal =
    /(?:src|href)=["']https?:\/\//i.test(raw) ||
    /(?:src|href)=["']\/\//i.test(raw) ||
    /url\(\s*["']?https?:\/\//i.test(raw) ||
    /@import\s+(?:url\()?\s*["']?https?:\/\//i.test(raw);

  if (hasExternal) {
    errors.push(`[${file}] 检测到外部 HTTP(S) 脚本/样式/图片依赖，违反零外部依赖约束`);
  }

  const hasAbsolutePath =
    /(?:href|src)=["']\/(?!\/)/i.test(raw) ||
    /fetch\(\s*["']\/(?!\/)/.test(raw) ||
    /url\(\s*["']?\/(?!\/)/i.test(raw);

  if (hasAbsolutePath) {
    errors.push(`[${file}] 检测到以 "/" 开头的绝对路径，会破坏 GitHub Pages 子路径部署`);
  }

  if (!raw.includes("renderStep")) {
    errors.push(`[${file}] 未检测到 renderStep 状态渲染函数`);
  }

  if (!/shared\/player\.js/.test(raw)) {
    warnings.push(`[${file}] 未引入 ../shared/player.js，播放器逻辑可能被重复实现`);
  }

  manifest.push({
    ...meta,
    path: `./demos/${file}`,
  });
}

if (errors.length > 0) {
  console.error(
    "❌ 校验失败，请修复以下问题：\n" +
      errors.map((error) => `  - ${error}`).join("\n")
  );
  process.exit(1);
}

if (warnings.length > 0) {
  console.warn(
    "⚠️  建议修复（不阻断构建）：\n" +
      warnings.map((warning) => `  - ${warning}`).join("\n")
  );
}

if (SHOULD_DIST && !fs.existsSync(path.join(ROOT, "index.html"))) {
  console.error("❌ --dist 模式需要根目录存在 index.html");
  process.exit(1);
}

// 确定性排序：按日期倒序，同日按 slug 升序（避免无意义的 git diff）
manifest.sort(
  (a, b) =>
    (b.date || "").localeCompare(a.date || "") || a.slug.localeCompare(b.slug)
);

fs.writeFileSync(
  path.join(ROOT, "manifest.json"),
  JSON.stringify(manifest, null, 2) + "\n"
);
console.log(`✅ 校验通过，已生成 manifest.json（共 ${manifest.length} 个演示）`);

// 仅发布干净产物到 dist/，绝不泄露 .claude/、scripts/ 等源码
if (SHOULD_DIST) {
  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.mkdirSync(DIST_DIR, { recursive: true });

  for (const item of ["index.html", "manifest.json", "shared", "demos"]) {
    const src = path.join(ROOT, item);
    if (fs.existsSync(src)) {
      fs.cpSync(src, path.join(DIST_DIR, item), { recursive: true });
    }
  }

  fs.writeFileSync(path.join(DIST_DIR, ".nojekyll"), "");
  console.log("📦 已打包静态站点至 dist/");
}
