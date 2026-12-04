/* ============================================================================
 * Safety Lab — Cloudflare Worker
 * ============================================================================
 *
 * Path-based routing for safetylabaero.com:
 *
 *     /                     → landing.html  (marketing site)
 *     /app    or /app/      → index.html    (the Safety Lab application)
 *     /app/<anything>       → strips the /app prefix, then serves from /site/
 *                              (so the app's relative asset references — e.g.
 *                              `safety_lab.js`, `auth_gate.js`, `favicon.svg`
 *                              — resolve correctly when the document base is /app/)
 *     everything else       → served directly from /site/ (favicon, robots.txt,
 *                              sitemap.xml, og.png, the landing page's own assets)
 *
 * Implementation note: the Worker delegates to the ASSETS binding (configured in
 * wrangler.jsonc with `directory: "./site"`). That binding handles the actual
 * file read; the Worker is just a thin URL rewriter on top of it.
 *
 * The previous Workers-Static-Assets-only deploy treated the app as the front
 * door. After this Worker ships, the marketing page becomes the front door and
 * the app lives under /app/. The auth gate and app code make no assumptions
 * about being served at root, so no in-app changes were required.
 * ============================================================================ */

// ============================================================================
// Content Security Policy (single source of truth — owned in code, not the dash)
// ============================================================================
// Rollout: ships REPORT-ONLY first so a missed origin is logged, never blocked.
// After confirming the browser console shows no violations from legitimate use,
// flip CSP_ENFORCE to true and redeploy to switch the header to enforcing.
//
// IMPORTANT: remove any Cloudflare dashboard CSP rule (the stray report-only
// `connect-src 'none'`) so this Worker policy is the only one in effect.
//
// Allowlist derived from a full inventory of the app's origins:
//   - script CDNs: NONE. Removed 28 Sep 2026. vendor-libs.sh vendored all nine
//                  libraries on 16 Sep and nothing has loaded from cdnjs, jsdelivr,
//                  unpkg or d3js since; pdf.js takes its worker from
//                  vendor/pdf.worker.min.js (_SLAB_PDF_WORKER, ai_assistant.js:7414).
//                  Checked before removing: zero references to any of the four hosts
//                  anywhere in site/ outside vendor/ itself, and zero runtime URL
//                  construction. A policy is not somewhere to leave unused
//                  permissions lying around, and SL-DG-0001 section 7.2 tells a
//                  customer this list is every address the application will contact,
//                  which was not true while four dead CDNs sat in it.
//   - 'unsafe-inline' on script-src is REQUIRED: 159 inline event handlers + 15
//                  inline <script> blocks. No eval/Function exists, so no 'unsafe-eval'.
//   - connect-src: Supabase REST + wss realtime, the LLM proxy, Anthropic, Voyage,
//                  Jama. The two CDN entries went with the script ones.
const CSP_ENFORCE = true;    // SEC-6: enforcing (flipped 2026-07-05 after report-only soak; set false to roll back)
const CSP_POLICY = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "connect-src 'self' https://fhrqkhdrwbfnizkepkch.supabase.co wss://fhrqkhdrwbfnizkepkch.supabase.co https://api.safetylabaero.com https://api.anthropic.com https://api.voyageai.com https://electra.jamacloud.com",
    "worker-src 'self' blob:",
    "frame-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://buy.stripe.com",
    // FRAMING: refused outright again (13 Aug 2026). The allowlist added the
    // day before existed ONLY for a Microsoft Teams tab embedding this app.
    // Waqas ruled the tab out — Teams is a NOTIFICATION surface, not a
    // container for the platform — so the loosening has no remaining
    // purpose, and a CSP is not somewhere to leave unused permissions
    // lying around. Back to the strict posture: nothing may frame this app.
    "frame-ancestors 'none'",
    "upgrade-insecure-requests"
].join('; ');

