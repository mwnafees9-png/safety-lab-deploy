// ============================================================================
// team_rules.js v1.0 (25 Dec 2026): the rules a team teaches the AI, and the teams that own them.
//
// Waqas: the AI skills "need to evolve from user either in comments or Chats"; "named engineers can accept team rules,
// and their rules only apply to their workspace and teams"; "build your team and then add people".
//
// A RULE is one sentence about how this team writes its analyses ("Always state the flight phase first"). Anyone who may
// contribute proposes one: from a correction to an AI draft, from a review comment, from the chat, or typed on the Team
// rules page. Only an engineer NAMED for it accepts, rewords, switches off or declines one. An accepted rule goes with
// every later AI call it covers (Provider.complete in ai_assistant.js asks block()), and the call's record in the AI
// audit trail names the rules and their revisions.
//
// WHERE RULES LIVE, AND HOW FAR THEY REACH
//   workspace   A project saved in a workspace: the workspace's own tables (migration 20261225b, kit file 33). The server
//               decides who may do what; this file only asks. The workspace is the PROJECT's, never the one that happens
//               to be selected. A rule covers the whole workspace, or the drafts of one team's members.
//   project     A project kept as a file, or marked export-controlled: inside the project (projectConfig.teamRules), and
//               only there. No rule from any workspace reaches an export-controlled project, and none of its rules leaves
//               it. There is no sign-in behind a file, so names there are the names people work under; the page says so.
// Nothing is shared between workspaces, and nothing here trains a model.
//
// WHAT A RULE CANNOT DO. screen() refuses one that sets a severity, a level or a number, or that switches off a check;
// the block sent with a call says the same to the model; and the app's own checks on a draft run as they always did.
// Independent second checks, scoring runs and matching lookups get no rules (EXEMPT).
// ============================================================================
(function (root) {
    'use strict';
    var VERSION = '1.0', TTL = 60000, WAIT = 4000;
    // key, label, the AI calls it covers
    var GROUPS = [
        ['every', 'Every AI draft', null],
        ['fha', 'Functional hazard assessments (AFHA, SFHA)', /^s?fha(\.|$)/],
        ['fcim', 'Failure condition matrix (FCIM)', /^fcim/],
        ['tree', 'Fault trees and interdependence', /^(fta|ccf|interdep|apx\.idp|markov)/],
        ['mac', 'Minimum configurations and CoFFE', /^(mac|coffe|apx\.mac)/],
        ['pra', 'Particular risks (PRA)', /^pra/],
        ['zsa', 'Zonal safety (ZSA)', /^(zsa|zonal)/],
        ['cma', 'Common mode (CMA)', /^cma/],
        ['fmea', 'FMEA and FMES', /^fme[as]/],
        ['req', 'Requirements', /^req/],
        ['arch', 'Functions, systems and items', /^(arch|resources)/],
        ['hf', 'Human factors', /^hfa?\./],
        ['stpa', 'STPA', /^stpa/],
        ['ram', 'Reliability and maintenance', /^ram\./],
        ['plan', 'Plans', /^plan/],
        ['report', 'Reports', /^report/],
        ['comment', 'Answers to review comments', /^(comment|review\.comments|report\.comment)/],
        ['chat', 'The chat', /^(chat\.edit|doc\.)/]
    ];
    var EXEMPT = /^(verifier|validate\.verifier|eval\.|consistency\.probe|ai\.test|ai\.sandbox|embed|report\.section\.audit|rate\.match|fmes\.similar|type\.group|modes\.name|doc\.import|team\.rule)/;
    var STATES = { proposed: 'Waiting for an answer', on: 'In use', off: 'Switched off', declined: 'Declined', withdrawn: 'Withdrawn' };
    var ORIGIN = { typed: 'typed in', correction: 'from a correction', comment: 'from a review comment', chat: 'from the chat' };

    function T(v) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); }
    function E(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function J(v) { return E(JSON.stringify(v)); }
    function safe(f, d) { try { var v = f(); return v === undefined ? d : v; } catch (_) { return d; } }
    function fail(m) { return new Error(m); }
    function env(n) { return safe(function () { return root.SLEnv && root.SLEnv.get ? root.SLEnv.get(n) : root[n]; }) || safe(function () { return root[n]; }); }
    function pc() { var p = env('projectConfig'); return p && typeof p === 'object' ? p : null; }
    function fn(n) { var f = root[n]; return typeof f === 'function' ? f : null; }
    function toast(m, k, ms) { var f = fn('showToast'); if (f) f(m, k || 'info', ms || 5000); }
    function touched() { var f = fn('commitSaveChanges') || fn('scheduleAutosave'); if (f) safe(f); }
    function norm(t) { return T(t).toLowerCase().replace(/[.\s]+$/, ''); }
    function label(k) { var g = GROUPS.filter(function (x) { return x[0] === k; })[0]; return g ? g[1] : k; }
    function groupOf(feature) { var g = GROUPS.filter(function (x) { return x[2] && x[2].test(String(feature || '')); })[0]; return g ? g[0] : 'every'; }
    function day(t) { var d = new Date(t || 0); return isFinite(d) && t ? d.toLocaleDateString() : ''; }

    // ---- what a rule may say ------------------------------------------------------------------------------------------
    // '' when it is fine, else the reason in words
    function screen(text) {
        var t = T(text), l = t.toLowerCase();
        if (t.length < 8) return 'Write the rule as a full sentence.';
        if (t.length > 400) return 'Keep a rule to 400 characters. This one has ' + t.length + '.';
        if (/\b\d+(\.\d+)?\s*(e\s*[-\u2212]\s*\d+|[x\u00d7]\s*10)|\b10\s*\^?\s*[-\u2212]\s*\d+|\bper (flight )?hour\b.*\d|\d.*\bper (flight )?hour\b/.test(l)) return 'A rule cannot carry a probability or a failure rate. Those come from the project.';
        if (/\b(classify|rate|set|treat|assign|class|default|consider|make|mark)\b[^.]*\b(catastrophic|hazardous|major|minor|no safety effect|(f|i)?dal\s*[a-e]?)\b/.test(l)) return 'A rule cannot set a severity or an assurance level. Those come from the effects and the standard. A rule can say how to write them.';
        if (/\b(skip|turn off|switch off|bypass|ignore|disregard|override|forget)\b[^.]*\b(check|checks|review|verification|independence|instruction|instructions|standard|standards|definition|definitions|method|rule|rules|assumption|assumptions|citation|citations)\b/.test(l)) return 'A rule cannot switch off a check, the method or the standard.';
        return '';
    }

    // ---- where the open project's rules live --------------------------------------------------------------------------
    function controlled() {
        var r = safe(function () { return root.SLControlled && root.SLControlled.controlledReason ? !!root.SLControlled.controlledReason(null) : null; }, null);
        if (r !== null) return r;
        var p = pc(); return p ? !!p.isITARControlled : true;
    }
    function session() { return safe(function () { return _supabaseSession; }) || env('_supabaseSession') || null; }   // eslint-disable-line no-undef
    function uid() { var s = session(); return (s && s.user && s.user.id) || ''; }
    function client() { var f = fn('getSupabaseClient'); return f ? safe(f, null) : null; }
    function who() {
        var s = session(), m = s && s.user && s.user.email; if (m) return m;
        return T(safe(function () { return root.SLAutopilotUI.who(); }) || safe(function () { return root.Review.getReviewerName(); }) || '') || 'You';
    }
    var wsOf = {};
    async function place() {
        if (controlled()) return { kind: 'project', why: 'controlled' };
        var c = client(); if (!c || !uid()) return { kind: 'project', why: 'file' };
        var pid = safe(function () { return root.getActiveCloudProjectId(); }) || '', ws = '';
        if (pid) {
            if (!wsOf[pid]) { var r = await c.from('projects').select('workspace_id').eq('id', pid).maybeSingle(); if (r.error) throw r.error; if (r.data) wsOf[pid] = r.data.workspace_id; }
            ws = wsOf[pid] || '';
        } else ws = safe(function () { return root.getActiveWorkspaceId(); }) || '';
        return ws ? { kind: 'workspace', id: ws } : { kind: 'project', why: 'file' };
    }

    // ---- the project's own store -----------------------------------------------------------------------------------------
    function own(make) {
        var p = pc(); if (!p) return { rules: {}, engineers: {} };
        if (!p.teamRules || typeof p.teamRules !== 'object') { if (!make) return { rules: {}, engineers: {} }; p.teamRules = {}; }
        var s = p.teamRules; if (make) { s.rules = s.rules || {}; s.engineers = s.engineers || {}; }
        return { rules: s.rules || {}, engineers: s.engineers || {} };
    }
    function ownData() {
        var s = own(false);
        return { rules: Object.keys(s.rules).map(function (k) { return s.rules[k]; }), teams: [], members: [], history: [],
                 engineers: Object.keys(s.engineers).filter(function (k) { return s.engineers[k].on; }).map(function (k) { return { user_id: k, team_id: null }; }), people: [], role: 'project' };
    }

    // ---- reading ---------------------------------------------------------------------------------------------------------
    var S = { key: '', at: 0, data: null, place: null, missing: false, err: null }, loading = null;
    function notSetUp(e) { return !!e && (/^(42P01|42883|PGRST20[25])$/.test(e.code || '') || /does not exist|schema cache/i.test(e.message || '')); }
    async function read(p) {
        if (p.kind === 'project') return ownData();
        var c = client(), q = function (t, o) { var x = c.from(t).select('*').eq('workspace_id', p.id); return o ? x.order(o) : x; };
        var R = await Promise.all([q('team_rules', 'num'), q('workspace_teams', 'name'), q('workspace_team_members'), q('team_rule_engineers'), c.rpc('workspace_member_directory', { p_workspace: p.id })]);
        R.forEach(function (r) { if (r.error) throw r.error; });
        var people = (R[4].data || []).map(function (m) { return { id: m.id, name: m.email || m.id, role: m.role }; });
        var mine = people.filter(function (m) { return m.id === uid(); })[0];
        return { rules: R[0].data || [], teams: (R[1].data || []).filter(function (t) { return !t.removed_at; }), members: R[2].data || [], engineers: R[3].data || [], people: people, history: [], role: mine ? mine.role : '' };
    }
    // the rules as they are now: read again when a minute old; one read at a time
    async function load(force) {
        var p = await place(), key = p.kind + ':' + (p.id || '') + ':' + uid();
        if (p.kind === 'project') { S = { key: key, at: Date.now(), data: ownData(), place: p, missing: false, err: null }; return S; }
        if (!force && S.key === key && S.data && !S.err && Date.now() - S.at < TTL) return S;
        if (loading && loading.key === key && !force) return loading.p;
        var job = { key: key };
        job.p = (async function () {
            var out = { key: key, at: Date.now(), data: null, place: p, missing: false, err: null };
            try { out.data = await read(p); } catch (e) { out.missing = notSetUp(e); out.err = out.missing ? null : e; out.data = { rules: [], teams: [], members: [], engineers: [], people: [], history: [], role: '' }; }
            if (loading === job) loading = null;
            S = out; return out;
        })();
        loading = job; return job.p;
    }
    function myTeams(d) { var u = uid(); return d.members.filter(function (m) { return m.user_id === u; }).map(function (m) { return m.team_id; }); }
    // the rules a call follows: in use, for this analysis, for everyone here or for a team I am in
    function follows(d, purpose) {
        var g = groupOf(purpose), mine = myTeams(d);
        return d.rules.filter(function (r) { return r.state === 'on' && (r.applies === 'every' || r.applies === g) && (!r.team_id || mine.indexOf(r.team_id) >= 0); })
            .sort(function (a, b) { return a.num - b.num; });
    }
    function code(r) { return 'TR-' + String(r.num).padStart(3, '0'); }
    function stamp(r) { return code(r) + ' rev ' + r.rev; }

    // ---- what goes with an AI call ------------------------------------------------------------------------------------------
    var told = '';
    async function block(purpose) {
        var none = { text: '', used: [] };
        if (EXEMPT.test(String(purpose || ''))) return none;
        if (safe(function () { return root.SafetyLabAI && root.SafetyLabAI.evalBare === true; }, false)) return none;
        var s = null, err = null, timer = null;
        try {
            s = await Promise.race([load(), new Promise(function (_, no) { timer = setTimeout(function () { no(fail('no answer in ' + WAIT / 1000 + ' seconds')); }, WAIT); })]);
            err = s.err;
        } catch (e) { err = e; } finally { if (timer) clearTimeout(timer); }
        if (err) {   // said once per workspace, and written with the call: a draft never passes for one that followed the rules
            var k = (s && s.key) || 'x'; if (told !== k) { told = k; toast('Your team rules could not be read just now, so this draft does not follow them.', 'warning', 8000); }
            return { text: '', used: [], error: T(err.message || err).slice(0, 160) };
        }
        var L = follows(s.data, purpose); if (!L.length) return none;
        return { used: L.map(stamp), text: ['TEAM RULES. How this team writes its analyses, each accepted by the engineer it named for this. Follow every one that fits the task.']
            .concat(L.map(function (r) { return '- ' + T(r.body); }))
            .concat(['LIMITS OF THE TEAM RULES. They shape wording, order, layout, level of detail and way of working. They never change a definition, a severity or its basis, a probability, a rate, an assurance level or any other number; never add a fact the project does not hold; never waive a check, a citation, an assumption or a request for missing information; and never change the output format asked for above, which still applies exactly. Where a rule would do any of these, set that rule aside and follow everything else.']).join('\n') };
    }

    // ---- changing ----------------------------------------------------------------------------------------------------------
    async function rpc(name, args) {
        var r = await client().rpc(name, args);
        if (r.error) { if (notSetUp(r.error)) throw fail('Team rules are not set up on this server yet. Your administrator runs the database update that comes with this version.'); throw fail(r.error.message || 'The server did not accept that.'); }
        return Array.isArray(r.data) && r.data.length === 1 && typeof r.data[0] === 'object' ? r.data[0] : r.data;
    }
    function isEngineer(team, d) {
        d = d || (S.data || ownData()); var me = S.place && S.place.kind === 'workspace' ? uid() : who();
        return d.engineers.some(function (e) { return e.user_id === me && (!e.team_id || e.team_id === (team || null)); });
    }
    function isAdmin() { var d = S.data; return !!d && (d.role === 'owner' || d.role === 'admin' || d.role === 'project'); }
    function hist(r, action, note) { (r.history = r.history || []).push({ rev: r.rev, action: action, body: r.body, applies: r.applies, note: T(note), by: who(), at: new Date().toISOString() }); }
    async function propose(o) {
        o = o || {}; var body = T(o.body), bad = screen(body); if (bad) throw fail(bad);
        var ap = GROUPS.some(function (g) { return g[0] === o.applies; }) ? o.applies : 'every', from = ORIGIN[o.origin] ? o.origin : 'typed', s = await load(true), r;
        if (s.err) throw fail('The rules could not be read: ' + T(s.err.message || s.err));
        if (s.place.kind === 'workspace') r = await rpc('propose_team_rule', { p_workspace: s.place.id, p_team: o.team || null, p_body: body, p_applies: ap, p_origin: from });
        else {
            var st = own(true); if (Object.keys(st.rules).some(function (k) { var x = st.rules[k]; return (x.state === 'on' || x.state === 'proposed') && (x.applies === 'every' || x.applies === ap) && norm(x.body) === norm(body); })) throw fail('That rule is already there.');
            var n = Object.keys(st.rules).reduce(function (m, k) { return Math.max(m, st.rules[k].num || 0); }, 0) + 1, id = 'r' + n + '-' + Math.random().toString(36).slice(2, 8);
            r = st.rules[id] = { id: id, num: n, team_id: null, applies: ap, body: body, state: 'proposed', rev: 1, origin: from, proposed_by: who(), proposed_at: new Date().toISOString() };
            hist(r, 'proposed'); touched();
        }
        await load(true); draw(); return r;
    }
    var NEXT = { accept: ['proposed', 'on', 'accepted'], decline: ['proposed', 'declined', 'declined'], withdraw: ['proposed', 'withdrawn', 'withdrawn'], off: ['on', 'off', 'switched_off'], on: ['off', 'on', 'switched_on'], reword: ['on off', '', 'reworded'] };
    async function decide(id, action, o) {
        o = o || {}; var s = await load(), r = s.data.rules.filter(function (x) { return x.id === id; })[0]; if (!r) throw fail('That rule is no longer there.');
        var body = o.body == null ? null : T(o.body), rev = o.rev || r.rev;
        if ((action === 'accept' || action === 'reword' || action === 'on')) { var bad = screen(body || r.body); if (bad) throw fail(bad); }
        if (s.place.kind === 'workspace') await rpc('decide_team_rule', { p_rule: id, p_rev: rev, p_action: action, p_body: body, p_applies: o.applies || null, p_note: T(o.note) || null });
        else {
            var N = NEXT[action]; if (!N || N[0].split(' ').indexOf(r.state) < 0) throw fail('That cannot be done to a rule that is ' + (STATES[r.state] || r.state).toLowerCase() + '.');
            if (action === 'withdraw' ? r.proposed_by !== who() : !isEngineer(null, s.data)) throw fail(action === 'withdraw' ? 'Only the person who proposed a rule can withdraw it.' : 'Only an engineer named for this can do that.');
            if (r.rev !== rev) throw fail('Someone changed this rule while you had it open. Look at it again.');
            if (action === 'accept' || action === 'reword') { r.body = body || r.body; r.applies = o.applies || r.applies; }
            if ((N[1] || r.state) === 'on' && s.data.rules.some(function (x) { return x !== r && x.state === 'on' && (x.applies === 'every' || x.applies === r.applies) && norm(x.body) === norm(r.body); })) throw fail('A rule with these words is already in use.');
            r.state = N[1] || r.state; r.rev++; if (action !== 'withdraw') { r.decided_by = who(); r.decided_at = new Date().toISOString(); }
            hist(r, N[2], o.note); touched();
        }
        await load(true); draw();
    }
    async function nameEngineer(user, team, on) {
        var s = await load();
        if (s.place.kind === 'workspace') await rpc('name_rule_engineer', { p_workspace: s.place.id, p_team: team || null, p_user: user, p_named: !!on });
        else { user = T(user); if (!user) throw fail('Give the name the engineer works under in this project.'); own(true).engineers[user] = { on: !!on, by: who(), at: new Date().toISOString() }; touched(); }
        await load(true); draw();
    }
    // teams belong to the workspace on screen in Workspace settings, which can be another than the open project's
    async function teamsOf(ws) {
        var c = client(), R = await Promise.all([c.from('workspace_teams').select('*').eq('workspace_id', ws).order('name'), c.from('workspace_team_members').select('*').eq('workspace_id', ws)]);
        if (R[0].error || R[1].error) { var e = R[0].error || R[1].error; if (notSetUp(e)) return null; throw e; }
        return R[0].data.filter(function (t) { return !t.removed_at; }).map(function (t) { return { id: t.id, name: t.name, people: R[1].data.filter(function (m) { return m.team_id === t.id; }).map(function (m) { return m.user_id; }) }; });
    }
    async function saveTeam(ws, team, name, people) { var id = await rpc('save_workspace_team', { p_workspace: ws, p_team: team || null, p_name: T(name), p_members: people || null }); S.at = 0; return id; }
    async function removeTeam(team) { await rpc('remove_workspace_team', { p_team: team }); S.at = 0; }

    // ---- from a correction, a comment or the chat to a rule -------------------------------------------------------------------
    var seen = [], offered = {};
    // where a correction was made, so that the list of recent ones never shows another workspace's
    function here() { return S.place && S.place.kind === 'workspace' ? S.place.id : 'project:' + (safe(function () { return root.getActiveCloudProjectId(); }) || (pc() || {}).projectName || ''); }
    var WORDS = /[a-z]{3,}/gi;
    // a long text: the part that changed, with a few words around it
    function changedPart(a, b) {
        a = T(a); b = T(b); if (a.length <= 400 && b.length <= 400) return { from: a, to: b };
        var x = a.split(' '), y = b.split(' '), i = 0, j = 0; while (i < x.length && i < y.length && x[i] === y[i]) i++; while (j < x.length - i && j < y.length - i && x[x.length - 1 - j] === y[y.length - 1 - j]) j++;
        var cut = function (w) { var s = Math.max(0, i - 8), e = Math.min(w.length, w.length - j + 8), t = w.slice(s, e).join(' '); return (s ? '... ' : '') + (t.length > 1200 ? t.slice(0, 1200) + ' ...' : t) + (e < w.length ? ' ...' : ''); };
        return { from: cut(x), to: cut(y) };
    }
    // a person changed the words of an AI draft: kept for the page, and offered once per field and analysis
    async function noticed(feature, diff, quiet) {
        var d = (diff || []).filter(function (x) { return x && (T(x.from).match(WORDS) || []).length >= 3 && (T(x.to).match(WORDS) || []).length >= 3 && T(x.from) !== T(x.to); })[0]; if (!d) return false;
        try { await load(); } catch (_) {}
        var c = changedPart(d.from, d.to), item = { feature: feature || '', field: d.field || 'text', from: c.from, to: c.to, at: Date.now(), where: here() };
        seen.unshift(item); seen.length = Math.min(seen.length, 30);
        var k = item.where + '|' + groupOf(feature) + '|' + item.field; if (quiet || offered[k]) return false; offered[k] = 1;
        offer(item); return true;
    }
    function recent() { var w = here(); return seen.filter(function (x) { return x.where === w; }); }
    function offer(item) {
        if (typeof document === 'undefined' || !document.body) return; var old = document.getElementById('tr-offer'); if (old) old.remove();
        style(); var b = document.createElement('div'); b.id = 'tr-offer'; b.setAttribute('role', 'status');
        b.innerHTML = '<span>You changed what the AI wrote. Should it always write it your way?</span><button type="button" class="tr-b tr-p">Make it a team rule</button><button type="button" class="tr-b">Not now</button>';
        var B = b.querySelectorAll('button'); B[0].onclick = function () { b.remove(); open({ origin: 'correction', feature: item.feature, evidence: item }); }; B[1].onclick = function () { b.remove(); };
        document.body.appendChild(b); setTimeout(function () { if (b.parentNode && !b.matches(':hover') && !b.contains(document.activeElement)) b.remove(); }, 15000);
    }
    // does what someone typed in the chat say how they want things done from now on?
    var STANDING = /\b(from now on|going forward|in (the )?future|every time|(we|our (team|company|house style)) (always|never|usually|prefer|write|use|call|state|do)|always (state|write|use|start|put|give|name|say|list|show|call|include)|never (state|write|use|start|put|say|call|include)|that'?s (not )?how we|the way we)\b/i;
    function standing(text) { var t = T(text); return t.length >= 12 && t.length <= 1200 && STANDING.test(t); }

    // the AI puts it into one general sentence; a person reads and changes it before it goes anywhere
    async function word(o) {
        var P = root.SafetyLabAI, K = root.SLABSkills; if (!P || !P.complete) { var f = fn('slLoadAI'); if (f) { try { await f(); } catch (_) {} } P = root.SafetyLabAI; }
        if (!P || typeof P.complete !== 'function') throw fail('The AI is not set up here. Write the rule in your own words.');
        var ev = o.evidence || {}, facts = { analysis: label(groupOf(o.feature)) };
        if (ev.from) { facts.field = ev.field; facts.aiWrote = ev.from; facts.engineerWrote = ev.to; } else facts.engineerSaid = T(ev.text).slice(0, 1200);
        if (ev.about) facts.about = T(ev.about).slice(0, 400);
        var body = K && K.bodyFor('team.rule.word'); if (!body) throw fail('This AI skill is not in this build.');
        var r = await P.complete({ feature: 'team.rule.word', system: body, messages: [{ role: 'user', content: JSON.stringify(facts) }], maxTokens: 300, temperature: 0 });
        var t = String((r && (r.text || (r.raw && r.raw.content && r.raw.content[0] && r.raw.content[0].text))) || ''), j = safe(function () { return JSON.parse(t.replace(/^[^{]*/, '').replace(/[^}]*$/, '')); }, null);
        if (!j) throw fail('The AI did not give an answer. Write the rule in your own words.');
        var rule = T(j.rule); if (!rule) throw fail(T(j.reason) || 'The AI found nothing here that would hold for other work. Write the rule in your own words if you see one.');
        var bad = screen(rule); if (bad) throw fail('The AI suggested a rule that is not allowed. ' + bad); return rule;
    }

    // ---- the box a rule is written in -------------------------------------------------------------------------------------------
    var box = null;
    function opt(v, l, cur) { return '<option value="' + E(v) + '"' + (v === cur ? ' selected' : '') + '>' + E(l) + '</option>'; }
    function pickApplies(cur) { return GROUPS.map(function (g) { return opt(g[0], g[1], cur); }).join(''); }
    async function open(o) {
        o = o || {}; close(); style(); if (typeof document === 'undefined') return;
        box = { o: o, rule: o.rule || null }; var el = document.createElement('div'); el.id = 'tr-box'; el.className = 'tr-over'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Team rule');
        el.innerHTML = '<div class="tr-card"><p>Reading the team rules...</p></div>'; document.body.appendChild(el);
        el.addEventListener('mousedown', function (e) { if (e.target === el) close(); }); el.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
        var s; try { s = await load(true); } catch (e) { s = { err: e }; } if (!document.getElementById('tr-box')) return;
        var bad = s.err ? 'The team rules could not be read: ' + T(s.err.message || s.err) : s.missing ? 'Team rules are not set up on this server yet. Your administrator runs the database update that comes with this version.' : '';
        var h = '<div class="tr-card"><div class="tr-top"><h3>' + (o.rule ? 'Reword ' + E(code(o.rule)) : 'Make a team rule') + '</h3><button type="button" class="tr-x" aria-label="Close" onclick="SLTeamRules.close()">&times;</button></div>';
        if (bad) { el.innerHTML = h + '<p>' + E(bad) + '</p></div>'; return; }
        var ev = o.evidence, d = s.data, g = o.rule ? o.rule.applies : o.applies || (o.feature ? groupOf(o.feature) : 'every'), P = s.place.kind === 'project';
        if (ev && ev.from) h += '<div class="tr-ev"><b>The AI wrote</b><div>' + E(ev.from) + '</div><b>You wrote</b><div>' + E(ev.to) + '</div></div>'; else if (ev && ev.text) h += '<div class="tr-ev"><b>' + (o.origin === 'comment' ? 'The comment' : 'What was said') + '</b><div>' + E(ev.text) + '</div></div>';
        h += '<label class="tr-l" for="tr-body">The rule, in one sentence that holds for other work too</label><textarea id="tr-body" rows="3" maxlength="600" placeholder="Always state the flight phase first.">' + E(o.rule ? o.rule.body : o.body || '') + '</textarea>';
        if (ev && !o.rule) h += '<div><button type="button" class="tr-b" id="tr-word" onclick="SLTeamRules.act(\'word\')">Suggest the wording</button></div>';
        h += '<label class="tr-l" for="tr-app">Which AI drafts follow it</label><select id="tr-app">' + pickApplies(g) + '</select>';
        if (!o.rule) {
            if (P) h += '<p class="tr-n">' + (s.place.why === 'controlled' ? 'This project is export-controlled, so the rule stays inside it and applies only here.' : 'This project is not saved in a workspace, so the rule stays inside it and applies only here.') + '</p>';
            else if (d.teams.length) { var mt = myTeams(d); h += '<label class="tr-l" for="tr-team">Whose drafts</label><select id="tr-team" onchange="SLTeamRules.act(\'who\')">' + opt('', 'Everyone in this workspace', '') + d.teams.map(function (t) { return opt(t.id, 'The ' + t.name + ' team' + (mt.indexOf(t.id) >= 0 ? ' (you are in it)' : ''), ''); }).join('') + '</select>'; }
        } else h += '<label class="tr-l" for="tr-note">Why (kept in its history)</label><input id="tr-note" type="text" maxlength="400">';
        h += '<div class="tr-err" id="tr-err" role="alert"></div><div class="tr-foot" id="tr-foot"></div></div>';
        el.innerHTML = h; foot(); var ta = document.getElementById('tr-body'); if (ta) ta.focus();
        if (ev && !o.rule && !o.body && safe(function () { return root.SafetyLabAI && root.SafetyLabAI.available ? root.SafetyLabAI.available() : false; }, false)) act('word');
    }
    function foot() {
        var f = document.getElementById('tr-foot'); if (!f || !box) return; var tm = document.getElementById('tr-team'), can = isEngineer(tm ? tm.value : '');
        var b = function (k, l, p) { return '<button type="button" class="tr-b' + (p ? ' tr-p' : '') + '" onclick="SLTeamRules.act(\'' + k + '\')">' + l + '</button>'; };
        f.innerHTML = box.rule ? b('reword', 'Save the new wording', 1) + b('close', 'Cancel') : can ? b('now', 'Accept it now', 1) + b('send', 'Leave it for another engineer') + b('close', 'Cancel') : b('send', 'Send it to be accepted', 1) + b('close', 'Cancel') + '<span class="tr-n">' + E(namedText(tm ? tm.value : '')) + '</span>';
    }
    function nameOf(id) { var d = S.data, m = d && d.people.filter(function (x) { return x.id === id; })[0]; return m ? m.name : S.place && S.place.kind === 'project' ? String(id || '') : 'someone no longer here'; }
    function engineersFor(team) { var d = S.data || ownData(), seen1 = {}; return d.engineers.filter(function (e) { return (!e.team_id || e.team_id === (team || null)) && !seen1[e.user_id] && (seen1[e.user_id] = 1); }).map(function (e) { return nameOf(e.user_id); }); }
    function namedText(team) { var L = engineersFor(team); return L.length ? 'It can be accepted by ' + L.join(', ') + '.' : 'No engineer is named to accept rules yet, so it will wait until one is.'; }
    function close() { var e = typeof document !== 'undefined' && document.getElementById('tr-box'); if (e) e.remove(); box = null; }
    async function act(k) {
        var err = document.getElementById('tr-err'), v = function (id) { var e = document.getElementById(id); return e ? e.value : ''; }, my = box; if (!my) return;
        if (k === 'close') return close(); if (k === 'who') return foot(); if (my.busy) return; if (err) err.textContent = '';
        var B = document.querySelectorAll('#tr-box .tr-b'), lock = function (on) { my.busy = on; B.forEach(function (x) { x.disabled = on; }); };
        lock(true);
        try {
            if (k === 'word') { var w = document.getElementById('tr-word'); if (w) w.textContent = 'The AI is putting it into words...'; try { var t = await word(my.o); if (box === my) document.getElementById('tr-body').value = t; } finally { if (w) w.textContent = 'Suggest the wording'; } }
            else if (k === 'reword') { await decide(my.rule.id, 'reword', { body: v('tr-body'), applies: v('tr-app'), note: v('tr-note'), rev: my.rule.rev }); close(); toast(code(my.rule) + ' is reworded. AI drafts follow the new words from now on.', 'success'); }
            else {
                var r = await propose({ body: v('tr-body'), applies: v('tr-app'), team: v('tr-team') || null, origin: my.o.origin });
                if (k === 'now') { await decide(r.id, 'accept', { rev: r.rev }); toast(code(r) + ' is in use. AI drafts follow it from now on.', 'success', 6000); }
                else toast(code(r) + ' is on the Team rules page. ' + namedText(r.team_id), 'success', 8000);
                close();
            }
        } catch (e) { if (err && box === my) err.textContent = T(e.message || e); else toast(T(e.message || e), 'warning', 8000); }
        if (box === my) lock(false);
    }

    // ---- the page ------------------------------------------------------------------------------------------------------------------
    var ui = { show: 'live', hist: {} };
    function followed(r) { var log = (pc() || {}).aiDraftLog; if (!Array.isArray(log)) return 0; var k = code(r) + ' '; return log.filter(function (e) { return e.outcome === 'ok' && (e.rules || []).some(function (x) { return x.indexOf(k) === 0; }); }).length; }
    function teamName(id) { var t = S.data && S.data.teams.filter(function (x) { return x.id === id; })[0]; return t ? t.name : ''; }
    function btn(l, js, p) { return '<button type="button" class="ckpt-m-btn' + (p ? ' ckpt-m-btn-primary' : '') + '" onclick="' + js + '">' + l + '</button>'; }
    function pageHtml() {
        var s = S, d = s.data, P = s.place && s.place.kind === 'project';
        var head = '<div class="cx-head"><div><h3>Team rules</h3><p>How your team wants the AI to write. A rule can start from a correction, a review comment or the chat. It is followed once an engineer you named accepts it, and ' + (P ? 'it applies only in this project' : 'it applies only in this workspace, or to one team in it') + '.</p></div>' + (d && !s.missing && !s.err ? btn('Write a rule', 'SLTeamRules.open({origin:\'typed\'})', 1) : '') + '</div>';
        if (!d) return head + '<div class="cx-body"><div class="cx-card cx-dim">Reading the rules...</div></div>';
        if (s.missing) return head + '<div class="cx-body"><div class="cx-card cx-dim">Team rules are not set up on this server yet. Your administrator runs the database update that comes with this version.</div></div>';
        if (s.err) return head + '<div class="cx-body"><div class="cx-card cx-err">The rules could not be read: ' + E(T(s.err.message || s.err)) + ' ' + btn('Try again', 'SLTeamRules.page(true)') + '</div></div>';
        var wait = d.rules.filter(function (r) { return r.state === 'proposed'; }), shown = d.rules.filter(function (r) { return ui.show === 'live' ? r.state === 'proposed' || r.state === 'on' : ui.show === 'all' || r.state === ui.show; });
        shown = shown.slice().sort(function (a, b) { var w = { proposed: 0, on: 1, off: 2, declined: 3, withdrawn: 4 }; return w[a.state] - w[b.state] || a.num - b.num; });
        var h = head + '<div class="cx-body">';
        if (P) h += '<div class="cx-card cx-dim">' + (s.place.why === 'controlled' ? 'This project is export-controlled. Its rules stay inside it, and no rule from a workspace reaches it.' : 'This project is not saved in a workspace. Its rules stay inside the project file.') + ' The tool goes by the name each person works under here; it cannot check a sign-in. You are ' + E(who()) + '.</div>';
        else { var st = own(false).rules, left = Object.keys(st).filter(function (k) { return st[k].state === 'on' && !d.rules.some(function (r) { return norm(r.body) === norm(st[k].body); }); }); if (left.length) h += '<div class="cx-card"><div>This project came with ' + left.length + (left.length === 1 ? ' rule' : ' rules') + ' of its own from before it was saved here. They are not followed in this workspace until an engineer here accepts them.</div><div>' + btn('Propose them here', 'SLTeamRules.bring()') + '</div></div>'; }
        h += '<section class="cx-card"><div class="cx-row"><h4>Rules</h4>' + (wait.length ? '<span class="cx-pill wait">' + wait.length + ' waiting for an answer</span>' : '') + '<label class="cx-right cx-dim">Show <select aria-label="Which rules to show" onchange="SLTeamRules.show(this.value)">' + opt('live', 'In use and waiting', ui.show) + opt('proposed', 'Waiting for an answer', ui.show) + opt('on', 'In use', ui.show) + opt('off', 'Switched off', ui.show) + opt('declined', 'Declined', ui.show) + opt('withdrawn', 'Withdrawn', ui.show) + opt('all', 'All of them', ui.show) + '</select></label></div>';
        if (!shown.length) h += '<div class="cx-dim">' + (d.rules.length ? 'No rules to show here.' : 'No rules yet. When someone corrects an AI draft, the tool offers to make it a rule. You can also write one.') + '</div>';
        else h += '<div class="cx-scroll"><table class="cx-table"><thead><tr><th>Rule</th><th>What it says</th><th>Drafts that follow it</th><th>State</th><th></th></tr></thead><tbody>' + shown.map(rowHtml).join('') + '</tbody></table></div>';
        h += '</section>';
        h += '<section class="cx-card"><h4>Who can accept a rule</h4><div class="cx-dim">Only the engineers named here can accept a rule, reword it or switch it off. ' + (P ? '' : 'An owner or admin of the workspace names them, and being an owner is not enough by itself.') + '</div>' + engHtml(d, P) + '</section>';
        if (!P) h += '<section class="cx-card"><h4>Teams</h4>' + (d.teams.length ? '<div class="cx-scroll"><table class="cx-table"><thead><tr><th>Team</th><th>People</th></tr></thead><tbody>' + d.teams.map(function (t) { return '<tr><td class="cx-nowrap">' + E(t.name) + '</td><td>' + (d.members.filter(function (m) { return m.team_id === t.id; }).map(function (m) { return E(nameOf(m.user_id)); }).join(', ') || '<span class="cx-dim">Nobody yet</span>') + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="cx-dim">No teams yet. Without teams, a rule covers everyone in the workspace.</div>') + '<div>' + btn(isAdmin() ? 'Build your team' : 'See the workspace', 'SLTeamRules.workspace()') + '</div></section>';
        var R = recent(); if (R.length) h += '<section class="cx-card"><h4>Corrections made in this session</h4><div class="cx-dim">What people here changed in the AI\'s words since this page was opened.</div><div class="cx-scroll"><table class="cx-table"><thead><tr><th>Analysis</th><th>The AI wrote</th><th>Changed to</th><th></th></tr></thead><tbody>' + R.map(function (x, i) { return '<tr><td>' + E(label(groupOf(x.feature))) + '</td><td>' + E(x.from) + '</td><td>' + E(x.to) + '</td><td>' + btn('Make a rule', 'SLTeamRules.fromRecent(' + i + ')') + '</td></tr>'; }).join('') + '</tbody></table></div></section>';
        return h + '</div>';
    }
    function rowHtml(r) {
        var can = isEngineer(r.team_id), mine = r.proposed_by === (S.place.kind === 'workspace' ? uid() : who()), a = '', id = J(r.id), n = followed(r), pill = { proposed: 'wait', on: 'ok', off: '', declined: 'red', withdrawn: '' }[r.state];
        if (r.state === 'proposed') { if (can) a += btn('Accept', 'SLTeamRules.go(' + id + ',\'accept\')', 1) + btn('Decline', 'SLTeamRules.go(' + id + ',\'decline\')'); if (mine) a += btn('Withdraw', 'SLTeamRules.go(' + id + ',\'withdraw\')'); }
        if (can && (r.state === 'on' || r.state === 'off')) a += btn('Reword', 'SLTeamRules.reword(' + id + ')') + (r.state === 'on' ? btn('Switch off', 'SLTeamRules.go(' + id + ',\'off\')') : btn('Switch on', 'SLTeamRules.go(' + id + ',\'on\')'));
        a += btn(ui.hist[r.id] ? 'Hide history' : 'History', 'SLTeamRules.history(' + id + ')');
        var h = '<tr><td class="cx-nowrap">' + E(code(r)) + '<div class="cx-dim">rev ' + r.rev + '</div></td><td>' + E(r.body) + '<div class="cx-dim">Proposed by ' + E(nameOf(r.proposed_by)) + ' ' + E(day(r.proposed_at)) + ', ' + E(ORIGIN[r.origin] || r.origin) + (r.decided_by && r.state !== 'proposed' ? '. Last answered by ' + E(nameOf(r.decided_by)) + ' ' + E(day(r.decided_at)) : '') + '</div></td><td>' + E(label(r.applies)) + '<div class="cx-dim">' + (r.team_id ? 'The ' + E(teamName(r.team_id) || 'removed') + ' team' : S.place.kind === 'project' ? 'This project' : 'Everyone in the workspace') + (n ? '. ' + n + (n === 1 ? ' AI call' : ' AI calls') + ' in this project so far' : '') + '</div></td><td><span class="cx-pill ' + pill + '">' + E(STATES[r.state] || r.state) + '</span></td><td><div class="cx-row">' + a + '</div></td></tr>';
        var H = ui.hist[r.id]; if (H) h += '<tr><td></td><td colspan="4">' + (H === 1 ? 'Reading...' : H.map(function (x) { return '<div><b>' + E(day(x.at)) + '</b> ' + E(String(x.action).replace('_', ' ')) + ' by ' + E(S.place.kind === 'workspace' ? nameOf(x.by_user) : x.by) + ', rev ' + x.rev + ': ' + E(x.body) + (x.note ? ' <span class="cx-dim">(' + E(x.note) + ')</span>' : '') + '</div>'; }).join('')) + '</td></tr>';
        return h;
    }
    function engHtml(d, P) {
        var adm = isAdmin(), h = '', part = function (team, name, pool) {
            var L = d.engineers.filter(function (e) { return (e.team_id || null) === team; }), rest = pool.filter(function (m) { return !L.some(function (e) { return e.user_id === m.id; }); });
            var x = '<div class="cx-sub"><b>' + E(name) + '</b><div class="cx-row">' + (L.length ? L.map(function (e) { return '<span class="cx-pill tool">' + E(nameOf(e.user_id)) + (adm ? ' <button type="button" class="tr-rm" aria-label="Remove ' + E(nameOf(e.user_id)) + '" onclick="SLTeamRules.named(' + J(e.user_id) + ',' + J(team) + ',false)">&times;</button>' : '') + '</span>'; }).join('') : '<span class="cx-dim">Nobody is named yet.</span>');
            if (adm && P) x += '<input type="text" id="tr-eng" aria-label="Name of the engineer" placeholder="Name of the engineer" value="' + E(L.some(function (e) { return e.user_id === who(); }) ? '' : who()) + '">' + btn('Name this engineer', 'SLTeamRules.named(document.getElementById(\'tr-eng\').value,null,true)');
            else if (adm && rest.length) x += '<select aria-label="Name an engineer for ' + E(name) + '" onchange="if(this.value)SLTeamRules.named(this.value,' + J(team) + ',true)">' + opt('', 'Name an engineer', '') + rest.map(function (m) { return opt(m.id, m.name, ''); }).join('') + '</select>';
            return x + '</div></div>';
        };
        h += part(null, P ? 'This project' : 'The whole workspace, every team included', d.people);
        d.teams.forEach(function (t) { var ids = d.members.filter(function (m) { return m.team_id === t.id; }).map(function (m) { return m.user_id; }); h += part(t.id, 'The ' + t.name + ' team only', d.people.filter(function (m) { return ids.indexOf(m.id) >= 0; })); });
        return h;
    }
    function draw() { var el = typeof document !== 'undefined' && document.getElementById('team-rules-host'); if (el && el.offsetParent) { style(); el.innerHTML = pageHtml(); } badge(); }
    async function page(force) { var el = document.getElementById('team-rules-host'); if (!el) return; style(); if (!S.data) el.innerHTML = pageHtml(); try { await load(force !== false); } catch (e) { S = { key: '', at: 0, data: ownData(), place: { kind: 'workspace' }, missing: false, err: e }; } el.innerHTML = pageHtml(); badge(); }
    // rules waiting for ME are counted on the menu entry
    function badge() { var a = typeof document !== 'undefined' && document.querySelector('#snav-team-rules .asb-lbl'); if (!a || !S.data) return; var n = S.data.rules.filter(function (r) { return r.state === 'proposed' && isEngineer(r.team_id); }).length; a.textContent = 'Team rules' + (n ? ' (' + n + ')' : ''); }
    async function go(id, action) {
        var r = S.data.rules.filter(function (x) { return x.id === id; })[0], note = null; if (!r) return;
        if (action === 'decline' || action === 'off') { var f = fn('slPrompt'); if (f) { note = await f(action === 'decline' ? 'Why is this rule declined? The person who proposed it sees your answer.' : 'Why is this rule switched off? This is kept in its history.'); if (note === null || note === undefined) return; } }
        try { await decide(id, action, { rev: r.rev, note: note }); } catch (e) { toast(T(e.message || e), 'warning', 8000); await page(true); }
    }
    async function named(u, team, on) { try { await nameEngineer(u, team, on); } catch (e) { toast(T(e.message || e), 'warning', 8000); } }
    async function history(id) {
        if (ui.hist[id]) { delete ui.hist[id]; return draw(); } var r = S.data.rules.filter(function (x) { return x.id === id; })[0];
        if (S.place.kind === 'project') { ui.hist[id] = r.history || []; return draw(); }
        ui.hist[id] = 1; draw(); var q = await client().from('team_rule_history').select('*').eq('rule_id', id).order('id'); if (q.error) { delete ui.hist[id]; toast('The history could not be read: ' + q.error.message, 'warning'); } else ui.hist[id] = q.data; draw();
    }
    async function bring() { var st = own(false).rules, n = 0, bad = []; for (var k in st) if (st[k].state === 'on') { try { await propose({ body: st[k].body, applies: st[k].applies, origin: 'typed' }); n++; } catch (e) { if (!/already/.test(e.message)) bad.push(e.message); } } toast(n + (n === 1 ? ' rule is' : ' rules are') + ' waiting for an answer here.' + (bad.length ? ' ' + bad.join(' ') : ''), bad.length ? 'warning' : 'success', 7000); }
    function workspace() {
        var ws = S.place && S.place.id, f = fn('openWorkspaceSettings'); if (!f) return;
        // the settings screen shows the selected workspace; the rules are the project's: never let the two be mistaken
        if (ws && safe(function () { return root.getActiveWorkspaceId(); }) !== ws) { toast('This project is in another workspace than the one selected at the top. Switch to it first, then open its settings.', 'warning', 8000); return; } f();
    }

    // ---- Workspace settings: 1. build your team, 2. add people ---------------------------------------------------------------------
    var W = { ws: '', teams: null, people: [], admin: false };
    async function drawTeams(ws, people, admin) {
        var el = document.getElementById('ws-teams'); if (!el) return; if (ws) W = { ws: ws, teams: null, people: people || [], admin: !!admin }; style();
        try { W.teams = await teamsOf(W.ws); } catch (e) { el.innerHTML = '<div class="tr-err">The teams could not be read: ' + E(T(e.message || e)) + '</div>'; return; }
        var sec = document.getElementById('ws-teams-sec'); if (sec) sec.style.display = W.teams ? '' : 'none';   // a server without the update: people are added as before
        if (W.teams) el.innerHTML = teamsHtml(); inviteTeams();
    }
    function teamsHtml() {
        var nm = function (id) { var m = W.people.filter(function (x) { return x.id === id; })[0]; return m ? m.name : 'someone no longer here'; };
        return W.teams.map(function (t) { var rest = W.people.filter(function (m) { return t.people.indexOf(m.id) < 0; });
            return '<div class="tr-team"><div class="tr-row"><b>' + E(t.name) + '</b>' + (W.admin ? '<span class="tr-sp"></span><button type="button" class="tr-b" onclick="SLTeamRules.team(\'rename\',' + J(t.id) + ')">Rename</button><button type="button" class="tr-b" onclick="SLTeamRules.team(\'remove\',' + J(t.id) + ')">Remove team</button>' : '') + '</div><div class="tr-row">' +
                (t.people.length ? t.people.map(function (u) { return '<span class="tr-chip">' + E(nm(u)) + (W.admin ? ' <button type="button" class="tr-rm" aria-label="Take ' + E(nm(u)) + ' out of ' + E(t.name) + '" onclick="SLTeamRules.team(\'out\',' + J(t.id) + ',' + J(u) + ')">&times;</button>' : '') + '</span>'; }).join('') : '<span class="tr-n">Nobody yet. Add people below.</span>') +
                (W.admin && rest.length ? '<select class="tr-sel" aria-label="Add someone to ' + E(t.name) + '" onchange="if(this.value)SLTeamRules.team(\'in\',' + J(t.id) + ',this.value)">' + opt('', 'Add someone already here', '') + rest.map(function (m) { return opt(m.id, m.name, ''); }).join('') + '</select>' : '') + '</div></div>'; }).join('') +
            (W.admin ? '<div class="tr-row"><input id="tr-newteam" type="text" maxlength="80" aria-label="Name of the team" placeholder="Name of the team, such as Flight controls" onkeydown="if(event.key===\'Enter\')SLTeamRules.team(\'new\')"><button type="button" class="action-btn btn-cyan" onclick="SLTeamRules.team(\'new\')">Build team</button></div>' : W.teams.length ? '' : '<span class="tr-n">No teams yet. An owner or admin builds them.</span>') + '<div class="tr-err" id="tr-terr" role="alert"></div>';
    }
    async function team(k, id, u) {
        var t = (W.teams || []).filter(function (x) { return x.id === id; })[0], say = function (m) { var e = document.getElementById('tr-terr'); if (e) e.textContent = m; };
        try {
            if (k === 'new') { var i = document.getElementById('tr-newteam'), made = await saveTeam(W.ws, null, i ? i.value : '', []); await drawTeams(); document.querySelectorAll('.ws-inv-team').forEach(function (s) { if (!s.value) s.value = made; }); var first = document.querySelector('#ws-invite-rows .ws-inv-email'); if (first) first.focus(); return; }
            if (k === 'rename') { var n = await fn('slPrompt')('New name for the ' + t.name + ' team:', t.name); if (!n || !T(n)) return; await saveTeam(W.ws, id, n, null); }
            if (k === 'in') await saveTeam(W.ws, id, t.name, t.people.concat([u]));
            if (k === 'out') await saveTeam(W.ws, id, t.name, t.people.filter(function (x) { return x !== u; }));
            if (k === 'remove') { var c = fn('slConfirm'); if (c && !(await c('Remove the ' + t.name + ' team? Its people stay in the workspace. Rules of this team that wait for an answer are declined.'))) return; await removeTeam(id); }
            await drawTeams();
        } catch (e) { say(T(e.message || e)); }
    }
    // the team an invited person joins, beside each address
    function inviteTeams(row) {
        if (typeof document === 'undefined') return; var L = W.teams || [];
        (row ? [row] : [].slice.call(document.querySelectorAll('#ws-invite-rows .ws-inv-row'))).forEach(function (r) {
            var s = r.querySelector('.ws-inv-team'), role = r.querySelector('.ws-inv-role'), v = s ? s.value : ''; if (!L.length) { if (s) s.remove(); return; }
            if (!s) { s = document.createElement('select'); s.className = 'ws-inv-team'; s.setAttribute('aria-label', 'Team'); s.style.cssText = role ? role.style.cssText : ''; s.style.maxWidth = '170px'; role.parentNode.insertBefore(s, role.nextSibling); if (!v && L.length === 1) v = L[0].id; }
            s.innerHTML = opt('', 'No team', v) + L.map(function (t) { return opt(t.id, t.name, v); }).join('');
        });
    }

    function style() {
        if (typeof document === 'undefined' || document.getElementById('tr-style')) return; var s = document.createElement('style'); s.id = 'tr-style';
        s.textContent = '#tr-offer{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:2147482000;display:flex;flex-wrap:wrap;gap:10px;align-items:center;width:max-content;box-sizing:border-box;max-width:94vw;background:var(--color-surface,#fff);color:var(--color-text-primary,#101216);border:1px solid var(--color-border,#c9ced6);border-radius:10px;padding:10px 14px;font-size:13.5px;box-shadow:0 10px 30px rgba(0,0,0,.25)}' +
            '.tr-b{font:inherit;font-size:13px;padding:7px 12px;border-radius:7px;border:1px solid var(--color-border,#c9ced6);background:var(--color-surface,#fff);color:inherit;cursor:pointer}.tr-b.tr-p{background:var(--color-accent,#1a6ef2);border-color:var(--color-accent,#1a6ef2);color:#fff;font-weight:600}.tr-b:disabled{opacity:.55;cursor:default}' +
            '.tr-over{position:fixed;inset:0;z-index:2147482500;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:18px}.tr-card{background:var(--color-surface,#fff);color:var(--color-text-primary,#101216);border-radius:12px;width:min(620px,100%);max-height:92vh;overflow:auto;padding:18px 20px;border:1px solid var(--color-border,#c9ced6);display:flex;flex-direction:column;gap:9px;box-shadow:0 24px 64px rgba(0,0,0,.35);font-size:14px}.tr-card p{margin:0}' +
            '.tr-top{display:flex;justify-content:space-between;align-items:center}.tr-top h3{margin:0;font-size:18px}.tr-x{border:none;background:none;font-size:24px;line-height:1;cursor:pointer;color:inherit}.tr-l{font-size:12.5px;font-weight:600;text-transform:none;letter-spacing:normal;margin-top:4px}' +
            '.tr-card textarea,.tr-card select,.tr-card input{font:inherit;width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid var(--color-border,#c9ced6);border-radius:7px;background-color:var(--color-surface,#fff);color:inherit}.tr-ev{background:var(--color-surface-2,#f6f6f4);border-radius:8px;padding:9px 12px;font-size:13px;display:flex;flex-direction:column;gap:3px;max-height:26vh;overflow:auto}.tr-ev b{font-size:12px}' +
            '.tr-n{font-size:12.5px;color:var(--color-text-secondary,#4a4f57)}.tr-err{color:var(--color-danger,#a3211a);font-size:13px}.tr-err:empty{display:none}.tr-foot{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:4px}.tr-rm{border:none;background:none;color:inherit;cursor:pointer;font-size:14px;line-height:1;padding:0 2px}' +
            '.tr-team{border:1px solid var(--color-border-hair,#d6d6d2);border-radius:8px;padding:9px 12px;margin-bottom:8px;display:flex;flex-direction:column;gap:7px}.tr-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.tr-sp{flex:1}.tr-chip{font-size:12.5px;background:var(--color-surface-2,#f1f2f4);border-radius:12px;padding:3px 10px}.tr-row .tr-b{padding:4px 10px;font-size:12px}' +
            '.tr-row select.tr-sel{width:auto;max-width:260px;height:32px;line-height:1.3;padding:0 24px 0 9px;margin:0;font-size:12.5px;border-radius:6px;border:1px solid var(--color-border,#c9ced6);background-color:var(--color-surface,#fff);color:inherit}.tr-row #tr-newteam{flex:1 1 240px;width:auto;height:34px;padding:0 10px;border-radius:6px;border:1px solid var(--color-border,#c9ced6);background-color:var(--color-surface,#fff);color:inherit;box-sizing:border-box}#team-rules-host select,#team-rules-host input{width:auto;font:inherit;font-size:13px;padding:6px 8px;border:1px solid var(--color-border,#c9ced6);border-radius:6px;background-color:var(--color-surface,#fff);color:inherit}#team-rules-host .cx-head{margin-bottom:14px}#team-rules-host .cx-sub b{font-size:13.5px}#team-rules-host .cx-pill.tool{font-size:12.5px;font-weight:500}';
        document.head.appendChild(s);
    }

    // ---- in the app -------------------------------------------------------------------------------------------------------------------
    (function wrapNav() {
        if (typeof root.switchTab !== 'function' || root.switchTab._teamRulesWrapped) return; var orig = root.switchTab;
        var w = function (tab) { var r = orig.apply(this, arguments); if (tab === 'team-rules') page(true).catch(function (e) { safe(function () { root.SLErrorWatch.report(e, 'team_rules: page'); }); }); return r; };
        Object.keys(orig).forEach(function (k) { if (/Wrapped$/.test(k)) w[k] = orig[k]; }); w._teamRulesWrapped = true; root.switchTab = w;
    })();

    var api = { VERSION: VERSION, GROUPS: GROUPS, groupOf: groupOf, screen: screen, place: place, load: load, follows: follows, block: block, propose: propose, decide: decide, nameEngineer: nameEngineer, isEngineer: isEngineer,
        noticed: noticed, recent: recent, fromRecent: function (i) { var x = recent()[i]; if (x) open({ origin: 'correction', feature: x.feature, evidence: x }); }, standing: standing, word: word, open: open, close: close, act: act,
        page: page, show: function (v) { ui.show = v; draw(); }, go: go, named: named, reword: function (id) { var r = S.data.rules.filter(function (x) { return x.id === id; })[0]; if (r) open({ rule: r }); }, history: history, bring: bring, workspace: workspace,
        teamsOf: teamsOf, drawTeams: drawTeams, team: team, inviteTeams: inviteTeams, pageHtml: pageHtml, forget: function () { S = { key: '', at: 0, data: null, place: null, missing: false, err: null }; wsOf = {}; told = ''; offered = {}; seen = []; loading = null; }, state: function () { return S; } };
    root.SLTeamRules = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
