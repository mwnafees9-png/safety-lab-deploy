// ============================================================================
// cad_look.js, v1.0 (window.SLCadLook, 23 Dec 2026): how a CAD model looks in the 3D view.
//
// Waqas, 22 Dec 2026: a model must not appear "just as a wire frame shell". The view draws every model as a solid
// aircraft: studio light, a finish per part (paint, bare metal, glass, rubber, composite), sun and ground shadows,
// soft contact shading and drawn edges. "Show" picks what is seen: the outside, the skin see-through, the structure
// or the systems. Shared by Safety Lab and Sys Lab (one file, like the rest of cad_*.js).
//
//   layerOf(part) / finishOf(part, material)   what a part is, from its path, name and material (pure, tested in node)
//   Look(viewer)                               owned by the viewer: lights, shadows, the shading pass, the Show setting
//
// Nothing here changes a model, a color that means something (zones, clashes, selection) or a measurement. On a
// computer without a graphics card the shading pass is left out while the view moves; every part is still solid.
// ============================================================================
(function (root) {
    'use strict';
    var VERSION = '1.0';

    // ------------------------------------------------------------------ pure: what a part is
    var LAYERS = ['skin', 'structure', 'systems', 'other'];
    var RX = {
        routing: /\b(wir(e|ing)|harness|cable|feeder|tub(e|ing)|pip(e|ing)|hose|duct(s|ing)?|hydraulic lines?|fuel lines?|oxygen lines?|coolant lines?)\b/i,
        skin: /\b(skins?|fairings?|cowls?|cowlings?|radome|windows?|windshields?|windscreens?|canopy|glazing|doors?|hatch(es)?|exit|panels?|livery|lettering|markings?|cheatline|stripe|winglets?|wing tips?|tip fins?|flaps?|ailerons?|elevons?|elevators?|rudders?|ruddervators?|spoilers?|slats?|flaperons?|stabilizers?|fins?|nacelles?|inlet lips?|hull bottom|hull side|floats?|sponsons?|tail cone|boot|exhaust|antennas?)\b/i,
        structure: /\b(frames?|ribs?|spars?|stringers?|longerons?|bulkheads?|keel|floors?|beams?|sills?|headers?|webs?|bay walls?|structure|trusses|truss|brackets?|fittings?|struts?)\b/i,
        systems: /\b(computers?|actuators?|servos?|pumps?|valves?|motors?|generators?|batter(y|ies)|sensors?|probes?|units?|controllers?|inverters?|displays?|bottles?|accumulators?|tanks?|racks?|relays?|contactors?|receivers?|transmitters?|transponders?|radios?)\b/i
    };
    // The assembly the part sits in says it first (EQUIPMENT, ROUTING, STRUCTURE / SKIN); its own name says it otherwise.
    function layerOf(p) {
        var path = (p && p.path || []).join('/').toUpperCase(), name = String(p && p.name || '');
        if (/(^|\/)(ROUTING|WIRING|HARNESS(ES)?|PIPING|TUBING)(\/|$)/.test(path)) return 'systems';
        if (/(^|\/)(EQUIPMENT|SYSTEMS|AVIONICS)(\/|$)|(^|\/)ATA \d\d/.test(path)) return RX.skin.test(name) && /\b(window|windshield|windscreen|door|hatch|exit)\b/i.test(name) && !/\b(actuator|control|sensor|switch|lock|latch|heat|computer|indicat)/i.test(name) ? 'skin' : 'systems';
        if (/(^|\/)(SKINS?|FAIRINGS?|EXTERIOR|OML)(\/|$)/.test(path)) return 'skin';
        if (/(^|\/)(PRIMARY STRUCTURE|FRAMES?|SPARS?|RIBS?)(\/|$)/.test(path)) return 'structure';
        if (/(^|\/)(ENGINES?|POWERPLANT)(\/|$)/.test(path)) return 'systems';
        if (/(^|\/)(LANDING GEAR|CARGO|INTERIOR|STAND)(\/|$)/.test(path)) return 'other';
        if (RX.structure.test(name) && !/\b(skin|fairing|door|panel|window)\b/i.test(name)) return 'structure';
        if (RX.routing.test(name)) return 'systems';
        if (RX.systems.test(name)) return 'systems';
        if (RX.skin.test(name)) return 'skin';
        return 'other';
    }
    // finishes: 0 plain, 1 painted skin, 2 bare metal, 3 steel, 4 rubber, 5 glass, 6 primer or composite, 7 painted unit
    //            [metalness, roughness]
    var FINISH = [[0.12, 0.50], [0.04, 0.30], [0.92, 0.30], [0.85, 0.40], [0.0, 0.88], [0.25, 0.05], [0.05, 0.66], [0.15, 0.40]];
    function finishOf(p, material) {
        var n = String(p && p.name || ''), m = String(material || ''), L = layerOf(p), path = (p && p.path || []).join('/').toUpperCase();
        if (/\b(windows?|windshield|windscreen|canopy|glazing)\b/i.test(n) || (/glass|acrylic|polycarbonate/i.test(m) && !/fib|insulat|circuit|composite|epoxy/i.test(m))) return 5;
        if (/\b(tires?|tyres?|boot|seal)\b/i.test(n) || /rubber|elastomer/i.test(m)) return 4;
        if (/\b(inlet lip|slats?|leading edge|spinner|exhaust|nozzle|plug)\b/i.test(n) && L !== 'systems') return 2;
        if (/\bENGINES?\b/.test(path) || /\b(fan|turbine|disc|blades?|vanes?)\b/i.test(n) && L !== 'systems') return 2;
        if (/LANDING GEAR/.test(path) || /\b(landing gear|strut|bogie)\b/i.test(n)) return 3;
        if (L === 'skin') return 1;
        if (L === 'structure') return 6;
        if (/ROUTING/.test(path)) return /wir|harness|insulat|copper/i.test(m + ' ' + path) ? 6 : 3;
        if (L === 'systems') return 7;
        if (/titanium|nickel|steel|inconel/i.test(m)) return 3;
        return 0;
    }
    // What "Show" hides or makes see-through, per layer: 'solid', 'glass' or 'off'
    var MODES = {
        outside:   { label: 'Outside',          title: 'The aircraft as it is, skin on',                              skin: 'solid', structure: 'solid', systems: 'solid', other: 'solid' },
        glass:     { label: 'See-through skin', title: 'The skin like glass, everything inside solid',                skin: 'glass', structure: 'solid', systems: 'solid', other: 'solid' },
        structure: { label: 'Structure',        title: 'Frames, ribs, spars and floors, without skin or systems',     skin: 'off',   structure: 'solid', systems: 'off',   other: 'solid' },
        systems:   { label: 'Systems',          title: 'Equipment and routing, the skin like glass, no structure',    skin: 'glass', structure: 'off',   systems: 'solid', other: 'solid' }
    };
    // A model with no part recognized as skin has nothing to take off: only the outside view (and Systems when it has some).
    function modesFor(counts) { var s = !!counts.skin; return { outside: true, glass: s, structure: s && !!counts.structure, systems: !!counts.systems && (s || !!counts.structure) }; }

    // ------------------------------------------------------------------ the finish, inside three.js's own material
    // A part's finish travels with its color: red + 2 x finish (a color channel never passes 1), taken apart in the shader.
    function encode(c, f) { return [Math.min(1, c[0]) + 2 * (f || 0), c[1], c[2]]; }
    function patchFinish(mat) {
        var tbl = FINISH.map(function (f) { return 'vec2(' + f[0].toFixed(3) + ',' + f[1].toFixed(3) + ')'; });
        mat.onBeforeCompile = function (s) {
            s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vSlFin;')
                .replace('#include <color_vertex>', '#include <color_vertex>\nvSlFin = 0.0;\n#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )\n\tvSlFin = floor( vColor.r * 0.5 + 1e-4 ); vColor.r -= 2.0 * vSlFin;\n#endif')
                // structure lies against the skin's inside: drawn a hair further along the same line of sight, so neither shows through the other
                .replace('#include <project_vertex>', '#include <project_vertex>\nif ( vSlFin > 5.5 && vSlFin < 6.5 ) gl_Position = projectionMatrix * vec4( mvPosition.xyz * 1.0004, 1.0 );');
            s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSlFin;\nvec2 slFinish( float k ) {\n' + tbl.map(function (t, i) { return '\tif ( k < ' + (i + 0.5).toFixed(1) + ' ) return ' + t + ';'; }).join('\n') + '\n\treturn vec2( 0.1, 0.6 );\n}')
                .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n{ vec2 slF = slFinish( vSlFin ); metalnessFactor = slF.x; roughnessFactor = slF.y; }');
        };
        mat.customProgramCacheKey = function () { return 'sl-finish-2'; };
        return mat;
    }
    // see-through: clear face on, denser where the surface turns away, so the shape reads without hiding what is behind it
    function patchGlass(mat, face, edge) {
        mat.onBeforeCompile = function (s) {
            s.vertexShader = s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n#if defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )\n\tvColor.r -= 2.0 * floor( vColor.r * 0.5 + 1e-4 );\n#endif');
            s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '{ float slN = 1.0 - abs( dot( normalize( vViewPosition ), normal ) ); diffuseColor.a = mix( ' + face.toFixed(3) + ', ' + edge.toFixed(3) + ', slN * slN * slN ); }\n#include <opaque_fragment>');
        };
        mat.customProgramCacheKey = function () { return 'sl-glass-' + face + '-' + edge; };
        return mat;
    }

    // ------------------------------------------------------------------ the shading pass (WebGL2)
    var QUAD_V = 'varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }';
    var DEPTH = 'uniform highp sampler2D tDepth; uniform float uNear, uFar; uniform vec2 uTan;\n' +
        '// distance along the view from the depth the scene wrote (0: nothing there)\n' +
        'float zAt( vec2 p ) { float d = texture2D( tDepth, p ).r;\n#ifdef SL_REV\n\treturn d <= 0.0 ? 0.0 : uNear * uFar / ( uNear + d * ( uFar - uNear ) );\n#else\n\treturn d >= 1.0 ? 0.0 : exp2( d * log2( uFar + 1.0 ) ) - 1.0;\n#endif\n}\n' +
        'vec3 posAt( vec2 p, float z ) { return vec3( ( p * 2.0 - 1.0 ) * uTan * z, z ); }\n';
    var AO_F = 'varying vec2 vUv; uniform vec2 uPx; uniform float uR, uMaxPx;\n' + DEPTH +
        'void main() {\n float z = zAt( vUv ); if ( z <= 0.0 ) { gl_FragColor = vec4( 1.0 ); return; }\n vec3 P = posAt( vUv, z );\n' +
        ' vec2 ex = vec2( uPx.x, 0.0 ), ey = vec2( 0.0, uPx.y ); float zl = zAt( vUv - ex ), zr = zAt( vUv + ex ), zd = zAt( vUv - ey ), zu = zAt( vUv + ey );\n' +
        ' vec3 dx = zr > 0.0 && ( zl <= 0.0 || abs( zr - z ) < abs( z - zl ) ) ? posAt( vUv + ex, zr ) - P : P - posAt( vUv - ex, max( zl, 1e-6 ) );\n' +
        ' vec3 dy = zu > 0.0 && ( zd <= 0.0 || abs( zu - z ) < abs( z - zd ) ) ? posAt( vUv + ey, zu ) - P : P - posAt( vUv - ey, max( zd, 1e-6 ) );\n' +
        ' vec3 N = normalize( cross( dy, dx ) ); if ( N.z > 0.0 ) N = -N;\n' +
        ' float rs = clamp( uR / ( z * uTan.y ) * 0.5, 2.0 * uPx.y, uMaxPx * uPx.y ), R = rs * 2.0 * z * uTan.y;\n' +
        ' float a = 6.2831853 * fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ), occ = 0.0;\n' +
        ' for ( int i = 0; i < 14; i ++ ) { float t = ( float( i ) + 0.5 ) / 14.0, g = a + float( i ) * 2.3999632; vec2 q = vUv + vec2( cos( g ), sin( g ) ) * vec2( uPx.x / uPx.y, 1.0 ) * rs * t;\n' +
        '  float zq = zAt( q ); if ( zq <= 0.0 ) continue; vec3 V = posAt( q, zq ) - P; float L = length( V ) + 1e-6; occ += max( 0.0, dot( V / L, N ) - 0.10 ) * smoothstep( 1.0, 0.25, L / ( R * 1.6 ) ); }\n' +
        ' gl_FragColor = vec4( vec3( clamp( 1.0 - occ / 14.0 * 2.3, 0.0, 1.0 ) ), 1.0 );\n}';
    var BLUR_F = 'varying vec2 vUv; uniform sampler2D tAo; uniform vec2 uPx;\n' + DEPTH +
        'void main() { float z = zAt( vUv ), s = 0.0, w = 0.0; for ( int j = -2; j <= 2; j ++ ) for ( int i = -2; i <= 2; i ++ ) { vec2 q = vUv + vec2( float( i ), float( j ) ) * uPx; float k = exp( -abs( zAt( q ) - z ) / ( z * 0.01 + 1e-6 ) ); s += texture2D( tAo, q ).r * k; w += k; } gl_FragColor = vec4( vec3( s / max( w, 1e-4 ) ), 1.0 ); }';
    var MIX_F = 'varying vec2 vUv; uniform sampler2D tScene, tAo; uniform vec2 uPx; uniform float uAo, uEdge;\n' + DEPTH +
        '// a crease or an outline: where the distance stops changing evenly (1 / distance is straight across a flat face; a face seen edge-on needs a bigger change)\n' +
        'float bend( vec2 d ) { float a = zAt( vUv - d ), b = zAt( vUv + d ), c = zAt( vUv ); float ia = a > 0.0 ? 1.0 / a : 0.0, ib = b > 0.0 ? 1.0 / b : 0.0, ic = c > 0.0 ? 1.0 / c : 0.0, m = max( ic, max( ia, ib ) ); return m > 0.0 ? max( 0.0, abs( ia + ib - 2.0 * ic ) - 0.2 * abs( ia - ib ) ) / m : 0.0; }\n' +
        'void main() {\n vec4 c = texture2D( tScene, vUv ); vec3 rgb = c.a > 0.0 ? c.rgb / c.a : c.rgb;\n' +
        ' float ao = mix( 1.0, texture2D( tAo, vUv ).r, uAo ); rgb *= ao;\n' +
        ' if ( uEdge > 0.0 ) { float k = uPx.y * uTan.y * 2.0, e = max( bend( vec2( uPx.x, 0.0 ) ), bend( vec2( 0.0, uPx.y ) ) ); e = smoothstep( 0.55 * k, 3.0 * k, e ); rgb = mix( rgb, rgb * 0.22, e * uEdge ); }\n' +
        ' gl_FragColor = vec4( rgb, 1.0 );\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n gl_FragColor = vec4( gl_FragColor.rgb * c.a, c.a );\n}';

    function Look(viewer) {
        this.v = viewer; this.mode = 'outside'; this.edges = true; this.shadows = true; this.counts = { skin: 0, structure: 0, systems: 0, other: 0 };
        this.layer = {}; this._bake = 0;
        try { var s = JSON.parse(root.localStorage && root.localStorage.getItem('sl.cad.look') || '{}'); if (s.edges === false) this.edges = false; if (s.shadows === false) this.shadows = false; } catch (_) {}
    }
    var L = Look.prototype;
    L._save = function () { try { root.localStorage.setItem('sl.cad.look', JSON.stringify({ edges: this.edges, shadows: this.shadows })); } catch (_) {} };

    // ---- light: a studio (soft box above, bright horizon, dark floor), a sun that stays with the model, a weak light at the eye
    L.init = function (T, r, scene, camera) {
        this.T = T; this.r = r; var self = this;
        r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1.0;
        var env = new T.Scene(), ball = new T.Mesh(new T.SphereGeometry(10, 48, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, toneMapped: false,
            vertexShader: 'varying vec3 d; void main() { d = normalize( position ); gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
            fragmentShader: 'varying vec3 d; void main() { vec3 n = normalize( d ); float h = n.z; vec3 c = mix( vec3( 0.30, 0.31, 0.33 ), vec3( 0.86, 0.90, 0.96 ), smoothstep( -0.35, 0.10, h ) ); c = mix( c, vec3( 0.62, 0.72, 0.86 ), smoothstep( 0.15, 1.0, h ) );' +
                ' float b1 = smoothstep( 0.80, 0.93, dot( n, normalize( vec3( -0.45, -0.55, 0.75 ) ) ) ), b2 = smoothstep( 0.90, 0.97, dot( n, normalize( vec3( 0.75, 0.45, 0.45 ) ) ) ), b3 = smoothstep( 0.05, 0.0, abs( h - 0.30 ) ) * smoothstep( -0.2, 0.9, n.y ); c += vec3( 3.4, 3.2, 3.0 ) * b1 + vec3( 1.5, 1.6, 1.8 ) * b2 + 0.5 * b3; gl_FragColor = vec4( c, 1.0 ); }' }));
        env.add(ball);
        try { var pm = new T.PMREMGenerator(r); this.env = pm.fromScene(env, 0.02, 0.1, 100); scene.environment = this.env.texture; scene.environmentIntensity = 0.62; pm.dispose(); } catch (e) { this.env = null; }
        ball.geometry.dispose(); ball.material.dispose();
        if (!this.env) { var hemi = new T.HemisphereLight(0xffffff, 0x8890a0, 1.1); hemi.layers.enableAll(); scene.add(hemi); }
        this.eye = new T.DirectionalLight(0xffffff, 0.45); this.eye.layers.enableAll(); camera.add(this.eye); this.eye.position.set(0.3, 0.6, 1); this.eye.target.position.set(0, 0, -1); camera.add(this.eye.target);
        this.sun = new T.DirectionalLight(0xfff4e6, 2.1); this.sun.layers.enableAll(); scene.add(this.sun); scene.add(this.sun.target);
        r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.shadowMap.autoUpdate = false;
        this.glass = patchGlass(new T.MeshStandardMaterial({ color: 0xb9cbe0, metalness: 0.0, roughness: 0.25, side: T.DoubleSide, transparent: true, depthWrite: false }), 0.045, 0.62);
        this.gGlass = new T.Group(); this.gGlass.name = 'sl-cad-glass'; scene.add(this.gGlass);
        this._ground(scene);
        var gl = r.getContext(); this.ok = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
    };
    L.materials = function () {
        var T = this.T;
        return { material: patchFinish(new T.MeshStandardMaterial({ color: 0xffffff, side: T.DoubleSide })), ghostMaterial: patchGlass(new T.MeshStandardMaterial({ color: 0xffffff, metalness: 0.0, roughness: 0.8, side: T.DoubleSide, transparent: true, depthWrite: false }), 0.05, 0.42) };
    };
    // ---- the shadow on the ground under the model
    L._ground = function (scene) {
        var T = this.T;
        this.groundTex = new T.WebGLRenderTarget(512, 512, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
        this.ground = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.FrontSide, toneMapped: false, uniforms: { t: { value: this.groundTex.texture } },
            vertexShader: '#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec2 vUv; void main() { vUv = uv; vec4 mvPosition = modelViewMatrix * vec4( position, 1.0 ); gl_Position = projectionMatrix * mvPosition;\n#include <logdepthbuf_vertex>\n}',
            fragmentShader: '#include <common>\n#include <logdepthbuf_pars_fragment>\nvarying vec2 vUv; uniform sampler2D t; void main() {\n#include <logdepthbuf_fragment>\n float s = 0.0, w = 0.0; for ( int i = 0; i < 16; i ++ ) { float a = float( i ) * 2.3999632, r = sqrt( ( float( i ) + 0.5 ) / 16.0 ) * 0.035; s += textureLod( t, vUv + vec2( cos( a ), sin( a ) ) * r, 2.5 ).r; w += 1.0; } gl_FragColor = vec4( 0.05, 0.07, 0.11, s / w * 0.42 ); }' }));
        this.ground.visible = false; this.ground.renderOrder = -5; scene.add(this.ground);
        this.groundCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.groundMat = new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide, toneMapped: false });
    };
    // ---- a model arrives: each part's layer and finish
    L.modelShown = function (sc, partOf, materialOf) {
        var self = this, N = { skin: 0, structure: 0, systems: 0, other: 0 }; this.layer = {}; this.sc = sc; var list = sc.list, i;
        for (i = 0; i < list.length; i++) { var p = partOf(list[i].pid) || {}, l = layerOf(p); this.layer[list[i].pid] = l; N[l]++; list[i].fin = finishOf(p, materialOf ? materialOf(list[i].pid) : ''); }
        this.counts = N; this.can = modesFor(N);
        sc.repaint();
        var b = this.v._modelBox, T = this.T, c = [0, 1, 2].map(function (j) { return (b.min[j] + b.max[j]) / 2; }), d = this.v.size;
        this.sun.position.set(c[0] - 0.42 * d, c[1] - 0.50 * d, c[2] + 0.80 * d); this.sun.target.position.set(c[0], c[1], c[2]); this.sun.target.updateMatrixWorld();
        var sh = this.sun.shadow, w = d * 0.52; sh.mapSize.set(this.v.gpu && this.v.gpu.software ? 1024 : 4096, this.v.gpu && this.v.gpu.software ? 1024 : 4096); sh.camera.left = -w; sh.camera.right = w; sh.camera.top = w; sh.camera.bottom = -w; sh.camera.near = d * 0.2; sh.camera.far = d * 2; sh.camera.updateProjectionMatrix();
        sh.bias = -0.0004; sh.normalBias = d * 0.0009 * (sh.mapSize.x < 4096 ? 2.2 : 1); sh.radius = 2.5; if (sh.map) { sh.map.dispose(); sh.map = null; }
        var m = Math.max(b.max[0] - b.min[0], b.max[1] - b.min[1]) * 1.25; this.ground.scale.set(m, m, 1); this.ground.position.set(c[0], c[1], b.min[2] - d * 0.0008);
        this.groundCam.left = -m / 2; this.groundCam.right = m / 2; this.groundCam.top = m / 2; this.groundCam.bottom = -m / 2; this.groundCam.near = 0; this.groundCam.far = (b.max[2] - b.min[2]) + d * 0.1; this.groundCam.position.set(c[0], c[1], b.max[2] + d * 0.05); this.groundCam.up.set(0, 1, 0); this.groundCam.lookAt(c[0], c[1], b.min[2]); this.groundCam.updateProjectionMatrix(); this.groundCam.updateMatrixWorld();
        this.setMode(this.can[this.mode] ? this.mode : 'outside', true);
        this.shadowsLater();
    };
    L.clear = function () { this.sc = null; this.layer = {}; if (this.ground) this.ground.visible = false; this._dropGlass(); };
    L._dropGlass = function () { if (!this.gGlass) return; while (this.gGlass.children.length) { var o = this.gGlass.children.pop(); o.traverse(function (x) { if (x.geometry) x.geometry.dispose(); if (x.isInstancedMesh) x.dispose(); }); } };
    // ---- Show: outside, see-through skin, structure, systems
    L.setMode = function (mode, quiet) {
        if (!MODES[mode] || (this.can && !this.can[mode])) return false;
        this.mode = mode; var M = MODES[mode], self = this, sc = this.sc; if (!sc) return true;
        sc.setLayerHidden(function (it) { return M[self.layer[it.pid]] !== 'solid'; });
        this.refreshGlass(); this.shadowsLater();
        if (!quiet && this.v._syncButtons) this.v._syncButtons();
        this.v.dirty = true; return true;
    };
    L.isGlass = function (pid) { return MODES[this.mode][this.layer[pid]] === 'glass'; };
    L.seen = function (pid) { return MODES[this.mode][this.layer[pid]] === 'solid'; };
    // the see-through parts are drawn apart, over what is behind them; none of them while Ghost has the whole model see-through
    L.refreshGlass = function () {
        this._dropGlass(); var sc = this.sc, self = this; if (!sc || sc.ghost) return;
        var pids = sc.list.filter(function (it) { return self.isGlass(it.pid) && it.userVisible && !(self.v.sel && self.v.sel.has(it.pid)); }).map(function (it) { return it.pid; });
        if (pids.length) { var g = sc.partsMesh(pids, this.glass); g.traverse(function (x) { x.userData.sharedMat = true; x.renderOrder = 5; }); this.gGlass.add(g); }
        this.v.dirty = true;
    };
    // Something inside has to be seen (a unit picked in a list, a zone, a risk): an outside view turns to the see-through skin.
    L.reveal = function (pids) {
        if (!this.sc || !pids || !pids.length || !this.can) return false; var self = this, in_ = pids.some(function (p) { return self.layer[p] && self.layer[p] !== 'skin'; }), off = pids.some(function (p) { return self.layer[p] && !self.seen(p) && !self.isGlass(p); });
        if ((this.mode === 'outside' && in_) || off) { if (this.can.glass) { this.setMode('glass'); return true; } if (off) { this.setMode('outside'); return true; } }
        return false;
    };
    L.clip = function (planes) { if (this.glass) { this.glass.clippingPlanes = planes; this.glass.needsUpdate = true; } this.shadowsLater(); };
    // ---- shadows: worked out once for what is shown, not per frame; every shown part casts, wherever the camera looks
    L.shadowsLater = function () { this._bake = this.v && performance.now() + 120; if (this.v) this.v.dirty = true; };
    L._shadowsNow = function (cam) {
        this._bake = 0; var sc = this.sc, r = this.r, on = this.shadows && sc && !sc.ghost && sc.list.length <= 40000; this._shadowOn = on;
        this.sun.castShadow = !!on; this.ground.visible = !!on && !(this.v._clipPlanes && this.v._clipPlanes.length);
        if (!on) return;
        var self = this, v = this.v, was = r.getRenderTarget(), vis = sc.chunks.map(function (c) { var o = c.mesh.visible; c.mesh.visible = !c.hidden; return o; }), fc = sc.chunks.map(function (c) { var o = c.mesh.frustumCulled; c.mesh.frustumCulled = false; return o; });
        sc.all(function () {
            sc.eachMesh(function (m) { m.castShadow = true; m.receiveShadow = true; });
            r.shadowMap.needsUpdate = true;
            // the ground picture: the model from above in white; the same call works out the sun's map
            var hide = v.scene.children.filter(function (o) { return o.visible && o !== v.gModel && o !== self.sun && o !== self.sun.target; }); hide.forEach(function (o) { o.visible = false; });
            var bg = v.scene.overrideMaterial; v.scene.overrideMaterial = self.groundMat; self.groundCam.layers.set(0);
            var tone = r.toneMapping, a = r.getClearAlpha(), c = new self.T.Color(); r.getClearColor(c); r.setClearColor(0x000000, 1); r.setRenderTarget(self.groundTex); r.clear(true, true, true); r.render(v.scene, self.groundCam); r.setClearColor(c, a);
            v.scene.overrideMaterial = bg; hide.forEach(function (o) { o.visible = true; }); r.toneMapping = tone;
        }, cam);
        sc.chunks.forEach(function (c, i) { c.mesh.visible = vis[i]; c.mesh.frustumCulled = fc[i]; });
        r.setRenderTarget(was);
    };
    // ---- the shading pass
    L._targets = function (w, h) {
        var T = this.T; if (this.rt && this.rt.width === w && this.rt.height === h) return; this._freeTargets();
        var rev = this.v.depthMode === 'reversed', dt = new T.DepthTexture(w, h, rev ? T.FloatType : T.UnsignedInt248Type); dt.format = T.DepthStencilFormat;
        this.rt = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: 4, stencilBuffer: true, depthBuffer: true, depthTexture: dt, minFilter: T.NearestFilter, magFilter: T.NearestFilter });
        var hw = Math.max(1, Math.round(w / 2)), hh = Math.max(1, Math.round(h / 2)), o = { depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter }; this.ao1 = new T.WebGLRenderTarget(hw, hh, o); this.ao2 = new T.WebGLRenderTarget(hw, hh, o);
        if (!this.quad) {
            var df = rev ? { SL_REV: 1 } : {}, U = this.U = { tDepth: { value: null }, uNear: { value: 1 }, uFar: { value: 1 }, uTan: { value: new T.Vector2() } }, mk = function (f, u) { return new T.ShaderMaterial({ vertexShader: QUAD_V, fragmentShader: f, defines: Object.assign({}, df), uniforms: Object.assign({}, U, u), depthTest: false, depthWrite: false, blending: T.NoBlending }); };
            this.mAo = mk(AO_F, { uPx: { value: new T.Vector2() }, uR: { value: 1 }, uMaxPx: { value: 48 } }); this.mBlur = mk(BLUR_F, { tAo: { value: null }, uPx: { value: new T.Vector2() } }); this.mMix = mk(MIX_F, { tScene: { value: null }, tAo: { value: null }, uPx: { value: new T.Vector2() }, uAo: { value: 1 }, uEdge: { value: 1 } });
            this.quad = new T.Mesh(new T.PlaneGeometry(2, 2), this.mAo); this.quad.frustumCulled = false; this.qs = new T.Scene(); this.qs.add(this.quad); this.qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        }
        this.mAo.uniforms.uPx.value.set(1 / hw, 1 / hh); this.mBlur.uniforms.uPx.value.set(1 / hw, 1 / hh); this.mMix.uniforms.uPx.value.set(1 / w, 1 / h);
    };
    L._freeTargets = function () { if (this.rt) { if (this.rt.depthTexture) this.rt.depthTexture.dispose(); this.rt.dispose(); this.ao1.dispose(); this.ao2.dispose(); this.rt = null; } };
    // Before the model is drawn: shadows when what is shown changed, then the target to draw into (null: straight to the screen).
    L.begin = function (now, cam) {
        if (!this.T) return null;
        if (this._bake && now >= this._bake) this._shadowsNow(cam); else if (this._bake) this.v.dirty = true;
        var soft = this.v.gpu && this.v.gpu.software, moving = this.v._interacting && now - this.v._interacting < 200;
        if (!this.ok || !this.sc || this.off || (soft && moving)) { if (moving) this._settle = true; return null; }
        var s = this.r.getDrawingBufferSize(new this.T.Vector2()); this._targets(Math.max(1, s.x), Math.max(1, s.y)); return this.rt;
    };
    L.end = function (cam) {
        var r = this.r, U = this.U; U.tDepth.value = this.rt.depthTexture; U.uNear.value = cam.near; U.uFar.value = cam.far; U.uTan.value.set(Math.tan(cam.fov * Math.PI / 360) * cam.aspect, Math.tan(cam.fov * Math.PI / 360));
        var self = this, pass = function (m, t) { self.quad.material = m; r.setRenderTarget(t); r.render(self.qs, self.qc); }, su = r.shadowMap.needsUpdate; 
        this.mAo.uniforms.uR.value = this.v.size * 0.014;
        if (this.shadows) { pass(this.mAo, this.ao1); this.mBlur.uniforms.tAo.value = this.ao1.texture; pass(this.mBlur, this.ao2); }
        this.mMix.uniforms.tScene.value = this.rt.texture; this.mMix.uniforms.tAo.value = this.ao2.texture; this.mMix.uniforms.uAo.value = this.shadows ? 0.9 : 0; 
        // edges are for the shape, not for noise: full strength once the model is large on screen, fainter when it is small and its details crowd together
        var d = cam.position.distanceTo(this.v.target || cam.position) || 1, big = this.v.size / (2 * d * U.uTan.value.y / Math.max(1, this.rt.height));
        this.mMix.uniforms.uEdge.value = this.edges ? ((this.sc && this.sc.ghost ? 0.35 : 0.8)) * Math.max(0.3, Math.min(1, 0.3 + 0.7 * (big - 500) / 1100)) : 0;
        pass(this.mMix, null); void su;
    };
    L.setEdges = function (on) { this.edges = !!on; this._save(); this.v.dirty = true; };
    L.setShadows = function (on) { this.shadows = !!on; this._save(); this.shadowsLater(); };
    L.dispose = function () { this._freeTargets(); this._dropGlass(); [this.env, this.groundTex].forEach(function (x) { if (x) x.dispose(); }); if (this.quad) { this.quad.geometry.dispose(); [this.mAo, this.mBlur, this.mMix].forEach(function (m) { m.dispose(); }); } };

    var api = { VERSION: VERSION, Look: Look, layerOf: layerOf, finishOf: finishOf, modesFor: modesFor, MODES: MODES, LAYERS: LAYERS, FINISH: FINISH, encode: encode };
    root.SLCadLook = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
