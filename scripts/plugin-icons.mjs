#!/usr/bin/env node
/**
 * plugin-icons.mjs — 为 plugins/ 下每个插件生成 icon.svg（插件列表页的图标）。
 *
 * **视觉契约（对齐宿主官方插件）**：
 * 1. **透明底**——宿主给图标套的容器本身已经是「白底 + 0.5px 发丝边框 + 圆角」
 *    （PluginManagerPage.module.css 的 .cardIcon），图标再自带底色会叠成双层框。
 * 2. **多色**——参照官方 dsh-context（6 色：蓝框 + 粉/橙红/黄内容条），单个图标内部
 *    由多个彩色元素构成，而不是一个颜色涂满。这样在插件列表里才有辨识度和层次。
 * 3. **小尺寸可辨**——渲染位只有 30–48px：元素 ≤ 4 个、笔画宽 ≥ 56/1024、
 *    不用低于 16% 的透明度（缩下去会消失）、相邻色块必须是不同色相。
 *
 * **调色板**：以官方 6 色为底（E 档 = 官方色 + 青/绿扩展，更高饱和），保证与官方
 * 插件并排时是同族。改色只改 PALETTE 一处。
 *
 * 用法：
 *   node scripts/plugin-icons.mjs            # 写全部插件 icon.svg
 *   node scripts/plugin-icons.mjs --check    # 只校验：缺失 / 与生成结果不一致即 exit 1
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

/**
 * 多色调色板（E 档：官方 6 色 + 青 / 绿扩展）。官方 dsh-context 原色是
 * #4A5699 #C45FA0 #6277BA #E5594F #F0D043 #F39A2B，这里整体提饱和一档，
 * 使 30px 下仍能分辨，同时不偏离官方色相。
 */
const PALETTE = {
  indigo: '#5B6ABF',
  pink: '#E0679E',
  blue: '#4A90D9',
  red: '#E5534B',
  yellow: '#F2C53D',
  orange: '#F2913A',
  teal: '#3AAFA9',
  green: '#4CAF7D',
}

/**
 * 每个插件的造型。约束：元素 ≤ 4 个、笔画宽 ≥ 56、不用淡于 16% 的透明度。
 * 造型语言统一为「容器/外框 + 内部彩色内容块」，与官方 dsh-context 同族。
 */
