// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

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
    getURL: path => new URL('../src/' + path.replace(/^\//, ''), import.meta.url).href,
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
const { default: µb } = await import('../src/js/background.js');
const { default: io } = await import('../src/js/assets.js');
const { FilteringContext } = await import('../src/js/filtering-context.js');
await import('../src/js/storage.js');
await import('../src/js/ublock.js');
await import('../src/js/utils.js');
const { default: webRequest, shouldStrictBlock } = await import('../src/js/traffic.js');
const { sessionSwitches } = await import('../src/js/filtering-engines.js');
hooks.deregister();

const vivaldi = 'https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-vivaldi-online.txt';
const other = 'https://curbengh.github.io/malware-filter/urlhaus-filter-vivaldi.txt';
const removed = 'https://lists.test/removed.txt';
const badlists = `# Disabled lists\n${vivaldi}\n${other}\n${removed} remove\n`;
const requests = [];
const sources = new Map([
    [ 'assets/thirdparties/urlhaus-filter/urlhaus-filter-online.txt', '||host-list.test^' ],
    [ vivaldi, '! Title: Changing feed title\n||one.test^' ],
    [ other, '||two.test^' ],
    [ removed, '||three.test^' ],
    [ 'assets/ublock/badlists.txt', badlists ],
    [ '/assets/assets.json', readFileSync(new URL('../assets/assets.json', import.meta.url), 'utf8') ],
]);
µb.loadRedirectResources = async () => true;
io.fetchText = io.fetchFilterList = async url => {
    requests.push(url);
    return { url, content: sources.get(url) ?? '! Empty' };
};
io.addObserver(µb.assetObserver.bind(µb));

const change = value => µb.changeHiddenSettings(
    µb.hiddenSettingsFromString('overrideBadlists ' + value)
);
const match = host => µb.staticNetFilteringEngine.matchRequest(
    new FilteringContext().fromDetails({
        url: 'https://' + host + '/check',
        originURL: 'https://origin.test/',
        type: 'script',
    })
);

async function profile(saved = {}, policy = {}) {
    vAPI.storage = memoryStorage(saved);
    vAPI.adminStorage = memoryStorage(policy);
    µb.hiddenSettings = { ...µb.hiddenSettingsDefault };
    µb.availableFilterLists = {};
    µb.selectedFilterLists = [];
    await µb.loadHiddenSettings();
    µb.userSettings = await µb.loadUserSettings();
    await µb.loadBadLists();
    await µb.loadSelectedFilterLists();
}

test('Fresh profiles persist both URLhaus lists and can remove Vivaldi independently', async () => {
    await profile();
    assert.equal(µb.hiddenSettings.overrideBadlists, vivaldi);
    const saved = vAPI.storage.data;
    assert.deepEqual(saved.importedLists, [ vivaldi ]);
    assert.equal(saved.externalLists, vivaldi);
    assert.ok(saved.selectedFilterLists.includes(vivaldi));
    assert.ok(saved.selectedFilterLists.includes('easylist'));
    assert.ok(saved.selectedFilterLists.includes('urlhaus-1'));
    await µb.loadFilterLists();
    const lists = µb.availableFilterLists;
    assert.equal(lists[vivaldi].title, 'Online Malicious URL Blocklist (Vivaldi)');
    assert.equal(lists[vivaldi].group, 'custom');
    assert.equal(lists[vivaldi].isDefault, true);
    assert.equal(lists[vivaldi].off, false);
    assert.equal(lists['urlhaus-1'].off, false);
    assert.equal(lists['urlhaus-1'].isDefault, true);
    assert.equal(µb.isTrustedList(vivaldi), false);
    assert.equal(match('host-list.test'), 1);
    assert.equal(match('one.test'), 1);
    µb.applyFilterListSelection({ toRemove: [ vivaldi ] });
    await profile(saved);
    assert.deepEqual(µb.userSettings.importedLists, []);
    assert.ok(!µb.selectedFilterLists.includes(vivaldi));
    assert.ok(µb.selectedFilterLists.includes('urlhaus-1'));
});

test('The bundled host list works even when the first Vivaldi request fails', async () => {
    await profile();
    await io.remove(vivaldi);
    await io.remove('compiled/' + vivaldi);
    const fetch = io.fetchFilterList;
    let failed = false;
    io.fetchFilterList = async url => {
        if ( url !== vivaldi ) { return fetch(url); }
        failed = true;
        return { url, content: '', error: 'ENETUNREACH' };
    };
    try {
        await µb.loadFilterLists();
        assert.ok(failed);
        assert.equal(match('host-list.test'), 1);
        assert.equal(match('one.test'), 0);
    } finally {
        io.fetchFilterList = fetch;
    }
    await µb.loadFilterLists();
    assert.equal(match('host-list.test'), 1);
    assert.equal(match('one.test'), 1);
});

test('An upgrade keeps each saved combination of URLhaus selections', async () => {
    for ( const selected of [ [], [ vivaldi ], [ 'urlhaus-1' ], [ 'urlhaus-1', vivaldi ] ] ) {
        const saved = { selectedFilterLists: selected.slice(), importedLists: [ vivaldi ] };
        await profile(saved);
        await µb.loadFilterLists();
        assert.deepEqual(µb.selectedFilterLists, selected);
        assert.equal(match('host-list.test'), Number(selected.includes('urlhaus-1')));
        assert.equal(match('one.test'), Number(selected.includes(vivaldi)));
    }
});

test('Existing profiles keep empty selections, other imports and explicit stock choices', async () => {
    for ( const selectedFilterLists of [ [], [ 'urlhaus-1', other ] ] ) {
        await profile({ selectedFilterLists, importedLists: [ other ] });
        assert.deepEqual(µb.selectedFilterLists, selectedFilterLists);
        assert.deepEqual(µb.userSettings.importedLists, [ other ]);
        µb.assetObserver('assets.json-updated', {
            oldDict: { 'assets.json': { defaultListset: [ 'easylist' ] } },
            newDict: { 'assets.json': { defaultListset: [ 'easylist', 'urlhaus-1' ] } },
        });
        assert.deepEqual(µb.selectedFilterLists, selectedFilterLists);
    }
});

test('A restored remove entry with no cached registry is discarded before download', async () => {
    const url = 'https://lists.test/backup.txt';
    await profile({ selectedFilterLists: [ url ], importedLists: [ url ] });
    await io.put('ublock-badlists', badlists + url + ' remove\n');
    await io.remove('ublock-badlists');
    assert.deepEqual(µb.listKeysFromCustomFilterLists(url), []);
    await io.put('ublock-badlists', badlists + url + ' remove\n');
    await µb.loadFilterLists();
    assert.deepEqual(vAPI.storage.data.selectedFilterLists, []);
    assert.deepEqual(µb.userSettings.importedLists, []);
    assert.ok(!requests.includes(url));
    await io.put('ublock-badlists', badlists);
});

test('Only exact URLs override soft and remove entries, separated by spaces or pipes', async () => {
    await profile();
    µb.applyFilterListSelection({ toImport: other + '\n' + removed });
    await µb.loadFilterLists();
    assert.equal(match('two.test'), 0);
    assert.ok(!µb.userSettings.importedLists.includes(removed));
    assert.ok(!requests.includes(removed));
    await change(`${other}?x=1 ${vivaldi}|https://lists.test/*`);
    assert.equal(match('two.test'), 0);
    assert.deepEqual(µb.listKeysFromCustomFilterLists(removed), []);
    await change(`${other}|${vivaldi}  ${removed} | ${other}`);
    assert.equal(match('one.test'), 1);
    assert.equal(match('two.test'), 1);
    assert.equal(match('three.test'), 0);
    µb.applyFilterListSelection({ toImport: removed });
    await µb.loadFilterLists();
    assert.equal(match('three.test'), 1);
    assert.equal(µb.assetObserver('before-asset-updated', {
        type: 'filters', assetKey: removed,
    }), true);
    await change('unset');
    assert.equal(match('one.test'), 0);
    assert.equal(match('host-list.test'), 1);
    assert.equal(match('two.test'), 0);
    assert.equal(match('three.test'), 0);
    assert.ok(!µb.userSettings.importedLists.includes(removed));
    assert.equal(vAPI.storage.data.hiddenSettings.overrideBadlists, 'unset');
});

test('Revoking and restoring an exception uses the latest raw filters and badlists', async () => {
    await profile();
    await µb.loadFilterLists();
    await io.put(vivaldi, '||old.test^');
    await µb.loadFilterLists();
    assert.equal(match('old.test'), 1);
    await change('unset');
    assert.equal(match('old.test'), 0);
    await io.put(vivaldi, '||new.test^');
    await change(vivaldi);
    assert.equal(match('old.test'), 0);
    assert.equal(match('new.test'), 1);
    await io.put('ublock-badlists', badlists + vivaldi + ' remove\n');
    await µb.loadFilterLists();
    assert.equal(match('new.test'), 1);
    await change('unset');
    assert.equal(match('new.test'), 0);
    assert.deepEqual(µb.listKeysFromCustomFilterLists(vivaldi), []);
    await io.put('ublock-badlists', badlists);
});

test('Cached engines must match both selected lists and effective exceptions', async () => {
    await profile();
    await µb.loadFilterLists();
    await µb.selfieManager.create();
    assert.equal(await µb.selfieManager.load(), true);
    const selected = µb.selectedFilterLists;
    µb.selectedFilterLists = [ 'urlhaus-1' ];
    assert.equal(await µb.selfieManager.load(), false);
    µb.selectedFilterLists = selected;
    µb.hiddenSettings.overrideBadlists = 'unset';
    assert.equal(await µb.selfieManager.load(), false);
});

test('A badlists update cannot save the previous engine under the new policy', async () => {
    const url = 'https://lists.test/newly-disabled.txt';
    await profile({ selectedFilterLists: [ url ], importedLists: [ url ] });
    await µb.loadFilterLists();
    await io.put('ublock-badlists', badlists + url + '\n');
    // Simulate the snapshot timer firing before the bulk update finishes.
    await µb.selfieManager.create();
    assert.equal(µb.selfieIsInvalid, true);
    await io.put('ublock-badlists', badlists);
});

const raw = 'raw.githubusercontent.com/example/project/main/lib/File.zip';
const download = 'github.com/example/project/raw/refs/heads/main/lib/File.zip';
const direct = '||' + raw + '^$document';
const useAliases = value => µb.changeHiddenSettings({
    ...µb.hiddenSettings, normalizeGitHubURLs: value,
});

function navigation(target, method = 'GET', log = false) {
    const url = 'https://' + target;
    const fctxt = new FilteringContext().fromDetails({
        url, originURL: url, type: 'main_frame',
    }).setTabURL(url).setMethod(method);
    const result = shouldStrictBlock(fctxt, log);
    assert.equal(fctxt.url, url);
    assert.equal(fctxt.type, 'main_frame');
    return result;
}

async function aliasProfile(content = direct) {
    await profile({ selectedFilterLists: [ vivaldi ], importedLists: [ vivaldi ] });
    await io.put(vivaldi, content);
    await µb.loadFilterLists();
    assert.equal(µb.hiddenSettings.normalizeGitHubURLs, false);
    assert.equal(µb.staticNetFilteringEngine.githubAliases, undefined);
}

test('GitHub normalization is opt-in, document-only and survives an engine restore', async () => {
    await aliasProfile();
    assert.equal(navigation(raw).result, 1);
    assert.equal(navigation(download).result, 0);
    await useAliases(true);
    assert.equal(vAPI.storage.data.hiddenSettings.normalizeGitHubURLs, true);
    for ( const log of [ false, true ] ) {
        const r = navigation(download + '?download=1', 'GET', log);
        assert.equal(r.result, 1);
        assert.equal(r.logData.raw, direct);
        assert.equal(navigation(download, 'POST').result, 0);
        assert.equal(navigation(download.replace('File', 'file')).result, 0);
        assert.equal(navigation(raw.replace('/main/', '/refs/heads/main/')).result, 1);
        assert.equal(navigation(raw).result, 1);
        for ( const type of [ 'script', 'xmlhttprequest', 'sub_frame', 'image' ] ) {
            const fctxt = new FilteringContext().fromDetails({
                url: 'https://' + download, originURL: 'https://example.test/', type,
            }).setMethod('GET');
            assert.equal(µb.staticNetFilteringEngine.matchRequest(fctxt), 0);
            assert.equal(shouldStrictBlock(fctxt, false).result, 0);
            assert.equal(fctxt.type, type);
        }
        await µb.selfieManager.create();
        µb.staticNetFilteringEngine.reset();
        assert.equal(await µb.selfieManager.load(), true);
    }
    µb.hiddenSettings.normalizeGitHubURLs = false;
    assert.equal(await µb.selfieManager.load(), false);
    assert.equal(navigation(download).result, 0);
    µb.hiddenSettings.normalizeGitHubURLs = true;
    await useAliases(false);
    assert.equal(µb.staticNetFilteringEngine.githubAliases, undefined);
    assert.equal(navigation(download).result, 0);
    assert.equal(navigation(raw).result, 1);
});

test('Exceptions, disabled filters and excluded lines take precedence over aliases', async () => {
    await aliasProfile();
    await useAliases(true);
    for ( const [ rule, verdict ] of [
        [ '@@||' + download + '^$document', 2 ],
        [ '@@||github.com^', 2 ],
        [ direct + ',badfilter', 0 ],
    ] ) {
        µb.inMemoryFilters = [ rule ];
        µb.inMemoryFiltersCompiled = '';
        await µb.loadFilterLists();
        assert.equal(navigation(download).result, verdict, rule);
    }
    µb.inMemoryFilters = [];
    µb.inMemoryFiltersCompiled = '';
    await io.put(vivaldi, '!#if false\n' + direct + '\n!#endif\n! ' + direct);
    await µb.loadFilterLists();
    assert.equal(navigation(download).result, 0);
    await io.put(vivaldi, direct);
    await µb.loadFilterLists();
    assert.equal(navigation(download).result, 1);
    await µb.changeHiddenSettings({ ...µb.hiddenSettings, overrideBadlists: 'unset' });
    assert.equal(navigation(download).result, 0);
    assert.equal(navigation(raw).result, 0);
});

test('Only the active Vivaldi subscription supplies aliases, even after a list change', async () => {
    await aliasProfile('||' + download + '^$document');
    await useAliases(true);
    assert.equal(navigation(raw).result, 1);
    assert.equal(navigation(raw).logData.raw, '||' + download + '^$document');
    µb.inMemoryFilters = [ direct ];
    µb.inMemoryFiltersCompiled = '';
    await µb.saveSelectedFilterLists([]);
    await µb.loadFilterLists();
    assert.equal(navigation(raw).result, 1);
    assert.equal(navigation(download).result, 0);
    assert.equal(µb.staticNetFilteringEngine.githubAliases, undefined);
    µb.inMemoryFilters = [];
    µb.inMemoryFiltersCompiled = '';
    await io.put(vivaldi, sources.get(vivaldi));
});

test('GitHub lookups retain ordinary wildcard, all-type and exception behavior', async () => {
    const rule = '||' + raw + '^$all';
    await aliasProfile([
        rule, '@@||' + raw + '^$script,domain=allowed.test',
        '||github.com/*/wild/f*.txt^$document',
    ].join('\n'));
    await useAliases(true);
    assert.equal(µb.staticNetFilteringEngine.githubAliases, undefined);
    assert.equal(navigation(download).result, 0);
    assert.equal(navigation(raw).result, 1);
    assert.equal(navigation('github.com/sample/wild/file.txt').result, 1);
    assert.equal(navigation('github.com/sample/wild/file.log').result, 0);
    for ( const [ originURL, expected ] of [
        [ 'https://allowed.test/', 2 ], [ 'https://another.test/', 1 ],
    ] ) {
        const c = new FilteringContext().fromDetails({
            url: 'https://' + raw, originURL, type: 'script',
        });
        assert.equal(µb.staticNetFilteringEngine.matchRequest(c), expected);
    }
});

test('A browser GET shows the original rule, with trusted sites and bypasses respected', async () => {
    await aliasProfile();
    await useAliases(true);
    const url = 'https://' + download + '?download=1';
    const details = { url, tabUrl: url, tabId: 1, frameId: 0, type: 'main_frame', method: 'GET' };
    const originalBind = µb.bindTabToPageStore;
    const originalTabs = vAPI.tabs;
    µb.bindTabToPageStore = () => undefined;
    const warnings = [];
    vAPI.tabs = { replace: (id, target) => warnings.push([ id, new URL(target) ]) };
    try {
        assert.deepEqual(webRequest.onBeforeRequest(details), { cancel: true });
        const [ [ tabId, target ] ] = warnings;
        assert.equal(tabId, details.tabId);
        assert.ok(target.pathname.endsWith('/document-blocked.html'));
        const message = JSON.parse(target.searchParams.get('details'));
        assert.equal(message.url, url);
        assert.equal(message.hn, 'github.com');
        assert.equal(message.fs, direct);
        assert.match(message.reason, /GitHub/);
        µb.trustedSites.toggle(url, 'page', true);
        assert.equal(webRequest.onBeforeRequest(details), undefined);
        µb.trustedSites.toggle(url, 'page', false);
        sessionSwitches.toggleOneZ('no-strict-blocking', 'github.com', true);
        assert.equal(webRequest.onBeforeRequest(details), undefined);
        sessionSwitches.reset();
        assert.deepEqual(webRequest.onBeforeRequest(details), { cancel: true });
        webRequest.strictBlockBypass('github.com');
        assert.equal(webRequest.onBeforeRequest(details), undefined);
        assert.equal(warnings.length, 2);
    } finally {
        sessionSwitches.reset();
        µb.trustedSites.toggle(url, 'page', false);
        µb.bindTabToPageStore = originalBind;
        vAPI.tabs = originalTabs;
    }
});

test('Managed opt-out wins over a saved exception and keeps the stock default', async () => {
    await profile({ hiddenSettings: { overrideBadlists: vivaldi } }, {
        advancedSettings: [ [ 'overrideBadlists', 'unset' ], [ 'normalizeGitHubURLs', 'false' ] ],
    });
    assert.equal(µb.hiddenSettings.overrideBadlists, 'unset');
    assert.equal(µb.hiddenSettingsFromString('normalizeGitHubURLs true').normalizeGitHubURLs, false);
    assert.equal(µb.hiddenSettingsFromString('overrideBadlists ' + vivaldi).overrideBadlists, 'unset');
    assert.ok(µb.selectedFilterLists.includes('urlhaus-1'));
    assert.deepEqual(µb.userSettings.importedLists, []);
});
