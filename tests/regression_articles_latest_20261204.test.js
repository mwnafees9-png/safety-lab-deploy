#!/usr/bin/env node
/*
 * Regression: the landing page shows the newest articles, and the three added from LinkedIn are clean pages. 4 Dec 2026.
 *
 * WAQAS: "put our latest articles on the landing page". The site had five; LinkedIn had three newer ones
 * (Swissair 111, American 587, How to choose the right tool for ARP 4761A analysis), now pages of their own.
 *   [L1] the landing page's article cards are exactly the three newest articles on the site, newest first
 *   [L2] each card's picture is that article's own cover, and it exists
 *   [L3] the three new pages exist, are listed on /articles and /resources, and carry the date they went out on LinkedIn
 *   [L4] no LinkedIn markup is left in them (its classes, test ids, image links or "Article content" alt text)
 *   [L5] every picture in them is saved on the site and has its own description (alt text)
 *   [L6] every article's "More from Safety Lab Aero" list is the four newest other articles
 * MUTATION PROOF: SL_ARTL_MUTATE=stale (the landing page shows the old three) must turn L1 red.
 * Run: node tests/regression_articles_latest_20261204.test.js
 */
'use strict';
const fs = require('fs'), path = require('path');
let pass = 0, fail = 0;
const check = (n, c, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (d ? ' (' + String(d).slice(0, 600) + ')' : '')); } };
const SITE = path.join(__dirname, '..', 'site');
const S = f => fs.readFileSync(path.join(SITE, f), 'utf8');
const MUT = process.env.SL_ARTL_MUTATE || '';

const arts = fs.readdirSync(path.join(SITE, 'articles')).filter(f => f.endsWith('.html')).map(f => {
    const h = S('articles/' + f);
    return { slug: f.replace(/\.html$/, ''), h, date: (h.match(/"datePublished": "([^"]+)"/) || [])[1] || '', cover: (h.match(/<meta property="og:image" content="https:\/\/safetylabaero\.com([^"]+)"/) || [])[1] };
}).sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
const newest = arts.slice(0, 3);

let landing = S('landing.html');
if (MUT === 'stale') landing = landing.replace(/(<div class="features-grid art-grid">)[\s\S]*?(<\/div>\s*<p class="section-sub")/, '$1<a class="feature-card art-card" href="/articles/air-france-4590-the-words-were-sufficiently-low"><img src="/articles/af-4590/cover.jpg"></a><a class="feature-card art-card" href="/articles/737-max-the-number-that-changed"><img src="/articles/737-max/cover.jpg"></a><a class="feature-card art-card" href="/articles/united-232-the-word-was-independent"><img src="/articles/united-232/cover.jpg"></a>$2');
const grid = (landing.match(/<div class="features-grid art-grid">([\s\S]*?)<\/div>\s*<p class="section-sub"/) || [])[1] || '';
const cards = [...grid.matchAll(/<a class="feature-card art-card" href="\/articles\/([^"]+)">\s*<img src="([^"]+)"/g)].map(m => ({ slug: m[1], img: m[2] }));
check('L1 the landing page shows the three newest articles, newest first (' + newest.map(a => a.slug).join(', ') + ')', cards.length === 3 && cards.every((c, i) => c.slug === newest[i].slug), JSON.stringify(cards.map(c => c.slug)));
check('L2 each card shows that article\'s own cover, and the picture exists', cards.length === 3 && cards.every((c, i) => c.img === newest[i].cover && fs.existsSync(path.join(SITE, c.img))), JSON.stringify(cards));

const NEW = { 'swissair-111-the-word-was-non-essential': '2026-11-12', 'american-587-the-test-was-one-push': '2026-11-25', 'how-to-choose-arp-4761a-software': '2026-12-01' };
const idx = S('articles.html'), res = S('resources.html');
for (const [slug, date] of Object.entries(NEW)) {
    const a = arts.find(x => x.slug === slug);
    check('L3 ' + slug + ' exists, is on /articles and /resources, dated ' + date, !!a && a.date === date && idx.includes('href="/articles/' + slug + '"') && res.includes('href="/articles/' + slug + '"'));
    if (!a) continue;
    const body = a.h.slice(a.h.indexOf('<body'));
    const left = ['data-test-id', 'publishing-', 'media.licdn.com', 'alt="Article content"', 'class="lazy-load', '<span class>', 'font-[700]'].filter(x => body.includes(x));
    check('L4 ' + slug + ': no LinkedIn markup left', left.length === 0, left.join(', '));
    const imgs = [...body.matchAll(/<img src="([^"]+)"[^>]*alt="([^"]*)"/g)];
    const bad = imgs.filter(m => !m[1].startsWith('/articles/') || !fs.existsSync(path.join(SITE, m[1])) || m[2].trim().length < 12).map(m => m[1] + ' alt=' + m[2]);
    check('L5 ' + slug + ': ' + imgs.length + ' pictures, every one saved on the site with its own description', imgs.length >= 3 && bad.length === 0, bad.join('; '));
}
const moreBad = arts.filter(a => {
    const m = a.h.match(/<div class="more"><h2>More from Safety Lab Aero<\/h2><ul>([\s\S]*?)<\/ul><\/div>/); if (!m) return true;
    const got = [...m[1].matchAll(/href="\/articles\/([^"]+)"/g)].map(x => x[1]);
    const want = arts.filter(x => x.slug !== a.slug).slice(0, 4).map(x => x.slug);
    return got.join() !== want.join();
}).map(a => a.slug);
check('L6 every article lists the four newest other articles under "More from Safety Lab Aero"', moreBad.length === 0, moreBad.join(', '));

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