const ICONS = {
  // 文件活动：画板外框 + 彩点 + 三条内容条（读 / 写 / 改）
  'dsh-file-activity': (c) =>
    '<rect x="176" y="196" width="672" height="632" rx="76" fill="none" stroke="' +
    c.blue +
    '" stroke-width="76"/>' +
    '<circle cx="308" cy="356" r="60" fill="' +
    c.orange +
    '"/>' +
    '<rect x="416" y="316" width="296" height="80" rx="40" fill="' +
    c.yellow +
    '"/>' +
    '<rect x="248" y="448" width="464" height="92" rx="46" fill="' +
    c.blue +
    '"/>' +
    '<rect x="248" y="608" width="352" height="92" rx="46" fill="' +
    c.red +
    '"/>',

  // 对话渲染：粉色画板 + 蓝色 M + 橙色下箭头
  'dsh-md-render': (c) =>
    '<rect x="176" y="196" width="672" height="632" rx="76" fill="none" stroke="' +
    c.pink +
    '" stroke-width="76"/>' +
    '<path d="M292 700V368h84l72 96 72-96h84v332h-84V512l-72 92-72-92v188z" fill="' +
    c.blue +
    '"/>' +
    '<path d="M688 560l92 92 92-92h-56V348h-72v212z" fill="' +
    c.orange +
    '"/>',

  // 上下文透镜：四段彩色圆弧构成占比环 + 中心点
  'dsh-my-context': (c) =>
    '<path d="M512 260a252 252 0 0 1 218 378" fill="none" stroke="' +
    c.blue +
    '" stroke-width="112" stroke-linecap="round"/>' +
    '<path d="M700 656a252 252 0 0 1-268 100" fill="none" stroke="' +
    c.red +
    '" stroke-width="112" stroke-linecap="round"/>' +
    '<path d="M400 748a252 252 0 0 1-140-236" fill="none" stroke="' +
    c.orange +
    '" stroke-width="112" stroke-linecap="round"/>' +
    '<path d="M260 480a252 252 0 0 1 96-172" fill="none" stroke="' +
    c.yellow +
    '" stroke-width="112" stroke-linecap="round"/>' +
    '<circle cx="512" cy="512" r="80" fill="' +
    c.pink +
    '"/>',

  // 插件守护：双层盾牌（靛→蓝）+ 黄色对勾
  'dsh-my-guardian': (c) =>
    '<path d="M512 208 792 316v214c0 154-110 254-280 300-170-46-280-146-280-300V316z" fill="' +
    c.indigo +
    '"/>' +
    '<path d="M512 300 700 372v160c0 104-74 172-188 206-114-34-188-102-188-206V372z" fill="' +
    c.blue +
    '"/>' +
    '<path d="M448 500l68 68 152-164" fill="none" stroke="' +
    c.yellow +
    '" stroke-width="84" stroke-linecap="round" stroke-linejoin="round"/>',

  // 记忆：粉书签 + 橙上部色块 + 黄圆点 + 蓝色横条
  'dsh-my-memory': (c) =>
    '<path d="M340 216h344a72 72 0 0 1 72 72v520L512 664 268 808V288a72 72 0 0 1 72-72z" fill="' +
    c.pink +
    '"/>' +
    '<path d="M340 216h344a72 72 0 0 1 72 72v248H268V288a72 72 0 0 1 72-72z" fill="' +
    c.orange +
    '"/>' +
    '<circle cx="512" cy="400" r="70" fill="' +
    c.yellow +
    '"/>' +
    '<rect x="392" y="596" width="240" height="60" rx="30" fill="' +
    c.blue +
    '"/>',

  // 通知提醒：红色铃身 + 橙色下半 + 黄铃心 + 粉铃舌
  'dsh-my-notify': (c) =>
    '<path d="M512 200a78 78 0 0 1 78 78v18c104 36 166 130 166 250v136l70 78H198l70-78V546c0-120 62-214 166-250v-18a78 78 0 0 1 78-78z" fill="' +
    c.red +
    '"/>' +
    '<path d="M276 700c0-140 44-256 118-330v18a78 78 0 0 0 78 78 78 78 0 0 0 78-78v-18c74 74 118 190 118 330z" fill="' +
    c.orange +
    '"/>' +
    '<circle cx="512" cy="470" r="62" fill="' +
    c.yellow +
    '"/>' +
    '<path d="M424 764h176a88 88 0 0 1-176 0z" fill="' +
    c.pink +
    '"/>',

  // 可观测性：四色柱状图（蓝 / 青 / 橙 / 黄），高度递增
  'dsh-my-observability': (c) =>
    '<rect x="176" y="196" width="672" height="632" rx="76" fill="' +
    c.blue +
    '" opacity=".1"/>' +
    '<rect x="244" y="556" width="112" height="200" rx="28" fill="' +
    c.blue +
    '"/>' +
    '<rect x="382" y="448" width="112" height="308" rx="28" fill="' +
    c.teal +
    '"/>' +
    '<rect x="520" y="356" width="112" height="400" rx="28" fill="' +
    c.orange +
    '"/>' +
    '<rect x="658" y="284" width="112" height="472" rx="28" fill="' +
    c.yellow +
    '"/>',

  // OpenCode 会话头：双层标签（靛→蓝）+ 黄色孔
  'dsh-my-opencode-session-header': (c) =>
    '<path d="M516 200h244a72 72 0 0 1 72 72v244L472 876a72 72 0 0 1-102 0L196 702a72 72 0 0 1 0-102z" fill="' +
    c.indigo +
    '"/>' +
    '<path d="M540 276h196a24 24 0 0 1 24 24v196L456 800a24 24 0 0 1-34 0L268 646a24 24 0 0 1 0-34z" fill="' +
    c.blue +
    '"/>' +
    '<circle cx="686" cy="338" r="62" fill="' +
    c.yellow +
    '"/>',

  // 远程控制：蓝手机 + 黄屏 + 橙底块 + 粉色外发波纹
  'dsh-my-remote': (c) =>
    '<rect x="288" y="216" width="312" height="592" rx="80" fill="' +
    c.blue +
    '"/>' +
    '<rect x="380" y="316" width="128" height="240" rx="30" fill="' +
    c.yellow +
    '"/>' +
    '<rect x="380" y="588" width="128" height="64" rx="32" fill="' +
    c.orange +
    '"/>' +
    '<path d="M688 396a184 184 0 0 1 0 232" fill="none" stroke="' +
    c.pink +
    '" stroke-width="68" stroke-linecap="round"/>' +
    '<path d="M788 320a316 316 0 0 1 0 384" fill="none" stroke="' +
    c.pink +
    '" stroke-width="68" stroke-linecap="round" opacity=".45"/>',

  // Skill 管理：黄色主星 + 橙色内星 + 粉色次星
  'dsh-my-skill-manager': (c) =>
    '<path d="M472 200c26 160 74 250 164 292-90 42-138 132-164 292-26-160-74-250-164-292 90-42 138-132 164-292z" fill="' +
    c.yellow +
    '"/>' +
    '<path d="M472 372c10 62 30 98 66 114-36 16-56 52-66 114-10-62-30-98-66-114 36-16 56-52 66-114z" fill="' +
    c.orange +
    '"/>' +
    '<path d="M756 528c16 100 46 156 100 182-54 26-84 82-100 182-16-100-46-156-100-182 54-26 84-82 100-182z" fill="' +
    c.pink +
    '"/>',

  // 状态栏：蓝色胶囊底 + 黄 / 橙 / 粉三段读数
  'dsh-my-status-bar': (c) =>
    '<rect x="140" y="396" width="744" height="232" rx="116" fill="' +
    c.blue +
    '"/>' +
    '<circle cx="300" cy="512" r="52" fill="' +
    c.yellow +
    '"/>' +
    '<rect x="408" y="466" width="200" height="92" rx="46" fill="' +
    c.orange +
    '"/>' +
    '<circle cx="720" cy="512" r="52" fill="' +
    c.pink +
    '"/>',

  // 共享工具包：蓝 / 橙 / 粉三块（必须是三个色相，同色相邻会糊成一块）
  'dsh-shared': (c) =>
    '<rect x="196" y="196" width="264" height="264" rx="64" fill="' +
    c.blue +
    '"/>' +
    '<rect x="564" y="196" width="264" height="264" rx="64" fill="' +
    c.orange +
    '"/>' +
    '<rect x="380" y="564" width="264" height="264" rx="64" fill="' +
    c.pink +
    '"/>',

  // 任务可靠性：蓝色闭环箭头 + 橙色箭头头部 + 绿色对勾
  'dsh-task-reliability': (c) =>
    '<path d="M512 268a244 244 0 1 1-232 328" fill="none" stroke="' +
    c.blue +
    '" stroke-width="96" stroke-linecap="round"/>' +
    '<path d="M262 292l18 300 284-102z" fill="' +
    c.orange +
    '"/>' +
    '<path d="M432 528l72 72 148-160" fill="none" stroke="' +
    c.green +
    '" stroke-width="80" stroke-linecap="round" stroke-linejoin="round"/>',
}

