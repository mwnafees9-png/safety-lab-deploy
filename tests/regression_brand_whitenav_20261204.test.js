#!/usr/bin/env node
/*
 * Regression: the new logo everywhere, and the white side nav in light mode. 4 Dec 2026.
 *
 * WAQAS: "1 as the logo but get rid of the black background square"; "lets keep the gradient";
 * "make our side nav white with the separation between the side nav and main work area a gradient line";
 * line thickness "keep it as is"; dark mode keeps the dark nav.
 *   [B1] no page, style sheet or script still draws the old white triangle logo
 *   [B2] every page that shows the brand carries the OR gate aircraft mark (inline or as a CSS image)
 *   [B3] the favicon is the OR gate mark, in the brand gradient, with no square behind it, and every page asks for ?v=2
 *   [B4] in the app, light mode: the nav is white, its text is near black, the open item is a black pill with white text
 *   [B5] in the app, light mode: the Working on picker reads dark on white (it was white on white)
 *   [B6] the gradient line on the seam is still there at 2.5px, in light and in dark
 *   [B7] dark mode: the nav keeps its dark gradient and white text
 *   [B8] the nav header mark has no tile: it is the gradient mark on a clear background
 * MUTATION PROOFS: SL_BR_MUTATE=lightnav (the white-nav block dropped) must turn B4 and B5 red;
 *   =triangle (the old triangle put back in the landing page) must turn B1 red;
 *   =tile (the nav mark gets its black square back) must turn B8 red.
 * Run: node tests/regression_brand_whitenav_20261204.test.js   (static checks always; browser checks need Playwright)
 */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
let pass = 0, fail = 0;
const check = (n, c, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (d ? ' (' + String(d).slice(0, 900) + ')' : '')); } };
const SITE = path.join(__dirname, '..', 'site');
const MUT = process.env.SL_BR_MUTATE || '';
const LIGHT_MARK = '4 Dec 2026 (Waqas): the side nav is WHITE in light mode';
const mutate = (file, body) => {
    if (MUT === 'lightnav' && file === 'safety_lab.css') { const i = body.indexOf(LIGHT_MARK); if (i < 0) return body; return body.slice(0, body.lastIndexOf('/*', i)); }
    if (MUT === 'triangle' && file === 'landing.html') return body.replace('<span class="brand-mark" aria-hidden="true">', '<span class="brand-mark" aria-hidden="true"><svg viewBox="0 0 64 64"><polygon points="32,16 48,48 16,48" fill="#fff"/></svg>');
    if (MUT === 'tile' && file === 'safety_lab.css') return body + '\n.app-sidebar .brand-mark{background-color:#0B0B0D !important;}\n';
    return body;
};
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => { const p = path.join(d, e.name); if (e.isDirectory()) return e.name === 'node_modules' || e.name.startsWith('.') ? [] : walk(p); return [p]; });
const files = walk(SITE).filter(f => /\.(html|css|js|svg)$/.test(f));
const read = f => mutate(path.basename(f), fs.readFileSync(f, 'utf8'));

