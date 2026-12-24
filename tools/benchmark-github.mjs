// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

// Node 24. Each invocation runs a fresh process. This is a strict-blocking
// microbenchmark, excluding disk cache, UI, browser IPC and network latency.
// node --expose-gc tools/benchmark-github.mjs off VIVALDI.txt [BADLISTS.txt]
// node --expose-gc tools/benchmark-github.mjs on  VIVALDI.txt [BADLISTS.txt]
const [ mode, input, badlistsFile ] = process.argv.slice(2);
if ( ![ 'off', 'on' ].includes(mode) || !input || !globalThis.gc ) {
    throw new Error('Use node --expose-gc tools/benchmark-github.mjs on|off VIVALDI.txt [BADLISTS.txt]');
}
const enabled = mode === 'on';

// Use the extension's actual settings, asset manager, compiler and engines.
// Substitute the browser APIs, timers and network for an offline Node run.
function memoryStorage(data = {}) {
    return {
        data,
        async get(keys) {
            if ( keys === null ) { return structuredClone(data); }
            const out = {};
            if ( typeof keys === 'string' ) { keys = [ keys ]; }
            if ( Array.isArray(keys) === false ) {
                Object.assign(out, keys);
                keys = Object.keys(keys);
            }
            for ( const k of keys ) {
                if ( Object.hasOwn(data, k) ) { out[k] = data[k]; }
            }
            return structuredClone(out);
        },
        async set(values) { Object.assign(data, structuredClone(values)); },
        async remove(keys) {
            for ( const k of [ keys ].flat() ) { delete data[k]; }
        },
    };
}

const noop = () => {};
globalThis.self = globalThis;
globalThis.browser = { webRequest: {} };
globalThis.vAPI = {
    webextFlavor: { soup: new Set([ 'firefox' ]), env: [] },
    Net: { canSuspend: () => true },
    net: { setOptions: noop },
    storage: memoryStorage(),
    adminStorage: memoryStorage(),
    defer: { create: () => ({ on: noop, off: noop, offon: noop }) },
    alarms: { create: noop, clear: noop },
    getURL: path => new URL('../src' + path, import.meta.url).href,
};
globalThis.fetch = async path => new Response(readFileSync(new URL(vAPI.getURL(path))));
globalThis.testCache = memoryStorage();
const substitutes = {
    './vapi-contexts.js': 'export default {}',
    './vapi-scripting.js': 'export function reset() {}',
    './i18n.js': 'export const i18n$ = s => s, i18n = { getUILanguage: () => "en-US" }',
    './cachestorage.js': 'export default globalThis.testCache',
    './broadcast.js': `
        export function broadcast() {}
        export function broadcastToAll() {}
        export function onBroadcast() {}
        export function filteringBehaviorChanged() {}
    `,
};
const hooks = registerHooks({
    resolve(path, context, next) {
        if ( Object.hasOwn(substitutes, path) === false ) { return next(path, context); }
        const url = 'data:text/javascript,' + encodeURIComponent(substitutes[path]);
        return { url, shortCircuit: true };
    },
});
const { default: µb, urlhausVivaldiURL: vivaldi } = await import('../src/js/background.js');
const { default: io } = await import('../src/js/assets.js');
const { FilteringContext } = await import('../src/js/filtering-context.js');
await import('../src/js/storage.js');
await import('../src/js/ublock.js');
await import('../src/js/utils.js');
const { shouldStrictBlock } = await import('../src/js/traffic.js');
hooks.deregister();
assert.equal(typeof shouldStrictBlock, 'function');
const src = readFileSync(input, 'utf8');
const badlists = badlistsFile
    ? readFileSync(badlistsFile, 'utf8')
    : '# Test badlist\n' + vivaldi + '\n';
