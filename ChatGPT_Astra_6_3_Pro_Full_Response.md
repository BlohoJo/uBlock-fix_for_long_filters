Snapshots examined:
  - `uBlock-master-current-7985217.zip`: Current master ([commit #7985217](https://github.com/gorhill/uBlock/commit/7985217429bf342630c118c41bd30d40f79b67e9))
  - `uBlock-release-1_77_5rc1-015bc8b.zip`: Latest release v1.77.5rc1 ([commit #015bc8b](https://github.com/gorhill/uBlock/tree/015bc8b4bbfa15777452e9266e43ba28540f5e2f))

Both snapshots and both release packages use the same trie code. It packs a string offset into 24 bits, so an offset of 16,777,216 bytes can corrupt the stored length. A second 24-bit check can misread a filter-condition index. I’ll test both boundaries while keeping TypedArrays and the WebAssembly matcher.

We reproduced the reported exception failure on both snapshots. After optimization, the original engine blocked the script on `c14.co.il` and `mako.co.il` and missed a separate blocking rule. The test uses the reported exception and synthetic filler, so it runs offline without visiting flagged URLs.

The patch now passes the exception and blocking tests in JavaScript and WebAssembly. We also tested the engines extracted from both browser packages with their bundled lists and 180,284 generated rules. The patched engines kept the correct decisions after optimization and cache restore. I’m checking performance and trying to verify the result against a historical URLhaus snapshot.

I recovered the December 8 URLhaus list from GitHub and verified its file hash. With all 180,284 rules, the 1.77.4 engine reproduced the reported failure. The supplied release candidate already handles that snapshot through an upstream change for long patterns. Adding more rules still broke the unpatched release candidate, while the patched engine passed.

Changing only where the exception loaded explained the intermittent behavior. In the 1.77.4 replay, it worked at byte 553,761 and failed at byte 18,227,797. The revised trie passed at both positions. I also found a separate mixed-case matching bug in the new long-pattern code and will keep that fix in its own commit for review.

All 18 tests passed on patched copies of both source snapshots. The original code failed nine of the 12 engine-level checks, including the mixed-case tests. I’ll put the fixes and documentation on a dedicated branch in your fork, leave `master` unchanged, and keep the browser test packages separate from the source changes.

The trie change preserved all 10,000 benchmark decisions and used about 75 KiB more memory with the bundled Chromium lists. The separate case fix changed six decisions, and all six matched 1.77.4’s behavior. Matching speed was similar in Node. I haven’t measured browser performance.

I verified that the fork’s branch points to the tested source tree and that `master` is unchanged. I’m checking the downloadable kit now. It includes a release patch, unsigned test builds, and offline checks. The default URLhaus subscription and `badlists.txt` restrictions remain unchanged.

**We reproduced the problem, identified its underlying cause, and implemented a fix that retains TypedArrays and WebAssembly.**

The changes are committed to your GitHub fork. Your `master` branch remains untouched.

## 1. The fix

- [Patched GitHub branch — fix/biditrie-4250](https://github.com/BlohoJo/uBlock/tree/fix/biditrie-4250)
- [Complete source code changes](https://github.com/BlohoJo/uBlock/compare/master...fix/biditrie-4250)
- [Technical documentation and investigation results](https://github.com/BlohoJo/uBlock/blob/fix/biditrie-4250/docs/biditrie-4250.md)

## 2. What was actually going wrong?

The limitation originates in how uBO packs information into its TypedArrays. **TypedArrays themselves can accommodate considerably more data.**

The original bidirectional trie stores two values inside a single 32-bit integer.

| Field | Original implementation | Revised implementation |
|---|---:|---:|
| Character offset | 24 bits | 32 bits |
| Segment length | 8 bits | 32 bits |
| Condition index | 24 usable bits | 32-bit field |
| Memory per trie cell | 12 bytes | 16 bytes |

The original character offset overflows at **16 MiB (16,777,216 bytes)**.

Once that happens, the matching engine can read the wrong characters and silently disregard both exception rules and blocking rules.

The replacement separates these fields while preserving the existing matching algorithm.

## 3. We reproduced the original incident

I recovered the actual [December 8 URLhaus Vivaldi blocklist](https://github.com/uBlockOrigin/uAssets/blob/f55aaaec744b6eb75bbb3ec2195f6da2a9f0f1f0/thirdparties/urlhaus-filter/urlhaus-filter-online.txt) containing **180,284 entries**, matching the number reported in [issue #4250](https://github.com/uBlockOrigin/uBlock-issues/issues/4250).

We tested the exact EasyList Hebrew exception from the report against the historical 1.77.4 filtering engine.

| Test | Original | Patched |
|---|---|---|
| Exception loaded before URLhaus | Pass | Pass |
| Exception loaded after URLhaus | **Fail** | Pass |
| Exception after cache restoration | **Fail** | Pass |
| Release candidate with additional list pressure | **Fail** | Pass |
| Condition index exceeding 24 bits | **Fail** | Pass |
| Full-buffer compaction | **Fail** | Pass |

This also explains the apparently intermittent nature of the problem. Changing the order in which subscription lists loaded could move the affected rules across the overflow boundary.

### An important development upstream

Raymond Hill already implemented [a mitigation on December 14](https://github.com/gorhill/uBlock/commit/60517b083b272a2c8fdffefbece6bdfcd431626b), moving plain patterns of 60 characters or longer into separate storage.

That mitigation successfully handles the historical December 8 list. However, we demonstrated that both supplied source snapshots still overflow under additional list pressure.

Our patch addresses the underlying representation limit.

## 4. Performance

The team benchmarked 142,102 network filters using 10,000 distinct request scenarios.

| Measurement | Original | Patched |
|---|---:|---:|
| Compacted bidi-trie memory | 772,791 bytes | 849,615 bytes |
| JavaScript matching | 7.26 µs/request | 7.25 µs/request |
| WebAssembly matching | 7.97 µs/request | 7.51 µs/request |

The additional memory consumption was approximately **75 KiB** for the tested filter configuration.

Timing varied between runs, so I would characterize performance as comparable. There is insufficient evidence to claim a speed improvement.

## 5. Testing and additional bugs

The independent bug checker and trie specialist completed:

- **18/18 passing regression tests** on patched master.
- **18/18 passing regression tests** on patched 1.77.5rc1.
- **2,268,568 randomized matching comparisons** across JavaScript and WebAssembly.
- Cache serialization and restoration tests.
- Tests using both supplied browser release packages.

We also discovered and corrected two additional problems.

- Buffer compaction could discard character data when the buffer was completely full.
- The newly introduced long-pattern matcher could incorrectly disregard mixed-case URLs. This correction has its [own separate commit](https://github.com/BlohoJo/uBlock/commit/c3f0c93860765f9b74e030104baeef4f73f22209).

## 6. Downloadable verification kit

**[uBO-4250-Verification-Kit.zip](https://github.com/BlohoJo/uBlock/blob/fix/biditrie-4250/uBO-4250-Verification-Kit.zip)**

The archive contains:

- Patched Firefox 1.77.5rc1 test build, unsigned.
- Patched Chromium 1.77.5rc1 unpacked test build.
- Binary-compatible Git patch.
- Regression and benchmarking scripts.
- Historical reproduction tools.
- Windows PowerShell instructions.
- Test results and SHA-256 checksums.

## 7. Remaining limitations

There are several important qualifications.

- The browser packages were tested through their actual filtering-engine code in Node.js. Live browser installation and page-load testing remain unverified.
- The revised implementation explicitly guards against combined trie storage exceeding 2 GiB. Practical browser memory limits may be lower.
- The separate hostname trie has its own packed storage limitations, which this patch leaves unchanged.
- The existing URLhaus subscription settings and `badlists.txt` restrictions remain intact. **Installing these test builds does not automatically restore the full URL-based blocklist.**

I have not submitted anything to Raymond Hill or opened an upstream pull request.

**My recommendation is to retain TypedArrays.** The evidence from this investigation supports fixing the packed storage representation while preserving uBO's existing architecture. The implementation is substantially less invasive than rewriting the filtering engine, and the measured memory overhead appears reasonable.

## 8. Building Release of uBlock fix/biditrie-4250 Branch

The `main.yml` release workflow now runs the regression suite, builds the Firefox XPI and Chromium ZIP, and saves both on the Actions run before creating the draft release. I’m testing the build steps locally with the release assets you supplied, including the existing tag-triggered path.

I successfully updated `main.yml` directly on GitHub for both branches of your fork.

- [master — updated workflow](https://github.com/BlohoJo/uBlock/blob/master/.github/workflows/main.yml)
- [fix/biditrie-4250 — updated workflow](https://github.com/BlohoJo/uBlock/blob/fix/biditrie-4250/.github/workflows/main.yml)

GitHub requires the manual workflow trigger to exist on the default branch, which is why I updated both.

## How to build your release

1. Open [**Actions → uBO release**](https://github.com/BlohoJo/uBlock/actions/workflows/main.yml).
2. Click **Run workflow**.
3. Select `fix/biditrie-4250` from the branch dropdown.
4. Click the green **Run workflow** button.
5. Once completed, visit [**your Releases page**](https://github.com/BlohoJo/uBlock/releases).

The workflow automatically:

- Runs all 18 regression tests.
- Downloads the current filter assets.
- Builds the Firefox `.xpi` and Chromium `.zip`.
- Generates SHA-256 checksums.
- Creates a uniquely named **draft prerelease**.
- Makes the packages available as downloadable Actions artifacts as well.

## Testing in Firefox

The Firefox build has a separate extension ID to prevent conflicts with your official installation. It is unsigned, so use `about:debugging` → **This Firefox** → **Load Temporary Add-on** to load the XPI.

**Validation:** Both manual and tag-based build paths passed local testing, including package integrity checks. GitHub confirms the workflow is active. I have left the first live Actions run for you to initiate.
