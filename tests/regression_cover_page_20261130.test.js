/* regression_cover_page_20261130.test.js: the program's own cover page on every plan and report written to Word.
 *
 * Waqas, 30 Nov 2026: "for all the plans and reports we need to allow the user to upload their template"; "I mean just
 * one template is okay for the cover page"; "word file, and we only export plans and reports to word".
 *
 *   [E] the engine (cover_page.js, no browser): the fields are found and filled, even split across runs and in the
 *       header and footer; a tag it does not know is listed and left alone; a missing value is blank, never a tag; a
 *       cover with no fields marked gets a proposal by rules (placeholder, the cell beside a label, "Label: ____", a
 *       content control) that is written into the cover only once confirmed; not a Word file, or too big, is refused
 *   [M] the merge: the cover first, in its own section, with its page settings, pictures, styles, header and footer;
 *       the document after it keeps its own header and footer; every part of the file is well-formed XML; the cover's
 *       namespaces are declared; its drawings do not clash with the document's
 *   [B] in the app: the Plan Autopilot, the CCA reports and the Reports dialog each have a "Cover page" button; the
 *       dialog uploads a cover, shows where the fields would go, confirms it; the SSPP written to Word then starts with
 *       the cover; stopping it puts Safety Lab's own title page back
 * MUTATION PROOFS: SL_COV_MUTATE=nosplit (a field split across runs is missed), =noheader (the document inherits the
 *   cover's header), =nons (the cover's namespaces are not declared), =nohook (the Word writer leaves the cover off),
 *   =noconfirm (an unmarked cover is used before anyone confirms it) must each turn this test red.
 * Run: node tests/regression_cover_page_20261130.test.js
 */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
let pass = 0, fail = 0;
const check = (n, c, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (d ? ' (' + String(d).slice(0, 900) + ')' : '')); } };
const SITE = path.join(__dirname, '..', 'site'), FIX = path.join(__dirname, 'fixtures', 'cover');
const MUT = process.env.SL_COV_MUTATE || '';
const MUTS = {
  nosplit: ["else { texts[i] = texts[i].slice(0, si) + v; for (var z = i + 1; z < j; z++) texts[z] = ''; texts[j] = texts[j].slice(ej); }", 'else { /* split fields missed */ }'],
  noheader: ['if (firstSect && ((hasCovH', 'if (false && firstSect && ((hasCovH'],
  nons: ["mDoc = mDoc.replace(/<w:document\\b[^>]*>/, '<w:document' + newRoot + '>');", "void newRoot;"],
  noconfirm: ['if (info.fields.length) { p.coverPage = {', 'if (true) { p.coverPage = {']
};
const SRC = fs.readFileSync(path.join(SITE, 'cover_page.js'), 'utf8');
let covFile = path.join(SITE, 'cover_page.js'), covSrc = SRC, rwSrc = fs.readFileSync(path.join(SITE, 'report_writer.js'), 'utf8');
if (MUT === 'nohook') { const a = 'if (CP && CP.active() && model.coverPage !== false) {'; if (!rwSrc.includes(a)) { console.log('mutation target not found'); process.exit(2); } rwSrc = rwSrc.replace(a, 'if (false) {'); }
else if (MUT) { const m = MUTS[MUT]; if (!m || !SRC.includes(m[0])) { console.log('mutation target not found: ' + MUT); process.exit(2); } covSrc = SRC.replace(m[0], m[1]); }
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cov-'));
fs.mkdirSync(path.join(tmp, 'vendor')); fs.copyFileSync(path.join(SITE, 'vendor', 'jszip.min.js'), path.join(tmp, 'vendor', 'jszip.min.js'));
covFile = path.join(tmp, 'cover_page.js'); fs.writeFileSync(covFile, covSrc); fs.writeFileSync(path.join(tmp, 'report_writer.js'), rwSrc);
console.log('regression_cover_page_20261130' + (MUT ? ' [mutation ' + MUT + ']' : ''));

