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
    // The Petrel carries its CAD model. demo/petrel_cad_data.js (made by tools/demo/petrel_cad/build_demo_cad.js with the
    // CAD page's own engine) holds the parts, the 64 zones with their boxes, the part links and the risk volumes. The
    // geometry itself comes from the bundled STEP (demo/petrel_cad_step.js), which the 3D view reads the first time it is
    // opened. Bump the ?v= with every change to either file.
    var CAD_DATA_SRC = 'demo/petrel_cad_data.js?v=1', CAD_STEP_SRC = 'demo/petrel_cad_step.js?v=1';
    var PLANS_SRC = 'demo/petrel_plans.js?v=1', APX_SRC = 'demo/petrel_apx.js?v=1', HF_SRC = 'demo/petrel_hf.js?v=1';   // the Autopilot answers; bump each with every change to its file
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
    // every part of the model gets the material a real part of its kind is made of and a short description; the first
    // rule that fits its name or its run decides. Demo data: a customer's model brings its own from its STEP file.
    var MATERIALS = [
        [/^ROUTING\/WIRING/, 'Copper conductors, PTFE and polyimide insulation (harness)', 'Wiring harness'],
        [/^ROUTING\/BLEED DUCTS/, 'Glass fiber composite duct with foam insulation', 'Air duct'],
        [/^ROUTING\/FUEL LINES/, 'Aluminum alloy 6061-T6 tube, shrouded', 'Fuel line'],
        [/^ROUTING\/HYDRAULIC LINES/, 'Titanium alloy Ti-3Al-2.5V tube', 'Hydraulic line'],
        [/^ROUTING\/OXYGEN LINES/, 'Stainless steel 21-6-9 tube', 'Oxygen line'],
        [/rib|spar|frame|floor|keel|sill|header|wall|elevon|winglet|pylon|skin|panel/i, 'Carbon fiber reinforced polymer', 'Structure'],
        [/Nacelle/i, 'Carbon fiber composite with acoustic liner', 'Nacelle'],
        [/Fan rotor|core and fan/i, 'Titanium alloy Ti-6Al-4V fan, nickel alloy hot section', 'Engine'],
        [/turbine disc/i, 'Nickel alloy powder metallurgy disc', 'Engine rotor'],
        [/landing gear|brake|tire|wheel/i, 'Steel 300M and titanium alloy Ti-10V-2Fe-3Al', 'Landing gear'],
        [/window|Windshield/i, 'Stretched acrylic and glass laminate', 'Window'],
        [/battery/i, 'Lithium ion cells in a stainless steel containment case', 'Battery'],
        [/bottle|cylinder|accumulator|Reservoir/i, 'Steel or composite overwrapped pressure vessel', 'Pressure vessel'],
        [/actuator|pump|valve|motor|generator|turbine/i, 'Aluminum alloy 7075-T6 and steel 15-5PH', 'Mechanical unit'],
        [/slide|liner|net\b|marking/i, 'Coated fabric and flame retardant polymer', 'Furnishing'],
        [/./, 'Aluminum alloy 6061-T6 housing, glass fiber circuit boards', 'Electronic unit']
    ];
    function petrelMaterials(parts) {
        var mats = {}, props = {};
        (parts || []).forEach(function (p) {
            if (!p || !p.pid) return;
            var where = (p.path || [])[1] === 'ROUTING' ? (p.path || []).slice(1).join('/') : (p.name || '');
            for (var i = 0; i < MATERIALS.length; i++) { var r = MATERIALS[i]; if (r[0].test(where)) { mats[p.pid] = r[1]; props[p.pid] = { material: r[1], description: r[2] + (p.partNumber ? ', part ' + p.partNumber : '') }; break; } }
        });
        return { mats: mats, props: props };
    }
    function _putMaterials(pc, sha, parts) {
        if (!pc || !sha) return false;
        if (!pc.cadMaterials || typeof pc.cadMaterials !== 'object') pc.cadMaterials = {};
        if (!pc.cadProps || typeof pc.cadProps !== 'object') pc.cadProps = {};
        if (pc.cadMaterials[sha] && Object.keys(pc.cadMaterials[sha]).length) return false;   // a model's own (or earlier) materials are kept
        var m = petrelMaterials(parts); pc.cadMaterials[sha] = m.mats; pc.cadProps[sha] = m.props;
        return true;
    }
    function _register() {
        var C = window.SL_PETREL_CAD; if (!C) return;
        window.SLCadBundled = window.SLCadBundled || {};
        window.SLCadBundled[C.sha256] = { fileName: C.fileName, label: 'the Petrel BW-250 demo aircraft', text: function () { return _loadScript('sl-petrel-cad-step', CAD_STEP_SRC).then(function () { var S = window.SL_PETREL_STEP; if (!S || S.sha256 !== C.sha256) throw new Error('The bundled demo model does not match.'); return S.text; }); } };
    }
    function _addCad(data) {
        var C = window.SL_PETREL_CAD;
        if (!C || !C.projectConfig || !data || !data.projectConfig) return false;
        Object.keys(C.projectConfig).forEach(function (k) { data.projectConfig[k] = JSON.parse(JSON.stringify(C.projectConfig[k])); });
        try { var m0 = (data.projectConfig.cadModels || [])[0]; if (m0) _putMaterials(data.projectConfig, m0.sha256 || C.sha256, m0.parts); } catch (_) {}
        _register();   // the 3D view finds the geometry for this fingerprint in the bundled STEP
        return true;
    }
    // a saved copy of the demo finds its geometry in the bundled STEP when it is opened again
    function _isPetrel() { var n = ''; try { n = (window.SLEnv && SLEnv.get) ? SLEnv.get('projectName') : ''; } catch (_) {} if (!n) { try { n = projectName; } catch (_) {} } return /^Petrel BW-250\b/.test(String(n || '')); }
    function ensureCad() { if (!_isPetrel()) return Promise.resolve(false); return _loadScript('sl-petrel-cad-data', CAD_DATA_SRC).then(function () { _register(); return true; }, function () { return false; }); }
    function _hookLoads() {
        var orig = window._applyProjectData;
        if (typeof orig !== 'function' || orig._slPetrelCad) return !!(orig && orig._slPetrelCad);
        var w = function () { var r = orig.apply(this, arguments); setTimeout(function () { ensureCad(); }, 0); return r; };
        w._slPetrelCad = true;
        try { if (window.SLWrap) window.SLWrap.preserve(orig, w); } catch (_) {}
        window._applyProjectData = w;
        return true;
    }
    (function () { var n = 0, t = setInterval(function () { if (_hookLoads() || ++n > 60) { clearInterval(t); setTimeout(function () { ensureCad(); }, 1500); } }, 250); })();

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
            s.src = window.SL_SHOWCASE_PETREL_SRC || 'demo_showcase_petrel.js?v=2';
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
        try { await _loadScript('sl-petrel-cad-data', CAD_DATA_SRC); } catch (_) {}   // the demo opens without the model if it cannot load
        try { _addCad(data); } catch (_) {}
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
    window.SLPetrelDemo = { ensureCad: ensureCad, materials: petrelMaterials };
})();
