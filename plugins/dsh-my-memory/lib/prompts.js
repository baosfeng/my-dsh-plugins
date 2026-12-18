import { byPromptOrder, DEFAULT_MAX_PROMPT_ITEMS, DEFAULT_MAX_PROMPT_LENGTH } from './prompt-types.js';
import { PROMPTS_SECTION_ORDER, replacementNoticeOf } from './section-orders.js';
/** section 名：**固定字面量**——它是重复注册的幂等键，也参与「同 order 按
 *  name code-unit 排序」，绝不能由用户输入或条目 id 派生。 */
export const PROMPT_SECTION_NAME = 'dsh-my-memory:prompts';
/** section 顺序：排在最前（先于宿主身份段；排位理由见 section-orders.ts）。 */
export const PROMPT_SECTION_ORDER = PROMPTS_SECTION_ORDER;
/** 按 order 升序排列（同 order 按 createdAt；导出供测试直接断言）。 */
export function sortPrompts(items) {
    return items.slice().sort(byPromptOrder);
}
/** 截断超长正文（超出上限截断 + 省略号）；未超长原样返回。 */
export function truncatePromptText(text, maxLength) {
    if (!Number.isFinite(maxLength) || maxLength <= 0)
        return '';
    const value = typeof text === 'string' ? text : '';
    return value.length <= maxLength ? value : value.slice(0, maxLength) + '…';
}
/** 注入条目选择：只保留 enabled===true 且正文非空者，按 order 升序取前 maxItems 条。
 *  `excludeBuiltins` 让出独立段接管的内置条目（如语言锚点），避免同一正文注入两次。 */
function pickPrompts(items, maxItems, excludeBuiltins) {
    const excluded = new Set(excludeBuiltins);
    return sortPrompts(items)
        .filter((item) => item.enabled === true && typeof item.text === 'string' && item.text.trim() !== '')
        .filter((item) => item.builtin === undefined || !excluded.has(item.builtin))
        .slice(0, maxItems);
}
/** 渲染注入文本：一个短标题作段边界，其余只有条目本身
 *  （可选的 '### {title}' + 正文，空行分隔）。
 *
 *  不写「以下是你需要始终遵守…」这类前言，也不写插件机制（注入策略 / 插件名）：
 *  标题即说明——省下的预算留给条目，用户改一条提示词时段内字节也变化最小。 */
export function renderPromptsSection(items, { maxItems, maxLength, excludeBuiltins = [], }) {
    const picked = pickPrompts(items, maxItems, excludeBuiltins);
    if (picked.length === 0)
        return '';
    const blocks = picked.map((item) => {
        const body = truncatePromptText(item.text, maxLength).trim();
        const title = typeof item.title === 'string' ? item.title.trim() : '';
        return title === '' ? body : '### ' + title + '\n' + body;
    });
    return '## 全局提示词\n\n' + blocks.join('\n\n');
}
/** 单次求值的节流告警器：上限问题每进程只报一次，避免组装热路径刷屏。 */
function createWarnOnce(logger) {
    const warned = new Set();
    return (key, message) => {
        if (warned.has(key))
            return;
        warned.add(key);
        try {
            logger?.warn(message);
        }
        catch {
            // 日志失败不得影响组装
        }
    };
}
/** 构建提示词 section 注册对象（text 为 provider，每次组装求值）。 */
export function createPromptsSection(source, config) {
    const maxItems = Number.isInteger(config?.maxItems) && config.maxItems > 0 ? config.maxItems : DEFAULT_MAX_PROMPT_ITEMS;
    const maxLength = Number.isInteger(config?.maxLength) && config.maxLength > 0 ? config.maxLength : DEFAULT_MAX_PROMPT_LENGTH;
    const warnOnce = createWarnOnce(config?.logger);
    return {
        name: PROMPT_SECTION_NAME,
        order: PROMPT_SECTION_ORDER,
        replacement: replacementNoticeOf(PROMPT_SECTION_NAME),
        // 提示词正文是用户数据，保持字面量：宿主的 {{变量}} 解析器不得介入。
        interpolate: false,
        text: () => {
            // 只读内存态（list() 返回条目快照），不做任何磁盘 IO、不做评分。
            const items = source.list();
            const excluded = new Set(config?.excludeBuiltins ?? []);
            const enabled = items.filter((item) => item.enabled === true &&
                typeof item.text === 'string' &&
                (item.builtin === undefined || !excluded.has(item.builtin)));
            if (enabled.length > maxItems) {
                warnOnce('maxPromptItems', '[dsh-my-memory] 启用的提示词 ' + enabled.length + ' 条超过 maxPromptItems=' + maxItems + '，超出部分不注入');
            }
            if (enabled.some((item) => item.text.length > maxLength)) {
                warnOnce('maxPromptLength', '[dsh-my-memory] 提示词正文超过 maxPromptLength=' + maxLength + '，注入时已截断');
            }
            return renderPromptsSection(items, { maxItems, maxLength, excludeBuiltins: config?.excludeBuiltins ?? [] });
        },
    };
}