const sources = new Map([
    [ vivaldi, src ],
    [ 'assets/ublock/badlists.txt', badlists ],
    [ '/assets/assets.json', readFileSync(new URL('../assets/assets.json', import.meta.url), 'utf8') ],
]);
let fetches = 0;
let compiles = 0;
µb.loadRedirectResources = async () => true;
io.fetchText = io.fetchFilterList = async url => {
    if ( url === vivaldi ) { fetches++; }
    if ( !sources.has(url) ) { throw Error('Unexpected asset request'); }
    return { url, content: sources.get(url) };
};
io.addObserver(µb.assetObserver.bind(µb));
const original = µb.compileFilters;
µb.compileFilters = function(raw, details) {
    if ( details.assetKey === vivaldi ) { compiles++; }
    return original.call(this, raw, details);
};
vAPI.storage = memoryStorage({
    selectedFilterLists: [ vivaldi ],
    importedLists: [ vivaldi ],
    hiddenSettings: { normalizeGitHubURLs: enabled },
});
µb.hiddenSettings = { ...µb.hiddenSettingsDefault };
µb.availableFilterLists = {};
µb.selectedFilterLists = [];
await µb.loadHiddenSettings();
µb.userSettings = await µb.loadUserSettings();
await µb.loadBadLists();
await µb.loadSelectedFilterLists();
assert.deepEqual(µb.selectedFilterLists, [ vivaldi ]);
assert.equal(µb.hiddenSettings.normalizeGitHubURLs, enabled);

// Live bytes includes the input and simulated cache, excluding browser overhead.
function live() {
    for ( let i = 0; i < 4; i++ ) { globalThis.gc(); }
    const { heapUsed, arrayBuffers, rss } = process.memoryUsage();
    return { heapUsed, arrayBuffers, bytes: heapUsed + arrayBuffers, rss };
}
const data = {
    enabled, node: process.version,
    sha256: createHash('sha256').update(src).digest('hex'),
    initial: live(),
};
for ( const state of [ 'cold', 'warm' ] ) {
    const t0 = performance.now();
    await µb.loadFilterLists();
    const t1 = performance.now();
    const snfe = µb.staticNetFilteringEngine;
    snfe.optimize();
    const t2 = performance.now();
    if ( snfe.githubAliases ) {
        const { keys, offsets } = snfe.githubAliases;
        data.index = { count: offsets.length - 1, keys: keys.length, offsets: offsets.byteLength };
    }
    await new Promise(resolve => setImmediate(resolve));
    data[state] = {
        ms: t1 - t0, optimizeMs: t2 - t1, totalMs: t2 - t0,
        fetches, compiles, accepted: snfe.acceptedCount,
        discarded: snfe.discardedCount, live: live(),
    };
    assert.equal(fetches, 1);
    assert.ok(snfe.acceptedCount > 0, 'Vivaldi failed to load');
}

// Select a reproducible, evenly distributed sample of unlisted spellings.
// The complete matrix below is independent of this timing sample.
function samples() {
    const lines = src.split(/\r?\n/);
    const lower = new Set(lines.map(x => x.toLowerCase()));
    const result = [];
    const re = /^\|\|raw\.githubusercontent\.com\/([a-z0-9-]+\/[a-z0-9.-]+)\/(main|master)\/([a-z0-9._/-]+)\^\$document$/i;
    for ( const line of lines ) {
        const m = re.exec(line);
        if ( !m || !/^(main|master)$/.test(m[2]) ||
            m[3].includes('//') || /(?:^|\/)\.{1,2}(?:\/|$)/.test(m[3]) ) { continue; }
        const web = 'github.com/' + m[1] + '/raw/refs/heads/' + m[2] + '/' + m[3];
        const raw = 'raw.githubusercontent.com/' + m[1] + '/refs/heads/' + m[2] + '/' + m[3];
        if ( lower.has('||' + web.toLowerCase() + '^$document') ||
            lower.has('||' + raw.toLowerCase() + '^$document') ) { continue; }
        result.push({
            web: 'https://' + web, raw: 'https://' + raw,
            direct: 'https://' + line.slice(2, -10),
        });
    }
    if ( result.length <= 512 ) { return result; }
    return Array.from({ length: 512 }, (_, i) =>
        result[Math.floor(((i * 71) % 512 + 0.5) * result.length / 512)]
    );
}
const sample = samples();
data.sampleSize = sample.length;
function context(url) {
    return new FilteringContext().fromDetails({
        url, originURL: url, type: 'main_frame',
    }).setTabURL(url).setMethod('GET');
}
function match(url) {
    const r = shouldStrictBlock(context(url), false);
    return r.result === 1 && r.logData !== undefined;
}
const scenarios = {
    unrelated: i => 'https://safe-' + i + '.example/docs/clean-' + i + '.js',
    githubPage: i => 'https://github.com/benign-test-' + i + '/sample/blob/main/lib/code-' + i + '.js',
    githubClean: i => 'https://github.com/benign-test-' + i + '/sample/raw/refs/heads/main/lib/code-' + i + '.js',
    githubAlias: i => sample[i].web,
    rawClean: i => 'https://raw.githubusercontent.com/benign-test-' + i + '/sample/refs/heads/main/lib/code-' + i + '.js',
    rawAlias: i => sample[i].raw,
    rawDirect: i => sample[i].direct,
};
live();
function run(name, fn) {
    const contexts = sample.map((s, i) => context(fn(i)));
    function batch(n, offset = 0) {
        const t0 = performance.now();
        let blocked = 0;
        for ( let i = 0; i < n; i++ ) {
            const r = shouldStrictBlock(contexts[(i + offset) % contexts.length], false);
            blocked += Number(r.result === 1 && r.logData !== undefined);
        }
        return { us: (performance.now() - t0) * 1000 / n, blocked };
    }
    const n = name === 'unrelated' ? 65536 : 8192;
    batch(32768);
    const rows = Array.from({ length: 5 }, (_, i) => batch(n, i * n));
    const times = rows.map(x => x.us).sort((a, b) => a - b);
    return {
        n: n * rows.length,
        blocked: rows.reduce((sum, x) => sum + x.blocked, 0),
        medianUs: times[2], times,
    };
}
if ( sample.length ) {
    for ( const [ name, fn ] of Object.entries(scenarios) ) {
        data[name] = run(name, fn);
    }
}
const t0 = performance.now();
await µb.selfieManager.create();
const t1 = performance.now();
const restored = await µb.selfieManager.load();
const t2 = performance.now();
assert.equal(restored, true);
data.snapshot = { restored, createMs: t1 - t0, loadMs: t2 - t1 };
if ( sample.length ) {
    Object.assign(data.snapshot, {
        direct: match(sample[0].direct), web: match(sample[0].web),
        raw: match(sample[0].raw), clean: match(scenarios.rawClean(1)),
    });
}

