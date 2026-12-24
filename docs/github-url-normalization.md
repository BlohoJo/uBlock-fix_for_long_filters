# GitHub download matching and URLhaus

## What the switch does

Set `normalizeGitHubURLs true` in Advanced settings and apply the change. It defaults to `false`. Only the [original Vivaldi Lite subscription](https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-vivaldi-online.txt) supplies the extra matches. No new list, remote lookup, permission or network redirect is needed.

A URLhaus entry can specify one spelling of a GitHub file. These four illustrative strings share a lookup key.

```text
raw.githubusercontent.com/owner/repo/main/path/File.zip
raw.githubusercontent.com/owner/repo/refs/heads/main/path/File.zip
github.com/owner/repo/raw/main/path/File.zip
github.com/owner/repo/raw/refs/heads/main/path/File.zip
```

The same four forms work separately for `master`. The comparison preserves case and never substitutes one branch for another. Only a normal top-level HTTPS GET reported by the browser can receive a new block. A query or fragment after the exact path is allowed. Another file, a longer path, a different ref, a lookalike host, credentials or an explicit nonstandard port cannot match this index. Browser URL parsing happens before the extension sees the request.

This is a conservative inference about paths. Git can have ambiguous short refs, branches can move and a file can be replaced. A matching spelling does not prove that the bytes are identical or malicious. A stale entry could affect a file that has since been cleaned up. Ordinary uBO rules still have their own case and separator behavior. Git clients, non-navigation downloads, XHR, scripts, API routes, releases, tags, commit IDs, percent-encoded paths, other branches and GitHub Enterprise do not receive expanded coverage. Exact rules for these requests keep working as before.

## Controls and implementation

- Ordinary matching runs first. A block or exception for the actual URL wins. Trusted sites, permanent and temporary strict-blocking bypasses keep their existing scope. A later redirect to a different host is a separate request.
- [The loader](../src/js/storage.js) takes successfully compiled plain positive `||…^$document` lines from the active, permitted subscription. It respects conditional compilation and drops fingerprints disabled by `$badfilter` across lists. Other subscriptions, mirrors, My filters and `$all` rules do not populate the alias index.
- [The index](../src/js/github-url-aliases.js) sorts exact ASCII keys and stores a source-form marker and an offset table. A binary search compares complete keys. No hash-only decision or second scan of the network engine is involved. [The request handler](../src/js/traffic.js) reports the original rule and the reason for the warning. It leaves the URL unchanged.
- Switching the option or changing the list selection rebuilds the engine. Each filter rebuild with the option enabled rereads the original Vivaldi text because ordinary compiled rules lose case. The local asset cache can supply it. The complete engine snapshot includes the index and is tied to the setting, selected lists and effective badlist decisions.
- Separately, [the compiler](../src/js/static-net-filtering.js) avoids using the same hostname token for large groups of literal GitHub paths. This optimization works with either setting, including for ordinary lists. Old snapshots and compiled lists are invalidated once. Token selection affects candidate lookup, leaving the original filter to make the decision.

If an unexpected warning appears, check the actual hostname and rule in the logger, switch the option off and apply the change. Do not test by visiting malware links.

## Offline verification, December 24, 2026

We verified the publisher’s [07:18:28 UTC snapshot](https://github.com/curbengh/urlhaus-filter/tree/848399f80fadba3385be13047a937113cb674ed8) against Git blob IDs. Vivaldi Lite contained 289,741 rules. SHA-256 for the Vivaldi file was `4b176978c03238220330dd97e36613f612e48a8db142e5cfb8438562d62b3d1d`.

| Input to the strict-blocking handler after snapshot restore | Off | On |
| --- | ---: | ---: |
| Direct GitHub URLs from the list | 285,842 / 285,842 | 285,842 / 285,842 |
| Four spellings for each of 216,383 eligible paths | 226,508 / 865,532 | 865,532 / 865,532 |
| Deliberately changed filenames blocked | 0 / 216,383 | 0 / 216,383 |

The first two rows overlap. The 639,024 additional matches are generated spellings. The experiment did not check whether they exist on GitHub or count unique threats. The negative controls check for overmatching and cannot establish a real-world false-positive rate.

| Median measurement | Off | On |
| --- | ---: | ---: |
| First list load | 3.27 s | 3.56 s |
| Second list rebuild using local assets | 1.79 s | 3.57 s |
| Restore cached engine | 62 ms | 73 ms |
| Retained heap and array buffers after first load, including test data | 208.1 MiB | 221.1 MiB |
| Unrelated page | 2.16 µs | 2.36 µs |
| Ordinary GitHub file page | 4.17 µs | 4.34 µs |
| Unlisted github.com raw path | 4.86 µs | 6.36 µs |
| Unlisted raw.githubusercontent.com path | 22.15 µs | 24.38 µs |
| GitHub download alias | 6.25 µs | 8.49 µs |
| Raw content alias | 22.40 µs | 28.27 µs |

Node.js 24.24.0, three fresh processes per mode, Vivaldi alone, memory-backed storage and simulated browser APIs. Per-request times use the median of five timed batches on repeated samples of 512 inputs per process. Setup times exclude the explicit optimization pass. The index payload occupied 13,469,950 bytes measured as ASCII plus 32-bit offsets. Rebuilds temporarily allocate additional memory. Results depend on hardware, input distribution and browser implementation. Small differences may be noise. An exploratory run before the path-token change took about 100 ms for a clean raw-host miss. The previous sample used shorter timed batches because those misses were expensive.

### Reproduce without contacting listed URLs

Use a local text copy of the original Vivaldi list. The benchmark reports aggregate JSON and never requests a listed URL. Use a fresh Node process for each mode. The ordinary regression suite uses synthetic fixtures and needs no list download.

```sh
UBO_4250_STRESS=1 node --test tests/*.test.mjs
node --expose-gc tools/benchmark-github.mjs off /path/to/urlhaus-filter-vivaldi-online.txt
node --expose-gc tools/benchmark-github.mjs on /path/to/urlhaus-filter-vivaldi-online.txt
```

The [request and policy tests](../tests/override-badlists.test.mjs) exercise warning details, exceptions, trusted sites, bypasses, disabled rules, list changes and cache restoration. [Route tests](../tests/github-url-aliases.test.mjs) check literal matching and token selection. These offline tests do not simulate every browser download flow.
