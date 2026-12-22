// SPDX-License-Identifier: GPL-3.0-or-later
// Offline regression tests for collection and bucket links during arena growth.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AstFilterParser } from '../src/js/static-filtering-parser.js';
import { CompiledListReader, CompiledListWriter } from '../src/js/static-filtering-io.js';
import { FilteringContext } from '../src/js/filtering-context.js';
import { FilterCompiler, MAX_TOKEN_LENGTH, StaticNetFilteringEngine } from '../src/js/static-net-filtering.js';

globalThis.self ??= globalThis;

const pattern = i => ('files.test/u/' + String(i).padStart(5, '0') + '/').padEnd(143, 'x');

function compile(n) {
    const parser = new AstFilterParser({ maxTokenLength: MAX_TOKEN_LENGTH });
    const compiler = new FilterCompiler();
    const writer = new CompiledListWriter();
    compiler.start(writer);
    for ( let i = 0; i < n; i++ ) {
        parser.parse('||' + pattern(i) + '^$document');
        assert.ok(parser.isNetworkFilter() && compiler.compile(parser, writer));
    }
    compiler.finish(writer);
    parser.finish();
    return writer.toString();
}

function verdict(engine, i) {
    return engine.matchRequest(new FilteringContext().fromDetails({
        url: 'https://' + pattern(i),
        originURL: 'https://origin.test/',
        type: 'main_frame',
    }));
}

test('A document rule at the first natural array growth survives cache restore', async () => {
    const engine = new StaticNetFilteringEngine();
    await engine.init();
    const start = engine.filterData;
    const n = 14895;
    engine.fromCompiled(new CompiledListReader(compile(n)));
    engine.freeze();
    assert.ok(engine.filterData !== start, 'fixture must grow the array');
    const check = phase => {
        for ( const i of [ 0, 1, n-3, n-2, n-1 ] ) {
            assert.equal(verdict(engine, i), 1, phase + ' rule ' + i);
        }
        assert.equal(verdict(engine, n), 0, phase + ' unlisted control');
    };
    check('before optimization');
    engine.optimize();
    check('after optimization');
    assert.equal(await engine.fromSelfie(structuredClone(await engine.toSelfie())), true);
    check('after restore');
});

test('Growing at any allocation preserves bucket and sequence links', async () => {
    const compiled = compile(4);
    async function load(capacity) {
        const engine = new StaticNetFilteringEngine();
        if ( capacity !== undefined ) {
            engine.filterData = new Int32Array(capacity);
        }
        await engine.init();
        engine.fromCompiled(new CompiledListReader(compiled));
        engine.freeze();
        const data = engine.filterData.slice(0, engine.filterDataWritePtr);
        engine.optimize();
        return data;
    }
    const expected = await load();
    // Vary the initial capacity to exercise every allocation boundary in
    // the small fixture, including the bucket's nested collection allocation.
    const failed = [];
    for ( let capacity = 2; capacity < expected.length; capacity++ ) {
        const actual = await load(capacity);
        if ( actual.length !== expected.length || actual.some((v, i) => v !== expected[i]) ) {
            failed.push(capacity);
        }
    }
    assert.deepEqual(failed, [], 'array capacities with missing links');
});