// Parse routes independently. Never request a URL or print its contents.
function collect() {
    const items = new Map();
    let total = 0, hits = 0;
    const start = performance.now();
    for ( const rule of src.split(/\r?\n/) ) {
        if ( !/^\|\|(?:raw\.githubusercontent\.com|github\.com)\/.+\^\$document$/.test(rule) ) { continue; }
        total++;
        const route = rule.slice(2, -10);
        if ( match('https://' + route) ) { hits++; }
        const [ host, owner, repo, ...tail ] = route.split('/');
        if ( !/^[a-zA-Z0-9-]+$/.test(owner) ||
            !/^[a-zA-Z0-9_.-]+$/.test(repo) || repo === '.' || repo === '..' ) { continue; }
        if ( host === 'github.com' && tail.shift() !== 'raw' ) { continue; }
        if ( tail[0] === 'refs' && tail[1] === 'heads' ) { tail.splice(0, 2); }
        if ( tail.length < 2 || ![ 'main', 'master' ].includes(tail[0]) ) { continue; }
        if ( tail.some(part => !/^[a-zA-Z0-9_.~-]+$/.test(part) ||
            part === '.' || part === '..') ) { continue; }
        const base = owner + '/' + repo + '/', path = tail.join('/');
        items.set(base + path, [ base, path ]);
    }
    data.coverage = { total, hits, misses: total - hits, ms: performance.now() - start };
    return items;
}
const keys = collect();
const matrix = { keys: keys.size, attempts: 0, hits: 0, negatives: 0, falsePositives: 0 };
const start = performance.now();
for ( const [ base, path ] of keys.values() ) {
    const routes = [
        'https://raw.githubusercontent.com/' + base + path,
        'https://raw.githubusercontent.com/' + base + 'refs/heads/' + path,
        'https://github.com/' + base + 'raw/' + path,
        'https://github.com/' + base + 'raw/refs/heads/' + path,
    ];
    for ( const url of routes ) {
        matrix.attempts++;
        if ( match(url) ) { matrix.hits++; }
    }
    const control = routes[matrix.negatives % 4] + '-ubo-control.invalid';
    matrix.negatives++;
    if ( match(control) ) { matrix.falsePositives++; }
}
data.matrix = { ...matrix, ms: performance.now() - start };
console.log(JSON.stringify(data, null, 2));