// The CAD import worker's OWN policy (13 Oct 2026). /app/cad_import_worker.js runs the
// vendored, unmodified OpenCascade build (vendor/occt, occt-import-js 0.0.23, LGPL-2.1) that
// reads a customer's STEP file. Two things it needs that the page never does:
//   - 'wasm-unsafe-eval': compile the OpenCascade WebAssembly;
//   - 'unsafe-eval': the library's Emscripten glue (embind) builds its call wrappers with the
//     Function constructor. Rebuilding it without that would mean shipping a modified build.
// A worker loaded from a URL takes its policy from its own response, not from the page, so this
// widening is confined to that one file: no DOM, no page variables, no cookies to read. The rest
// of the policy is the tightest that still works: it may load scripts from this site only
// (cad_import.js and vendor/occt) and connect to this site only (the .wasm). That last line is
// the export-control guard: even a defect in the worker cannot send the file or its geometry to
// any other address. The page's own CSP is unchanged (no eval of any kind).
const CAD_WORKER_PATH = '/cad_import_worker.js';
const CAD_WORKER_CSP = [
    "default-src 'none'",
    "script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval'",
    "connect-src 'self'"
].join('; ');

// Standard hardening headers applied alongside the CSP on document responses.
// All safe given the site is fully HTTPS and is never meant to be framed.
const SEC_HEADERS = {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'DENY',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
    // OAuth (Entra SSO) uses a full-page redirect, not a popup, so same-origin
    // isolation is safe and adds cross-origin process isolation.
    'Cross-Origin-Opener-Policy': 'same-origin'
};

// The Outlook Bookings page behind /demo. Held as a named constant because the
// meetingtype id changes whenever the booking type is edited or recreated in
// Outlook — when that happens this one line is the whole fix, and the /demo
// address every prospect already has keeps working.
const BOOKING_URL = 'https://outlook.office.com/bookwithme/user/0e0ecdee9067430bbe5fa9e064ed5b66@safetylabaero.com/meetingtype/cRS34C0nfky7LVYAR6IEZw2?anonymous&ismsaljsauthenabled&ep=mcard';

// RFC 9116 vulnerability-disclosure policy. Served at /.well-known/security.txt
// (and /security.txt legacy). Kept inline so it can't 404 behind asset config.
const SECURITY_TXT = [
    '# Safety Lab Aero — security contact & disclosure policy',
    'Contact: mailto:waqas.nafees@safetylabaero.com',
    'Contact: https://calendly.com/mwnafees9/30min',
    'Expires: 2027-07-01T00:00:00.000Z',
    'Preferred-Languages: en',
    'Canonical: https://safetylabaero.com/.well-known/security.txt',
    'Policy: https://safetylabaero.com/trust',
    ''
].join('\n');

// Serve an HTML document with a revalidation header so browsers always check for
// a fresh shell instead of silently reusing a stale cached copy on the next visit.
// (JS/CSS keep their ?v= cache-busting and are passed through untouched below.)
// Also stamps the CSP + hardening headers — this is the single chokepoint for all
// HTML documents (landing, content pages, the app shell).
async function serveHtml(respPromise, opts) {
    const r = await respPromise;
    const h = new Headers(r.headers);
    // App shell (index.html) uses no-store so a new deploy is ALWAYS picked up on
    // the next load — the shell references the ?v=-busted JS, so it must be fresh.
    // Marketing/content HTML keeps no-cache+revalidate (cacheable but revalidated).
    h.set('Cache-Control', (opts && opts.noStore) ? 'no-store' : 'no-cache, must-revalidate');
    h.set(CSP_ENFORCE ? 'Content-Security-Policy' : 'Content-Security-Policy-Report-Only', CSP_POLICY);
    for (const [k, v] of Object.entries(SEC_HEADERS)) h.set(k, v);
    return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
}

