// plan_policy.js (SLPlanPolicy v1.0, 3 Dec 2026): the program plan's decisions, read by the tools they drive.
//
// Waqas, 3 Dec 2026, on the wire-first list ("lets get both done"): the plan decides what the tool does. Before this the
// plan's answers about requirements, quantification and DALs were written into the plan document and nowhere else: AutoReq,
// the DAL allocator and the failure condition trees each worked to their own defaults whatever the plan said.
//
// One home for each answer: projectConfig.planAuto.answers (plan_autopilot.js). Two ways to read it:
//   answer(k), picks(k)   the answer as it stands in the plan. The Autopilots show it (the PASA and PSSA method, the
//                         combined methods, the requirement levels) instead of asking their own copy of the question.
//   get(k), list(k)       the answer as it was last APPLIED (projectConfig.planPolicy, written by the plan's "Apply"
//                         button). What the tools work to. An answer changes the tools only when the team applies it,
//                         after the plan has shown them what it will change (the same rule as the analysis lanes).
// "Our own way" constrains nothing: the tool keeps its defaults and the plan carries the team's words. A question never
// applied leaves the tool exactly as it was, so existing projects behave as before until their plan is applied.
//
// What reads it:
//   assurance_modules.js   AutoReq: which kinds of requirement are written (sspp.reqkinds), whether allocated budgets are
//                          (sspp.budget), where the probability objective is set (sspp.objwhere), which failure conditions
//                          are quantified (sspp.quant, through decideAnalysisDepth), and the DAL special cases.
//   fc_auto_trees.js       which failure conditions get a fault tree (sspp.quant).
//   support_modules.js     the DAL allocator: no lowering (sspp.dal = no), items at their function's DAL (sspp.idal =
//                          fdal), protection functions at least DAL C (sspp.dalspecial protect).
//   pssa_autopilot.js      the item assurance level question is not asked when the plan lowers no DAL.
// Tests: tests/regression_plan_drives_tool_20261203.test.js.
(function (root) {
    'use strict';
    var VERSION = '1.0';
    function pc() { try { if (root.SLEnv && root.SLEnv.get) { var v = root.SLEnv.get('projectConfig'); if (v) return v; } } catch (_) {} try { if (root.projectConfig) return root.projectConfig; } catch (_) {} try { return projectConfig; } catch (_) { return null; } }   // eslint-disable-line no-undef
    function S(v) { return v == null ? '' : String(v); }
    function split(v) { return S(v).split('|').filter(Boolean); }

    // ---- the plan as it stands ----------------------------------------------------------------------------------
    function answer(k) { var p = pc(); return S(p && p.planAuto && p.planAuto.answers && p.planAuto.answers[k]); }
    function picks(k) { return split(answer(k)).filter(function (x) { return x !== 'own'; }); }
    function own(k) { var p = pc(); return S(p && p.planAuto && p.planAuto.own && p.planAuto.own[k]); }

    // ---- the plan as applied ------------------------------------------------------------------------------------
    function store() { var p = pc(); if (!p) return {}; if (!p.planPolicy || typeof p.planPolicy !== 'object') p.planPolicy = {}; return p.planPolicy; }
    function peek() { var p = pc(); return (p && p.planPolicy && typeof p.planPolicy === 'object') ? p.planPolicy : {}; }
    function get(k) { return S(peek()[k]); }
    function list(k) { return split(get(k)).filter(function (x) { return x !== 'own'; }); }
    function set(k, v, by) { try { if (root.SLDataChange && root.SLDataChange.bump) root.SLDataChange.bump(); } catch (_) {} var s = store(); var vs = split(v).filter(function (x) { return x !== 'own'; }); if (vs.length) s[k] = vs.join('|'); else delete s[k]; s._at = s._at || {}; s._at[k] = { by: by || '', at: new Date().toISOString() }; return get(k); }
    function applied(k) { return !!get(k); }

    // ---- requirement kinds (sspp.reqkinds) ----------------------------------------------------------------------
    // Every AutoReq generator writes one kind of requirement. A generator not listed here (an import, a promoted
    // assumption, a flow-down) is never held back by the plan.
    var KIND_OF = {
        'fha-prob': 'prob', 'fta-event': 'prob', 'fta-resource': 'prob', 'fta-resource-iface': 'prob',
        'fha-dal': 'dal', 'dalgebra': 'dal',
        'gate-indep-and': 'indep', 'gate-indep-dev': 'indep', 'gate-indep-phys': 'indep', 'gate-indep-ccf-lib': 'indep', 'gate-indep-ccf-group': 'indep', 'gate-indep-cma': 'indep', 'cma-concern': 'indep', 'zsa-separation': 'indep', 'zsa-phys': 'indep',
        'gate-indep-or': 'single',
        'fcim-monitor': 'monitor', 'usoc-info': 'monitor', 'hf-op-info': 'monitor',
        'pra-zonal': 'protect', 'pra-scenario': 'protect',
        'fta-interval': 'limits', 'hf-op-action': 'limits', 'hf-op-timing': 'limits'
    };
    var KIND_WORDS = { indep: 'independence and segregation', prob: 'probability', single: 'no single failure', monitor: 'monitor and alert', protect: 'protective feature', dal: 'development assurance level', limits: 'operating and maintenance limitation' };
    var BUDGET_GENS = { 'fta-event': 1, 'fta-resource': 1, 'fta-resource-iface': 1 };
    function kindOf(gen) { gen = S(gen); if (KIND_OF[gen]) return KIND_OF[gen]; if (/^dalgebra/.test(gen)) return 'dal'; if (/^gate-indep/.test(gen)) return 'indep'; if (/^zsa/.test(gen)) return 'indep'; if (/^hf-op/.test(gen)) return 'limits'; return ''; }
    // a requirement's generator, its gate form told apart (req_trace.js genOf: 'gate-indep' is both the AND and the OR form)
    function genOf(rs) {
        if (!rs || typeof rs !== 'object') return S(rs);
        var g = S(rs.generator);
        if (g === 'gate-indep') return /:gate-indep:/.test(S(rs.sourceId)) && rs.context && /^(OR|XOR|VOTING)$/i.test(S(rs.context.gateType)) ? 'gate-indep-or' : 'gate-indep-and';
        return g;
    }
    // why the applied plan holds a generator back ('' = it runs). gen: a generator name or a requirement's reqSource.
    function heldBack(gen) {
        gen = genOf(gen);
        var k = kindOf(gen);
        if (k && applied('sspp.reqkinds') && list('sspp.reqkinds').indexOf(k) < 0) return 'The safety program plan does not write ' + KIND_WORDS[k] + ' requirements.';
        if (BUDGET_GENS[S(gen)] && get('sspp.budget') === 'whole') return 'The safety program plan sets no budget for each contributor: each tree is checked against the whole target, with a margin kept.';
        return '';
    }

    // ---- quantification (sspp.quant) ----------------------------------------------------------------------------
    // the least severe classification shown with numbers: cathaz = Hazardous (Major qualitatively), catmaj = Major,
    // all = Minor (every classified failure condition). '' = the tool's default (Major, by the 1309 chart).
    function quantFloor() { var v = get('sspp.quant'); return v === 'cathaz' ? 'Hazardous' : v === 'catmaj' ? 'Major' : v === 'all' ? 'Minor' : ''; }
    var QUANT_WORDS = { cathaz: 'Catastrophic and Hazardous failure conditions with numbers, Major qualitatively', catmaj: 'Catastrophic, Hazardous and Major failure conditions with numbers', all: 'every classified failure condition with numbers' };
    function quantWords() { return QUANT_WORDS[get('sspp.quant')] || ''; }

    // ---- where the objective is set (sspp.objwhere) -------------------------------------------------------------
    function objWhere() { var v = get('sspp.objwhere'); return v === 'fha' || v === 'pssa' ? v : ''; }

    // ---- DALs ---------------------------------------------------------------------------------------------------
    // false: the plan lowers no DAL (sspp.dal = no); true otherwise (lowering by independence, or not applied)
    function dalLowering() { return get('sspp.dal') !== 'no'; }
    // false: each item takes its function's DAL (sspp.idal = fdal)
    function itemFromArch() { return get('sspp.idal') !== 'fdal'; }
    function dalSpecial(x) { return list('sspp.dalspecial').indexOf(x) >= 0; }
    function dalSpecialApplied() { return applied('sspp.dalspecial'); }
    // the DAL row rule the plan sets for a tree: null (the standards' rule), or { floorLevels: 0, plan: 'dal'|'idal', why }
    function dalRow(page) {
        if (!dalLowering()) return { floorLevels: 0, plan: 'dal', why: 'the safety program plan lowers no DAL: every DAL is what the worst failure condition asks' };
        if (!itemFromArch() && page && page.treeLevel === 'system') return { floorLevels: 0, plan: 'idal', why: 'the safety program plan gives each item the DAL of the function it serves' };
        return null;
    }

    // ---- the method the PASA and the PSSAs follow, in the plan's own sentences --------------------------------------
    // the PASA: the combined methods, the quantification and the budgets; a PSSA: its methods, the quantification and the
    // budgets. '' when the plan answers none of them (the Autopilot then asks its own question, as before).
    var METHOD_KEYS = { pasa: ['sspp.combined', 'sspp.quant', 'sspp.budget'], pssa: ['sspp.pssa', 'sspp.quant', 'sspp.budget'] };
    function sentence(k) {
        var PA = root.SLPlanAuto, q = PA && PA.QBY ? PA.QBY[k] : null, v = answer(k); if (!q || !v) return '';
        var vs = split(v), mine = vs.filter(function (x) { return x !== 'own'; }), out = '';
        if (mine.length) { try { out = typeof q.txt === 'function' ? q.txt(mine.join('|'), q) : (q.txt && q.txt[mine[0]]) || ''; } catch (_) { out = ''; } }
        if (vs.indexOf('own') >= 0 && own(k)) out = (out ? out + ' ' : '') + own(k);
        return S(out).trim();
    }
    function methodText(which) { return (METHOD_KEYS[which] || []).map(sentence).filter(Boolean).join(' '); }

    // ---- the combined methods (sspp.combined) -------------------------------------------------------------------
    // the methods the plan uses, from the plan as it stands (the PASA and its Autopilots show it): null = not answered
    function combined() {
        var a = answer('sspp.combined'); if (!a) return null;
        var vs = split(a); return { interdep: vs.indexOf('interdep') >= 0, mac: vs.indexOf('mac') >= 0, coffe: vs.indexOf('coffe') >= 0, own: vs.indexOf('own') >= 0 };
    }
    function combinedApplied() {
        var a = get('sspp.combined'); if (!a) return null;
        var vs = split(a); return { interdep: vs.indexOf('interdep') >= 0, mac: vs.indexOf('mac') >= 0, coffe: vs.indexOf('coffe') >= 0 };
    }

    // ---- the PASA (sspp.pasa) -----------------------------------------------------------------------------------
    function pasaPlanned() { return answer('sspp.pasa') !== 'none'; }

    // ---- particular risks (sspp.pra) and the zonal analysis (sspp.zsa) ------------------------------------------
    var PRA_KIND_OF = { rotor: 'rotor', uncontained: 'rotor', burst: 'rotor', tire: 'tire', tyre: 'tire', wheel: 'tire', bird: 'bird', fire: 'fire', hirf: 'hirf', lightning: 'hirf', fluid: 'fluid', hel: 'fluid', battery: 'battery', ice: 'ice', hail: 'ice' };
    function praRisks() { return applied('sspp.pra') ? list('sspp.pra').filter(function (x) { return x !== 'none'; }) : null; }
    function zsaMode() { var v = get('sspp.zsa'); return v === 'cad' || v === 'list' ? v : ''; }

    // ---- human factors scope (hfp.need) -------------------------------------------------------------------------
    function hfChangedOnly() { return get('hfp.need') === 'changed'; }

    root.SLPlanPolicy = { VERSION: VERSION, answer: answer, sentence: sentence, methodText: methodText, picks: picks, own: own, get: get, list: list, set: set, applied: applied, peek: peek,
        KIND_OF: KIND_OF, KIND_WORDS: KIND_WORDS, kindOf: kindOf, genOf: genOf, heldBack: heldBack, quantFloor: quantFloor, quantWords: quantWords, objWhere: objWhere,
        dalLowering: dalLowering, itemFromArch: itemFromArch, dalSpecial: dalSpecial, dalSpecialApplied: dalSpecialApplied, dalRow: dalRow,
        combined: combined, combinedApplied: combinedApplied, pasaPlanned: pasaPlanned, PRA_KIND_OF: PRA_KIND_OF, praRisks: praRisks, zsaMode: zsaMode, hfChangedOnly: hfChangedOnly };
    if (typeof module !== 'undefined' && module.exports) module.exports = root.SLPlanPolicy;
})(typeof window !== 'undefined' ? window : globalThis);
