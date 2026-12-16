// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { BidiTrieContainer } from '../src/js/biditrie.js';

globalThis.self ??= globalThis;

const fetchWasm = async name => WebAssembly.compile(
    await readFile(new URL('../src/js/wasm/' + name + '.wasm', import.meta.url))
);

for ( const mode of [ 'JavaScript', 'WebAssembly' ] ) {
    test(mode + ' compaction preserves the tail of a full buffer', async () => {
        const trie = new BidiTrieContainer(() => 0);
        if ( mode === 'WebAssembly' ) {
            assert.ok(await trie.enableWASM(fetchWasm));
        }
        const root = trie.createTrie();
        const cellBytes = (trie.createTrie() - root) * 4;
        const pattern = 'test-123';
        // Fill the character section exactly, leaving just enough room
        // for add() to consume a cell without growing the backing buffer.
        // TRIE1, CHAR0 and CHAR1 are byte positions in the header.
        const TRIE1 = 2050, CHAR0 = 2051, CHAR1 = 2052;
        const end = trie.buf32[CHAR1];
        trie.storeString('a'.repeat(trie.buf8.length - end - pattern.length));
        const offset = trie.storeString(pattern);
        while ( trie.buf32[CHAR0] - trie.buf32[TRIE1] > 8 * cellBytes ) {
            trie.createTrie();
        }
        trie.setExtra(trie.add(root, offset, pattern.length), 1);
        trie.setHaystackLen(pattern.length);
        trie.haystack.set(new TextEncoder().encode(pattern));
        assert.equal(trie.matches(root, 0), 1);
        trie.optimize();
        assert.equal(trie.extractString(offset, pattern.length), pattern);
        assert.equal(trie.matches(root, 0), 1);
    });

    test(mode + ' splits both ways across the old 24-bit boundary', async () => {
        const trie = new BidiTrieContainer((l, r, ix) => ix);
        if ( mode === 'WebAssembly' ) {
            assert.ok(await trie.enableWASM(fetchWasm));
        }
        const root = trie.createTrie();
        const limit = 2 ** 24;
        trie.storeString('x'.repeat(limit - 3));
        const patterns = [ 'abc/token1', 'abc/token2', 'qbc/token1', 'zbc/token2' ];
        const entries = patterns.map((pattern, i) => {
            const offset = trie.storeString(pattern);
            const id = trie.add(root, offset, pattern.length, 4);
            const iextra = limit - 1 + i;
            trie.setExtra(id, iextra);
            return { pattern, iextra };
        });
        const check = () => {
            const all = Array.from(trie.trieIterator(root));
            assert.deepEqual(all.sort((a, b) => a.iextra - b.iextra), entries);
            for ( const { pattern, iextra } of entries ) {
                trie.setHaystackLen(pattern.length);
                trie.haystack.set(Buffer.from(pattern));
                assert.equal(trie.matches(root, 4), 1);
                assert.deepEqual([trie.$l, trie.$r, trie.$iu], [0, pattern.length, iextra]);
                trie.haystack[0] = 33;
                assert.equal(trie.matches(root, 4), 0);
            }
        };
        check();
        trie.optimize();
        const snapshot = structuredClone(await trie.toSelfie());
        trie.reset();
        assert.equal(await trie.fromSelfie({ ...snapshot, version: 2 }), false);
        assert.equal(await trie.fromSelfie(snapshot), true);
        check();
    });
}

test('Reject a cached matcher without the new layout version', async () => {
    // Isolate the class's cached module promise from the other tests.
    const { BidiTrieContainer: Trie } = await import('../src/js/biditrie.js?old');
    const trie = new Trie(() => 0);
    const empty = Uint8Array.of(0, 97, 115, 109, 1, 0, 0, 0);
    assert.equal(await trie.enableWASM(() => WebAssembly.compile(empty)), false);
    assert.equal(trie.wasmMemory, null);
    assert.equal(trie.matches, Trie.prototype.matches);
});

test('Oversized growth fails before it can wrap or change the buffer', () => {
    const trie = new BidiTrieContainer(() => 0);
    const old = trie.buf8;
    assert.throws(() => trie.growBuf(0, 2 ** 31), RangeError);
    assert.equal(trie.buf8, old);
});
