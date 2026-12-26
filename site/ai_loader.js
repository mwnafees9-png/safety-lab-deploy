// 25 Dec 2026: ai_assistant.js bumped to v77.08 (team rules, team_rules.js: every AI call carries the rules the team accepted; ANEM turns a stated way of working into a rule to accept).
// 16 Dec 2026: ai_assistant.js bumped to v77.07 (who has AI is asked of ai_loader.js, slAiEntitled: one rule, known before the module loads).
// 4 Dec 2026: ai_assistant.js bumped to v77.06 (where a lane is turned on now reads: the System Safety Program Plan, Analyses in the program; Program Planning is gone).
// 22 Nov 2026: ai_assistant.js bumped to v77.05 (a MAC rule sent by the MAC Autopilot is given in words as its named combinations, and is never the rule an AI draft or a chat edit replaces).
// 6 Nov 2026: ai_assistant.js bumped to v77.04 (the Draft a Markov model launcher action and its input gate, markov_ai.js).
// 5 Nov 2026: ai_assistant.js bumped to v77.03 (FHA: the mission profile verbatim in every turn, the phase-coverage pass repeated until nothing is left, fill-the-missing-phases mode).
// 2 Nov 2026: ai_assistant.js bumped to v77.02 (fmesSimilar, modesName, typeGroup and the fmes.similar, modes.name, type.group skills; rateMatch reads the active library).
// 2 Nov 2026: ai_assistant.js bumped to v77.01 (item FMEA: every row born linked to its basic event, the library split names the modes and gives the share and rate, ANEM outputs no number; fmea.item skill v2).
// 1 Nov 2026: ai_assistant.js bumped to v77.00 (the free student tier has no AI at all: no flag, URL or pasted key turns it on).
// 31 Oct 2026: ai_assistant.js bumped to v76.99 (failure rate sources: rateMatch and the rate.match skill; requirements on interfacing systems: ifaceWording and the iface.word skill).
// 31 Oct 2026: ai_assistant.js bumped to v76.98 (the four-step CMA: cmaFlowDraft and the cma.flow skill; the reason for each FHA class: fhaReasonDraft and the fha.reason skill).
// 31 Oct 2026: ai_assistant.js bumped to v76.97 (Stop: a stopped run is not retried and says how much came back; the AI working indicator names the analysis a batch is drafting).
// 31 Oct 2026: ai_assistant.js bumped to v76.96 (review comments on every assessment: ANEM sees where each comment sits and changes the rows comment_kinds.js lists; update_mac; a draft hands back only what it can apply, and a CMA with no AND gates drafts from the documents).
// 31 Oct 2026: ai_assistant.js bumped to v76.95 (combined failure conditions need their reasoning; ANEM does not add a second tree for a condition whose own tree has work in it).
// 30 Oct 2026: ai_assistant.js bumped to v76.94 (each failure condition goes to the tree synthesis with its FCIM mode, function and sibling conditions; a drafted tree fills the empty tree made for its condition, links every row of it, and is refused when it is the same as another condition's tree).
// 27 Oct 2026: ai_assistant.js bumped to v76.91 (the right-hand AI panels: red Close in the bottom row, solid Accept and Draft buttons, legible text, ANEM cards list every field).
// 26 Oct 2026: ai_assistant.js bumped to v76.90 (every FCIM cell the AI drafts is a failure condition or N/A with its reason, never blank; an empty cell or an N/A with no reason is refused; one open FCIM cell can be drafted on its own).
// 26 Oct 2026: ai_assistant.js bumped to v76.89 (the AI tree synthesis offers each failure condition once, at its most conservative row; a condition counts as having a tree when any of its rows has one).
// 26 Oct 2026: ai_assistant.js bumped to v76.88 (a row the AI hands over with nothing in it is never written: one rule per kind of row; empty drafting turns are retried and reported; panel notes show bold, not tags).
// 25 Oct 2026: ai_assistant.js bumped to v76.87 (the AI/ML assurance correction capture is removed with the lane).
// 24 Oct 2026: ai_assistant.js bumped to v76.86 (the assistant's add / update / delete interface actions are refused: interfaces come from Sys Lab or a SysML import).
// 22 Oct 2026: ai_assistant.js bumped to v76.85 (failure conditions are drafted for the bottom of each function branch, with the full path as context).
// 16 Oct 2026: ai_assistant.js bumped to v76.83 (the AI Inputs modal is replaced by the AI Assistant page, ai_inputs_page.js).
// 15 Oct 2026: ai_assistant.js bumped to v76.82 (PDF text keeps printed lines and paragraphs via pdf_text.js v1.0, loaded just before it).
// 15 Oct 2026: ai_assistant.js bumped to v76.81 (verifier is the other family from the eval-approved lane defaults).
// 15 Oct 2026: ai_assistant.js bumped to v76.80 (model defaults through ai_request.js; verifier pairs within the same generation).
// 13 Oct 2026 (fix G): ai_assistant.js bumped to v76.79 (fault tree proposals accept SEQ, and NOT only when the project allows it).
// 13 Oct 2026 (fix 3): ai_assistant.js bumped to v76.78 (CCF proposals carry the MGL model explicitly; blank gamma/delta = 1) and fta_kb_data.js to v1.3 (KB chunk ccfparam-01 now states the real NUREG/CR-5485 MGL formula the engine uses).
// 13 Sep 2026 (R19 step 3): native alert/confirm/prompt replaced by the app's own dialogs (slAlert/slConfirm/slPrompt) and typed toasts; see tests/regression_native_dialogs.test.js
// ============================================================================
// ai_loader.js — v1.2 — O1: the AI lane loads on demand, not on boot.
//
// ai_assistant.js (612KB) + fta_kb_data.js (73KB) + ai_fidelity.js (30KB)
// were parsed on every boot for every user — ~190KB of transfer and the
// second-largest parse cost in the app — while the AI lane is opt-in and
// every consumer already guards with `window.SafetyLabAI && …`.
//
// Now: a 2KB loader boots instead. The lane loads (in order — fidelity must
// wrap the assistant's provider export) on the FIRST AI intent: the AI tab,
// the ANEM chat, or an AI action button. Users with AI enabled
// (safetyLab.ai.enabled) get a background load at idle, so their
// availability-gated buttons render exactly as before. Users who never
// touch AI never pay for it. Deterministic core unaffected — it never
// depended on this lane and still doesn't.
// ============================================================================
(function () {
    'use strict';

    const FILES = ['fta_kb_data.js?v=1.3', 'sora_kb_data.js?v=0.1', 'stpa_kb_data.js?v=0.3', 'hf_kb_data.js?v=0.2', 'cert_std_kb_data.js?v=0.14', 'ac_library_kb_data.js?v=1.0', 'cfr_ruletext_kb_data.js?v=1.0', 'pdf_text.js?v=1.0', 'ai_assistant.js?v=77.08', 'ai_fidelity.js?v=65.25', 'ai_consistency.js?v=1.6'];
    let _loading = null;

    // 16 Dec 2026 (Waqas: "where did the AFHA synthesis with AI go"; "Radia had it for some assessments not for the
    // AFHA"). WHO HAS AI, in one place. This is the rule ai_assistant.js has always applied (its _aiEnabled now asks
    // here), lifted into the file that boots with the app so that a page can know whether to offer AI BEFORE the AI
    // module is in. Before this the idle load below looked only at the stored switch, so a licensed account without
    // that switch never got the module unless it opened the AI Assistant or the ANEM chat, and every page whose AI
    // button waits for the module (the aircraft FHA, the FCIM, the functions, the fault trees, PRA, ZSA, FMEA,
    // requirements, human factors) showed no AI button at all, with nothing saying why.
    window.slAiEntitled = function () {
        // the free student tier has no AI at all; no flag or URL turns it on (Waqas, 1 Nov 2026)
        try { if (typeof isAcademicAccount === 'function' && isAcademicAccount()) return false; } catch (_) {}
        try {
            const qs = new URLSearchParams(location.search);
            if (qs.get('ai') === '1') localStorage.setItem('safetyLab.ai.enabled', '1');
            if (qs.get('ai') === '0') { localStorage.removeItem('safetyLab.ai.enabled'); return false; }
            if (localStorage.getItem('safetyLab.ai.enabled') === '1') return true;
        } catch (_) {}
        try {
            const email = (localStorage.getItem('safetyLab.signup.email') || '').toLowerCase();
            if (email && typeof isElectraEmail === 'function' && isElectraEmail(email)) return true;
        } catch (_) {}
        try { if (typeof isProPlusLicensed === 'function' && isProPlusLicensed()) return true; } catch (_) {}
        return false;
    };

    window.slLoadAI = function () {
        // the REAL lane exposes openChat; the tier-gated stub carries only
        // {enabled, enable} — never mistake the stub for a loaded module
        // (that was the silent-dead-button bug).
        if (window.SafetyLabAI && typeof SafetyLabAI.openChat === 'function') return Promise.resolve();
        if (window.SafetyLabAI && SafetyLabAI.enabled === false) return Promise.resolve();   // gated: reloading scripts won't change the verdict
        if (_loading) return _loading;
        _loading = FILES.reduce((p, f) => p.then(() => new Promise((res, rej) => {
            const s = document.createElement('script');
            s.src = f;
            s.onload = res;
            s.onerror = () => rej(new Error('failed to load ' + f));
            document.head.appendChild(s);
        })), Promise.resolve()).then(() => {
            try { if (typeof showToast === 'function' && !window._slAiIdleLoad) showToast('AI module loaded.', 'info', 1500); } catch (_) {}
            // 16 Dec 2026: tell the pages the module is in, so a button drawn before it can become the real one
            try { window.dispatchEvent(new Event('slab-ai-loaded')); } catch (_) {}
        }).catch(e => { _loading = null; throw e; });
        return _loading;
    };

    // ANEM chat + AI action buttons route through these.
    window.slOpenAnem = function () {
        window.slLoadAI().then(() => {
            if (window.SafetyLabAI && typeof SafetyLabAI.openChat === 'function') { SafetyLabAI.openChat(); return; }
            // gated stub: say so instead of dying silently
            try {
                if (typeof showToast === 'function') showToast('The AI assistant is a Pro+ feature. Opening AI settings — check your tier or enable AI for this browser.', 'warning', 5200);
                if (typeof switchTab === 'function') switchTab('ai');
            } catch (_) {}
        }).catch(() => { try { showToast('AI module could not be loaded.', 'error', 4000); } catch (_) {} });
    };
    window.slAiRun = function (fn) {
        window.slLoadAI().then(() => {
            try { window.SafetyLabAI[fn](); }
            catch (e) { try { showToast('AI module not ready. Enable AI (Pro+) first.', 'warning', 4000); } catch (_) {} }
        }).catch(() => { try { showToast('AI module could not be loaded.', 'error', 4000); } catch (_) {} });
    };

    // The AI tab: show the shell immediately, re-dispatch once the lane is in
    // so the module's own nav wrapper renders its page.
    (function wrap() {
        if (typeof window.switchTab !== 'function' || window.switchTab._aiLoaderWrapped) return;
        const orig = window.switchTab;
        const wrapped = function (tabId) {
            if (tabId === 'ai' && !window.SafetyLabAI && typeof document !== 'undefined') {
                window.slLoadAI().then(() => { try { window.switchTab('ai'); } catch (_) {} }).catch(() => {});
            }
            return orig.apply(this, arguments);
        };
        wrapped._aiLoaderWrapped = true;
        window.switchTab = wrapped;
    })();

    // AI-enabled users: background load at idle — zero behavior change for them.
    try {
        // 16 Dec 2026: every account that HAS AI (slAiEntitled), not only a browser with the stored switch
        const enabled = window.slAiEntitled();
        if (enabled && typeof window !== 'undefined' && typeof document !== 'undefined') {
            const kick = () => { window._slAiIdleLoad = true; window.slLoadAI().catch(() => {}).then(() => { window._slAiIdleLoad = false; }); };
            if ('requestIdleCallback' in window) requestIdleCallback(kick, { timeout: 4000 });
            else setTimeout(kick, 2500);
        }
    } catch (_) {}
})();