// ---- static ----
if (MUT) { const tgt = MUT === 'triangle' ? 'landing.html' : 'safety_lab.css'; const src = fs.readFileSync(path.join(SITE, tgt), 'utf8'); if (mutate(tgt, src) === src) { console.log('  FAIL  the mutation ' + MUT + ' found nothing to change'); process.exit(1); } }
const OLD = [/32,16 48,48 16,48/, /M12 4 L20 19 H4 Z/];
const stale = files.filter(f => OLD.some(r => r.test(read(f)))).map(f => path.relative(SITE, f));
check('B1 the old triangle logo is gone from every page, style sheet and script', stale.length === 0, stale.join(', '));
const MARK = /M14,46 C19,34 25,23 32,10/;
const MARK_URI = /M14%2C46|M14,46%20C19|M14,46 C19/;
const pages = files.filter(f => /\.html$/.test(f));
const branded = pages.filter(f => /class="(brand-mark|logo)"|brand-mark/.test(read(f)));
const noMark = branded.filter(f => { const s = read(f); return !(MARK.test(s) || MARK_URI.test(s) || /\.brand-mark/.test(s) && /safety_lab\.css|seo\.css|marketing\.css/.test(s)); }).map(f => path.relative(SITE, f));
check('B2 every page that shows the brand carries the OR gate aircraft mark (' + branded.length + ' pages)', branded.length > 10 && noMark.length === 0, noMark.join(', '));
const css = read(path.join(SITE, 'safety_lab.css'));
check('B2 the app\'s CSS mark is the OR gate as an image, with no triangle drawn by ::before', /\.brand-mark\s*\{[^}]*url\("data:image\/svg\+xml/.test(css) && !/\.brand-mark::before\s*\{[^}]*clip-path/.test(css));
const fav = read(path.join(SITE, 'favicon.svg'));
check('B3 the favicon is the OR gate mark in the brand gradient, no square behind it', MARK.test(fav) && /#1f84ff/i.test(fav) && /#b25ee8/i.test(fav) && !/<rect/.test(fav));
const favPages = pages.filter(f => /favicon\.svg/.test(read(f)));
const oldFav = favPages.filter(f => !/favicon\.svg\?v=2/.test(read(f))).map(f => path.relative(SITE, f));
check('B3 every page asks for the new favicon (?v=2), ' + favPages.length + ' pages', favPages.length > 10 && oldFav.length === 0, oldFav.join(', '));

// ---- browser ----
(async function main() {
    let pw = null;
    for (const p of ['playwright', '/home/claude/.npm-global/lib/node_modules/playwright']) { try { pw = require(p); break; } catch (_) {} }
    if (!process.env.PLAYWRIGHT_BROWSERS_PATH && fs.existsSync('/opt/pw-browsers')) process.env.PLAYWRIGHT_BROWSERS_PATH = '/opt/pw-browsers';
    if (!pw) { console.log('  note  Playwright is not installed on this machine: the browser checks did not run'); return finish(); }
    const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
    const srv = await new Promise(res => { const s = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(SITE, path.normalize(p)); if (!f.startsWith(SITE)) { r.writeHead(403); return r.end(); } fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } let body = b; if (MUT && /\.(js|css|html)$/.test(f)) body = Buffer.from(mutate(path.basename(f), b.toString('utf8'))); r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(body); }); }).listen(0, '127.0.0.1', () => res(s)); });
    const browser = await pw.chromium.launch();
    try {
        const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
        await page.goto('http://127.0.0.1:' + srv.address().port + '/index.html');
        await page.waitForFunction(() => typeof loadSampleProject === 'function' && document.getElementById('app-sidebar'), null, { timeout: 60000 });
        await page.evaluate(async () => { const g = document.getElementById('sl-auth-gate'); if (g) g.remove(); document.documentElement.classList.remove('sl-auth-gate-blocked'); window.SL_VERIFY_SYNC_OFF = true; await loadSampleProject(); });
        await page.waitForTimeout(2500);
        await page.addStyleTag({ content: '*,*::before,*::after{transition:none !important;animation:none !important}' });
        const probe = () => page.evaluate(() => {
            document.querySelectorAll('.modal-overlay.show').forEach(m => { m.classList.remove('show'); m.style.display = 'none'; });
            const sb = document.getElementById('app-sidebar'); const cs = e => e ? getComputedStyle(e) : null;
            const items = [...sb.querySelectorAll('.asb-item')].filter(e => e.offsetParent !== null);
            const isOn = e => e.classList.contains('snav-active') || e.classList.contains('active');
            const active = items.find(isOn) || null;
            const plain = items.find(e => !isOn(e)) || null;
            const pick = document.getElementById('sl-scope-pick');
            const mark = sb.querySelector('.brand-mark');
            const after = getComputedStyle(sb, '::after');
            return {
                body: document.body.className, bg: cs(sb).backgroundColor, bgImg: cs(sb).backgroundImage,
                plain: plain && cs(plain).color, activeBg: active && cs(active).backgroundColor, activeFg: active && cs(active).color,
                pickFg: pick && cs(pick).color, pickBg: pick && cs(pick).backgroundColor,
                markBg: mark && cs(mark).backgroundColor, markImg: mark && cs(mark).backgroundImage,
                seamW: after.width, seamImg: after.backgroundImage, seamContent: after.content,
            };
        });
        const rgb = s => (String(s).match(/[\d.]+/g) || []).map(Number);
        const dark = s => { const v = rgb(s); return v.length >= 3 && v[0] < 60 && v[1] < 60 && v[2] < 60 && (v[3] === undefined || v[3] > 0.5); };
        const white = s => { const v = rgb(s); return v.length >= 3 && v[0] > 240 && v[1] > 240 && v[2] > 240 && (v[3] === undefined || v[3] > 0.5); };
        const clear = s => { const v = rgb(s); return v.length === 4 && v[3] === 0; };
        await page.evaluate(() => { document.body.classList.remove('theme-dark'); document.body.classList.add('nav-sidebar'); });
        await page.waitForTimeout(600);
        const L = await probe();
        check('B4 light mode: the nav is white', white(L.bg) && L.bgImg === 'none', L.bg + ' ' + L.bgImg);
        check('B4 light mode: nav text is near black', dark(L.plain), L.plain);
        check('B4 light mode: the open item is a black pill with white text', dark(L.activeBg) && white(L.activeFg), L.activeBg + ' / ' + L.activeFg);
        check('B5 light mode: the Working on picker reads dark on white', dark(L.pickFg) && !dark(L.pickBg), L.pickFg + ' on ' + L.pickBg);
        check('B6 light mode: the gradient seam line is there at 2.5px', L.seamW === '2.5px' && /linear-gradient/.test(L.seamImg), L.seamW + ' ' + L.seamImg);
        check('B8 the nav header mark is the gradient mark with no tile behind it', clear(L.markBg) && /svg/.test(L.markImg), L.markBg + ' ' + String(L.markImg).slice(0, 60));
        await page.evaluate(() => { document.body.classList.add('theme-dark'); });
        await page.waitForTimeout(600);
        const D = await probe();
        check('B7 dark mode: the nav keeps its dark gradient', /linear-gradient/.test(D.bgImg) && /10, 12, 20/.test(D.bgImg), D.bgImg);
        check('B7 dark mode: nav text stays white', white(D.plain), D.plain);
        check('B6 dark mode: the gradient seam line is there at 2.5px', D.seamW === '2.5px' && /linear-gradient/.test(D.seamImg), D.seamW);
    } finally { await browser.close(); srv.close(); }
    finish();
})().catch(e => { console.log('  FAIL  ' + (e && e.stack || e)); process.exit(1); });

function finish() { console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0); }
