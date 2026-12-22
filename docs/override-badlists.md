# URLhaus Vivaldi and per-list exceptions

This fork adds `overrideBadlists` to uBlock Origin's **Advanced settings**.
It applies to the Firefox and Chromium Manifest V2 builds. The [large-list
trie fix](biditrie-4250.md) is also included.

## Default behavior

On a new profile or after a full reset, open **Filter lists** to check the
two entries.

| Section | List | Selected |
| --- | --- | --- |
| Malware protection, security | Online Malicious URL Blocklist | Yes |
| Custom | Online Malicious URL Blocklist (Vivaldi) | Yes |

The host list ships with the extension and covers embedded requests to
listed hosts. The Custom entry downloads from the GitLab URL below and
adds path-specific rules for top-level navigation. Check for a successful
download and a nonzero active filter count. If that download fails, the
bundled list remains available. The normal updater handles both lists.
You can uncheck either list independently or remove the Custom entry.

## Enabling both lists in an existing profile

Saved selections and imports take precedence, even if all lists are off.
You can switch without resetting uBO or losing your filters.

1. Under **Filter lists → Malware protection, security**, select
   **Online Malicious URL Blocklist**. Earlier fork profiles may have it off.
2. Under **Custom**, select **Online Malicious URL Blocklist (Vivaldi)**.
   If it is missing, use **Import…** and paste the direct URL below.
3. Click **Apply changes**. Verify the source and active filter count.
   Once the direct subscription is working, disable or remove any temporary
   mirror and apply the changes again.

```text
https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-vivaldi-online.txt
```

## Editing the exceptions

Open **Settings**, enable **I am an advanced user**, then click the gears
beside it. Edit the existing line and click **Apply changes**. The fork
ships with this value.

```text
overrideBadlists https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-vivaldi-online.txt
```

Use one line. Separate additional URLs with spaces or `|`. For example,
this line allows the original source and a second URL.

```text
overrideBadlists https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-vivaldi-online.txt|https://curbengh.github.io/malware-filter/urlhaus-filter-vivaldi.txt
```

Each URL must match a complete entry in `badlists.txt`, including the
scheme, path, case and query string. There are no wildcard, domain or
prefix matches. Adding an exception alone does not subscribe you to
another list. Import it separately under **Custom**. Managed settings take
precedence over local edits.

To turn off **all** exceptions, including the fork's default, use this line.
Deleting the whole line restores the default.

```text
overrideBadlists unset
```

Applying an edit reloads filtering. Normal badlisted subscriptions can
stay checked and download metadata while their rules are ignored. Entries
marked `remove` are dropped and must be imported again if you later allow
them. To return to domain-only protection, check the stock list and
uncheck or remove Vivaldi under **Filter lists**. Apply those changes too.

## Scope and tests

uBO keeps the upstream badlists file and continues to update it. Exceptions
only affect the matching list's eligibility for import, update and
compilation. They grant no extra permission to use filters requiring trust.
A list can be restricted for reasons unrelated to its size. Review its
source and contents before making an exception.

The engine checks the selection and effective restrictions before reusing
a saved snapshot. Changes to a suppressed list invalidate its old compiled
rules so re-enabling the list uses the updated contents.

For the offline regression suite, use Node.js 24 at the repository root.

```sh
node --test tests/override-badlists.test.mjs
```

To test a branch build, go to **Actions → uBO release → Run workflow** and
select the branch containing this change. The workflow runs all regression
tests and produces an unsigned Firefox XPI, a Chromium ZIP and checksums.
Use a separate browser profile for testing. For Firefox, load the XPI
temporarily through `about:debugging`. For a browser supporting Manifest V2,
extract the ZIP and load the `uBlock0.chromium` directory as an unpacked extension.