/** 单个插件的完整 SVG：透明底、只有符号。 */
function renderIcon(name) {
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">',
    '  ' + ICONS[name](PALETTE),
    '</svg>',
    '',
  ].join('\n')
}

const checkOnly = process.argv.includes('--check')
const problems = []
let written = 0

for (const name of Object.keys(ICONS)) {
  const file = join(root, 'plugins', name, 'icon.svg')
  const expected = renderIcon(name)
  if (checkOnly) {
    if (!existsSync(file)) problems.push(name + ': 缺 icon.svg（跑 node scripts/plugin-icons.mjs）')
    else if (readFileSync(file, 'utf8') !== expected)
      problems.push(name + ': icon.svg 与生成结果不一致（重跑 node scripts/plugin-icons.mjs）')
    continue
  }
  writeFileSync(file, expected)
  written += 1
}

// 反向检查：plugins/ 下出现未登记的插件时提醒（新插件会被静默漏掉图标）。
for (const entry of readdirSync(join(root, 'plugins'), { withFileTypes: true })) {
  if (entry.isDirectory() && ICONS[entry.name] === undefined) {
    problems.push(entry.name + ': 未登记图标（在 scripts/plugin-icons.mjs 的 ICONS 里补一条）')
  }
}

if (problems.length > 0) {
  console.error(problems.join('\n'))
  process.exit(1)
}
if (!checkOnly) console.log('已生成 ' + written + ' 个多色 icon.svg')
