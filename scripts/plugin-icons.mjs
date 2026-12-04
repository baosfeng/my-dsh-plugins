#!/usr/bin/env node
/**
 * plugin-icons.mjs — 为 plugins/ 下每个插件生成 icon.svg（插件列表页要显示图标与介绍）。
 *
 * **为什么用脚本而不是手画 12 个文件**：图标是同一套视觉语言（圆角底 + 白色符号），
 * 手画会漂移；改色 / 改符号只改这里一处，重跑即全部同步。
 *
 * **尺寸契约**：宿主读 package.json 的 icon（SVG / PNG / JPEG / WebP，≤256 KiB）转成
 * data URL，渲染位只有 30–40px。所以符号必须在小尺寸下可辨：满幅圆角底 + 单色粗笔画，
 * 笔画宽 ≥ 56px（≈ 2.2px @40px），细节一律省掉。
 *
 * 用法：
 *   node scripts/plugin-icons.mjs            # 写全部插件 icon.svg
 *   node scripts/plugin-icons.mjs --check    # 只校验：缺失 / 与生成结果不一致即 exit 1
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

/** 每个插件的底色与符号；符号一律画在 1024 画布中央的 224…800 安全区内。 */
const ICONS = {
  'dsh-file-activity': {
    color: '#3B82F6',
    // 三条文档行 + 右侧活动点：读 / 写 / 改 的「活动」语义。
    symbol: [
      '<rect x="216" y="248" width="360" height="76" rx="38" fill="#fff"/>',
      '<rect x="216" y="416" width="480" height="76" rx="38" fill="#fff"/>',
      '<rect x="216" y="584" width="280" height="76" rx="38" fill="#fff"/>',
      '<circle cx="720" cy="620" r="116" fill="#fff" opacity=".28"/>',
      '<circle cx="720" cy="620" r="62" fill="#fff"/>',
    ].join('\n      '),
  },
  'dsh-md-render': {
    color: '#8B5CF6',
    // Markdown 的 M 加下箭头。
    symbol: [
      '<path d="M196 716V308h100l104 140 104-140h100v408h-100V508l-104 136-104-136v208z" fill="#fff"/>',
      '<path d="M724 552l108 108 108-108h-64V296h-88v256z" fill="#fff" opacity=".92"/>',
    ].join('\n      '),
  },
  'dsh-my-context': {
    color: '#06B6D4',
    // 同心环 + 断口：上下文构成占比。
    symbol: [
      '<circle cx="512" cy="512" r="236" fill="none" stroke="#fff" stroke-width="92" opacity=".38"/>',
      '<path d="M512 276a236 236 0 0 1 204 354" fill="none" stroke="#fff" stroke-width="92" stroke-linecap="round"/>',
      '<circle cx="512" cy="512" r="64" fill="#fff"/>',
    ].join('\n      '),
  },
  'dsh-my-guardian': {
    color: '#10B981',
    // 盾牌：装载治理与守护。
    symbol: [
      '<path d="M512 208 784 312v212c0 152-108 250-272 300-164-50-272-148-272-300V312z" fill="#fff"/>',
      '<path d="M512 336 640 386v138c0 92-56 156-128 188-72-32-128-96-128-188V386z" fill="#10B981" opacity=".55"/>',
    ].join('\n      '),
  },
  'dsh-my-memory': {
    color: '#F59E0B',
    // 书签：长期留存。
    symbol: [
      '<path d="M344 216h336a72 72 0 0 1 72 72v520L512 660 272 808V288a72 72 0 0 1 72-72z" fill="#fff"/>',
      '<circle cx="512" cy="464" r="76" fill="#F59E0B" opacity=".5"/>',
    ].join('\n      '),
  },
  'dsh-my-notify': {
    color: '#EF4444',
    // 铃铛：提醒。
    symbol: [
      '<path d="M512 200a76 76 0 0 1 76 76v20c100 34 160 126 160 244v140l68 76H208l68-76V540c0-118 60-210 160-244v-20a76 76 0 0 1 76-76z" fill="#fff"/>',
      '<path d="M428 756h168a84 84 0 0 1-168 0z" fill="#fff"/>',
    ].join('\n      '),
  },
  'dsh-my-observability': {
    color: '#6366F1',
    // 上升折线 + 数据点：审计与看门狗。
    symbol: [
      '<path d="M216 760l160-180 132 104 184-240 112 96v220z" fill="#fff" opacity=".35"/>',
      '<path d="M216 760l160-180 132 104 184-240 112 96" fill="none" stroke="#fff" stroke-width="84" stroke-linejoin="round" stroke-linecap="round"/>',
      '<circle cx="764" cy="300" r="76" fill="#fff"/>',
    ].join('\n      '),
  },
  'dsh-my-opencode-session-header': {
    color: '#64748B',
    // 标签：贴到请求上的会话标识。
    symbol: [
      '<path d="M520 200h236a68 68 0 0 1 68 68v236L476 824a68 68 0 0 1-96 0L200 644a68 68 0 0 1 0-96z" fill="#fff"/>',
      '<circle cx="700" cy="324" r="66" fill="#64748B" opacity=".55"/>',
    ].join('\n      '),
  },
  'dsh-my-remote': {
    color: '#0EA5E9',
    // 手机 + 外发波纹：远程控制。
    symbol: [
      '<rect x="300" y="232" width="320" height="560" rx="76" fill="#fff"/>',
      '<rect x="392" y="312" width="136" height="246" rx="30" fill="#0EA5E9" opacity=".28"/>',
      '<path d="M688 396a184 184 0 0 1 0 232" fill="none" stroke="#fff" stroke-width="66" stroke-linecap="round" opacity=".6"/>',
      '<path d="M784 328a300 300 0 0 1 0 368" fill="none" stroke="#fff" stroke-width="66" stroke-linecap="round" opacity=".32"/>',
    ].join('\n      '),
  },
  'dsh-my-skill-manager': {
    color: '#EAB308',
    // 主星 + 次星：可复用的技能目录。
    symbol: [
      '<path d="M488 200c26 156 72 244 160 284-88 40-134 128-160 284-26-156-72-244-160-284 88-40 134-128 160-284z" fill="#fff"/>',
      '<path d="M760 528c16 96 44 150 96 174-52 24-80 78-96 174-16-96-44-150-96-174 52-24 80-78 96-174z" fill="#fff" opacity=".6"/>',
    ].join('\n      '),
  },
  'dsh-shared': {
    color: '#94A3B8',
    // 三个互锁方块：多插件共用的实现。
    symbol: [
      '<rect x="208" y="208" width="256" height="256" rx="60" fill="#fff"/>',
      '<rect x="560" y="208" width="256" height="256" rx="60" fill="#fff" opacity=".55"/>',
      '<rect x="384" y="560" width="256" height="256" rx="60" fill="#fff"/>',
    ].join('\n      '),
  },
  'dsh-task-reliability': {
    color: '#14B8A6',
    // 闭环箭头 + 勾：失败重试直到完成。
    symbol: [
      '<path d="M512 272a240 240 0 1 1-228 316" fill="none" stroke="#fff" stroke-width="88" stroke-linecap="round"/>',
      '<path d="M272 296l16 292 276-100z" fill="#fff"/>',
      '<path d="M436 528l68 68 136-148" fill="none" stroke="#fff" stroke-width="76" stroke-linecap="round" stroke-linejoin="round"/>',
    ].join('\n      '),
  },
}

/** 单个插件的完整 SVG：宿主容器是方形的，圆角由底色矩形自带。 */
function renderIcon(spec) {
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">',
    '  <rect width="1024" height="1024" rx="232" fill="' + spec.color + '"/>',
    '  <g>',
    '      ' + spec.symbol,
    '  </g>',
    '</svg>',
    '',
  ].join('\n')
}

const checkOnly = process.argv.includes('--check')
const problems = []
let written = 0

for (const [name, spec] of Object.entries(ICONS)) {
  const file = join(root, 'plugins', name, 'icon.svg')
  const expected = renderIcon(spec)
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
if (!checkOnly) console.log('已生成 ' + written + ' 个 icon.svg')