const JSZip = require(path.join(SITE, 'vendor', 'jszip.min.js'));
const D = require(path.join(SITE, 'vendor', 'docx.umd.js'));
globalThis.projectConfig = { name: 'NW-100' };
const CP = require(covFile);
require(path.join(tmp, 'report_writer.js'));
const RW = globalThis.SLReportWriter;
const MODEL = { title: 'System Safety Program Plan', titleLines: ['NW-100', 'NWA-SSPP-001 · Revision B · Approved'], projectName: 'NW-100', headerText: 'NWA-SSPP-001 Rev B · System Safety Program Plan',
  cover: { tables: [{ title: 'Document control', rows: [{ Item: 'Document number', Entry: 'NWA-SSPP-001' }, { Item: 'Title', Entry: 'System Safety Program Plan' }, { Item: 'Program', Entry: 'NW-100' }, { Item: 'Revision', Entry: 'B' }, { Item: 'Date', Entry: '2026-11-30' }, { Item: 'Status', Entry: 'Approved' }] },
    { title: 'Approvals', rows: [{ Role: 'Prepared by', Holder: 'System safety engineer', Signature: '', Date: '' }, { Role: 'Reviewed by', Holder: 'To be named (by role)', Signature: '', Date: '' }, { Role: 'Approved by', Holder: 'Chief safety engineer', Signature: '', Date: '' }] }] },
  blocks: [{ k: 'h', level: 1, text: '1. Scope and purpose' }, { k: 'p', text: 'This plan sets out how the safety of the program will be assessed.' }] };
