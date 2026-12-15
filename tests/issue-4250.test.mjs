// SPDX-License-Identifier: GPL-3.0-or-later
// Run with node --test tests/issue-4250.test.mjs (Node 22+).
// https://github.com/uBlockOrigin/uBlock-issues/issues/4250
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

import { AstFilterParser } from '../src/js/static-filtering-parser.js';
import { CompiledListReader, CompiledListWriter } from '../src/js/static-filtering-io.js';
import { FilteringContext } from '../src/js/filtering-context.js';
import { FilterCompiler, MAX_TOKEN_LENGTH, StaticNetFilteringEngine } from '../src/js/static-net-filtering.js';

globalThis.self ??= globalThis; // Web Crypto for the selfie checksum

const limit = 2 ** 24;
const target = 'imasdk.googleapis.com/js/sdkloader/ima3.js';
const domains = '13news.co.il|13tv.co.il|bizportal.co.il|c14.co.il|calcalist.co.il|' +
    'channel14.web-prd.immergo.tv|hamal.co.il|i24news.tv|maariv.co.il|mako.co.il|' +
    'n12.co.il|now14.co.il|one.co.il|sheee.co.il|sport5.co.il|srugim.co.il|' +
    'tech12.co.il|tvbee.co.il|walla.co.il|ynet.co.il';

function compileFilters(count, length) {
    const parser = new AstFilterParser({ maxTokenLength: MAX_TOKEN_LENGTH });
    const compiler = new FilterCompiler();
    const writer = new CompiledListWriter();
    function add(line) {
        parser.parse(line);
        assert.ok(parser.isNetworkFilter() && compiler.compile(parser, writer), line);
    }
    for ( let i = 0; i < count; i++ ) {
        // Plain patterns >= 60 characters use a separate long-pattern store.
        // Generic patterns with a wildcard still share the trie string pool.
        const plain = length === 59;
        const host = 'x' + i.toString(plain ? 36 : 10).padStart(5, '0') + '.test';
        const path = plain ? '/download/' : '/wild*/';
        add(('||' + host + path).padEnd(length + 2, plain ? 'file-' : 'q-u-v-w-'));
    }
    add('||imasdk.googleapis.com^');
    // Three rules in each token bucket trigger the trie optimization.
    for ( const id of [ 'ima3', 'left', 'right' ] ) {
        add('@@||' + target.replace('ima3', id) + '$script,domain=' + domains);
        add('||badunit.test/malware-' + id + '.js$script');
    }
    return writer.toString();
}

function check(engine, phase) {
    function match(path, host = 'www.c14.co.il', type = 'script') {
        return engine.matchRequest(new FilteringContext().fromDetails({
            url: 'https://' + path,
            originURL: 'https://' + host + '/',
            type,
        }));
    }
    // 2 = exception, 1 = block, 0 = no match
    assert.deepEqual([
        match(target),
        match(target, 'www.mako.co.il'),
        match(target, 'other.test'),
        match(target, 'www.c14.co.il', 'image'),
        match('imasdk.googleapis.com/js/sdkloader/unknown.js'),
        match('badunit.test/malware-ima3.js'),
        match('badunit.test/other.js'),
    ], [ 2, 2, 1, 1, 1, 1, 0 ], phase);
}

const fetchWasm = async name => WebAssembly.compile(
    await readFile(new URL('../src/js/wasm/' + name + '.wasm', import.meta.url))
);

const cases = [
    { name: '25-bit character offset', count: limit / 1024, length: 1024 },
    { name: '25-bit condition index', count: 0, length: 0 },
];

// Optionally bracket the 16 MiB boundary with ordinary URL-pattern filters.
if ( process.env.UBO_4250_STRESS === '1' ) {
    for ( const count of [ 284355, 284360 ] ) {
        cases.push({ name: count + ' short URL filters', count, length: 59 });
    }
}

for ( const mode of [ 'JavaScript', 'WebAssembly' ] ) {
    for ( const { name, count, length } of cases ) {
        test(mode + ' with ' + name, async () => {
            const engine = new StaticNetFilteringEngine();
            if ( mode === 'WebAssembly' ) {
                assert.equal(await engine.bidiTrie.enableWASM(fetchWasm), true);
                assert.ok(engine.bidiTrie.wasmMemory instanceof WebAssembly.Memory);
            }
            if ( count === 0 ) {
                // Simulate the filter data high-water mark without building
                // millions of unrelated filters. Indexes here count words.
                engine.filterData = new Int32Array(limit + 1024);
                engine.filterDataWritePtr = limit;
            }
            engine.fromCompiled(new CompiledListReader(compileFilters(count, length)));
            engine.freeze();
            assert.equal(engine.getFilterCount(), count + 7);
            assert.equal(engine.bidiTrie.extractString(count * length, target.length), target);
            check(engine, 'before optimization');
            engine.optimize();
            assert.equal(engine.filterDataWritePtr < limit, count !== 0);
            check(engine, 'after optimization');
            if ( count !== 0 ) {
                const selfie = structuredClone(await engine.toSelfie());
                assert.equal(await engine.fromSelfie(selfie), true);
                check(engine, 'after restoring the selfie');
            }
        });
    }
}
