// petrel_showcase.js: loader for the Petrel BW-250 demo project (a blended wing body airliner). 14 Dec 2026.
//
// Same contract as hl1_showcase.js: loads demo_showcase_petrel.js when asked for and exposes window.loadPetrelDemo.
// The Petrel is an invented aircraft, like the other showcase aircraft. Until the demo is complete it is shown only
// with ?demo=petrel in the address or to an account on one of the listed domains; set PETREL_PUBLIC to true to list
// it for every account.
// NOTE: the ?v= on the source below is the CACHE KEY. Bump it, and the pin in index.html, with every change to
// demo_showcase_petrel.js.
(function () {
    'use strict';
    var PETREL_PUBLIC = true;   // 14 Dec 2026 (Waqas: "petrel needs to go live"): listed for every account
    var PETREL_DOMAINS = ['safetylabaero.com'];

    function _email() {
        try { var e = (localStorage.getItem('safetyLab.signup.email') || '').toLowerCase().trim(); if (e) return e; } catch (_) {}
        try { var u = window.__slUser && window.__slUser.email; return (u || '').toLowerCase().trim(); } catch (_) { return ''; }
    }
    function isVisible() {
        if (PETREL_PUBLIC) return true;
        try { if (/[?&]demo=petrel/.test((window.location && window.location.search) || '')) return true; } catch (_) {}
        var e = _email(); if (!e) return false;
        return PETREL_DOMAINS.indexOf(e.split('@')[1] || '') >= 0;
    }
    // 23 Dec 2026: the CAD model (the solid aircraft, the 64 zones, part links and risk volumes) comes from demo_cad.js, the same for
    // every demo. A copy saved with the 14 December model keeps it: its geometry is still in demo/petrel_cad_step.js.
    var OLD_SHA = 'e4a2ddc136a5b17949968d1eb65e6d72c177ce5ae3943ad9c1991fecf0cb4eac', OLD_STEP_SRC = 'demo/petrel_cad_step.js?v=1';
    var PLANS_SRC = 'demo/petrel_plans.js?v=2', APX_SRC = 'demo/petrel_apx.js?v=2', HF_SRC = 'demo/petrel_hf.js?v=1';   // the Autopilot answers; bump each with every change to its file
    function _loadScript(id, src) {
        return new Promise(function (resolve, reject) {
            var ex = document.getElementById(id);
            if (ex) { if (ex.getAttribute('data-ok')) return resolve(); ex.addEventListener('load', function () { resolve(); }); ex.addEventListener('error', function () { reject(new Error(src + ' failed')); }); return; }
            var s = document.createElement('script'); s.id = id; s.src = src;
            s.onload = function () { s.setAttribute('data-ok', '1'); resolve(); };
            s.onerror = function () { reject(new Error(src + ' failed')); };
            document.head.appendChild(s);
        });
    }
    window.SLCadBundled = window.SLCadBundled || {};
    window.SLCadBundled[OLD_SHA] = { fileName: 'petrel_bw250.step', label: 'the Petrel BW-250 demo aircraft', text: function () { return _loadScript('sl-petrel-cad-step', OLD_STEP_SRC).then(function () { var S = window.SL_PETREL_STEP; if (!S || S.sha256 !== OLD_SHA) throw new Error('The bundled demo model does not match the project.'); return S.text; }); } };

    function _toast(m, k, ms) { try { if (typeof window.showToast === 'function') window.showToast(m, k || 'info', ms || 3000); } catch (_) {} }
    function _apply(data) {
        var fn = (typeof window.__applyProjectData === 'function') ? window.__applyProjectData
               : (typeof window._applyProjectData === 'function') ? window._applyProjectData
               : (typeof _applyProjectData === 'function') ? _applyProjectData : null;
        if (!fn) throw new Error('project applier unavailable');
        return fn(data);
    }
    function _ensureLoaded() {
        return new Promise(function (resolve, reject) {
            if (window.SL_SHOWCASE_PETREL && typeof window.SL_SHOWCASE_PETREL.build === 'function') return resolve();
            var ex = document.getElementById('sl-petrel-lazy');
            if (ex) { ex.addEventListener('load', function () { resolve(); }); ex.addEventListener('error', function () { reject(new Error('Petrel showcase load failed')); }); return; }
            var s = document.createElement('script');
            s.id = 'sl-petrel-lazy';
            s.src = window.SL_SHOWCASE_PETREL_SRC || 'demo_showcase_petrel.js?v=4';
            s.onload = function () { resolve(); };
            s.onerror = function () { reject(new Error('Petrel showcase load failed')); };
            document.head.appendChild(s);
        });
    }
    async function loadPetrelDemo() {
        if (!isVisible()) { _toast('That demo is not available on this account.', 'error', 3500); return; }
        try { await _ensureLoaded(); } catch (_) {}
        if (!(window.SL_SHOWCASE_PETREL && typeof window.SL_SHOWCASE_PETREL.build === 'function')) { _toast('The Petrel demo is unavailable in this build.', 'error', 3500); return; }
        var data;
        try { data = window.SL_SHOWCASE_PETREL.build(); }
        catch (err) { _toast('Could not build the demo: ' + ((err && err.message) || err), 'error', 4500); return; }
        try { if (window.SLDemoCad) await SLDemoCad.add('petrel', data); } catch (_) {}   // the demo opens without the model if it cannot load
        try { _apply(data); }
        catch (err) { _toast('Could not load the demo: ' + ((err && err.message) || err), 'error', 4500); return; }
        try { window.SL_SHOWCASE_PETREL.postLoad(); } catch (_) {}
        // The Autopilots, answered and signed: the three program plans, then the Interdependence, MAC and CoFFE Autopilots for
        // every failure condition, then the ten human factors steps (the demo opens without any that cannot load).
        // Kill switch: window.SL_PETREL_APX_OFF = true opens the demo without them.
        if (!window.SL_PETREL_APX_OFF) {
            var fills = [['sl-petrel-plans', PLANS_SRC, 'SLPetrelPlans', '__slPetrelPlansFill'], ['sl-petrel-apx', APX_SRC, 'SLPetrelApx', '__slPetrelApxFill'], ['sl-petrel-hf', HF_SRC, 'SLPetrelHf', '__slPetrelHfFill']];
            for (var fi = 0; fi < fills.length; fi++) {
                var F = fills[fi];
                try {
                    await _loadScript(F[0], F[1]);
                    if (window[F[2]] && typeof window[F[2]].fill === 'function') {
                        var fr = window[F[2]].fill();
                        window[F[3]] = fr;
                        if (fr && !fr.ok) { try { console.warn('[Petrel ' + F[2] + '] ' + fr.problems.join(' | ')); } catch (_) {} }
                    }
                } catch (_) {}
            }
            try { window.SL_SHOWCASE_PETREL.signZones(); } catch (_) {}   // the Autopilots' rules change what a zone event reaches: the zone signatures are made against the final model
        }
        try { localStorage.setItem('safetyLab.onrampState.v1', 'dismissed'); if (window._refreshOnramp) window._refreshOnramp(); } catch (_) {}
        _toast('Petrel BW-250 demonstration loaded. An invented blended wing body airliner: open Assumptions to see what the specification gave and what we assumed. Start at the aircraft FHA.', 'success', 9000);
    }
    window.loadPetrelDemo = loadPetrelDemo;
    window.slPetrelVisible = isVisible;
    window.SLPetrelDemo = { oldSha: OLD_SHA };
})();
