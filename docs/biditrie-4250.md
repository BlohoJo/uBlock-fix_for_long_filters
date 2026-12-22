# Large URL filter lists and the bidirectional trie

[Issue 4250](https://github.com/uBlockOrigin/uBlock-issues/issues/4250) and
[discussion 35748](https://github.com/uBlockOrigin/uAssets/discussions/35748)
report a script exception that sometimes disappears. A rule can work before
optimization and fail after the engine moves it into a trie. Both blocking
rules and exceptions use this code.

## Reproducing the failure

The offline replay used the [1.77.4 engine](https://github.com/gorhill/uBlock/tree/107ff911f2c091fb38ef9b3d3c7e84e2d0eb18fa),
the default lists from the 1.77.5rc1 Firefox package with the URLhaus entry
replaced by the [December 8 Vivaldi snapshot](https://github.com/uBlockOrigin/uAssets/blob/f55aaaec744b6eb75bbb3ec2195f6da2a9f0f1f0/thirdparties/urlhaus-filter/urlhaus-filter-online.txt),
and the exact 20-domain exception in the issue. The snapshot has 180,284
entries and Git blob ID `ff2d7ae0540b484eb6f8ff3b47b853b2a7fe5581`. The replay
reconstructs the load conditions without needing a user's browser profile.
All requests were strings passed to the filtering engine offline.

The test requests `imasdk.googleapis.com/js/sdkloader/ima3.js` as a script.
Both listed origins, `www.c14.co.il` and `www.mako.co.il`, should get an
exception. An unrelated origin should remain blocked. The table shows the
result for both listed origins after optimization and after restoring a
snapshot. The control stayed blocked in every row.

| Engine and load order | Character pool in bytes | Result on listed origins |
| --- | ---: | --- |
| 1.77.4, exception before URLhaus | 18,227,839 | Allowed |
| 1.77.4, exception after URLhaus | 18,227,839 | Incorrectly blocked |
| 1.77.4, same late load with the revised trie adapted to its synchronous cache API | 18,227,839 | Allowed |
| 1.77.5rc1 or 7985217, same late load | 558,716 | Allowed |
| 1.77.5rc1 or 7985217, add 16,384 generic 1,024-byte patterns before the exception | 17,335,932 | Incorrectly blocked |
| Patched engine with the same extra patterns | 17,335,932 | Allowed |

In the late 1.77.4 run the target pattern started at byte **18,227,797**.
The old segment descriptor kept only 24 offset bits. The pattern’s base
offset reduces to 1,450,581 in 24 bits. A segment starting 25 bytes into
the pattern would therefore read from 1,450,606 instead of 18,227,822.
The 3,153,584 filter-data words in this run were
well below the separate condition-index limit. Changing the order moved the
pattern below the offset limit. The domain syntax stayed identical.

Upstream [moved long plain patterns to a separate store](https://github.com/gorhill/uBlock/commit/60517b083b272a2c8fdffefbece6bdfcd431626b).
That explains why the historical list alone now passes. Short plain patterns
and generic patterns can still fill the shared character pool. A second
failure occurs when a condition sequence has a word index at or above
2²⁴. The old matcher interprets it as a segment. These limits depend on
compiled data, so a fixed line count cannot predict either failure.

## Change and compatibility

The backing buffer, the Uint8Array and Uint32Array views, and the matching
algorithm remain in place. Each cell grows from 12 to 16 bytes. The new
fourth word is zero at a boundary and positive for a segment.

| Byte offset | Segment | Boundary |
| ---: | --- | --- |
| 0 | Next cell on match | Right continuation |
| 4 | Alternative | Left trie |
| 8 | Byte offset relative to the character pool | Extra condition index or sentinel 0 or 1 |
| 12 | Length | Zero |

The same layout is used for insertion, splitting in both directions,
iteration, JavaScript matching and optional WebAssembly matching.
Compaction can no longer shift characters past the end of a full buffer.
The extension snapshot marker is 74, the network engine version is 12 and
the trie version is 3. Old snapshots must be rebuilt. The compiled filter
format is unchanged. An incompatible Wasm module leaves JavaScript active.

A separate array-growth fix invalidates snapshots made with markers 73
and 11. When allocation replaces the filter data array, a write started
before allocation can update the discarded array. The engine now allocates
each sequence or collection before storing its link in the current array.
Run `node --test tests/filter-data-growth.test.mjs` to check this behavior
with synthetic document rules, including a snapshot round trip.

A separate change restores case-insensitive matching for long plain URL
patterns. Both searches in `FilterPatternPlainLong` use the same normalized
URL as shorter patterns. Explicit case-sensitive regular expressions still
use the original URL.

The engine still stores offsets in signed 32-bit filter data. Growth beyond
2 GiB of combined trie storage raises a RangeError before rounding can
wrap. Available memory and browser limits can be lower. The separate
hostname trie in `hntrie.js` has its own packed representation. The trie changes leave
the hostname trie, `badlists.txt` and the packaged Wasm configuration intact.
See [URLhaus defaults and exceptions](override-badlists.md) for the separate
list-selection changes.

## Running the tests

Use Node.js 22 or later at the repository root. No dependencies, downloads
or network requests are required.

```sh
node --test tests/biditrie.test.mjs tests/issue-4250.test.mjs tests/long-pattern.test.mjs tests/filter-data-growth.test.mjs
```

For the additional load tests, set `UBO_4250_STRESS=1` before the same
command. In PowerShell use `$env:UBO_4250_STRESS = '1'`. These cases compile
284,355 and 284,360 distinct 59-byte patterns on opposite sides of the
limit. The smaller condition-index test advances the allocator to exercise
the boundary without first compiling millions of words.

To verify the checked-in binary with [WABT](https://github.com/WebAssembly/wabt),
run the following commands from the repository root on a system with
`wat2wasm` and `cmp`.

```sh
wat2wasm src/js/wasm/biditrie.wat -o /tmp/biditrie-4250.wasm
cmp src/js/wasm/biditrie.wasm /tmp/biditrie-4250.wasm
```

## Cost observed in Node.js

With 142,102 network filters from nine bundled Chromium lists, the compacted
trie used 849,615 bytes versus 772,791 bytes, an increase of 76,824 bytes
(about 75 KiB). Allocated capacity increased by one 128 KiB page. This
measures one data structure. It excludes other engine storage and the browser.

The trie-only change preserved all 10,000 decisions on a deterministic mix
of matching URLs, misses and exceptions. Adding the case fix changed six
mixed-case requests from no match to block. All six agreed with 1.77.4.
In a final paired run, median times per request were 7.26 to 7.25 µs in
JavaScript and 7.97 to 7.51 µs with the Wasm trie. The test alternated
builds, warmed up for five batches, and measured 14 batches of 40,000
requests per build and mode on Node 24.24.0, Linux x64. Timings varied
between runs. They support similar throughput on this workload. Browser
startup, extension installation and real page loads remain unmeasured.
