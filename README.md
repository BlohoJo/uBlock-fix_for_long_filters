# uBlock Origin fork for long filters

This independent, AI-assisted fork of [uBlock Origin](https://github.com/gorhill/uBlock) tests large filter lists and per-list exceptions. It uses both URLhaus Lite formats in one extension. The upstream project does not distribute or support these builds.

> **Unsigned test build · 1.77.5.103**
>
> The browser extension manager shows `1.77.5.103`. The uBO dashboard displays `1.77.5rc3` using the extension’s version format. This is a fork build based on the earlier 1.77.5rc1 code. Use a separate test profile. For everyday browsing, choose a [supported upstream build](https://github.com/gorhill/uBlock#readme).

## Check your filter lists

On a fresh profile or after a full reset, open **Dashboard → Filter lists**. Both entries are selected by default.

| Section | List | What it covers |
| --- | --- | --- |
| Malware protection, security | **Online Malicious URL Blocklist** | The bundled AdGuard Home/Pi-hole Lite list blocks requests to listed hosts and IP addresses, including embedded scripts and frames. |
| Custom | **Online Malicious URL Blocklist (Vivaldi)** | Vivaldi Lite adds top-level navigation rules for specific paths on shared sites such as GitHub. It downloads separately. |

**Upgrading from the earlier fork?** Saved list choices take precedence, even if you disabled every list. If you previously used Vivaldi alone, check **Online Malicious URL Blocklist** under **Malware protection, security** and click **Apply changes**. Leave the Vivaldi entry selected under **Custom**. No reset is needed.

If Vivaldi is missing, use **Custom → Import** and enter the address below. Apply the change, check for a successful update and a nonzero active filter count, then remove any duplicate mirror. If that download fails on a fresh profile, the bundled host list still works once startup finishes. You can disable either list independently.

```text
https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-vivaldi-online.txt
```

The two feeds complement each other. Neither scans downloaded files or covers traffic from external tools such as Git. The larger list takes more memory and can slow filter updates and some GitHub navigation checks. For a lighter setup, keep the host list and uncheck Vivaldi.

## Optional GitHub download matching

Enable **Settings → I am an advanced user**, open the gears beside it, edit the following line and click **Apply changes**.

```text
normalizeGitHubURLs true
```

The default is `false`. Allow time for the filters to reload. Keep the original Vivaldi Lite subscription above selected and up to date. This option only adds checks for top-level HTTPS GET requests. A matching GitHub download can now show the usual warning with the original URLhaus rule, even if the download uses another supported spelling. Setting the option back to `false` removes the extra check.

The comparison keeps the exact owner, repository, branch (`main` or `master`) and file path. It recognizes GitHub’s raw download route and raw content host, with and without `refs/heads/`. It leaves the requested URL untouched. Release assets, repository pages, tags, commit IDs, encoded paths and other branches get ordinary filtering only. Existing exceptions for the actual request still apply. An exception on one host does not grant access on the other.

See [coverage, tradeoffs and offline tests](docs/github-url-normalization.md). On the December 24 sample, enabling this option cost about 13 MiB of retained memory and 1.8 seconds on a filter rebuild from cached lists. Restoring an existing engine snapshot was much faster.

## What changed in this build

The compiler now prefers a specific path token over a shared GitHub hostname when indexing literal paths on the two download hosts. This performance change applies in both modes. It keeps existing rules and invalidates older compiled caches once. The fork still selects both URLhaus lists on a new profile.

### Earlier fixes

The [previous test build](https://github.com/BlohoJo/uBlock-fix_for_long_filters/commit/10cd21e5bdc425a9b3901dd1e13c84026dfd61de) could count a filter and then lose the link needed to match it. When an allocation replaced the filter data array, a write could land in the discarded array. The engine now completes the allocation before writing the link. It rebuilds older engine snapshots automatically, so the first load after upgrading can take longer.

The earlier [#4250 fix](docs/biditrie-4250.md) is also included. It keeps typed arrays and widens the bidirectional trie’s offset, length and condition fields. A trie cell grows from 12 to 16 bytes. The fork also corrects case handling for long plain patterns.

[Upstream 1.78.0](https://github.com/gorhill/uBlock/releases/tag/1.78.0) includes its own mitigation for [issue #4250](https://github.com/uBlockOrigin/uBlock-issues/issues/4250) and uses the host-based feed. The [maintainer’s explanation](https://github.com/uBlockOrigin/uBlock-issues/discussions/4266#discussioncomment-20432805) describes the speed and memory tradeoff for typical filter lists.

## Advanced settings

Open **Settings**, enable **I am an advanced user**, then click the gears beside it. The fork allows one exact subscription URL by default.

```text
overrideBadlists https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-vivaldi-online.txt
```

Enter complete URLs on one line, separated by spaces or `|`, then click **Apply changes**. Other `badlists.txt` restrictions remain active. An exception permits an import. It does not subscribe you to additional lists or grant trusted-filter privileges. Managed settings take precedence.

To turn off all exceptions, use `overrideBadlists unset`. Deleting the line restores the default exception. For host-only filtering, also uncheck or remove Vivaldi in **Filter lists** and keep the host list selected. See [settings, policy and rollback](docs/override-badlists.md).

## Test the packages

Use a clean profile without sensitive accounts or another active blocker. These builds have broad access to pages and network requests. Check the source commit and compare the downloaded packages with their matching SHA-256 sums.

- **Firefox and Firefox Developer Edition** — Open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on** and select the unsigned XPI. [Temporary installations](https://extensionworkshop.com/documentation/develop/temporary-installation-in-firefox/) end on restart. The test add-on has a separate ID from official uBO.
- **Chromium variants** — The browser must support unpacked Manifest V2 extensions with blocking web requests. Extract the ZIP, open the extensions manager, enable **Developer mode**, choose **Load unpacked**, and select the extracted `uBlock0.chromium` folder containing `manifest.json`.
- **Updates** — Update the extension manually. Filter-list updates use uBO’s own updater. To finish testing, remove the extension or discard the test profile.

Use harmless test cases. Do not visit destinations from a malware list. For a fork-specific report, include the commit, browser version, operating system, list selection and whether it was a fresh start or a restart. Omit personal data and live malware URLs.

## Build and verify

The [manual Actions workflow](.github/workflows/main.yml) runs the regression suite, uses the separate test identity and creates both packages and checksums. Select **Actions → uBO release → Run workflow** and choose the branch to test.

To run the offline suite from the repository root, use Node.js 24.

```sh
UBO_4250_STRESS=1 node --test tests/*.test.mjs
```

In PowerShell, set `$env:UBO_4250_STRESS = '1'` first, then run `node --test tests/*.test.mjs`. The [array-growth tests](tests/filter-data-growth.test.mjs) use synthetic rules and exercise cache restoration. The [selection tests](tests/override-badlists.test.mjs) cover upgrades, download failure, managed policy and per-list exceptions. The older verification archive documents the original trie experiments.

## Credits and license

Thanks to Raymond Hill, the [uBO contributors](https://github.com/gorhill/uBlock), [URLhaus](https://urlhaus.abuse.ch/) and the [filter-list maintainers](https://github.com/curbengh/urlhaus-filter). See the [upstream documentation](https://github.com/gorhill/uBlock/wiki), [manifesto](MANIFESTO.md) and [GPLv3 license](LICENSE.txt). Third-party assets retain their respective terms.