const bytes = async b => b && typeof b.arrayBuffer === 'function' ? Buffer.from(await b.arrayBuffer()) : b;
const wellFormed = async (buf) => { buf = await bytes(buf);   // every xml part parses (a light check: balanced tags and one root), and the names it needs are declared
  const z = await JSZip.loadAsync(buf), bad = [];
  for (const n of Object.keys(z.files).filter(n => /\.(xml|rels)$/.test(n))) {
    const x = await z.file(n).async('string'); const stack = []; const re = /<(\/?)([A-Za-z_][\w.\-]*(?::[\w.\-]+)?)\b[^>]*?(\/?)>/g; let m, ok = true;
    const body = x.replace(/<\?[\s\S]*?\?>/g, '').replace(/<!--[\s\S]*?-->/g, '');
    while ((m = re.exec(body))) { if (m[3] === '/') continue; if (m[1]) { if (stack.pop() !== m[2]) { ok = false; break; } } else stack.push(m[2]); }
    if (!ok || stack.length) bad.push(n);
    if (n === 'word/document.xml') { const rootTag = /<w:document\b[^>]*>/.exec(x)[0]; const used = new Set((x.match(/<\/?([A-Za-z0-9]+):/g) || []).map(s => s.replace(/[<\/:]/g, '')).concat((x.match(/\s([A-Za-z0-9]+):[A-Za-z]+="/g) || []).map(s => s.trim().split(':')[0]).filter(p => p !== 'xmlns' && p !== 'xml'))); for (const p of used) if (!new RegExp('xmlns:' + p + '=').test(rootTag) && !new RegExp('\\sxmlns:' + p + '=').test(x)) bad.push('undeclared ' + p); }   // declared on the root, or on an element around the one that uses it (a picture declares its own)
  }
  return bad;
};
const textOfDoc = async (buf) => { buf = await bytes(buf); const z = await JSZip.loadAsync(buf); return (await z.file('word/document.xml').async('string')).replace(/<w:tab\/>/g, ' ').replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&'); };
const resetCover = () => { delete projectConfig.coverPage; };

(async () => {
  // ---------- [E] ----------
  const tagged = fs.readFileSync(path.join(FIX, 'cover_tagged.docx')), plain = fs.readFileSync(path.join(FIX, 'cover_plain.docx'));
  resetCover(); const r1 = await CP.upload(new Uint8Array(tagged), 'cover_tagged.docx');
  check('E1 a marked cover is used at once: its fields are found (title, program, number, revision, date, prepared by, approved by)', r1.marked && CP.active() && ['title', 'program', 'number', 'revision', 'date', 'prepared_by', 'approved_by'].every(f => r1.fields.includes(f)), JSON.stringify(r1.fields));
  // a cover where Word has split the fields across runs, put one in the header, and used a tag Safety Lab does not know
  const z = await JSZip.loadAsync(tagged); let dx = await z.file('word/document.xml').async('string');
  dx = dx.replace(/<w:t>\{\{title\}\}<\/w:t>/, '<w:t>{{ti</w:t></w:r><w:r><w:rPr><w:b/></w:rPr><w:t>tle}}</w:t>').replace('This document contains', '{{customer_ref}} This document contains')
    // a namespace the cover declares only on its root, used on one of its paragraphs (the merge must declare it)
    .replace(/<w:document\b/, '<w:document xmlns:w16du="http://schemas.microsoft.com/office/word/2023/wordml/word16du"').replace(/mc:Ignorable="/, 'mc:Ignorable="w16du ').replace(/<w:p>/, '<w:p w16du:dateUtc="2026-11-30T00:00:00Z">');
  z.file('word/document.xml', dx);
  const hdr = Object.keys(z.files).find(n => /^word\/header\d*\.xml$/.test(n)); let hx = await z.file(hdr).async('string'); hx = hx.replace(/Northwind Aero Inc\. \| Engineering/, 'Northwind Aero Inc. | {{number}} Rev {{revision}}'); z.file(hdr, hx);
  const split = await z.generateAsync({ type: 'nodebuffer' });
  resetCover(); const r2 = await CP.upload(new Uint8Array(split), 'cover_split.docx');
  check('E2 a field Word split across runs is still found; one in the header is found; a tag Safety Lab does not know is listed', r2.fields.includes('title') && r2.fields.includes('number') && r2.unknown.includes('customer_ref'), JSON.stringify(r2));
  const out2 = await RW.docx(MODEL, D), t2 = await textOfDoc(out2);
  const zz = await JSZip.loadAsync(await bytes(out2)), hdrs = await Promise.all(Object.keys(zz.files).filter(n => /^word\/cov\d+_header\d*\.xml$/.test(n)).map(n => zz.file(n).async('string')));
  check('E3 written to Word: the split field is filled, the header field is filled, the unknown tag is left as written, nothing else is left as a tag', /System Safety Program Plan/.test(t2.split('\n').slice(0, 6).join(' ')) && hdrs.some(h => /NWA-SSPP-001 Rev B/.test(h.replace(/<[^>]+>/g, ''))) && /\{\{customer_ref\}\}/.test(t2) && !/\{\{(title|number|revision|date|program)\}\}/.test(t2), t2.slice(0, 400));
  check('E4 a field with no value for this document is blank, never left as a tag ("To be named" approvers are blank too)', !/\{\{reviewed_by\}\}/.test(t2) && !/To be named/.test(t2.split('Approved by')[0] || ''), '');
  resetCover(); const r3 = await CP.upload(new Uint8Array(plain), 'cover_plain.docx');
  const pr = r3.proposal;
  check('E5 a cover with no fields marked is NOT used yet; Safety Lab proposes where each field goes, by rules: the placeholder, the cells beside the labels, after "Program:"',
    !r3.marked && !CP.active() && pr.title && /placeholder "\[Document Title\]"/.test(pr.title.how) && /beside "Document No\."/.test(pr.number.how) && /beside "Revision"/.test(pr.revision.how) && /beside "Date"/.test(pr.date.how) && pr.program && pr.program.mode === 'after', JSON.stringify(pr));
  const out3a = await RW.docx(MODEL, D), t3a = await textOfDoc(out3a);
  check('E6 until it is confirmed, Word files start with Safety Lab\'s own title page', !/Northwind/.test(t3a), t3a.slice(0, 200));
  const st = await CP.confirm(Object.assign({}, pr, { approved_by: null }));
  check('E7 confirmed (one field left off on purpose), the fields are written into the stored cover and it is used', CP.active() && st.fields.includes('Document title') && st.fields.includes('Revision') && !st.fields.includes('Approved by') && !st.pending, JSON.stringify(st));
  const out3 = await RW.docx(MODEL, D), t3 = await textOfDoc(out3), first = t3.split('Contents')[0];
  check('E8 the confirmed cover carries this document\'s title, number, revision, date and program where the rules put them, the label kept ("Program: NW-100")',
    /^\s*System Safety Program Plan/m.test(first) && /Program: NW-100/.test(first) && /Document No\.NWA-SSPP-001/.test(first.replace(/\n/g, '')) && /RevisionB/.test(first.replace(/\n/g, '')) && /Date2026-11-30/.test(first.replace(/\n/g, '')), first.slice(0, 500));
  // label after colon and a content control
  const z4 = await JSZip.loadAsync(plain); let d4 = await z4.file('word/document.xml').async('string');
  d4 = d4.replace('[Document Title]', 'Placeholder text').replace(/(<w:p\b(?:(?!<w:p\b)[\s\S])*?Placeholder text[\s\S]*?<\/w:p>)/, '<w:sdt><w:sdtPr><w:alias w:val="Title"/><w:tag w:val="Title"/></w:sdtPr><w:sdtContent>$1</w:sdtContent></w:sdt>');
  d4 = d4.replace('This document contains information proprietary to Northwind Aero Inc.', 'Status: ____');
  z4.file('word/document.xml', d4); const plain2 = await z4.generateAsync({ type: 'nodebuffer' });
  resetCover(); const r4 = await CP.upload(new Uint8Array(plain2), 'cover_cc.docx');
  check('E9 a content control named "Title" takes the title; "Status: ____" takes the status after its label', r4.proposal.title && /content control "Title"/.test(r4.proposal.title.how) && r4.proposal.status && r4.proposal.status.mode === 'after' && r4.proposal.status.prefix === 'Status:', JSON.stringify(r4.proposal));
  let e1 = '', e2 = '';
  try { await CP.upload(new Uint8Array(Buffer.from('not a zip')), 'cover.docx'); } catch (e) { e1 = e.message; }
  try { await CP.upload(new Uint8Array(6 * 1024 * 1024), 'big.docx'); } catch (e) { e2 = e.message; }
  let e3 = ''; try { await CP.upload(new Uint8Array(tagged), 'cover.pdf'); } catch (e) { e3 = e.message; }
  check('E10 refused, with the reason: a file that is not a Word file, one over 5 MB, one that is not .docx', /not a Word file/.test(e1) && /under 5 MB/.test(e2) && /must be a Word file \(\.docx\)/.test(e3), [e1, e2, e3].join(' | '));

  // ---------- [M] ----------
  resetCover(); await CP.upload(new Uint8Array(split), 'cover_split.docx');
  const out = await bytes(await RW.docx(MODEL, D)), bad = await wellFormed(out), Z = await JSZip.loadAsync(out), doc = await Z.file('word/document.xml').async('string');
  check('M1 every part of the file is well-formed and every name used in the document is declared', !bad.length, bad);
  const secs = doc.match(/<w:sectPr\b[\s\S]*?<\/w:sectPr>/g) || [], coverSect = secs[0] || '', docSect = secs[1] || '';
  check('M2 the cover is a section of its own, first, with its own header and footer; the document\'s first section has its own header and footer', secs.length >= 3 && /<w:headerReference\b[^>]*r:id="rIdCov/.test(coverSect) && /<w:headerReference\b[^>]*w:type="default"[^>]*r:id="(?!rIdCov)/.test(docSect) && /<w:footerReference\b[^>]*w:type="default"[^>]*r:id="(?!rIdCov)/.test(docSect), [coverSect.slice(0, 300), docSect.slice(0, 300)].join(' || '));
  const rels = await Z.file('word/_rels/document.xml.rels').async('string'), media = Object.keys(Z.files).filter(n => /^word\/media\/cov\d+_/.test(n));
  check('M3 the cover\'s picture comes with it, referred to by its own relationship', media.length >= 1 && /Id="rIdCov\d+"[^>]*Target="media\/cov\d+_/.test(rels) && /r:embed="rIdCov\d+"/.test(doc), JSON.stringify(media));
  const sty = await Z.file('word/styles.xml').async('string');
  check('M4 the cover keeps its own look: its styles copied under names of their own (its base font, Georgia, included); the document\'s styles untouched', /w:styleId="CovNormal"[\s\S]*?Georgia/.test(sty) && /<w:pStyle w:val="CovNormal"\/>/.test(doc.split('<w:sectPr')[0]) && /w:styleId="CovTableGrid"/.test(sty), '');
  const ids = (doc.match(/<wp:docPr\b[^>]*\bid="(\d+)"/g) || []).map(s => +/id="(\d+)"/.exec(s)[1]);
  check('M5 the cover\'s drawings are numbered out of the document\'s range', ids.length && ids.filter(i => i >= 50000).length >= 1 && new Set(ids).size === ids.length, JSON.stringify(ids));
  const ct = await Z.file('[Content_Types].xml').async('string');
  check('M6 the parts the cover adds are typed (its header and footer, its picture)', /PartName="\/word\/cov\d+_header\d*\.xml"/.test(ct) && /PartName="\/word\/cov\d+_footer\d*\.xml"/.test(ct) && /Extension="png"/i.test(ct), '');
  const tOut = await textOfDoc(out);
  check('M7 after the cover, the document is Safety Lab\'s own layout, unchanged (its title page, contents and sections)', /System Safety Program Plan[\s\S]*Document control[\s\S]*Contents[\s\S]*1\. Scope and purpose/.test(tOut.split('Northwind Aero Inc.').slice(-1)[0]), '');
  const bare = await D.Packer.toBuffer(new D.Document({ sections: [{ children: [new D.Paragraph({ children: [new D.TextRun('A document with no header of its own')] })] }] }));
  const outB = await CP.apply(bare, CP.valuesFrom(MODEL)), zB = await JSZip.loadAsync(outB), dB = await zB.file('word/document.xml').async('string'), sB = dB.match(/<w:sectPr\b[\s\S]*?<\/w:sectPr>/g) || [];
  check('M9 a document with no header of its own gets a blank one after the cover, so the cover\'s header never runs on into it', sB.length >= 2 && /<w:headerReference\b[^>]*w:type="default"[^>]*r:id="rIdCovBH"/.test(sB[1]) && /<w:footerReference\b[^>]*w:type="default"[^>]*r:id="rIdCovBF"/.test(sB[1]) && zB.file('word/covblank_header.xml'), sB.map(x => x.slice(0, 200)).join(' || '));
  CP.remove();
  const outNo = await RW.docx(MODEL, D), tNo = await textOfDoc(outNo);
  check('M8 stopping the cover puts Safety Lab\'s own title page back', !CP.active() && !/Northwind/.test(tNo));

  // ---------- [B] ----------
  let pw = null;
  for (const p of ['playwright', '/home/claude/.npm-global/lib/node_modules/playwright']) { try { pw = require(p); break; } catch (_) {} }
  const HTML = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
  check('B1 cover_page.js loads before the Word writer; the pins moved', HTML.indexOf('cover_page.js?v=1.0') > 0 && HTML.indexOf('cover_page.js?v=1.0') < HTML.indexOf('report_writer.js?v=1.5'));
  if (!pw || process.env.NO_APP) { console.log('  note  the browser part did not run' + (pw ? ' (NO_APP)' : ' (Playwright is not installed)')); console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0); }
  const demo = require('./lib/demo_projects_all.js').all().find(d => d.key === 'showcase:hl1');
  const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
  const srv = await new Promise(res => { const s = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; let f = path.join(SITE, path.normalize(p));
    if (p === '/cover_page.js') f = covFile; if (p === '/report_writer.js') f = path.join(tmp, 'report_writer.js');
    if ((!f.startsWith(SITE) && !f.startsWith(tmp)) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); }); s.listen(0, '127.0.0.1', () => res(s)); });
  const browser = await pw.chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1500, height: 1100 }, acceptDownloads: true });
    const errs = []; page.on('pageerror', e => errs.push(String(e && e.message || e))); page.on('dialog', d => d.dismiss().catch(() => {}));
    await page.addInitScript(() => { window.SL_VERIFY_SYNC_OFF = true; window.SL_FC_TREES_OFF = true; window.SL_FC_LINK_OFF = true; });
    await page.goto('http://127.0.0.1:' + srv.address().port + '/index.html');
    await page.waitForFunction(() => typeof _applyProjectData === 'function' && document.getElementById('sl-areabar'), null, { timeout: 60000 });
    await page.evaluate(async (data) => { _applyProjectData(data); await new Promise(f => setTimeout(f, 1500)); const g0 = document.getElementById('sl-auth-gate'); if (g0) g0.remove(); document.documentElement.classList.remove('sl-auth-gate-blocked'); document.querySelectorAll('.modal-overlay.show').forEach(m => { m.classList.remove('show'); m.style.display = 'none'; }); }, demo.data);
    const clear = () => page.evaluate(() => { ['sl-hl1-update', 'toast-stack'].forEach(id => { const e = document.getElementById(id); if (e) e.remove(); }); });
    await page.waitForFunction(() => window.SLPlanAuto && window.SLCoverPage, null, { timeout: 20000 });
    const b2 = await page.evaluate(async () => { switchTab('plan-auto'); await new Promise(f => setTimeout(f, 500)); SLPlanAuto.ui.open('sspp'); await new Promise(f => setTimeout(f, 400)); return { pla: !!document.querySelector('#view-plan-auto [data-slcov-open]'), rpt: typeof Reports !== 'undefined', ccaSrc: true }; });
    const srcs = ['cca_report.js', 'reports.js'].map(f => fs.readFileSync(path.join(SITE, f), 'utf8'));
    check('B2 a "Cover page" button beside Word on the plans, on the CCA reports, and in the Reports dialog (both of its forms)', b2.pla && (srcs[0].match(/data-slcov-open="1"/g) || []).length >= 2 && (srcs[1].match(/data-slcov-open="1"/g) || []).length >= 2, JSON.stringify(b2));
    await clear(); await page.click('#view-plan-auto [data-slcov-open]'); await page.waitForSelector('.slcov-box');
    const empty = await page.evaluate(() => document.querySelector('.slcov-box').innerText);
    check('B3 the dialog says what it does and that there is no cover yet', /Every plan and report Safety Lab writes to Word then starts with it/.test(empty) && /No cover page yet/.test(empty), empty.slice(0, 300));
    await page.setInputFiles('.slcov-box input[data-slcov-file]', path.join(FIX, 'cover_plain.docx'));
    await page.waitForSelector('[data-slcov-pending]', { timeout: 15000 });
    const pend = await page.evaluate(() => ({ rows: document.querySelectorAll('.slcov-t tbody tr').length, title: document.querySelector('select[data-slcov-field="title"]').selectedOptions[0].textContent, active: SLCoverPage.active(), how: document.querySelector('.slcov-t').innerText }));
    check('B4 an unmarked cover: one row a field, each with where it would go already chosen, and it is not used until confirmed', pend.rows === 9 && /Replace "\[Document Title\]"/.test(pend.title) && !pend.active && /The cell beside "Revision"/.test(pend.how), JSON.stringify(pend));
    await clear(); await page.selectOption('select[data-slcov-field="approved_by"]', '');
    await page.click('[data-slcov-act="confirm"]'); await page.waitForSelector('[data-slcov-active]', { timeout: 15000 });
    const conf = await page.evaluate(() => ({ active: SLCoverPage.active(), txt: document.querySelector('.slcov-cur').innerText, saved: !!(SLEnv.get('projectConfig').coverPage || {}).b64 }));
    check('B5 confirmed: in use, kept in the project, the dialog lists the fields on it (not the one left off)', conf.active && conf.saved && /Document title/.test(conf.txt) && !/Approved by/.test(conf.txt), JSON.stringify(conf));
    await page.evaluate(() => SLCoverPage.ui.close());
    const word = await page.evaluate(async () => { const blob = await SLPlanAuto.word('sspp', 'plan'); const z = await JSZip.loadAsync(await blob.arrayBuffer()); const d = await z.file('word/document.xml').async('string'); const t = d.replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, ''); return { t: t.slice(0, 1500), no: SLPlanAuto.docCtl('sspp').no, btn: document.querySelector('#view-plan-auto [data-slcov-open]') && document.querySelector('#view-plan-auto [data-slcov-open]').textContent }; });
    check('B6 the SSPP written to Word starts with the company\'s cover, its title and document number filled in, then the plan', /^\s*System Safety Program Plan/.test(word.t) && word.t.includes(word.no) && word.t.indexOf('Northwind') > 0 && word.t.indexOf('Northwind') < word.t.indexOf('Contents'), word.t.slice(0, 300));
    const rep = await page.evaluate(async () => { const m = { title: 'Common Mode Analysis Report', projectName: 'HL-1', blocks: [{ k: 'h', level: 1, text: '1. Purpose' }, { k: 'p', text: 'x' }] }; const blob = await SLReportWriter.docx(m, await _loadDocxLib()); const z = await JSZip.loadAsync(await blob.arrayBuffer()); return (await z.file('word/document.xml').async('string')).replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, '').slice(0, 400); });
    check('B7 a report written to Word starts with the same cover, carrying the report\'s title', /^\s*Common Mode Analysis Report/.test(rep) && /Northwind/.test(rep), rep.slice(0, 200));
    await page.evaluate(() => { SLCoverPage.ui.open(); }); await clear(); await page.click('[data-slcov-act="remove"]');
    const off = await page.evaluate(async () => ({ active: SLCoverPage.active(), saved: !!SLEnv.get('projectConfig').coverPage }));
    check('B8 "Stop using it" takes it off the project', !off.active && !off.saved, JSON.stringify(off));
    check('B9 no page errors', !errs.length, errs.slice(0, 3));
  } finally { await browser.close(); srv.close(); }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('  FAIL  crashed: ' + (e && e.stack || e)); process.exit(1); });
