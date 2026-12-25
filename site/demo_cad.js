// ============================================================================
// demo_cad.js: the demo aircraft's CAD models (SLDemoCad, 23 Dec 2026).
//
// Each built-in demo carries a solid CAD model of its aircraft, its zones as boxes, the links from units to systems and the
// particular risk volumes. tools/demo/cad_common/build.js makes them with the CAD page's own engine:
//   demo/<demo>_cad_data.js    what the model adds to the project (parts, zones, links, risk volumes)
//   demo/<demo>_cad_mesh.bin   the drawn shapes, on screen in seconds (cad_bundle.js)
//   demo/<demo>_cad_step.bin   the STEP file, read only for exact measurement and new imports
//   SLDemoCad.load(demo)          the data, and the model made known to the 3D view
//   SLDemoCad.add(demo, project)  the same, put into a project about to open (the demo loaders)
//   SLDemoCad.ensure(demo)        a saved copy of the demo with no CAD model gets it when it opens; one with a model is left alone
// Demo data, ours: a customer's model never passes here. Bump V with every change to a demo's CAD files.
// ============================================================================
(function (root) {
    'use strict';
    var VERSION = '1.2', V = '1';
    var DEMOS = {
        hl1:       { glob: 'SL_HL1_CAD',       label: 'the Aeolus HL-1 demo aircraft',     short: 'Aeolus HL-1',     name: /^Aeolus HL-1\b/ },
        petrel:    { glob: 'SL_PETREL_CAD',    label: 'the Petrel BW-250 demo aircraft',   short: 'Petrel BW-250',   name: /^Petrel BW-250\b/, composite: true },
        kestrel:   { glob: 'SL_KESTREL_CAD',   label: 'the K350 Kestrel demo aircraft',    short: 'K350 Kestrel',    name: /^K350 Kestrel\b/ },
        halcyon:   { glob: 'SL_HALCYON_CAD',   label: 'the Halcyon HA-10 demo aircraft',   short: 'Halcyon HA-10',   name: /^Halcyon HA-10\b/, composite: true },
        vayu:      { glob: 'SL_VAYU_CAD',      label: 'the Vayu V-1 demo aircraft',        short: 'Vayu V-1',        name: /^Vayu V-1\b/, composite: true },
        barracuda: { glob: 'SL_BARRACUDA_CAD', label: 'the Barracuda demo aircraft',       short: 'Barracuda',       name: /^Barracuda . SORA\b/, composite: true }
    };

    // ------------------------------------------------------------------ materials
    // Every part gets the material a real part of its kind is made of and a short description: the first rule that fits its
    // place in the model or its name. Kept in projectConfig.cadMaterials and cadProps by the model's fingerprint, as a STEP
    // file's own materials are (zsa_type_hazards.js reads them, the CAD properties panel shows them).
    var CFRP = 'Carbon fiber composite (IM7/8552)', SKIN = ['Aluminum alloy 2024-T3', CFRP], FRAME = ['Aluminum alloy 7075-T73', CFRP];
    var MATERIALS = [
        [/^ROUTING\/HIGH VOLTAGE WIRING/, 'Copper conductors, silicone insulation, braided copper shield (high voltage)', 'High voltage cable'],
        [/^ROUTING\/WIRING/, 'Copper conductors, PTFE and polyimide insulation (harness)', 'Wiring harness'],
        [/^ROUTING\/BLEED DUCTS/, 'Titanium alloy Ti-6Al-4V duct, nickel alloy Inconel 625 bellows', 'Bleed air duct'],
        [/^ROUTING\/FUEL LINES/, 'Aluminum alloy 6061-T6 tube', 'Fuel line'],
        [/^ROUTING\/HYDRAULIC LINES/, 'Titanium alloy Ti-3Al-2.5V tube', 'Hydraulic line'],
        [/^ROUTING\/OXYGEN LINES/, 'Stainless steel 321 tube', 'Oxygen line'],
        [/^ROUTING\/COOLANT LINES/, 'Aluminum alloy 6061-T6 tube, silicone hose', 'Coolant line'],
        // the airframe
        [/^STRUCTURE\/SKIN\/.*(windshield|windows?\b)/i, 'Stretched acrylic and glass laminate', 'Window'],
        [/^STRUCTURE\/SKIN\/.*(lettering|livery|cheatline|stripe|paint|side band)/i, SKIN, 'Painted skin'],
        [/^STRUCTURE\/SKIN\/.*(deice boot)/i, 'Neoprene and polyurethane rubber', 'Deice boot'],
        [/^STRUCTURE\/SKIN\/.*(exhaust)/i, 'Nickel alloy Inconel 625', 'Exhaust'],
        [/^STRUCTURE\/SKIN\/.*(inlet lip|leading edge|slat)/i, 'Aluminum alloy 2219-T87', 'Leading edge'],
        [/^STRUCTURE\/SKIN\/.*(radome|sensor nose|antenna)/i, 'Glass fiber composite (E-glass/epoxy)', 'Radome or antenna cover'],
        [/^STRUCTURE\/SKIN\/.*(cowl|nacelle|pylon|motor pod|engine air inlet|motor cooling inlet)/i, 'Carbon fiber composite (IM7/epoxy) with titanium fire seal', 'Nacelle'],
        [/^STRUCTURE\/SKIN\/.*(\bfins?\b|stabilizer|elevator|rudder|ruddervator|flap|aileron|elevon|spoiler|winglet|wing tip|fairing|sponson)/i, CFRP, 'Aerodynamic surface'],
        [/^STRUCTURE\/SKIN\/.*(door|exit|hatch)/i, 'Aluminum alloy 7075-T6 with carbon fiber composite skin', 'Door'],
        [/^STRUCTURE\/SKIN\/.*(strut|brace|skid|boom, *air|hub)/i, 'Aluminum alloy 7075-T73', 'Fitting'],
        [/^STRUCTURE\/SKIN\//, SKIN, 'Skin panel'],
        [/^STRUCTURE\/PRIMARY STRUCTURE\/.*(fire bulkhead|bulkhead ahead of the thermal bay)/i, 'Titanium alloy Ti-6Al-4V', 'Fire bulkhead'],
        [/^STRUCTURE\/PRIMARY STRUCTURE\/.*(floor|shelf|tray)/i, 'Aluminum-lithium alloy 2099-T83 beams, aramid honeycomb panels', 'Floor'],
        [/^STRUCTURE\/PRIMARY STRUCTURE\/.*(wing|spar|rib)/i, ['Aluminum alloy 7085-T7651', CFRP], 'Wing structure'],
        [/^STRUCTURE\/PRIMARY STRUCTURE\/.*(frame|stringer|keel|bulkhead)/i, SKIN, 'Fuselage structure'],
        [/^STRUCTURE\/PRIMARY STRUCTURE\//, FRAME, 'Structure'],
        [/^STRUCTURE\/ENGINES\/.*(turbine disc)/i, 'Nickel alloy Inconel 718', 'High-pressure turbine disc'],
        [/^STRUCTURE\/ENGINES\/.*(fan rotor disc|exhaust)/i, 'Titanium alloy Ti-6Al-4V', 'Engine part'],
        [/^STRUCTURE\/ENGINES\/.*(blades|vanes)/i, 'Carbon fiber composite (IM7/epoxy) with a nickel leading edge', 'Blades'],
        [/^STRUCTURE\/ENGINES\//, 'Aluminum alloy 7075-T73', 'Hub or spinner'],
        [/^STRUCTURE\/LANDING GEAR\/.*tires/i, 'Rubber tires on aluminum alloy 2014-T6 wheels, carbon brakes', 'Wheels and tires'],
        [/^STRUCTURE\/LANDING GEAR\//, 'Steel 300M', 'Landing gear'],
        [/^STRUCTURE\/STAND\//, 'Steel 4130 tube', 'Ground stand'],
        // the units
        [/battery management|contactor/i, 'Aluminum alloy 6061-T6 housing, copper busbars, glass fiber circuit boards', 'Electrical unit'],
        [/pack vent|vent duct|burst disc/i, 'Titanium alloy Ti-6Al-4V', 'Battery vent'],
        [/parachute/i, 'Aluminum alloy 6061-T6 mortar tube, nylon canopy, pyrotechnic cartridge', 'Recovery parachute'],
        [/battery bus|bus\b/i, 'Aluminum alloy 6061-T6 housing, copper busbars', 'Electrical bus'],
        [/battery|batteries|energy store|traction pack/i, 'Lithium-ion cells (NMC) in a stainless steel case', 'Battery'],
        [/oxygen bottle/i, 'Carbon fiber composite overwrap on an aluminum liner', 'Oxygen bottle'],
        [/extinguisher bottle|inflation bottle/i, 'Stainless steel 304', 'Pressure bottle'],
        [/loop|detector|sensor|probe|static port/i, 'Stainless steel sensing element, ceramic insulation', 'Sensor'],
        [/^(APU|Auxiliary power unit|Turbogenerator)$/i, 'Nickel alloy Inconel 718 hot section, aluminum casing', 'Turbine unit'],
        [/restraint|\broller|guide track|winch|wipers?|quadrant|handles?\b|pedals?\b|sidestick|inceptor|hinge|fitting/i, 'Steel 4340 and aluminum alloy 7075-T73 fittings', 'Mechanical part'],
        [/\bmasks?\b/i, 'Silicone rubber face seal, polycarbonate shell', 'Oxygen mask'],
        [/lavatory/i, 'Aluminum frame, flame-retardant polymer panels', 'Furnishing'],
        [/cooling fans?\b/i, 'Aluminum alloy housing, glass fiber reinforced nylon impeller', 'Fan'],
        [/engine anti-ice valve|fuel metering|bleed|start air valve/i, 'Stainless steel 17-4PH body', 'Valve'],
        [/fadec|exciter|electronics|interphone|computer|controller|processor|gateway|monitor|\bunit\b|display|panel|radio|receiver|transponder|recorder|instrument|switch|terminal|module|box/i, 'Aluminum alloy 6061-T6 housing, glass fiber circuit boards', 'Electronic unit'],
        [/generator/i, 'Aluminum alloy housing, copper windings, steel rotor', 'Generator'],
        [/pump|motor|starter/i, 'Aluminum alloy A356 housing, steel rotating parts', 'Pump or motor'],
        [/accumulator|reservoir/i, 'Stainless steel 15-5PH', 'Pressure vessel'],
        [/precooler|heat exchanger|radiator|air cycle machine|pack\b/i, 'Nickel alloy core, aluminum casing', 'Heat exchanger'],
        [/valve/i, 'Stainless steel 17-4PH body', 'Valve'],
        [/actuator|actuation|servo/i, 'Steel 300M rod, aluminum alloy 7075-T73 body, nitrile and PTFE seals', 'Actuator'],
        [/oil tank/i, 'Aluminum alloy 2219-T87', 'Oil tank'],
        [/water tank|waste tank/i, 'Glass fiber composite (filament wound)', 'Water or waste tank'],
        [/\btank\b|fuel cell/i, ['Aluminum alloy 2024-T3 (integral wing tank structure)', 'Nitrile rubber bladder in the wing box'], 'Fuel tank'],
        [/bogie|nose gear|gear leg|wheel brake/i, 'Steel 300M with carbon brakes, rubber tires', 'Landing gear'],
        [/seat|bunk|galley|furnish/i, 'Aluminum frame, flame-retardant polymer and foam', 'Furnishing'],
        [/windshield$|windshield,|window/i, 'Stretched acrylic and glass laminate', 'Window'],
        [/\bdoor\b|hatch|\bexit\b/i, 'Aluminum alloy 7075-T6 with carbon fiber composite skin', 'Door'],
        [/\blights?\b|\blighting\b|beacon/i, 'Polycarbonate lens, aluminum housing', 'Light'],
        [/turbofan|engine/i, 'Titanium alloy Ti-6Al-4V fan case, nickel alloy hot section', 'Engine'],
        [/./, 'Aluminum alloy 6061-T6 housing, glass fiber circuit boards', 'Electronic unit']
    ];
    function materialsOf(demo, parts) {
        var c = DEMOS[demo] && DEMOS[demo].composite ? 1 : 0, mats = {}, props = {};
        (parts || []).forEach(function (p) {
            if (!p || !p.pid) return; var pa = (p.path || []).slice(1), g = pa[0];
            var where = g === 'ROUTING' ? pa.join('/') : g === 'STRUCTURE' ? 'STRUCTURE/' + (pa[1] || '') + '/' + (p.name || '') : (p.name || '');
            for (var i = 0; i < MATERIALS.length; i++) { var r = MATERIALS[i]; if (!r[0].test(where)) continue; var m = Array.isArray(r[1]) ? r[1][c] : r[1]; mats[p.pid] = m; props[p.pid] = { material: m, description: r[2] + (p.partNumber ? ', part ' + p.partNumber : '') }; break; }
        });
        return { mats: mats, props: props };
    }
    function putMaterials(demo, pc, sha, parts) {
        if (!pc || !sha) return false;
        if (!pc.cadMaterials || typeof pc.cadMaterials !== 'object') pc.cadMaterials = {};
        if (!pc.cadProps || typeof pc.cadProps !== 'object') pc.cadProps = {};
        if (pc.cadMaterials[sha] && Object.keys(pc.cadMaterials[sha]).length) return false;   // a model's own (or earlier) materials are kept
        var m = materialsOf(demo, parts); pc.cadMaterials[sha] = m.mats; pc.cadProps[sha] = m.props; return true;
    }

    // ------------------------------------------------------------------ the data and the model
    function _script(id, src) {
        return new Promise(function (resolve, reject) {
            var ex = document.getElementById(id);
            if (ex) { if (ex.getAttribute('data-ok')) return resolve(); ex.addEventListener('load', function () { resolve(); }); ex.addEventListener('error', function () { reject(new Error(src + ' failed')); }); return; }
            var s = document.createElement('script'); s.id = id; s.src = src;
            s.onload = function () { s.setAttribute('data-ok', '1'); resolve(); };
            s.onerror = function () { try { s.remove(); } catch (_) {} reject(new Error(src + ' failed')); };   // removed, so the next try asks again
            document.head.appendChild(s);
        });
    }
    function data(demo) { var D = DEMOS[demo], C = D && root[D.glob]; return C && C.projectConfig && C.sha256 ? C : null; }
    function register(demo) {
        var C = data(demo), B = root.SLCadBundle; if (!C || !B) return false; if (root.SLCadBundled && root.SLCadBundled[C.sha256]) return true;
        B.register({ sha256: C.sha256, fileName: C.fileName, label: DEMOS[demo].label, mesh: 'demo/' + demo + '_cad_mesh.bin?v=' + V, step: 'demo/' + demo + '_cad_step.bin?v=' + V }); return true;
    }
    function load(demo) { if (!DEMOS[demo]) return Promise.resolve(null); return _script('sl-cad-data-' + demo, 'demo/' + demo + '_cad_data.js?v=' + V).then(function () { register(demo); return data(demo); }); }
    // Into a project about to open. The demo opens without its model if the file cannot be read.
    function add(demo, project) {
        return load(demo).then(function (C) {
            if (!C || !project || !project.projectConfig) return false; var pc = project.projectConfig;
            Object.keys(C.projectConfig).forEach(function (k) { pc[k] = JSON.parse(JSON.stringify(C.projectConfig[k])); });
            var m0 = (pc.cadModels || [])[0]; if (m0) putMaterials(demo, pc, m0.sha256 || C.sha256, m0.parts);
            return true;
        }).catch(function (e) { try { console.warn('demo CAD model', e); } catch (_) {} return false; });
    }

    // ------------------------------------------------------------------ saved copies
    function _pc() { try { if (root.SLEnv && root.SLEnv.get) { var v = root.SLEnv.get('projectConfig'); if (v) return v; } } catch (_) {} try { return projectConfig; } catch (_) { return root.projectConfig || null; } }
    function _name() { var n = ''; try { n = (root.SLEnv && root.SLEnv.get) ? root.SLEnv.get('projectName') : ''; } catch (_) {} if (!n) { try { n = projectName; } catch (_) {} } return String(n || ''); }
    function which() { var n = _name(); for (var k in DEMOS) if (DEMOS[k].name.test(n)) return k; return null; }
    var _busy = null;
    function ensure() {
        if (_busy) return _busy; var demo = which(); if (!demo) return Promise.resolve(false);
        _busy = load(demo).then(function (C) {
            var E = root.SLCadZonal, pc = _pc(); if (!C || !E || !pc || which() !== demo) return false;
            var mb = (pc.cadModels || []).find(function (x) { return x && x.sha256 === C.sha256; }), mp = (C.projectConfig.cadModels || [])[0];
            if (mb && mp && putMaterials(demo, pc, C.sha256, mp.parts)) { if (typeof root.scheduleAutosave === 'function') root.scheduleAutosave(); }
            if (Array.isArray(pc.cadModels) && pc.cadModels.length) return false;   // it has a model (this one, an earlier or a newer one): left alone
            var run = function () {
                var D = C.projectConfig, zs = D.zones || [], byId = {}; zs.forEach(function (z) { byId[z.id] = z; });
                var rows = zs.filter(function (z) { return z.volume && z.volume.kind === 'box'; }).map(function (z) { var v = z.volume; return { code: z.code, name: z.name, parentCode: z.parentId && byId[z.parentId] ? byId[z.parentId].code : '', xMin: v.min[0], xMax: v.max[0], yMin: v.min[1], yMax: v.max[1], zMin: v.min[2], zMax: v.max[2] }; });
                rows.sort(function (a, b) { return (a.parentCode ? 1 : 0) - (b.parentCode ? 1 : 0); });   // parents first
                E.importZoneList(rows);
                if (!mp) return false;
                var r = E.addCadModel({ fileName: mp.fileName, sha256: mp.sha256, revision: mp.revision, importedAt: mp.importedAt, units: 'mm', parts: mp.parts }); if (!r || !r.ok) return false;
                Object.keys(D.cadLinks || {}).forEach(function (k) { var L = D.cadLinks[k]; if (L && L.sysId && L.pid) E.confirmLink(r.model.id, L.pid, L.sysId, L.by || DEMOS[demo].short + ' demo', { on: L.on || 'system', at: L.at }); });
                (D.praVolumes || []).forEach(function (v) { if (!(E.riskVolumes() || []).some(function (x) { return x.label === v.label; })) E.addRiskVolume({ kind: v.kind, shape: v.shape, label: v.label, source: v.source || 'manual', praId: v.praId }); });
                putMaterials(demo, _pc(), C.sha256, mp.parts);
                try { if (typeof root.scheduleAutosave === 'function') root.scheduleAutosave(); } catch (_) {}
                return true;
            };
            var A = root.SLChangeAck, ok = (A && typeof A.system === 'function') ? A.system(run) : run();
            if (ok) {
                try { if (root.SLZsaAuto) { root.SLZsaAuto.reset(); root.SLZsaAuto.render(); } if (root.SLPraAuto) { root.SLPraAuto.reset(); root.SLPraAuto.render(); } } catch (_) {}
                try { if (typeof showToast === 'function') showToast('The ' + DEMOS[demo].short + ' 3D model, its zones and risk areas were added to this project.', 'info', 5000); } catch (_) {}
            }
            return !!ok;
        }).then(function (v) { _busy = null; return v; }, function () { _busy = null; return false; });
        return _busy;
    }
    // ------------------------------------------------------------------ a copy with an earlier demo model (24 Dec 2026)
    // Waqas's own saved Aeolus still drew the November model in its reports. A copy with an earlier model of ours is offered the
    // new one, and gets it only on the person's click: the model, its zones, links and risk areas. A zone the person added
    // stays; a zone both have keeps its id, so what points at it still does.
    var EARLIER = { hl1: ['33aa375739677c46aba5f27012ff21a740ac76e93ab426f511fee5021ebcb9e7'], petrel: ['e4a2ddc136a5b17949968d1eb65e6d72c177ce5ae3943ad9c1991fecf0cb4eac'] };
    // known by the model itself, not the project's name: a copy saved under a name of the person's own counts too
    function outdated() { var pc = _pc(), L = pc && Array.isArray(pc.cadModels) ? pc.cadModels : [], m = L[L.length - 1]; if (m) for (var d in EARLIER) if (EARLIER[d].indexOf(m.sha256) >= 0) return d; return null; }
    function upgrade() {
        var demo = outdated(); if (!demo) return Promise.resolve(false);
        return load(demo).then(function (C) {
            var pc = _pc(); if (!C || outdated() !== demo) return false;
            var D = JSON.parse(JSON.stringify(C.projectConfig)), old = Array.isArray(pc.zones) ? pc.zones : [], idOf = {}, same = {}, codes = {};
            old.forEach(function (z) { if (z && z.code) same[z.code] = z.id; });
            // a zone only the new model has keeps its own id unless this copy already uses it; then it gets the next free one
            var used = {}, seq = Math.max(+pc.zoneSeq || 0, +D.zoneSeq || 0); old.forEach(function (z) { if (z) used[z.id] = 1; });
            (D.zones || []).forEach(function (z) { codes[z.code] = 1; var id = same[z.code]; if (!id) { id = z.id; while (used[id]) id = 'z-' + (++seq); used[id] = 1; } idOf[z.id] = id; });
            D.zoneSeq = seq;
            var run = function () {
                (D.zones || []).forEach(function (z) { z.id = idOf[z.id]; if (z.parentId) z.parentId = idOf[z.parentId] || z.parentId; });
                var kept = old.filter(function (z) { return z && !codes[z.code]; });
                (D.praVolumes || []).forEach(function (v) { if (Array.isArray(v.zoneIds)) v.zoneIds = v.zoneIds.map(function (i) { return idOf[i] || i; }); if (v.zoneId) v.zoneId = idOf[v.zoneId] || v.zoneId; });
                ['cadReviews', 'cadMaterials', 'cadProps', 'praRotors'].forEach(function (k) { delete pc[k]; });   // they name parts of the earlier model
                Object.keys(D).forEach(function (k) { pc[k] = /Seq$/.test(k) ? Math.max(+pc[k] || 0, +D[k] || 0) : D[k]; }); pc.zones = (D.zones || []).concat(kept);
                var m0 = (pc.cadModels || [])[0]; if (m0) putMaterials(demo, pc, m0.sha256 || C.sha256, m0.parts);
                try { if (root.ZONES && root.ZONES.reload) root.ZONES.reload(); } catch (_) {}
                try { if (typeof root.scheduleAutosave === 'function') root.scheduleAutosave(); } catch (_) {}
                return true;
            };
            var A = root.SLChangeAck, ok = A && typeof A.batch === 'function' ? (A.batch('The new 3D model of the ' + DEMOS[demo].short, run), true) : run();
            try { if (root.SLZsaAuto) { root.SLZsaAuto.reset(); root.SLZsaAuto.render(); } if (root.SLPraAuto) { root.SLPraAuto.reset(); root.SLPraAuto.render(); } } catch (_) {}
            return !!ok;
        });
    }
    var LATER = 'safetyLab.demoModel.notNow';
    // 24 Dec 2026 (Waqas, on his own copy's report pictures: "CAD model in there is still not the same as what you're showing in
    // the pictures"): the corner box is easy to miss and stays away after Not now, so the pictures drawn from the earlier model
    // say so themselves, with the button beside them, for as long as the copy has it
    function notice() {
        var d = outdated(); if (!d) return '';
        return '<div data-demo-model="' + d + '" role="note" style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin:8px 0;padding:10px 14px;border:2px solid #1A6EF2;border-radius:8px;font-size:13px;line-height:1.4"><span style="flex:1;min-width:220px"><b>These pictures are drawn from the earlier, simpler 3D model.</b> This copy was saved before the new ' + DEMOS[d].short + ' model came out. Zones you added stay; zonal and particular risk answers about the earlier model\'s parts are asked again.</span><button type="button" onclick="SLDemoCad.useNew(this)" style="font:inherit;font-weight:600;padding:8px 14px;border-radius:8px;cursor:pointer;border:1px solid #1A6EF2;background:#1A6EF2;color:#fff">Use the new model</button></div>';
    }
    function useNew(b) {
        var d = outdated(); if (!d) return; if (b) { b.disabled = true; b.textContent = 'Putting it in'; }
        upgrade().then(function (ok) {
            var o = document.getElementById('sl-demo-model'); if (o) o.remove();
            try { ['pra', 'zsa'].forEach(function (k) { var r = root.SLCcaReport && root.SLCcaReport.get(k); if (r) r.render(); }); } catch (_) {}
            try { if (typeof showToast === 'function') showToast(ok ? 'The new ' + DEMOS[d].short + ' model is in this copy.' : 'The new model could not be put in this copy.', ok ? 'success' : 'warning', 5000); } catch (_) {}
        }, function () { if (b) { b.disabled = false; b.textContent = 'Use the new model'; } });
    }
    function _offer() {
        var d = outdated(); if (!d || document.getElementById('sl-hl1-update') || document.getElementById('sl-demo-model')) return false;
        var sig = d + '|' + _name() + '|' + V; try { if (localStorage.getItem(LATER) === sig) return false; } catch (_) {}
        var B = 'font:inherit;font-size:13px;font-weight:600;padding:8px 14px;border-radius:8px;cursor:pointer;border:1px solid #c7cbd1;', o = document.createElement('div'); o.id = 'sl-demo-model'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'New 3D model');
        o.style.cssText = 'position:fixed;right:24px;bottom:96px;z-index:10040;max-width:420px;background:var(--color-surface-1,#fff);color:var(--color-text-primary,#101216);border:1px solid var(--color-border-strong,#c7cbd1);border-radius:12px;padding:16px 18px;box-shadow:0 12px 36px rgba(0,0,0,.2);font-size:14px;line-height:1.45';
        o.innerHTML = '<b>This copy still has the earlier, simpler 3D model of the ' + DEMOS[d].short + '</b><p style="margin:6px 0 12px">Put the new detailed one in? Its zones, links and risk areas come with it. Zones you added stay. Zonal and particular risk answers about the earlier model\'s parts are asked again.</p><div style="display:flex;gap:8px"><button type="button" data-m="yes" style="' + B + 'background:#1A6EF2;border-color:#1A6EF2;color:#fff">Use the new model</button><button type="button" data-m="no" style="' + B + 'background:none;color:inherit">Not now</button></div>';
        document.body.appendChild(o);
        o.querySelector('[data-m="no"]').addEventListener('click', function () { try { localStorage.setItem(LATER, sig); } catch (_) {} o.remove(); });
        o.querySelector('[data-m="yes"]').addEventListener('click', function () { var b = this; b.disabled = true; upgrade().then(function (ok) { o.remove(); try { if (typeof showToast === 'function') showToast(ok ? 'The new ' + DEMOS[d].short + ' model is in this copy.' : 'The new model could not be put in this copy.', ok ? 'success' : 'warning', 5000); } catch (_) {} }, function () { b.disabled = false; }); });
        return true;
    }
    if (typeof document !== 'undefined' && root.setInterval) root.setInterval(function () { try { if (outdated()) _offer(); } catch (_) {} }, 6000);

    // every project load (a file, the cloud, a restore, the autosave) goes through _applyProjectData
    function _hook() {
        var orig = root._applyProjectData; if (typeof orig !== 'function' || orig._slDemoCad) return !!(orig && orig._slDemoCad);
        var w = function () { var r = orig.apply(this, arguments); setTimeout(ensure, 0); return r; }; w._slDemoCad = true;
        try { if (root.SLWrap) root.SLWrap.preserve(orig, w); } catch (_) {}
        root._applyProjectData = w; return true;
    }
    if (typeof document !== 'undefined' && root.setInterval) (function () { var n = 0, t = setInterval(function () { if (_hook() || ++n > 60) { clearInterval(t); setTimeout(ensure, 1500); } }, 250); })();

    var api = { VERSION: VERSION, DEMOS: DEMOS, load: load, add: add, ensure: ensure, register: register, which: which, outdated: outdated, upgrade: upgrade, notice: notice, useNew: useNew, data: data, materialsOf: materialsOf };
    root.SLDemoCad = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
