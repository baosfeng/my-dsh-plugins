/**
 * dsh-my-status-bar — display config persistence.
 *
 * File: $DSH_HOME/my-status-bar/config.json (dir 0700, atomic tmp+rename).
 * Read is lenient (missing/corrupt -> defaults, unknown item ids dropped,
 * missing items appended); POST validation is strict and throws
 * ConfigValidationError -> HTTP 400.
 */
import { chmod, mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
const ITEM_IDS = ['git', 'cpu', 'session', 'memory', 'clock', 'connection', 'disk', 'battery', 'network'];
const writeStats = { writes: 0, bytesWritten: 0 };
function configWriteStats() {
    return { ...writeStats };
}
const DEFAULT_ENABLED = {
    git: true,
    cpu: true,
    session: true,
    memory: false,
    clock: false,
    connection: false,
    disk: false,
    battery: false,
    network: false,
};
export class ConfigValidationError extends Error {
    constructor(message) {
        super(message);
        this.name = 'ConfigValidationError';
    }
}
function createDefaultConfig() {
    return {
        version: 1,
        mode: 'full',
        pollMs: 5000,
        keepLastWhileOffline: true,
        items: ITEM_IDS.map((id) => ({ id, enabled: DEFAULT_ENABLED[id] })),
    };
}
function isItemId(value) {
    return typeof value === 'string' && ITEM_IDS.includes(value);
}
function isPollMs(value) {
    return value === 2000 || value === 5000 || value === 10000 || value === 30000;
}
function isPlainObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function normalizeItemEntry(entry) {
    if (!isPlainObject(entry) || !isItemId(entry.id))
        return null;
    const enabled = typeof entry.enabled === 'boolean' ? entry.enabled : DEFAULT_ENABLED[entry.id];
    return { id: entry.id, enabled };
}
function normalizeItems(raw) {
    if (!Array.isArray(raw))
        return null;
    const items = [];
    const seen = [];
    for (const entry of raw) {
        const item = normalizeItemEntry(entry);
        if (item === null || seen.indexOf(item.id) >= 0)
            continue;
        seen.push(item.id);
        items.push(item);
    }
    return items;
}
/** Lenient normalization used for reads: invalid fields fall back to defaults. */
function normalizeConfig(raw) {
    const out = createDefaultConfig();
    if (!isPlainObject(raw))
        return out;
    if (raw.mode === 'full' || raw.mode === 'compact')
        out.mode = raw.mode;
    if (isPollMs(raw.pollMs))
        out.pollMs = raw.pollMs;
    if (typeof raw.keepLastWhileOffline === 'boolean')
        out.keepLastWhileOffline = raw.keepLastWhileOffline;
    const items = normalizeItems(raw.items);
    if (items !== null) {
        for (const fallback of out.items) {
            if (items.every((item) => item.id !== fallback.id))
                items.push(fallback);
        }
        out.items = items;
    }
    return out;
}
function validateVersion(value) {
    if (value !== undefined && value !== 1)
        throw new ConfigValidationError('version must be 1');
}
function validateMode(value) {
    if (value === undefined)
        return undefined;
    if (value === 'full' || value === 'compact')
        return value;
    throw new ConfigValidationError('mode must be "full" or "compact"');
}
function validatePollMs(value) {
    if (value === undefined)
        return undefined;
    if (isPollMs(value))
        return value;
    throw new ConfigValidationError('pollMs must be one of 2000, 5000, 10000, 30000');
}
function validateKeep(value) {
    if (value === undefined)
        return undefined;
    if (typeof value === 'boolean')
        return value;
    throw new ConfigValidationError('keepLastWhileOffline must be a boolean');
}
function parsePatchItem(entry, currentById, seen) {
    if (!isPlainObject(entry))
        throw new ConfigValidationError('each item must be an object');
    if (typeof entry.id !== 'string')
        throw new ConfigValidationError('item.id must be a string');
    if (entry.enabled !== undefined && typeof entry.enabled !== 'boolean') {
        throw new ConfigValidationError('item.enabled must be a boolean');
    }
    if (!isItemId(entry.id) || seen.has(entry.id))
        return null;
    seen.add(entry.id);
    const fallback = currentById.get(entry.id);
    const enabled = entry.enabled !== undefined ? entry.enabled : (fallback?.enabled ?? DEFAULT_ENABLED[entry.id]);
    return { id: entry.id, enabled };
}
function mergeItems(current, raw) {
    if (!Array.isArray(raw))
        throw new ConfigValidationError('items must be an array');
    const currentById = new Map();
    for (const item of current)
        currentById.set(item.id, item);
    const provided = [];
    const seen = new Set();
    for (const entry of raw) {
        const item = parsePatchItem(entry, currentById, seen);
        if (item !== null)
            provided.push(item);
    }
    for (const item of current) {
        if (!seen.has(item.id))
            provided.push({ ...item });
    }
    return provided;
}
/** Strict patch validation + merge (POST /config); throws ConfigValidationError. */
function mergeConfigPatch(current, patch) {
    if (!isPlainObject(patch))
        throw new ConfigValidationError('config must be an object');
    validateVersion(patch.version);
    const mode = validateMode(patch.mode);
    const pollMs = validatePollMs(patch.pollMs);
    const keep = validateKeep(patch.keepLastWhileOffline);
    const next = {
        version: 1,
        mode: mode ?? current.mode,
        pollMs: pollMs ?? current.pollMs,
        keepLastWhileOffline: keep !== undefined ? keep : current.keepLastWhileOffline,
        items: current.items.map((item) => ({ ...item })),
    };
    if (patch.items !== undefined)
        next.items = mergeItems(current.items, patch.items);
    return next;
}
function dshHome() {
    const home = process.env.DSH_HOME;
    return typeof home === 'string' && home !== '' ? home : join(homedir(), '.dsh');
}
function configFile() {
    return join(dshHome(), 'my-status-bar', 'config.json');
}
async function readConfig(file = configFile()) {
    try {
        const raw = await readFile(file, 'utf8');
        return normalizeConfig(JSON.parse(raw));
    }
    catch {
        return createDefaultConfig();
    }
}
/** Atomic write (tmp + rename, dir 0700, file 0600); throws on failure. */
async function saveConfig(config, file = configFile()) {
    const dir = dirname(file);
    await mkdir(dir, { recursive: true, mode: 0o700 });
    try {
        await chmod(dir, 0o700);
    }
    catch {
        // best-effort on platforms without POSIX modes
    }
    const tmp = file + '.tmp-' + process.pid + '-' + Math.random().toString(36).slice(2, 8);
    const text = JSON.stringify(config, null, 2) + '\n';
    try {
        await writeFile(tmp, text, { encoding: 'utf8', mode: 0o600 });
        await rename(tmp, file);
    }
    catch (error) {
        await unlink(tmp).catch(() => { });
        throw error;
    }
    writeStats.writes += 1;
    writeStats.bytesWritten += Buffer.byteLength(text, 'utf8');
}
export { configWriteStats, mergeConfigPatch, readConfig, saveConfig };
