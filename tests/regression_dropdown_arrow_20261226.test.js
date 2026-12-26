/*
 * Regression - 26 Dec 2026. Every closed drop-down shows its arrow, the "Working on" box included.
 *
 * FOUND on the live site: in the light theme the "Working on" box in the left menu had no arrow. The shared arrow rule
 *   (safety_lab.css, 25 Dec) is !important, but the light menu's own rule colored the box with `background: ... !important`
 *   and a more specific selector, so the shorthand reset the arrow with it.
 * FIX: the two left menu rules set background-color.
 * [A] no served style rule colors a drop-down with an !important `background` shorthand. Each check has a mutation proof.
 * [B] the real stylesheet in headless Chromium: the box has one arrow in both themes, wide menu, and the box keeps its
 *     color; the mutated stylesheet must lose the arrow. Prints SKIP when Playwright or Chromium is not available.
 *
 * Run: node tests/regression_dropdown_arrow_20261226.test.js
 */
'use strict';
const fs = require('fs'), path = require('path');
const SITE = path.resolve(__dirname, '..', 'site');
let pass = 0, fail = 0;
const check = (n, c, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (d ? ' - ' + d : '')); } };

// rules of the form  <selector naming select> { ... background: ... !important ... }
function wipers(src) {
    const out = [], re = /([^{}]{1,900})\{([^{}]{0,3000})\}/g; let m;
    const s = src.replace(/\/\*[\s\S]*?\*\//g, ' ');
    while ((m = re.exec(s))) {
        const hits = m[1].split(',').filter(x => /(^|[\s>+~'"`])select(?![\w(-])/.test(x));
        if (hits.length && /(^|[;\s])background\s*:[^;}]*!important/.test(m[2])) out.push(hits.map(x => x.trim().slice(-90)).join(' , '));
    }
    return out;
}
const css = fs.readFileSync(path.join(SITE, 'safety_lab.css'), 'utf8');
const files = fs.readdirSync(SITE).filter(f => /\.(css|js|html)$/.test(f));
const bad = [];
files.forEach(f => wipers(fs.readFileSync(path.join(SITE, f), 'utf8')).forEach(w => bad.push(f + ': ' + w)));
console.log('[A] the rules');
check('the shared arrow rule is there for both themes',
    /\nselect:not\(\[multiple\]\):not\(\[size\]\)\s*\{[^}]*background-image:[^}]*!important/.test(css) &&
    /\nbody\.theme-dark select:not\(\[multiple\]\):not\(\[size\]\)\s*\{[^}]*background-image:[^}]*!important/.test(css));
check('no served rule wipes a drop-down\'s arrow (' + files.length + ' files read)', !bad.length, bad.join(' | '));
const LIGHT = 'background-color: #FFFFFF !important; border: 1px solid #14171C !important;';
const MENU = 'background-color: rgba(255, 255, 255, 0.10) !important;';
const mutLight = css.replace(LIGHT, LIGHT.replace('background-color', 'background'));
const mutMenu = css.replace(MENU, MENU.replace('background-color', 'background'));
check('mutation: the light menu rule back to the shorthand is caught', mutLight !== css && wipers(mutLight).length === 1);
check('mutation: the menu rule back to the shorthand is caught', mutMenu !== css && wipers(mutMenu).length === 1);

(async () => {
    console.log('[B] in a browser');
    let pw = null, br = null;
    for (const p of ['playwright', '/opt/npm-tools/node_modules/playwright']) { try { pw = require(p); break; } catch (e) {} }
    if (pw) { try { br = await pw.chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}); } catch (e) { br = null; } }
    if (!br) console.log('  SKIP  Playwright or Chromium not available');
    else {
        const look = async (sheet, dark) => {
            const pg = await br.newPage({ viewport: { width: 1440, height: 900 } });
            await pg.setContent('<!doctype html><html><head><style>' + sheet.replace(/@import[^;]+;/g, '') + '</style></head><body class="nav-sidebar' + (dark ? ' theme-dark' : '') +
                '"><div class="app-sidebar"><label class="asb-scope"><span class="asb-scope-l">Working on</span><select id="sl-scope-pick"><option>Aircraft</option></select></label></div><select id="plain"><option>x</option></select></body></html>');
            const r = await pg.evaluate(() => ['sl-scope-pick', 'plain'].map(i => { const c = getComputedStyle(document.getElementById(i)); return { img: c.backgroundImage, rep: c.backgroundRepeat, col: c.backgroundColor, size: c.backgroundSize }; }));
            await pg.close(); return r;
        };
        const ok = x => /^url\(.*svg/.test(x.img) && x.rep === 'no-repeat' && x.size === '10px 6px';
        for (const dark of [false, true]) {
            const [box, plain] = await look(css, dark);
            check('"Working on" has one arrow, ' + (dark ? 'dark' : 'light'), ok(box), JSON.stringify(box));
            check('any other drop-down has one arrow, ' + (dark ? 'dark' : 'light'), ok(plain), JSON.stringify(plain));
            if (!dark) check('the box is still white in the light theme', box.col === 'rgb(255, 255, 255)', box.col);
        }
        check('mutation: with the shorthand the box loses its arrow, light', !ok((await look(mutLight, false))[0]));
        await br.close();
    }
    console.log('\n' + pass + ' passed, ' + fail + ' failed');
    process.exit(fail ? 1 : 0);
})();
