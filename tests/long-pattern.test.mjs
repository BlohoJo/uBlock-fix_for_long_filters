// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AstFilterParser } from '../src/js/static-filtering-parser.js';
import { CompiledListReader, CompiledListWriter } from '../src/js/static-filtering-io.js';
import { FilteringContext } from '../src/js/filtering-context.js';
import { FilterCompiler, MAX_TOKEN_LENGTH, StaticNetFilteringEngine } from '../src/js/static-net-filtering.js';

globalThis.self ??= globalThis;

for ( const n of [ 59, 60, 120, 1024 ] ) {
    test('Plain URL patterns ignore case at length ' + n, async () => {
        const engine = new StaticNetFilteringEngine();
        const parser = new AstFilterParser({ maxTokenLength: MAX_TOKEN_LENGTH });
        const compiler = new FilterCompiler();
        const writer = new CompiledListWriter();
        const path = 'files.test/download/MiXeD/'.padEnd(n, 'a');
        for ( const rule of [
            '||' + path + '$script',
            '@@||' + path + '$script,domain=allowed.test',
            '/OnlyThisCase/$match-case',
        ] ) {
            parser.parse(rule);
            assert.ok(parser.isNetworkFilter() && compiler.compile(parser, writer), rule);
        }
        engine.fromCompiled(new CompiledListReader(writer.toString()));
        engine.freeze();
        engine.optimize();
        const match = (url, origin = 'other.test') =>
            engine.matchRequest(new FilteringContext().fromDetails({
                url: 'https://' + url,
                originURL: 'https://' + origin + '/',
                type: 'script',
            }));
        const check = () => {
            for ( const url of [ path, path.toLowerCase(), path.replace('MiXeD', 'MIXED') ] ) {
                assert.equal(match(url), 1);
                assert.equal(match(url, 'allowed.test'), 2);
            }
            assert.equal(match(path.slice(0, -1) + 'b'), 0);
            assert.equal(match('files.test/OnlyThisCase'), 1);
            assert.equal(match('files.test/onlythiscase'), 0);
        };
        check();
        const snapshot = structuredClone(await engine.toSelfie());
        assert.equal(await engine.fromSelfie(snapshot), true);
        check();
    });
}