// Stamp the hardening headers (not the CSP — that is for documents) onto any non-document response:
// static assets and the 404s below. Defense in depth so nothing served from our origin is missing
// nosniff / frame / HSTS. (14 Sep 2026, S4.)
function withHardening(r) {
    const h = new Headers(r.headers);
    for (const [k, v] of Object.entries(SEC_HEADERS)) h.set(k, v);
    return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
}
// A real 404 that still carries the hardening headers. Until now a missing /app/<path> fell to the
// assets binding's single-page-application handling and came back as 200 + the app shell with NO
// headers (S4). The worker now owns the fallback (assets not_found_handling is "none") and returns
// this instead — or the shell, through serveHtml, for a genuine extensionless deep link.
function notFound() {
    return new Response('Not found', { status: 404, headers: Object.assign({ 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' }, SEC_HEADERS) });
}
// The branded 404 for a PAGE-shaped miss (no file extension): site/404.html through the same header
// chokepoint as every other document, with the status kept at 404 so it is never indexed. A miss on a
// path with an extension (an asset) keeps the plain-text 404 above. (23 Sep 2026, SEO read: unknown
// URLs returned a 9-byte text/plain body with no way back into the site.)
async function notFoundPage(env, url) {
    const r = await env.ASSETS.fetch(new URL('/404.html', url.origin));
    if (r.status !== 200) return notFound();
    const h = new Headers(r.headers);
    h.set('Cache-Control', 'no-store');
    h.set(CSP_ENFORCE ? 'Content-Security-Policy' : 'Content-Security-Policy-Report-Only', CSP_POLICY);
    for (const [k, v] of Object.entries(SEC_HEADERS)) h.set(k, v);
    return new Response(r.body, { status: 404, statusText: 'Not Found', headers: h });
}

// ONE address per page. Before this, http://, http://www, https://www and https:// all served the
// full site with a 200, so every URL existed four times, and /x.html, /x/ and /index.html all served
// the same document again under other names (the assets binding answered .html with a 307, which
// search engines treat as temporary and keep re-checking). Everything below is a permanent 301 to
// the one canonical form: https://safetylabaero.com/<slug>. (23 Sep 2026, SEO read, item 1.)
const CANON_HOST = 'safetylabaero.com';
function canonicalRedirect(url, contentPages) {
    let changed = false;
    if (url.hostname === 'www.' + CANON_HOST) { url.hostname = CANON_HOST; changed = true; }
    if (url.protocol === 'http:' && url.hostname === CANON_HOST) { url.protocol = 'https:'; changed = true; }
    let p = url.pathname;
    if (p === '/index.html' || p === '/landing.html') { p = '/'; }
    else if (p.length > 1) {
        const m = p.match(/^\/([a-z0-9-]+(?:\/[a-z0-9-]+)?)(\.html|\/+)$/);
        if (m && (contentPages.has(m[1]))) p = '/' + m[1];
    }
    if (p !== url.pathname) { url.pathname = p; changed = true; }
    return changed ? Response.redirect(url.toString(), 301) : null;
}

const CONTENT_PAGES = new Set([
    'fault-tree-analysis',
    'arp-4761a',
    'arp-4754b',
    'fmea-software',
    'common-cause-analysis',
    'resources',
    'roi',
    'legal',
    'trust',
    // Added 30 Jul: tools.html and templates.html shipped and are linked
    // from the landing footer, but were never allowlisted — so /tools and
    // /templates fell through to the assets binding, missed, and returned
    // 200 + the APP SHELL via not_found_handling: "single-page-application".
    // Silent: a 200 logs as success, so nothing ever flagged it.
    'tools',
    'templates',
    'ai-guardrails',
    // 23 Sep 2026 (SEO read): a page for the query nothing targeted, the comparison page,
    // and the privacy policy the trust page referred to but the site never had.
    'functional-hazard-assessment',
    'autopilots',
    'medini-analyze-alternative',
    'privacy',
    // 12 Nov 2026: the articles section. /articles is the index; each article is /articles/<slug>,
    // served from site/articles/<slug>.html (its images live beside it in site/articles/<dir>/).
    'articles',
    'articles/how-to-choose-arp-4761a-software',
    'articles/american-587-the-test-was-one-push',
    'articles/swissair-111-the-word-was-non-essential',
    'articles/air-france-4590-the-words-were-sufficiently-low',
    'articles/737-max-the-number-that-changed',
    'articles/united-232-the-word-was-independent',
    'articles/nimrod-xv230-the-hazard-was-on-the-list',
    'articles/twa-800-two-things-nobody-drew-together',
]);

export default {
    async fetch(request, env, ctx) {
        const url = new URL(request.url);
        {
            const r = canonicalRedirect(new URL(request.url), CONTENT_PAGES);
            if (r) return r;
        }
        const path = url.pathname;

        // -----------------------------------------------------------------
        // Vulnerability-disclosure policy (RFC 9116).
        // -----------------------------------------------------------------
        if (path === '/.well-known/security.txt' || path === '/security.txt') {
            return new Response(SECURITY_TXT, {
                status: 200,
                headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'max-age=86400' }
            });
        }

        // -----------------------------------------------------------------
        // /api/bridge — J1 live-bridge proxy (STATELESS pass-through).
        // Browsers cannot call Jama/Polarion REST APIs cross-origin, so the
        // app calls its own origin and this route relays. Constraints that
        // keep it from being an open proxy:
        //   · GET only (phase 1 is read-only by design)
        //   · https targets only, no IP-literal/localhost/internal hosts
        //   · target path must contain '/rest/' (ALM REST APIs only)
        //   · Authorization header REQUIRED and forwarded verbatim —
        //     nothing is stored, nothing is logged, no state exists here.
        // The desktop app bypasses this route entirely (main-process fetch).
        //
        // 20 Sep 2026 (S8): NARROWED, NOT REMOVED. Every door with a backend now
        // uses the AI proxy's /v1/ai/bridge instead, where the credential is read
        // from the vault server-side and the browser sends only its session JWT.
        // This relay stays for exactly one door: browser-only (files on the
        // machine, no backend, no proxy), where the browser has nowhere else to
        // keep the token (it is in sessionStorage for that tab) and this is its
        // only way past CORS. Removing it would delete the connector for that
        // door. It was kept deliberately, and this note is so nobody "cleans it
        // up" without knowing that.
        // -----------------------------------------------------------------
        // -----------------------------------------------------------------
        // /api/upload — D-PUB chunked release uploads into the DOWNLOADS
        // R2 bucket via multipart assembly. Exists because single ~100MB+
        // PUTs die on residential uplinks; 25MB parts do not. Locked down:
        //   · requires x-upload-token header === env.UPLOAD_TOKEN (secret)
        //   · no listing, no reads, no deletes — create/part/complete/abort
        // -----------------------------------------------------------------
        if (path === '/api/upload') {
            const j = (o, s) => new Response(JSON.stringify(o), { status: s || 200, headers: { 'content-type': 'application/json' } });
            const token = request.headers.get('x-upload-token');
            if (!env.UPLOAD_TOKEN || !token || token !== env.UPLOAD_TOKEN) return j({ error: 'unauthorized' }, 401);
            if (!env.DOWNLOADS) return j({ error: 'bucket binding missing' }, 500);
            const action = url.searchParams.get('action') || '';
            const key = url.searchParams.get('key') || '';
            //   · keys live under desktop/ (release artifacts), docs/ (published
            //     collateral such as the welcome deck) or customer-install/ (the
            //     install kit zip and the VMware appliance, 1.7 GB, which is past the
            //     300 MB a single `wrangler r2 object put` takes; added 5 Oct 2026).
            //     Nothing else is writable.
            if (!/^(?:desktop|docs|customer-install)\/[A-Za-z0-9 ._-]+$/.test(key)) return j({ error: 'key must be desktop/<file>, docs/<file> or customer-install/<file>' }, 400);
            try {
                if (action === 'create' && request.method === 'POST') {
                    const ct = url.searchParams.get('ct') || 'application/octet-stream';
                    // 6 Oct 2026: how long the edge may cache it. Installers and update manifests keep
                    // one name every release and must refresh in a minute; version-named files never
                    // change. Exactly these two values, the ones publish-desktop.sh uses; nothing else.
                    const cc = url.searchParams.get('cc') || '';
                    const CC_OK = ['public, max-age=60, must-revalidate', 'public, max-age=31536000, immutable'];
                    if (cc && !CC_OK.includes(cc)) return j({ error: 'cache-control value not allowed' }, 400);
                    const meta = { contentType: ct }; if (cc) meta.cacheControl = cc;
                    const mpu = await env.DOWNLOADS.createMultipartUpload(key, { httpMetadata: meta });
                    return j({ uploadId: mpu.uploadId, key });
                }
                if (action === 'part' && request.method === 'PUT') {
                    const uploadId = url.searchParams.get('uploadId') || '';
                    const partNumber = parseInt(url.searchParams.get('part') || '0', 10);
                    if (!uploadId || !(partNumber >= 1)) return j({ error: 'uploadId and part required' }, 400);
                    const mpu = env.DOWNLOADS.resumeMultipartUpload(key, uploadId);
                    const part = await mpu.uploadPart(partNumber, request.body);
                    return j({ partNumber: part.partNumber, etag: part.etag });
                }
                if (action === 'complete' && request.method === 'POST') {
                    const uploadId = url.searchParams.get('uploadId') || '';
                    const parts = await request.json();
                    if (!uploadId || !Array.isArray(parts) || !parts.length) return j({ error: 'uploadId and parts[] required' }, 400);
                    const mpu = env.DOWNLOADS.resumeMultipartUpload(key, uploadId);
                    const obj = await mpu.complete(parts);
                    return j({ ok: true, key, etag: obj.httpEtag, size: obj.size });
                }
                if (action === 'abort' && request.method === 'POST') {
                    const uploadId = url.searchParams.get('uploadId') || '';
                    const mpu = env.DOWNLOADS.resumeMultipartUpload(key, uploadId);
                    await mpu.abort();
                    return j({ ok: true, aborted: uploadId });
                }
            } catch (e) {
                return j({ error: String(e && e.message || e) }, 500);
            }
            return j({ error: 'unknown action' }, 400);
        }

        if (path === '/api/bridge') {
            // 23 Oct 2026: one POST is allowed, and only one: Jama's OAuth token endpoint
            // (<base>/rest/oauth/token) with the body grant_type=client_credentials, so the
            // browser-only door can sign in with Jama API credentials (companies on single sign-on
            // have no Jama passwords). It trades credentials for a token and changes nothing in Jama.
            let tokenExchange = false;
            if (request.method === 'POST') {
                let t0 = null; try { t0 = new URL(url.searchParams.get('target') || ''); } catch (_) {}
                const body = await request.text().catch(() => '');
                if (!t0 || !/\/rest\/oauth\/token$/.test(t0.pathname) || body.trim() !== 'grant_type=client_credentials')
                    return new Response(JSON.stringify({ error: 'read-only bridge: GET only, apart from the Jama sign-in (POST <base>/rest/oauth/token, grant_type=client_credentials)' }), { status: 405, headers: { 'content-type': 'application/json' } });
                tokenExchange = true;
            } else if (request.method !== 'GET')
                return new Response(JSON.stringify({ error: 'read-only bridge: GET only' }), { status: 405, headers: { 'content-type': 'application/json' } });
            const auth = request.headers.get('authorization');
            if (!auth)
                return new Response(JSON.stringify({ error: 'Authorization header required' }), { status: 401, headers: { 'content-type': 'application/json' } });
            let target;
            try { target = new URL(url.searchParams.get('target') || ''); } catch (_) {
                return new Response(JSON.stringify({ error: 'invalid target URL' }), { status: 400, headers: { 'content-type': 'application/json' } });
            }
            const host = target.hostname;
            const isIp = /^\d+\.\d+\.\d+\.\d+$/.test(host) || host.includes(':');
            if (target.protocol !== 'https:' || isIp || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal'))
                return new Response(JSON.stringify({ error: 'target must be a public https host' }), { status: 400, headers: { 'content-type': 'application/json' } });
            // SEC-3 — port pinning: explicit ports other than 443 are refused
            // (blocks probing internal services that happen to speak https on
            // odd ports behind a public hostname).
            if (target.port && target.port !== '443')
                return new Response(JSON.stringify({ error: 'only port 443 is bridged' }), { status: 400, headers: { 'content-type': 'application/json' } });
            if (!target.pathname.includes('/rest/'))
                return new Response(JSON.stringify({ error: 'only ALM /rest/ APIs are bridged' }), { status: 400, headers: { 'content-type': 'application/json' } });
            try {
                // SEC-3 — redirects are NOT followed: a compliant-looking target
                // can no longer bounce the relay (with the caller's Authorization
                // header) to an arbitrary host. The client sees the redirect
                // status and can decide for itself.
                const upstream = await fetch(target.toString(), tokenExchange ? {
                    method: 'POST',
                    redirect: 'manual',
                    headers: { 'authorization': auth, 'accept': 'application/json', 'content-type': 'application/x-www-form-urlencoded' },
                    body: 'grant_type=client_credentials',
                } : {
                    method: 'GET',
                    redirect: 'manual',
                    headers: { 'authorization': auth, 'accept': 'application/json' },
                });
                if (upstream.status >= 300 && upstream.status < 400)
                    return new Response(JSON.stringify({ error: 'upstream redirected (' + upstream.status + ') — redirects are not followed by the bridge', location: upstream.headers.get('location') || '' }),
                        { status: 502, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
                const body = await upstream.text();
                return new Response(body, {
                    status: upstream.status,
                    headers: { 'content-type': upstream.headers.get('content-type') || 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
                });
            } catch (e) {
                return new Response(JSON.stringify({ error: 'upstream fetch failed: ' + (e && e.message) }), { status: 502, headers: { 'content-type': 'application/json' } });
            }
        }

        // -----------------------------------------------------------------
        // /security → /trust  (301, permanent)
        //   trust.html (23 Jul) supersedes security.html (5 Jul) — same page,
        //   renamed. The rename half-landed: trust.html shipped and was
        //   allowlisted, but the landing footer still pointed at /security,
        //   which was never routed. Redirecting keeps every old link, bookmark
        //   and inbound reference alive against one canonical URL — which
        //   matters here because security.txt's Policy field resolves to /trust.
        // -----------------------------------------------------------------
        if (path === '/security' || path === '/security/') {
            return Response.redirect(url.origin + '/trust', 301);
        }

        // -----------------------------------------------------------------
        // /demo → the Outlook Bookings page  (302, deliberately NOT 301)
        //   The booking URL is 168 characters, which is too long for a LinkedIn
        //   connection note (300 cap) and ugly everywhere else. This gives it one
        //   short branded address that can go in a signature, a deck or a cold
        //   message without pasting the whole thing.
        //
        //   302, NOT 301, and the distinction matters here: Outlook regenerates
        //   the meetingtype id whenever the booking type is edited or recreated.
        //   A 301 is cached by the browser indefinitely, so the day that id
        //   changes, every person who had ever clicked /demo would be pinned to a
        //   dead URL with no way to clear it short of wiping their cache. The
        //   /security → /trust redirect above IS permanent, which is why it is a
        //   301 — the difference is whether the target can move, not taste.
        //
        //   The query string is passed through verbatim on purpose: `anonymous`
        //   is what lets an invitee book without signing in to a Microsoft
        //   account. Trimming params to tidy the URL is how you discover which
        //   one was load-bearing.
        // -----------------------------------------------------------------
        if (path === '/demo' || path === '/demo/') {
            return Response.redirect(BOOKING_URL, 302);
        }

        // -----------------------------------------------------------------
        // Root → marketing landing page
        // -----------------------------------------------------------------
        if (path === '/' || path === '') {
            return serveHtml(env.ASSETS.fetch(new URL('/landing.html', url.origin)));
        }

        // -----------------------------------------------------------------
        // Marketing content pages (clean URLs → /<slug>.html in /site/)
        //   Explicit allowlist so unknown paths still fall through to the
        //   assets binding's not-found handling rather than serving a page.
        // -----------------------------------------------------------------
        const slug = path.replace(/^\/+|\/+$/g, '');
        if (CONTENT_PAGES.has(slug)) {
            return serveHtml(env.ASSETS.fetch(new URL('/' + slug + '.html', url.origin)));
        }

        // -----------------------------------------------------------------
        // App entry points: /app and /app/
        //   Serve the app shell (index.html in /site/).
        // -----------------------------------------------------------------
        if (path === '/app' || path === '/app/') {
            // Redirect /app → /app/ so relative asset URLs resolve correctly
            // (otherwise `safety_lab.js` from the document at /app would
            // request /safety_lab.js — wrong). The trailing slash makes the
            // document base be /app/ which is what we want.
            if (path === '/app') {
                return Response.redirect(url.origin + '/app/' + url.search, 301);
            }
            return serveHtml(env.ASSETS.fetch(new URL('/index.html', url.origin)), { noStore: true });
        }

        // -----------------------------------------------------------------
        // App sub-paths: /app/<anything>
        //   Strip the /app prefix and serve the remaining path from /site/.
        //   This way /app/safety_lab.js fetches /site/safety_lab.js.
        // -----------------------------------------------------------------
        if (path.startsWith('/app/')) {
            const stripped = path.substring('/app'.length);  // keeps the leading /
            const rewritten = new URL(stripped, url.origin);
            rewritten.search = url.search;
            const assetResp = await env.ASSETS.fetch(rewritten);
            if (assetResp.status === 404) {
                // assets not_found_handling is "none", so a miss is a real 404 here (not the shell).
                // A missing path WITH a file extension is a genuine 404; an extensionless deep link
                // gets the app shell (SPA behaviour) through the header chokepoint.
                if (/\.[a-z0-9]+$/i.test(stripped)) return notFound();
                return serveHtml(env.ASSETS.fetch(new URL('/index.html', url.origin)), { noStore: true });
            }
            const r = withHardening(assetResp);
            if (stripped === CAD_WORKER_PATH) r.headers.set('Content-Security-Policy', CAD_WORKER_CSP);
            return r;
        }

        // -----------------------------------------------------------------
        // Everything else (favicon.svg, robots.txt, sitemap.xml, og.png,
        // any other static asset that the marketing page or crawlers ask
        // for) — pass through to the assets binding as-is.
        // -----------------------------------------------------------------
        {
            const assetResp = await env.ASSETS.fetch(request);
            if (assetResp.status === 404) return /\.[a-z0-9]+$/i.test(path) ? notFound() : notFoundPage(env, url);
            const r = withHardening(assetResp);
            // Versioned assets (?v=) change their URL when they change, so the old URL can be cached
            // forever; the marketing CSS/JS and the EULA script were being revalidated on every load.
            // The favicon and the social image get a day. (23 Sep 2026, SEO read, item 14.)
            if (url.searchParams.has('v')) r.headers.set('Cache-Control', 'public, max-age=31536000, immutable');
            else if (/\.(png|svg|ico|webp|jpg)$/i.test(path)) r.headers.set('Cache-Control', 'public, max-age=86400');
            return r;
        }
    }
};
