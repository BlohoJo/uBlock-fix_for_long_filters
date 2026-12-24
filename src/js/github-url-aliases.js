// SPDX-License-Identifier: GPL-3.0-or-later
// Additional document matches for the fork's URLhaus Vivaldi subscription.
// Inputs are filter text and browser URLs. Never fetch or rewrite a URL.

// Keep the host and route paired. Only use unambiguous literal path segments.
// The owner, repository, branch and file path retain their original case.
const rawHost = 'raw.githubusercontent.com/';
const webHost = 'github.com/';
const reRoute = /^([A-Za-z0-9-]+\/[A-Za-z0-9_.-]+\/)(raw\/)?(refs\/heads\/)?((?:main|master)\/[A-Za-z0-9_.~/-]+)$/;
const reUnsafe = /(?:^|\/)\.{1,2}(?:\/|$)|\/\/|\/$/;

function parseRoute(target) {
    const web = target.startsWith(webHost);
    if ( web === false && target.startsWith(rawHost) === false ) { return; }
    const path = target.slice(web ? webHost.length : rawHost.length);
    const m = reRoute.exec(path);
    if ( m === null || web !== (m[2] !== undefined) || reUnsafe.test(path) ) {
        return;
    }
    const form = (web ? 2 : 0) + (m[3] ? 1 : 0);
    return { key: m[1] + m[4], form };
}

const suffix = '^$document';

// The ordinary compiler supplies one fingerprint for this exact rule shape.
// Keep it only until all lists' $badfilter declarations are available.
export class GitHubAliasBuilder {
    records = [];
    fingerprints = [];

    add(line, fingerprint) {
        if ( line.startsWith('||') === false || line.endsWith(suffix) === false ) {
            return;
        }
        const route = parseRoute(line.slice(2, -suffix.length));
        if ( route === undefined ) { return; }
        // The marker sorts before every legal path character. This keeps
        // a key before longer keys that have it as a prefix.
        this.records.push(route.key + String.fromCharCode(33 + route.form));
        this.fingerprints.push(fingerprint);
    }

    finish(engine) {
        const { records, fingerprints } = this;
        let n = 0;
        for ( let i = 0; i < records.length; i++ ) {
            const f = fingerprints[i];
            if ( engine.badFilters.has(f) || engine.goodFilters.has(f) === false ) {
                continue;
            }
            records[n++] = records[i];
        }
        fingerprints.length = 0;
        if ( n === 0 ) { return; }
        records.length = n;
        records.sort();
        // One flat string and one offset per key. No probabilistic matches
        // and no extra filters in the normal network engine.
        const offsets = new Uint32Array(n + 1);
        let count = 0;
        for ( let i = 0; i < n; i++ ) {
            if ( i && records[i].slice(0, -1) === records[count-1].slice(0, -1) ) {
                continue;
            }
            offsets[count+1] = offsets[count] + records[i].length;
            records[count++] = records[i];
        }
        records.length = count;
        const keys = records.join('');
        records.length = 0;
        return { keys, offsets: count === n ? offsets : offsets.slice(0, count + 1) };
    }
}

export function matchGitHubAlias(index, url) {
    if ( index === undefined || url.startsWith('https://') === false ) { return; }
    const tail = url.search(/[?#]/);
    const route = parseRoute(url.slice(8, tail === -1 ? undefined : tail));
    if ( route === undefined ) { return; }
    const { key } = route;
    const { keys, offsets } = index;
    let low = 0, high = offsets.length - 1;
    while ( low < high ) {
        const mid = (low + high) >>> 1;
        const end = offsets[mid+1] - 1;
        const candidate = keys.slice(offsets[mid], end);
        if ( candidate < key ) {
            low = mid + 1;
        } else if ( candidate > key ) {
            high = mid;
        } else {
            const form = keys.charCodeAt(end) - 33;
            if ( form === route.form ) { return; }
            const pos = key.indexOf('/', key.indexOf('/') + 1) + 1;
            const host = form & 2 ? webHost : rawHost;
            const path = key.slice(0, pos) + (form & 2 ? 'raw/' : '') +
                (form & 1 ? 'refs/heads/' : '') + key.slice(pos);
            return '||' + host + path + suffix;
        }
    }
}
