import { compressContentForWrite } from './compress.js';
import { createIndexStore } from './index-store.js';
import { createAgentMemoryStore } from './store.js';
import { DEFAULT_ARCHIVE_MS, entryLinesOf } from './paths.js';
import { cwdOf } from './scope-guard.js';
import { projectLabelFromCwd } from './inject-source.js';
/**
 * 输出契约（宿主 tools.register 强制要求 output { schema, render }）。
 *
 * 成功只有一个词 `ok`：保存不产生任何需要 agent 知道的信息，回显只烧 token。
 */
const TEXT_OUTPUT = Object.freeze({
    schema: { type: 'string' },
    render: (_args, value) => [{ type: 'text', text: String(value) }],
});
/** 可写的目标文件：两个全局层 + 两个项目层。 */
const TARGETS = [
    { key: 'user', file: 'user.md', global: true },
    { key: 'feedback', file: 'feedback.md', global: true },
    { key: 'decisions', file: 'decisions.md', global: false },
    { key: 'pitfalls', file: 'pitfalls.md', global: false },
];
/** 从 projects/<id>/<file> 里取出项目 id；不是项目文件返回空串。 */
function projectIdFromName(name) {
    const parts = name.split('/');
    return parts.length === 3 && parts[0] === 'projects' ? (parts[1] ?? '') : '';
}
/** 目标 → 绝对记忆名（项目层需要会话 cwd 解析出项目 id）。 */
async function resolveTarget(deps, key, exec) {
    const target = TARGETS.find((item) => item.key === key) ?? TARGETS[2];
    if (target.global)
        return { name: target.file, global: true };
    const prefix = await deps.resolveProjectPrefix(cwdOf(exec));
    return { name: prefix + target.file, global: false };
}
/** 把一条写入落到正文里：有 replace 就替换那条，否则追加。 */
function mergeEntry(lines, text, replace) {
    if (replace === '')
        return [...lines, text];
    const index = lines.findIndex((line) => line === replace);
    if (index === -1)
        return [...lines, text];
    const next = lines.slice();
    next[index] = text;
    return next;
}
/** 条目行还原成正文（纯列表，不加标题：正文本就是 markdown 列表）。 */
function bodyOf(lines) {
    return lines.map((line) => '- ' + line).join('\n') + '\n';
}
/** 写入纪律（进工具描述，不进常驻注入）。 */
const SAVE_DESCRIPTION = [
    '追加一条跨会话记忆（新会话开始时自动进入上下文，无需再读）。',
    '',
    '写入纪律：一条一件事、一句话（≤200 字）；只写下次会话仍成立的结论或偏好；',
    '能从代码 / CLI / 日志里现场读到的不写；不写日期与会过期的数值；密钥口令永不写。',
    '纠正已有条目时把原文放进 replace，不要另起一条。',
].join('\n');
/** 归一化并校验入参；非法时返回可操作原因（字符串）。 */
function readParams(params) {
    const text = typeof params.text === 'string' ? params.text.trim().replace(/\s*\n\s*/g, ' ') : '';
    if (text === '')
        return '写入被拒绝：text 不能为空';
    const replace = typeof params.replace === 'string' ? params.replace.trim() : '';
    const key = (typeof params.target === 'string' ? params.target : 'decisions');
    return { text, replace, key };
}
/** 拼出要落盘的正文：读现有条目 → 追加或替换 → 可选的压缩。 */
async function contentOf(deps, name, { text, replace }, exec) {
    const current = (await deps.store.readForPanel(name)) ?? '';
    const lines = mergeEntry(entryLinesOf(current), text, replace);
    return compressContentForWrite(bodyOf(lines), deps.compress === undefined ? undefined : (entries) => deps.compress(entries, exec), deps.compressMinChars);
}
/** 项目层写入后顺手记下项目可读名（目录标题 / 面板展示用）。 */
function rememberLabelOf(deps, name, exec) {
    const id = projectIdFromName(name);
    const label = projectLabelFromCwd(cwdOf(exec));
    if (id !== '' && label !== '')
        deps.rememberProject?.(id, label);
}
/** agent_memory_save：追加一条，或用 replace 替换一条。 */
function saveTool(deps) {
    return {
        name: 'agent_memory_save',
        description: SAVE_DESCRIPTION,
        parameters: {
            type: 'object',
            properties: {
                text: { type: 'string', description: '要记住的一条结论（一句话，≤200 字）' },
                target: {
                    type: 'string',
                    enum: ['decisions', 'pitfalls', 'user', 'feedback'],
                    description: [
                        '写到哪份文件（与注入段标题里的文件名对应）：',
                        'decisions → projects/<本项目>/decisions.md（决策 + 理由，默认）；',
                        'pitfalls → projects/<本项目>/pitfalls.md（坑 + 绕法）；',
                        'user → user.md（跨项目的用户偏好）；',
                        'feedback → feedback.md（被纠正的做法 + 正确做法）。',
                    ].join(''),
                },
                replace: { type: 'string', description: '可选：被纠正的原文（逐字复制），传了就替换那条而不是新增' },
            },
            required: ['text'],
            additionalProperties: false,
        },
        output: TEXT_OUTPUT,
        async execute(params, exec) {
            const parsed = readParams(params);
            if (typeof parsed === 'string')
                return parsed;
            const { name, global } = await resolveTarget(deps, parsed.key, exec);
            const result = await deps.store.write(name, await contentOf(deps, name, parsed, exec));
            if (result.ok && !global)
                rememberLabelOf(deps, name, exec);
            return result.ok ? 'ok' : result.error;
        },
    };
}
/**
 * 构造 agent 记忆的运行时（index + store 单实例）。
 *
 * **必须全进程只有一份**：index.json 是整份 cache 覆盖落盘，两个实例各持一份
 * cache 时一次面板写入会把工具侧旧值整体写回（lost update）。
 */
export function createAgentMemoryRuntime({ logger, onChange, } = {}) {
    const index = createIndexStore({ logger });
    return { index, store: createAgentMemoryStore({ index, logger, onChange }) };
}
/** 构造工具定义（不含注册副作用，便于单测）。 */
export function createAgentMemoryTools(deps) {
    return [saveTool(deps)];
}
/** 注册唯一的写入工具 + 启动时归档冷记忆；返回 disposer。 */
export function registerAgentMemoryTools(ctx, { config, resolveProjectPrefix, runtime, compress, compressMinChars, }) {
    if (config?.enabled === false)
        return () => { };
    const { index, store } = runtime ?? createAgentMemoryRuntime({ logger: ctx.logger });
    const archiveMs = Number.isFinite(config?.archiveDays) && (config?.archiveDays ?? 0) > 0
        ? config.archiveDays * 24 * 60 * 60 * 1000
        : DEFAULT_ARCHIVE_MS;
    const rememberProject = (id, label) => void index.rememberProject(id, label);
    const disposers = createAgentMemoryTools({
        store,
        resolveProjectPrefix,
        rememberProject,
        compress,
        compressMinChars,
    }).map((tool) => ctx.tools?.register(tool));
    // 启动时归档一次冷记忆（不阻塞启动：失败只 warn）。
    void index
        .load()
        .then(() => store.archiveCold(archiveMs))
        .catch((error) => ctx.logger?.warn(`agent-memory: 冷记忆归档失败：${String(error)}`));
    return () => {
        disposers.forEach((dispose) => dispose?.());
        void index.flush().catch(() => { });
    };
}
