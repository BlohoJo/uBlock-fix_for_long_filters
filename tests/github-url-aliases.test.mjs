// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GitHubAliasBuilder, matchGitHubAlias } from '../src/js/github-url-aliases.js';
import { AstFilterParser } from '../src/js/static-filtering-parser.js';
import { CompiledListWriter } from '../src/js/static-filtering-io.js';
import { FilterCompiler, MAX_TOKEN_LENGTH } from '../src/js/static-net-filtering.js';

function build(lines) {
    const b = new GitHubAliasBuilder();
    for ( const line of lines ) { b.add(line, line); }
    return b.finish({ goodFilters: new Set(lines), badFilters: new Set() });
}

function forms(path, ref = 'main') {
    const a = 'raw.githubusercontent.com/owner/repo/';
    const b = 'github.com/owner/repo/raw/';
    return [ a, a + 'refs/heads/', b, b + 'refs/heads/' ]
        .map(prefix => prefix + ref + '/' + path);
}
const rule = target => '||' + target + '^$document';

test('Every supported spelling maps to exactly its original rule', () => {
    for ( const ref of [ 'main', 'master' ] ) {
        const all = forms('lib/a-b_c.~zip', ref);
        for ( const original of all ) {
            const index = build([ rule(original) ]);
            for ( const target of all ) {
                for ( const end of [ '', '?raw=true', '#fragment' ] ) {
                    const found = matchGitHubAlias(index, 'https://' + target + end);
                    assert.equal(found, original === target ? undefined : rule(original));
                }
            }
        }
    }
});

test('Reject unrelated hosts, routes, refs, ambiguous paths and extended options', () => {
    const all = forms('lib/File.zip');
    const a = all[0], b = all[3];
    const index = build([ rule(a) ]);
    const misses = [
        'user@' + b, 'www.' + b, b.replace('.com/', '.com.example/'),
        b.replace('.com/', '.com:8443/'), b.replace('owner', 'other'),
        b.replace('repo', 'repo2'), b.replace('main', 'master'),
        b.replace('main', 'MAIN'), b.replace('File', 'file'),
        b.replace('heads', 'tags'), b.replace('raw', 'blob'),
        b.replace('raw', 'releases/download'), b.replace('raw/', ''),
        b.replace('github.com', 'raw.githubusercontent.com'),
        b.replace('lib/', 'lib%2F'), b.replace('lib/', 'lib//'),
        b.replace('lib/', 'lib/./'), b.replace('lib/', 'lib/x/../'),
        b.replace('lib/', 'lib\\'), b + '.bak', b + '/more', b + '/',
        'github.com/?q=' + b, 'example.test/#' + b,
    ];
    for ( const miss of misses ) {
        assert.equal(matchGitHubAlias(index, 'https://' + miss), undefined, miss);
        assert.equal(matchGitHubAlias(build([ rule(miss) ]), 'https://' + a), undefined, miss);
    }
    assert.equal(matchGitHubAlias(index, 'http://' + b), undefined);
    for ( const line of [
        '@@' + rule(a), '!' + rule(a), rule(a) + ',badfilter', rule(a) + ',domain=test',
        rule(a).replace('document', 'script'), rule(a).replace('document', 'all'),
        rule(a).replace('/lib/', '/*/'), rule(a).replace('main', 'test'),
        rule(a).replace('main', 'refs/tags/main'), rule(a).replace('main', '0123456789'),
    ] ) {
        assert.equal(build([ line ]), undefined, line);
    }
});

test('Packed keys keep prefix ordering and deduplicate equivalent forms', () => {
    const paths = [ 'a', 'a0', 'a1', 'a2', 'a9', 'a.b', 'a/a', 'a-b', 'a~' ];
    const index = build(paths.flatMap(path => forms(path).slice(0, 2).map(rule)));
    assert.equal(index.offsets.length, paths.length + 1);
    for ( const path of paths ) {
        const a = forms(path);
        assert.equal(matchGitHubAlias(index, 'https://' + a[2]), rule(a[0]));
    }
});

test('GitHub path tokens distribute rules without changing disabled fingerprints', () => {
    const parser = new AstFilterParser({ maxTokenLength: MAX_TOKEN_LENGTH });
    const compiler = new FilterCompiler();
    const writer = new CompiledListWriter();
    compiler.start(writer);
    const compile = s => {
        parser.parse(s);
        assert.ok(compiler.compile(parser, writer));
        return writer.last();
    };
    for ( const host of [ 'github.com', 'raw.githubusercontent.com' ] ) {
        const first = rule(host + '/alice/pkg/main/a.txt');
        const second = rule(host + '/bob/pkg/main/a.txt');
        const a = compile(first);
        assert.notEqual(JSON.parse(a)[1], JSON.parse(compile(second))[1]);
        assert.equal(compile(first + ',badfilter'), a);
    }
    compiler.finish(writer);
    parser.finish();
});
