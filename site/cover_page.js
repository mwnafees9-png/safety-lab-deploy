/* cover_page.js v1.0 (30 Nov 2026): the program's own cover page on every plan and report Safety Lab writes to Word.
 *
 * Waqas, 30 Nov 2026: "for all the plans and reports we need to allow the user to upload their template"; then "I mean
 * just one template is okay for the cover page"; "word file, and we only export plans and reports to word".
 *
 * WHAT IT DOES
 *   The program uploads one Word file (.docx) holding its cover page: logo, layout, wording, legal notice, headers and
 *   footers. Every Word file Safety Lab writes (the plans, their status reports and every report: they all go through
 *   SLReportWriter.docx) then starts with that cover, its fields filled in for the document; everything after it is
 *   Safety Lab's standard layout, unchanged. The cover keeps its own page size, margins, styles, pictures, header and
 *   footer, and nothing of it leaks into the pages after it.
 *
 * THE FIELDS
 *   {{title}}, {{number}}, {{revision}}, {{date}}, {{program}}, {{status}}, {{prepared_by}}, {{reviewed_by}},
 *   {{approved_by}} (also {{doc_number}}, {{rev}}, {{project}}, {{author}} and a few more spellings). A field Word has
 *   split across several runs of text is still found. A field the document has no value for is left blank, never left
 *   as a tag.
 *
 * A COVER WITH NO FIELDS MARKED
 *   Most companies will upload the cover they already use. Safety Lab then works out where each field goes by rules, not
 *   the AI: a content control named for it, a placeholder such as "[Document Title]", a label in a table with an empty
 *   cell beside it ("Revision" | ""), a label with nothing after it ("Date: ____"), and for the title only, the largest
 *   text on the page as a last resort. A person sees each placement (or "not on the cover") and confirms it once; the
 *   fields are then written into the stored cover, so it behaves as a marked one from then on. Nothing is placed without
 *   that confirmation.
 *
 * STORED in the project: projectConfig.coverPage = { name, size, at, by, b64 (the marked cover), fields: [ids],
 *   unknown: [tags it does not know], pending: { name, size, b64, slots, proposal } until confirmed }.
 */
(function (root) {
    'use strict';
    var VERSION = '1.0';
    var MAX_BYTES = 5 * 1024 * 1024;
    function fail(m) { var e = new Error(m); e.userFacing = true; return e; }
    function g(name) { try { return root.SLEnv && root.SLEnv.get ? root.SLEnv.get(name) : undefined; } catch (_) { return undefined; } }
    function pc() { var v = g('projectConfig'); if (v === undefined) { try { v = root.projectConfig; } catch (_) {} } return v || null; }
    function save() { try { if (root.SLAutopilotUI && root.SLAutopilotUI.save) root.SLAutopilotUI.save(); else if (typeof root.scheduleAutosave === 'function') root.scheduleAutosave(); } catch (_) {} }
    function who() { try { return root.SLAutopilotUI ? root.SLAutopilotUI.who() : 'Engineer'; } catch (_) { return 'Engineer'; } }
    function now() { try { return root.SLAutopilotUI && root.SLAutopilotUI.now ? root.SLAutopilotUI.now() : new Date().toISOString(); } catch (_) { return new Date().toISOString(); } }
    function X(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
    function unX(s) { return String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, function (m, n) { return String.fromCharCode(+n); }).replace(/&amp;/g, '&'); }
    function E(s) { return X(s).replace(/"/g, '&quot;'); }
    function zipLib() {
        if (root.JSZip) return Promise.resolve(root.JSZip);
        if (typeof root._loadJSZip === 'function') return root._loadJSZip();
        try { if (typeof module !== 'undefined' && typeof require === 'function') return Promise.resolve(require('./vendor/jszip.min.js')); } catch (_) {}
        return Promise.reject(fail('The Word reader is not loaded in this build.'));
    }
    var isNode = typeof Buffer !== 'undefined' && typeof window === 'undefined';
    function b64of(u8) { if (isNode) return Buffer.from(u8).toString('base64'); var s = ''; for (var i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }

    // ---- the fields --------------------------------------------------------------------------------------------------
    var FIELDS = [
        { id: 'title', label: 'Document title', tags: ['title', 'document_title', 'doc_title'], lab: /^(document\s+)?title$/i },
        { id: 'number', label: 'Document number', tags: ['number', 'doc_number', 'document_number', 'doc_no', 'document_no', 'docno'], lab: /^(doc(ument)?\.?\s*(no\.?|number|#|ref(erence)?)|report\s*(no\.?|number)|ref(erence)?\.?\s*(no\.?)?)$/i },
        { id: 'revision', label: 'Revision', tags: ['revision', 'rev', 'issue'], lab: /^(rev(ision)?\.?|issue|version)$/i },
        { id: 'date', label: 'Date', tags: ['date', 'issue_date', 'release_date'], lab: /^(date|issue\s+date|date\s+of\s+issue|release\s+date)$/i },
        { id: 'program', label: 'Program', tags: ['program', 'project', 'programme', 'aircraft'], lab: /^(program(me)?|project|aircraft)$/i },
        { id: 'status', label: 'Status', tags: ['status', 'document_status'], lab: /^(document\s+)?status$/i },
        { id: 'prepared_by', label: 'Prepared by', tags: ['prepared_by', 'author', 'prepared'], lab: /^(prepared(\s+by)?|author|originator)$/i },
        { id: 'reviewed_by', label: 'Reviewed by', tags: ['reviewed_by', 'checked_by', 'reviewer', 'reviewed'], lab: /^(reviewed(\s+by)?|checked(\s+by)?|reviewer)$/i },
        { id: 'approved_by', label: 'Approved by', tags: ['approved_by', 'approver', 'approved'], lab: /^(approved(\s+by)?|approver|authori[sz]ed(\s+by)?)$/i }
    ];
    var TAG = {}; FIELDS.forEach(function (f) { f.tags.forEach(function (t) { TAG[t] = f.id; }); });
    function fieldOfTag(t) { return TAG[String(t).trim().toLowerCase().replace(/[\s\-]+/g, '_')] || null; }
    function fieldLabel(id) { var f = FIELDS.filter(function (x) { return x.id === id; })[0]; return f ? f.label : id; }
    var TAG_RE = /\{\{\s*([A-Za-z][A-Za-z _\-]*?)\s*\}\}/g;

    // ---- paragraphs and their text, as Word stores them -------------------------------------------------------------
    // innermost paragraphs only (a text box holds paragraphs inside a paragraph)
    var PARA_RE = /<w:p\b(?:(?!<w:p\b)[\s\S])*?<\/w:p>/g;
    var T_RE = /(<w:t\b[^>]*>)([\s\S]*?)(<\/w:t>)|<w:t\b[^>]*\/>/g;
    function paras(xml) { var out = [], m; PARA_RE.lastIndex = 0; while ((m = PARA_RE.exec(xml))) out.push({ s: m.index, e: m.index + m[0].length, x: m[0] }); return out; }
    function textOf(px) { var t = '', m; T_RE.lastIndex = 0; while ((m = T_RE.exec(px))) t += m[2] != null ? unX(m[2]) : ''; return t; }
    function sizeOf(px) { var mx = 0, m, re = /<w:sz w:val="(\d+)"/g; while ((m = re.exec(px))) mx = Math.max(mx, +m[1]); return mx; }

    // fill the fields in one stretch of document xml: a field split across runs is still found; the value goes into the
    // run the field starts in, keeping its look
    function fillXml(xml, values, seen) {
        return xml.replace(PARA_RE, function (px) {
            var nodes = [], m; T_RE.lastIndex = 0;
            while ((m = T_RE.exec(px))) if (m[2] != null) nodes.push({ s: m.index, e: m.index + m[0].length, open: m[1], t: unX(m[2]), close: m[3] });
            var joined = nodes.map(function (n) { return n.t; }).join('');
            if (joined.indexOf('{{') < 0) return px;
            var starts = [], acc = 0; nodes.forEach(function (n) { starts.push(acc); acc += n.t.length; });
            var at = function (pos) { for (var i = nodes.length - 1; i >= 0; i--) if (pos >= starts[i]) return i; return 0; };
            var ms = [], mm; TAG_RE.lastIndex = 0; while ((mm = TAG_RE.exec(joined))) ms.push({ s: mm.index, e: mm.index + mm[0].length, f: fieldOfTag(mm[1]), raw: mm[1] });
            var texts = nodes.map(function (n) { return n.t; });
            for (var k = ms.length - 1; k >= 0; k--) {
                var q = ms[k]; if (seen) (q.f ? seen.known : seen.unknown).push(q.f || q.raw);
                if (!q.f) continue;   // a tag Safety Lab does not know stays as written (and is listed when the cover is uploaded)
                var v = values ? (values[q.f] == null ? '' : String(values[q.f])) : '{{' + q.f + '}}';
                var i = at(q.s), j = at(q.e - 1), si = q.s - starts[i], ej = q.e - starts[j];
                if (i === j) texts[i] = texts[i].slice(0, si) + v + texts[i].slice(ej);
                else { texts[i] = texts[i].slice(0, si) + v; for (var z = i + 1; z < j; z++) texts[z] = ''; texts[j] = texts[j].slice(ej); }
            }
            var out = '', last = 0;
            nodes.forEach(function (n, i) { out += px.slice(last, n.s) + n.open.replace(/^<w:t\b[^>]*>/, '<w:t xml:space="preserve">') + X(texts[i]) + n.close; last = n.e; });
            return out + px.slice(last);
        });
    }
    function tagsIn(xml) { var seen = { known: [], unknown: [] }; fillXml(xml, null, seen); return seen; }

    // ---- reading a cover ---------------------------------------------------------------------------------------------
    async function openZip(data) {
        var Z = await zipLib(); var z;
        try { z = await Z.loadAsync(data, typeof data === 'string' ? { base64: true } : undefined); } catch (e) { throw fail('That is not a Word file (.docx): it could not be opened.'); }
        if (!z.file('word/document.xml')) throw fail('That is not a Word file (.docx): it has no document in it.');
        return z;
    }
    function bodyOf(doc) { var a = doc.indexOf('<w:body>'), b = doc.lastIndexOf('</w:body>'); if (a < 0 || b < 0) throw fail('The cover could not be read: its document has no body.'); return doc.slice(a + 8, b); }
    function splitSect(body) { var m = /<w:sectPr\b[\s\S]*?<\/w:sectPr>\s*$/.exec(body) || /<w:sectPr\b[^>]*\/>\s*$/.exec(body); return m ? { content: body.slice(0, m.index), sect: m[0].trim() } : { content: body, sect: '' }; }

    // the places a field could go, and where the rules put each one
    function slotsOf(content) {
        var P = paras(content), slots = [];
        // table rows and cells: which paragraph sits in which cell, so a label's neighbor can be found
        var cellOf = {}, rowRe = /<w:tr\b(?:(?!<w:tr\b)[\s\S])*?<\/w:tr>/g, m, ri = 0;
        while ((m = rowRe.exec(content))) {
            var rs = m.index, cells = [], cm, cellRe = /<w:tc\b[\s\S]*?<\/w:tc>/g;
            while ((cm = cellRe.exec(m[0]))) cells.push({ s: rs + cm.index, e: rs + cm.index + cm[0].length });
            cells.forEach(function (c, ci) { P.forEach(function (p, pi) { if (p.s >= c.s && p.e <= c.e && cellOf[pi] == null) cellOf[pi] = { r: ri, c: ci }; }); });
            ri++;
        }
        // content controls named for a field
        var sdtOf = {}, sdtRe = /<w:sdt\b[\s\S]*?<\/w:sdt>/g;
        while ((m = sdtRe.exec(content))) { var nm = (/<w:alias w:val="([^"]*)"/.exec(m[0]) || /<w:tag w:val="([^"]*)"/.exec(m[0]) || [])[1]; if (nm) P.forEach(function (p, pi) { if (p.s >= m.index && p.e <= m.index + m[0].length && sdtOf[pi] == null) sdtOf[pi] = nm; }); }
        P.forEach(function (p, i) { slots.push({ i: i, text: textOf(p.x).trim(), size: sizeOf(p.x), cell: cellOf[i] || null, sdt: sdtOf[i] || null, pic: /<w:drawing\b|<w:pict\b/.test(p.x) }); });
        return slots;
    }
    var BLANKISH = /^[\s_.\-–:xX?]*$|^(tbd|tba|n\/?a|xxx+|\.{3,})$/i;
    function labelField(t) { var c = String(t || '').replace(/[:\s]+$/, '').trim(); for (var k = 0; k < FIELDS.length; k++) if (FIELDS[k].lab.test(c)) return FIELDS[k].id; return null; }
    function placeholderField(t) {
        var c = String(t || '').trim(), m = /^[\[<«{(]\s*(?:enter\s+|insert\s+|type\s+)?(?:the\s+)?(.+?)\s*(?:here)?\s*[\]>»})]$/i.exec(c);
        if (m) { var f = labelField(m[1]) || (/title/i.test(m[1]) ? 'title' : null); if (f) return f; }
        return /^(click|tap)( or (click|tap))? here to enter (a )?title/i.test(c) ? 'title' : null;
    }
    function propose(slots) {
        var put = {}, used = {};
        var take = function (f, slot, mode, how, prefix) { if (put[f] || used[slot.i + ':' + mode]) return; put[f] = { i: slot.i, mode: mode, how: how, prefix: prefix || '' }; used[slot.i + ':' + mode] = 1; };
        // 1. a content control named for the field
        slots.forEach(function (s) { if (s.sdt) { var f = labelField(s.sdt) || fieldOfTag(s.sdt) || (/title/i.test(s.sdt) ? 'title' : null); if (f) take(f, s, 'replace', 'The content control "' + s.sdt + '"'); } });
        // 2. a placeholder such as [Document Title]
        slots.forEach(function (s) { var f = placeholderField(s.text); if (f) take(f, s, 'replace', 'The placeholder "' + s.text + '"'); });
        // 3. a label in a table, with an empty cell beside it
        slots.forEach(function (s) {
            var f = s.cell && labelField(s.text); if (!f) return;
            var nb = slots.filter(function (o) { return o.cell && o.cell.r === s.cell.r && o.cell.c === s.cell.c + 1; })[0];
            if (nb && BLANKISH.test(nb.text) && !nb.pic) take(f, nb, 'replace', 'The cell beside "' + s.text + '"');
        });
        // 4. a label with nothing after it: "Date: ____"
        slots.forEach(function (s) {
            var m = /^(.{2,40}?)\s*[:\-–]\s*(.*)$/.exec(s.text); if (!m) return; var f = labelField(m[1]); if (!f || !BLANKISH.test(m[2])) return;
            var raw = s.text, cut = raw.length - m[2].length; take(f, s, 'after', 'After "' + m[1] + '"', raw.slice(0, cut).replace(/\s*$/, ''));
        });
        // 5. the title only: the largest text on the page that is not already used or a label (shown as a guess)
        if (!put.title) {
            var c = slots.filter(function (s) { return s.text.length > 3 && !labelField(s.text) && !used[s.i + ':replace'] && !used[s.i + ':after'] && !s.cell; }).sort(function (a, b) { return b.size - a.size; })[0];
            if (c && c.size >= 32) take('title', c, 'replace', 'The largest text on the page ("' + c.text.slice(0, 40) + '"): a guess, check it');
        }
        return put;
    }
    // what a person can pick from for each field: every paragraph, by its text (an empty one by where it sits)
    function choices(slots) {
        return slots.map(function (s) {
            var near = s.cell ? slots.filter(function (o) { return o.cell && o.cell.r === s.cell.r && o.cell.c === s.cell.c - 1; })[0] : null;
            var where = s.text ? '"' + s.text.slice(0, 60) + (s.text.length > 60 ? '...' : '') + '"' : near && near.text ? 'The empty cell beside "' + near.text.slice(0, 40) + '"' : s.pic ? 'A picture' : 'An empty line (paragraph ' + (s.i + 1) + ')';
            return { i: s.i, where: where, label: !!labelField(s.text) };
        }).filter(function (c) { return !/^A picture$/.test(c.where); });
    }

    // write a field into one paragraph: replace its text, or keep the label and put the field after it
    function setPara(px, tag, mode, prefix) {
        var runs = [], m, re = /<w:r\b(?:(?!<w:r\b)[\s\S])*?<\/w:r>/g; while ((m = re.exec(px))) runs.push({ s: m.index, e: m.index + m[0].length, x: m[0] });
        var rPr = function (rx) { var r = /<w:rPr>[\s\S]*?<\/w:rPr>/.exec(rx || ''); return r ? r[0] : ''; };
        var paraRPr = (function () { var p = /<w:pPr>[\s\S]*?<\/w:pPr>/.exec(px); var r = p && /<w:rPr>([\s\S]*?)<\/w:rPr>/.exec(p[0]); return r ? '<w:rPr>' + r[1] + '</w:rPr>' : ''; })();
        var textRuns = runs.filter(function (r) { return /<w:t\b/.test(r.x); });
        var keep = [], fmt = '', left = mode === 'after' ? String(prefix || '').length : 0;
        textRuns.forEach(function (r) {
            var t = textOf(r.x);
            if (left >= t.length && left > 0) { keep.push(r.x); left -= t.length; fmt = rPr(r.x); return; }
            if (left > 0) { keep.push(r.x.replace(/(<w:t\b[^>]*>)[\s\S]*?(<\/w:t>)/, function (a, o, c) { return '<w:t xml:space="preserve">' + X(t.slice(0, left)) + c; })); left = 0; fmt = rPr(r.x); return; }
            if (!fmt) fmt = rPr(r.x);
        });
        if (mode !== 'after' && textRuns[0]) fmt = rPr(textRuns[0].x);
        var text = (mode === 'after' && prefix && !/\s$/.test(prefix) ? ' ' : '') + '{{' + tag + '}}';
        var newRun = '<w:r>' + (fmt || paraRPr) + '<w:t xml:space="preserve">' + X(text) + '</w:t></w:r>';
        // rebuild: everything that is not a text run stays where it was (pictures, bookmarks, the paragraph's settings)
        var out = '', last = 0, placed = false, ki = 0;
        runs.forEach(function (r) {
            out += px.slice(last, r.s); last = r.e;
            if (!/<w:t\b/.test(r.x)) { out += r.x; return; }
            if (ki < keep.length) { out += keep[ki++]; if (ki === keep.length && mode === 'after' && !placed) { out += newRun; placed = true; } return; }
            if (!placed) { out += newRun; placed = true; }
        });
        out += px.slice(last);
        if (!placed) out = out.replace(/<\/w:p>$/, newRun + '</w:p>');
        return out;
    }
    function insertTags(content, placements) {
        var P = paras(content), by = {};
        Object.keys(placements).forEach(function (f) { var p = placements[f]; if (p && p.i != null) by[p.i] = (by[p.i] || []).concat([{ f: f, mode: p.mode || 'replace', prefix: p.prefix || '' }]); });
        var out = '', last = 0;
        P.forEach(function (p, i) {
            out += content.slice(last, p.s); last = p.e; var x = p.x;
            (by[i] || []).forEach(function (w) { x = setPara(x, w.f, w.mode, w.prefix); });
            out += x;
        });
        return out + content.slice(last);
    }

    async function inspect(data) {
        var z = await openZip(data), doc = await z.file('word/document.xml').async('string');
        var sp = splitSect(bodyOf(doc)), seen = tagsIn(sp.content);
        var hf = Object.keys(z.files).filter(function (n) { return /^word\/(header|footer)\d*\.xml$/.test(n); });
        for (var i = 0; i < hf.length; i++) { var s2 = tagsIn(await z.file(hf[i]).async('string')); seen.known = seen.known.concat(s2.known); seen.unknown = seen.unknown.concat(s2.unknown); }
        var uniq = function (a) { return a.filter(function (x, k) { return a.indexOf(x) === k; }); };
        var slots = slotsOf(sp.content);
        return { fields: uniq(seen.known), unknown: uniq(seen.unknown), slots: slots, choices: choices(slots), proposal: seen.known.length ? {} : propose(slots), numbering: /<w:numPr>/.test(sp.content) };
    }

    // ---- the store ------------------------------------------------------------------------------------------------------
    function store() { var p = pc(); return p ? (p.coverPage || null) : null; }
    function active() { var s = store(); return !!(s && s.b64); }
    function status() {
        var s = store() || {};
        return { active: !!s.b64, name: s.name || '', size: s.size || 0, at: s.at || '', by: s.by || '', fields: (s.fields || []).map(fieldLabel), unknown: s.unknown || [], pending: s.pending ? { name: s.pending.name, choices: s.pending.choices, proposal: s.pending.proposal, slots: s.pending.slots.length } : null };
    }
    async function upload(data, name) {
        var p = pc(); if (!p) throw fail('Open a project first.');
        var u8 = typeof data === 'string' ? null : new Uint8Array(data.buffer ? data.buffer.slice(data.byteOffset || 0, (data.byteOffset || 0) + data.byteLength) : data);
        var size = u8 ? u8.length : Math.floor(String(data).length * 3 / 4);
        if (!/\.docx$/i.test(String(name || '')) ) throw fail('The cover page must be a Word file (.docx).');
        if (size > MAX_BYTES) throw fail('That file is ' + (size / 1048576).toFixed(1) + ' MB; a cover page must be under 5 MB. Make the pictures in it smaller and upload it again.');
        var b64 = u8 ? b64of(u8) : String(data), info = await inspect(b64), rec = p.coverPage || {};
        if (info.fields.length) { p.coverPage = { name: name, size: size, at: now(), by: who(), b64: b64, fields: info.fields, unknown: info.unknown }; }
        else { rec.pending = { name: name, size: size, b64: b64, slots: info.slots.map(function (s) { return { i: s.i, text: s.text }; }), choices: info.choices, proposal: info.proposal }; p.coverPage = rec; }
        save();
        return { marked: info.fields.length > 0, fields: info.fields, unknown: info.unknown, proposal: info.proposal, choices: info.choices, numbering: info.numbering };
    }
    // confirm where the fields go on a cover that had none marked: { field: { i, mode, prefix } | null }
    async function confirmPlacements(placements) {
        var p = pc(), rec = p && p.coverPage; if (!rec || !rec.pending) throw fail('There is no cover waiting to be confirmed.');
        var pend = rec.pending, z = await openZip(pend.b64), doc = await z.file('word/document.xml').async('string');
        var a = doc.indexOf('<w:body>') + 8, b = doc.lastIndexOf('</w:body>'), sp = splitSect(doc.slice(a, b));
        var use = {}; Object.keys(placements || {}).forEach(function (f) { if (placements[f] && FIELDS.some(function (x) { return x.id === f; })) use[f] = placements[f]; });
        if (!Object.keys(use).length) throw fail('Choose where at least one field goes on the cover, or cancel.');
        var marked = doc.slice(0, a) + insertTags(sp.content, use) + sp.sect + doc.slice(b);
        z.file('word/document.xml', marked);
        var out = await z.generateAsync({ type: 'uint8array' });
        var fields = tagsIn(marked).known.filter(function (x, k, arr) { return arr.indexOf(x) === k; });
        p.coverPage = { name: pend.name, size: pend.size, at: now(), by: who(), b64: b64of(out), fields: fields, unknown: [], confirmed: Object.keys(use).map(function (f) { return { field: f, where: (pend.choices.filter(function (c) { return c.i === use[f].i; })[0] || {}).where || '' }; }) };
        save(); return status();
    }
    function cancel() { var p = pc(); if (p && p.coverPage) { delete p.coverPage.pending; if (!p.coverPage.b64) delete p.coverPage; save(); } }
    function remove() { var p = pc(); if (p) { delete p.coverPage; save(); } }

    // ---- the values for one document ---------------------------------------------------------------------------------
    function valuesFrom(model) {
        var v = { title: model.title || '', program: model.projectName || '', date: new Date().toISOString().slice(0, 10) };
        ((model.cover && model.cover.tables) || []).forEach(function (t) {
            (t.rows || []).forEach(function (r) {
                var item = String(r.Item || r.Role || ''), val = r.Entry != null ? r.Entry : r.Holder;
                if (/^document number$/i.test(item)) v.number = val; else if (/^title$/i.test(item)) v.title = val; else if (/^program$/i.test(item)) v.program = val;
                else if (/^revision$/i.test(item)) v.revision = val; else if (/^date$/i.test(item)) v.date = val; else if (/^status$/i.test(item)) v.status = val;
                else if (/^prepared by$/i.test(item)) v.prepared_by = /^To be named/.test(val) ? '' : val; else if (/^reviewed by$/i.test(item)) v.reviewed_by = /^To be named/.test(val) ? '' : val; else if (/^approved by$/i.test(item)) v.approved_by = /^To be named/.test(val) ? '' : val;
            });
        });
        return Object.assign(v, model.coverFields || {});
    }

    // ---- putting the cover in front of a document ---------------------------------------------------------------------
    function relsOf(xml) { var out = [], m, re = /<Relationship\b([^>]*?)\/?>/g; while ((m = re.exec(xml || ''))) { var a = m[1], at = function (n) { var r = new RegExp('\\b' + n + '="([^"]*)"').exec(a); return r ? r[1] : ''; }; out.push({ id: at('Id'), type: at('Type'), target: at('Target'), mode: at('TargetMode') }); } return out; }
    function resolve(base, target) { if (/^\//.test(target)) return target.slice(1); var parts = base.split('/'); parts.pop(); target.split('/').forEach(function (t) { if (t === '..') parts.pop(); else if (t !== '.') parts.push(t); }); return parts.join('/'); }
    function relTarget(fromPart, toPart) { var a = fromPart.split('/'); a.pop(); var b = toPart.split('/'); while (a.length && b.length && a[0] === b[0]) { a.shift(); b.shift(); } return a.map(function () { return '..'; }).concat(b).join('/'); }
    function relsPath(part) { var a = part.split('/'), f = a.pop(); return a.concat(['_rels', f + '.rels']).join('/'); }

    async function apply(mainData, values) {
        var rec = store(); if (!rec || !rec.b64) return mainData;
        var Z = await zipLib();
        var mainBuf = mainData && typeof mainData.arrayBuffer === 'function' ? await mainData.arrayBuffer() : mainData;
        var M = await Z.loadAsync(mainBuf), C = await Z.loadAsync(rec.b64, { base64: true });
        var mDoc = await M.file('word/document.xml').async('string'), cDoc = await C.file('word/document.xml').async('string');
        var ctM = await M.file('[Content_Types].xml').async('string'), ctC = await C.file('[Content_Types].xml').async('string');
        var mRels = M.file('word/_rels/document.xml.rels') ? await M.file('word/_rels/document.xml.rels').async('string') : '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>';
        var n = 0, addedRels = [], copied = {};
        var ctOf = function (part) { var o = new RegExp('<Override PartName="/' + part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '" ContentType="([^"]*)"').exec(ctC); if (o) return { over: o[1] }; var ext = part.split('.').pop().toLowerCase(), d = new RegExp('<Default Extension="' + ext + '" ContentType="([^"]*)"', 'i').exec(ctC); return { ext: ext, def: d ? d[1] : 'application/octet-stream' }; };
        var addCt = function (newPart, ct) {
            if (ct.over) ctM = ctM.replace('</Types>', '<Override PartName="/' + newPart + '" ContentType="' + ct.over + '"/></Types>');
            else if (!new RegExp('<Default Extension="' + ct.ext + '"', 'i').test(ctM)) ctM = ctM.replace('</Types>', '<Default Extension="' + ct.ext + '" ContentType="' + ct.def + '"/></Types>');
        };
        // copy one part of the cover (and what it refers to) into the document under a new name; returns the new name
        var copyPart = async function (part, fill) {
            if (copied[part]) return copied[part];
            var f = C.file(part); if (!f) return null;
            var a = part.split('/'), file = a.pop(), np = a.concat(['cov' + (++n) + '_' + file]).join('/'); copied[part] = np;
            var isXml = /\.xml$/i.test(part);
            var body = isXml ? await f.async('string') : await f.async('uint8array');
            var rp = relsPath(part), rf = C.file(rp);
            if (rf) {
                var rels = relsOf(await rf.async('string')), outRels = [];
                for (var i = 0; i < rels.length; i++) {
                    var r = rels[i];
                    if (r.mode === 'External') { outRels.push('<Relationship Id="' + r.id + '" Type="' + r.type + '" Target="' + E(unX(r.target)) + '" TargetMode="External"/>'); continue; }
                    var tp = await copyPart(resolve(part, r.target), fill); if (tp) outRels.push('<Relationship Id="' + r.id + '" Type="' + r.type + '" Target="' + relTarget(np, tp) + '"/>');
                }
                M.file(relsPath(np), '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + outRels.join('') + '</Relationships>');
            }
            if (isXml && (fill || /^(header|footer)\d*\.xml$/.test(file))) body = fillXml(body, values);   // a field in the cover's header or footer is filled too
            M.file(np, body); addCt(np, ctOf(part));
            return np;
        };
        // 1. the cover's body, its fields filled, its section settings kept apart
        var cBody = splitSect(bodyOf(cDoc)), content = fillXml(cBody.content, values), sect = cBody.sect;
        // 2. what the cover refers to: pictures, links, its header and footer, charts
        var cRels = relsOf(C.file('word/_rels/document.xml.rels') ? await C.file('word/_rels/document.xml.rels').async('string') : ''), relMap = {};
        var used = (content + sect).match(/\br:(?:id|embed|link|pict|href)="([^"]+)"/g) || [];
        used = used.map(function (s) { return /"([^"]+)"/.exec(s)[1]; }).filter(function (x, k, a) { return a.indexOf(x) === k; });
        for (var u = 0; u < used.length; u++) {
            var r = cRels.filter(function (x) { return x.id === used[u]; })[0]; if (!r) continue;
            var nid = 'rIdCov' + (u + 1); relMap[r.id] = nid;
            if (r.mode === 'External') { addedRels.push('<Relationship Id="' + nid + '" Type="' + r.type + '" Target="' + E(unX(r.target)) + '" TargetMode="External"/>'); continue; }
            var np = await copyPart(resolve('word/document.xml', r.target), /\/(header|footer)$/.test(r.type));
            if (np) addedRels.push('<Relationship Id="' + nid + '" Type="' + r.type + '" Target="' + relTarget('word/document.xml', np) + '"/>');
        }
        var reId = function (s) { return s.replace(/\b(r:(?:id|embed|link|pict|href))="([^"]+)"/g, function (m, a, id) { return relMap[id] ? a + '="' + relMap[id] + '"' : m; }); };
        content = reId(content); sect = reId(sect);
        // 3. the cover's styles, under names of their own, so the cover looks as it did and the document's styles are untouched
        var cSty = C.file('word/styles.xml') ? await C.file('word/styles.xml').async('string') : '', mSty = M.file('word/styles.xml') ? await M.file('word/styles.xml').async('string') : '';
        var styles = {}, sm, sre = /<w:style\b[^>]*w:styleId="([^"]+)"[^>]*>[\s\S]*?<\/w:style>/g; while ((sm = sre.exec(cSty))) styles[sm[1]] = sm[0];
        var defPara = (/<w:style\b[^>]*w:type="paragraph"[^>]*w:default="1"[^>]*w:styleId="([^"]+)"/.exec(cSty) || /<w:style\b[^>]*w:default="1"[^>]*w:type="paragraph"[^>]*w:styleId="([^"]+)"/.exec(cSty) || [])[1] || 'Normal';
        var ren = function (id) { return 'Cov' + String(id).replace(/[^A-Za-z0-9]/g, ''); };
        var need = {}, queue = [defPara];
        var hfXml = ''; for (var cp in copied) if (/(header|footer)\d*\.xml$/.test(cp)) hfXml += await M.file(copied[cp]).async('string');
        ((content + hfXml).match(/<w:(?:pStyle|rStyle|tblStyle) w:val="([^"]+)"/g) || []).forEach(function (s) { queue.push(/"([^"]+)"/.exec(s)[1]); });
        while (queue.length) { var id = queue.shift(); if (need[id] || !styles[id]) continue; need[id] = 1; (styles[id].match(/<w:(?:basedOn|link|next) w:val="([^"]+)"/g) || []).forEach(function (s) { queue.push(/"([^"]+)"/.exec(s)[1]); }); }
        var docDef = (/<w:docDefaults>([\s\S]*?)<\/w:docDefaults>/.exec(cSty) || [])[1] || '', defR = (/<w:rPrDefault>\s*<w:rPr>([\s\S]*?)<\/w:rPr>/.exec(docDef) || [])[1] || '', defP = (/<w:pPrDefault>\s*<w:pPr>([\s\S]*?)<\/w:pPr>/.exec(docDef) || [])[1] || '';
        var merge = function (inner, defaults) { var have = {}; (inner.match(/<w:([A-Za-z]+)\b/g) || []).forEach(function (t) { have[t.slice(3)] = 1; }); var add = ''; (defaults.match(/<w:([A-Za-z]+)\b[^>]*?(?:\/>|>[\s\S]*?<\/w:\1>)/g) || []).forEach(function (el) { var nm = /<w:([A-Za-z]+)/.exec(el)[1]; if (!have[nm]) add += el; }); return inner + add; };
        var newSty = Object.keys(need).map(function (id) {
            var s = styles[id].replace(/w:styleId="[^"]+"/, 'w:styleId="' + ren(id) + '"').replace(/\s*w:default="1"/, '').replace(/<w:name w:val="([^"]*)"/, function (m, nm) { return '<w:name w:val="Cover ' + nm + '"'; })
                .replace(/<w:(basedOn|link|next) w:val="([^"]+)"\s*\/>/g, function (m, t, v) { return need[v] ? '<w:' + t + ' w:val="' + ren(v) + '"/>' : ''; });
            if (id === defPara) {   // the cover's own defaults (font, size, spacing) go into its base style
                if (defR) s = /<w:rPr>[\s\S]*?<\/w:rPr>/.test(s) ? s.replace(/<w:rPr>([\s\S]*?)<\/w:rPr>/, function (m, i) { return '<w:rPr>' + merge(i, defR) + '</w:rPr>'; }) : s.replace('</w:style>', '<w:rPr>' + defR + '</w:rPr></w:style>');
                if (defP) s = /<w:pPr>[\s\S]*?<\/w:pPr>/.test(s) ? s.replace(/<w:pPr>([\s\S]*?)<\/w:pPr>/, function (m, i) { return '<w:pPr>' + merge(i, defP) + '</w:pPr>'; }) : s.replace(/(<w:style\b[^>]*>(?:\s*<w:name[^>]*\/>)?(?:\s*<w:basedOn[^>]*\/>)?(?:\s*<w:next[^>]*\/>)?)/, '$1<w:pPr>' + defP + '</w:pPr>');
            }
            return s;
        }).join('');
        if (mSty && newSty) M.file('word/styles.xml', mSty.replace('</w:styles>', newSty + '</w:styles>'));
        var restyle = function (s) {
            s = s.replace(/<w:(pStyle|rStyle|tblStyle) w:val="([^"]+)"\s*\/>/g, function (m, t, v) { return need[v] ? '<w:' + t + ' w:val="' + ren(v) + '"/>' : ''; });
            // a paragraph with no style of its own takes the cover's base style, not the document's
            var base = '<w:pStyle w:val="' + ren(defPara) + '"/>';
            s = s.replace(/<w:p\b([^>]*)>(?!\s*<w:pPr\b)/g, function (m, a) { return /\/$/.test(a) ? m : '<w:p' + a + '><w:pPr>' + base + '</w:pPr>'; });
            s = s.replace(/<w:p\b([^>]*)\/>/g, function (m, a) { return '<w:p' + a + '><w:pPr>' + base + '</w:pPr></w:p>'; });
            return s.replace(/<w:pPr>(?!\s*<w:pStyle\b)/g, '<w:pPr>' + base);
        };
        if (need[defPara]) content = restyle(content); else content = content.replace(/<w:(pStyle|rStyle|tblStyle) w:val="([^"]+)"\s*\/>/g, function (m, t, v) { return need[v] ? m.replace(v, ren(v)) : ''; });
        for (var cp2 in copied) if (/(header|footer)\d*\.xml$/.test(cp2)) { var hx = await M.file(copied[cp2]).async('string'); M.file(copied[cp2], need[defPara] ? restyle(hx) : hx); }
        // 4. no clashes: drawing and bookmark numbers moved out of the document's range; list numbering is not carried
        content = content.replace(/(<wp:docPr\b[^>]*\bid=")(\d+)"/g, function (m, a, d) { return a + (50000 + +d) + '"'; }).replace(/(<w:bookmark(?:Start|End)\b[^>]*\bw:id=")(\d+)"/g, function (m, a, d) { return a + (50000 + +d) + '"'; })
            .replace(/\s+w14:(?:paraId|textId)="[^"]*"/g, '').replace(/<w:numPr>[\s\S]*?<\/w:numPr>/g, '');
        // 5. the namespaces the cover uses, declared on the document
        var cRoot = /<w:document\b([^>]*)>/.exec(cDoc)[1], mRoot = /<w:document\b([^>]*)>/.exec(mDoc)[1], addNs = '';
        (cRoot.match(/\sxmlns:[A-Za-z0-9]+="[^"]*"/g) || []).forEach(function (ns) { var p = /xmlns:([A-Za-z0-9]+)=/.exec(ns)[1]; if (!new RegExp('\\sxmlns:' + p + '=').test(mRoot)) addNs += ns; });
        var ign = function (r) { return ((/mc:Ignorable="([^"]*)"/.exec(r) || [])[1] || '').split(/\s+/).filter(Boolean); };
        var allIgn = ign(mRoot).concat(ign(cRoot).filter(function (x) { return ign(mRoot).indexOf(x) < 0 && new RegExp('xmlns:' + x + '=').test(mRoot + addNs); }));
        var newRoot = mRoot.replace(/\s+mc:Ignorable="[^"]*"/, '') + addNs + (allIgn.length ? ' mc:Ignorable="' + allIgn.join(' ') + '"' : '');
        mDoc = mDoc.replace(/<w:document\b[^>]*>/, '<w:document' + newRoot + '>');
        // 6. the document's own first section keeps its own header and footer, so the cover's never runs on into it
        var hasCovH = /<w:headerReference\b/.test(sect), hasCovF = /<w:footerReference\b/.test(sect);
        var firstSect = /<w:sectPr\b[\s\S]*?<\/w:sectPr>/.exec(mDoc);
        if (firstSect && ((hasCovH && !/<w:headerReference\b[^>]*w:type="default"/.test(firstSect[0])) || (hasCovF && !/<w:footerReference\b[^>]*w:type="default"/.test(firstSect[0])))) {
            var add = '';
            if (hasCovH && !/<w:headerReference\b[^>]*w:type="default"/.test(firstSect[0])) { M.file('word/covblank_header.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p/></w:hdr>'); ctM = ctM.replace('</Types>', '<Override PartName="/word/covblank_header.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/></Types>'); addedRels.push('<Relationship Id="rIdCovBH" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="covblank_header.xml"/>'); add += '<w:headerReference w:type="default" r:id="rIdCovBH"/>'; }
            if (hasCovF && !/<w:footerReference\b[^>]*w:type="default"/.test(firstSect[0])) { M.file('word/covblank_footer.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p/></w:ftr>'); ctM = ctM.replace('</Types>', '<Override PartName="/word/covblank_footer.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>'); addedRels.push('<Relationship Id="rIdCovBF" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="covblank_footer.xml"/>'); add += '<w:footerReference w:type="default" r:id="rIdCovBF"/>'; }
            mDoc = mDoc.replace(firstSect[0], firstSect[0].replace(/<w:sectPr\b[^>]*>/, function (m) { return m + add; }));
        }
        // 7. the cover first, ended by its own section (its page size, margins, header and footer), then the document
        var endSect = sect ? '<w:p><w:pPr>' + sect.replace(/<w:type w:val="[^"]*"\s*\/>/, '') + '</w:pPr></w:p>' : '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
        mDoc = mDoc.replace('<w:body>', '<w:body>' + content + endSect);
        mRels = mRels.replace('</Relationships>', addedRels.join('') + '</Relationships>');
        M.file('word/document.xml', mDoc); M.file('word/_rels/document.xml.rels', mRels); M.file('[Content_Types].xml', ctM);
        var type = typeof Blob !== 'undefined' && !isNode ? 'blob' : 'nodebuffer';
        return M.generateAsync(type === 'blob' ? { type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' } : { type: 'nodebuffer' });
    }

    // ---- the page: one dialog, opened from the plans and the reports --------------------------------------------------
    var ui0 = { busy: false, msg: '', pick: null };
    function dialogHtml() {
        var st = status(), h = '<div class="slcov-box" role="dialog" aria-label="Cover page for Word files"><div class="slcov-h"><b>Cover page for Word files</b><button type="button" class="slcov-x" aria-label="Close" onclick="SLCoverPage.ui.close()">&times;</button></div>';
        h += '<p class="slcov-p">Upload your company\'s cover page as a Word file (.docx). Every plan and report Safety Lab writes to Word then starts with it, with these fields filled in for each document: ' + FIELDS.map(function (f) { return '<code>{{' + f.id + '}}</code>'; }).join(' ') + '. Everything after the cover stays in Safety Lab\'s layout.</p>';
        if (st.active) h += '<div class="slcov-cur" data-slcov-active="1"><b>In use:</b> ' + E(st.name) + ' (uploaded ' + E(String(st.at).slice(0, 10)) + ' by ' + E(st.by) + ')<br><b>Fields on it:</b> ' + (st.fields.length ? E(st.fields.join(', ')) : 'none') + (st.unknown.length ? '<br><b>Tags Safety Lab does not know (left as written):</b> ' + E(st.unknown.join(', ')) : '') + '</div>';
        else if (!st.pending) h += '<div class="slcov-cur">No cover page yet: Word files start with Safety Lab\'s own title page.</div>';
        if (st.pending) {
            var pr = st.pending.proposal || {}, opts = st.pending.choices || [];
            h += '<div class="slcov-pend" data-slcov-pending="1"><b>' + E(st.pending.name) + ' has no fields marked.</b> Safety Lab has worked out where each one could go. Check each, change it if it is wrong, then confirm. Nothing is written into the cover until you do.<table class="slcov-t"><thead><tr><th>Field</th><th>Where it goes on the cover</th></tr></thead><tbody>';
            FIELDS.forEach(function (f) {
                var cur = ui0.pick && f.id in ui0.pick ? ui0.pick[f.id] : pr[f.id] || null;
                h += '<tr><td>' + E(f.label) + '</td><td><select data-slcov-field="' + f.id + '" onchange="SLCoverPage.ui.pick(\'' + f.id + '\', this.value)"><option value="">Not on the cover</option>' + opts.map(function (c) { var sel = cur && cur.i === c.i && (cur.mode || 'replace') === 'replace'; return '<option value="r:' + c.i + '"' + (sel ? ' selected' : '') + '>Replace ' + E(c.where) + '</option>' + (c.label ? '<option value="a:' + c.i + '"' + (cur && cur.i === c.i && cur.mode === 'after' ? ' selected' : '') + '>After ' + E(c.where) + '</option>' : ''); }).join('') + '</select>' + (cur && cur.how ? '<div class="slcov-how">' + E(cur.how) + '</div>' : '') + '</td></tr>';
            });
            h += '</tbody></table><div class="slcov-bar"><button type="button" class="slap-btn" data-slcov-act="confirm" onclick="SLCoverPage.ui.confirm()">Confirm and use this cover</button><button type="button" class="slap-btn" onclick="SLCoverPage.ui.cancel()">Cancel</button></div></div>';
        }
        h += '<div class="slcov-bar"><label class="slap-btn slcov-up">' + (st.active ? 'Replace the cover page' : 'Upload a cover page') + ' (.docx)<input type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" data-slcov-file="1" onchange="SLCoverPage.ui.file(this)" hidden></label>' + (st.active ? '<button type="button" class="slap-btn" data-slcov-act="remove" onclick="SLCoverPage.ui.remove()">Stop using it</button>' : '') + '</div>';
        if (ui0.msg) h += '<div class="slcov-msg" role="status">' + E(ui0.msg) + '</div>';
        return h + '</div>';
    }
    function css() {
        if (typeof document === 'undefined' || document.getElementById('slcov-style')) return;
        var s = document.createElement('style'); s.id = 'slcov-style';
        s.textContent = '.slcov-ov{position:fixed;inset:0;background:rgba(10,12,16,.45);z-index:10050;display:flex;align-items:flex-start;justify-content:center;padding:6vh 16px;overflow:auto}'
            + '.slcov-box{background:var(--color-surface-1,#fff);color:var(--color-text,#101216);border-radius:12px;max-width:760px;width:100%;padding:18px 20px;box-shadow:0 10px 40px rgba(0,0,0,.25)}'
            + '.slcov-h{display:flex;justify-content:space-between;align-items:center;font-size:16px;margin-bottom:8px}.slcov-x{border:0;background:none;font-size:22px;cursor:pointer;color:inherit}'
            + '.slcov-p{font-size:13px;line-height:1.5}.slcov-p code{font-size:11.5px;margin-right:4px}.slcov-cur,.slcov-pend{border:1px solid var(--color-border,#e3e5e8);border-radius:10px;padding:10px 12px;margin:10px 0;font-size:13px;line-height:1.5}'
            + '.slcov-t{width:100%;border-collapse:collapse;margin-top:8px;font-size:12.5px}.slcov-t td,.slcov-t th{border-bottom:1px solid var(--color-border,#e3e5e8);padding:6px;text-align:left;vertical-align:top}.slcov-t select{width:100%;max-width:100%}'
            + '.slcov-how{font-size:11.5px;margin-top:3px}.slcov-bar{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.slcov-up{cursor:pointer}.slcov-msg{margin-top:10px;font-size:13px}';
        document.head.appendChild(s);
    }
    function render() { if (typeof document === 'undefined') return; var ov = document.querySelector('.slcov-ov'); if (!ov) return; ov.innerHTML = dialogHtml(); }
    var ui = {
        open: function () { if (typeof document === 'undefined') return; css(); ui0.msg = ''; ui0.pick = null; var ov = document.querySelector('.slcov-ov'); if (!ov) { ov = document.createElement('div'); ov.className = 'slcov-ov'; ov.addEventListener('click', function (e) { if (e.target === ov) ui.close(); }); document.body.appendChild(ov); } render(); },
        close: function () { var ov = typeof document !== 'undefined' && document.querySelector('.slcov-ov'); if (ov) ov.remove(); },
        file: async function (input) {
            var f = input && input.files && input.files[0]; if (!f) return;
            try { ui0.msg = 'Reading ' + f.name + '...'; render(); var r = await upload(new Uint8Array(await f.arrayBuffer()), f.name); ui0.pick = null; ui0.msg = r.marked ? 'In use. Fields found: ' + r.fields.map(fieldLabel).join(', ') + '.' + (r.unknown.length ? ' Not known, left as written: ' + r.unknown.join(', ') + '.' : '') : 'No fields are marked on it: check where Safety Lab would put each one, then confirm.'; }
            catch (e) { ui0.msg = e.message || String(e); }
            render();
        },
        pick: function (field, v) { var st = status(), pr = (st.pending && st.pending.proposal) || {}; if (!ui0.pick) ui0.pick = JSON.parse(JSON.stringify(pr)); if (!v) ui0.pick[field] = null; else { var m = /^([ra]):(\d+)$/.exec(v), i = +m[2], c = (st.pending.choices || []).filter(function (x) { return x.i === i; })[0]; ui0.pick[field] = { i: i, mode: m[1] === 'a' ? 'after' : 'replace', prefix: m[1] === 'a' && c ? c.where.replace(/^"|"$/g, '').replace(/\s*[:\-–]?\s*[_.\s]*$/, '') + ':' : '' }; } render(); },
        confirm: async function () { var st = status(); try { await confirmPlacements(ui0.pick || (st.pending && st.pending.proposal) || {}); ui0.pick = null; ui0.msg = 'In use: every plan and report written to Word now starts with this cover.'; } catch (e) { ui0.msg = e.message || String(e); } render(); },
        cancel: function () { cancel(); ui0.pick = null; ui0.msg = 'Canceled: the cover was not used.'; render(); },
        remove: function () { remove(); ui0.msg = 'Word files start with Safety Lab\'s own title page again.'; render(); },
        html: dialogHtml
    };

    root.SLCoverPage = { VERSION: VERSION, FIELDS: FIELDS, fieldOfTag: fieldOfTag, fillXml: fillXml, tagsIn: tagsIn, inspect: inspect, slotsOf: slotsOf, propose: propose, insertTags: insertTags,
        store: store, active: active, status: status, upload: upload, confirm: confirmPlacements, cancel: cancel, remove: remove, valuesFrom: valuesFrom, apply: apply, ui: ui, MAX_BYTES: MAX_BYTES };
    if (typeof module !== 'undefined' && module.exports) module.exports = root.SLCoverPage;
})(typeof window !== 'undefined' ? window : globalThis);
