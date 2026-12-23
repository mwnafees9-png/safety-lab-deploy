// core_modules.js — ReqHistory / AiClient / SaveFs, extracted verbatim from safety_lab.js
// (Phase 76). Classic script, shared global scope, loaded BEFORE safety_lab.js. Self-
// contained at definition; monolith globals referenced inside methods at runtime. Byte-identical.

const ReqHistory = (function(){
    // Fields whose changes we surface in the diff. Other fields (reqSource,
    // compromised, archivedAt etc.) are bookkeeping and don't go in the diff.
    const TRACKED_FIELDS = [
        'text','rat','level','type','traceId','traceIds',
        'validationMethod','validationStatus','validationEvidence',
        'verifMethod','verifStatus','verifEvidence',
        'status','deleted'
    ];

    function _actor() {
        try {
            if (typeof Review !== 'undefined' && Review && typeof Review.getReviewerName === 'function') {
                return Review.getReviewerName() || 'anonymous';
            }
        } catch(_) {}
        return 'anonymous';
    }
    function _normalize(v) {
        if (v == null) return null;
        if (Array.isArray(v)) return v.slice().map(x => x == null ? '' : String(x));
        return typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v;
    }
    function _equal(a, b) {
        if (a === b) return true;
        if (a == null && b == null) return true;
        if (a == null || b == null) return false;
        if (Array.isArray(a) && Array.isArray(b)) {
            if (a.length !== b.length) return false;
            for (let i = 0; i < a.length; i++) if (!_equal(a[i], b[i])) return false;
            return true;
        }
        if (typeof a === 'object' && typeof b === 'object') {
            try { return JSON.stringify(a) === JSON.stringify(b); } catch(_) { return false; }
        }
        return String(a) === String(b);
    }
    function diff(prev, next) {
        const out = {};
        prev = prev || {};
        next = next || {};
        TRACKED_FIELDS.forEach(f => {
            const a = _normalize(prev[f]);
            const b = _normalize(next[f]);
            if (!_equal(a, b)) out[f] = { from: a, to: b };
        });
        return out;
    }
    function record(req, action, prev, opts) {
        if (!req) return;
        if (!Array.isArray(req.history)) req.history = [];
        const entry = {
            ts: Date.now(),
            actor: (opts && opts.actor) || _actor(),
            action: action,
            note: (opts && opts.note) || ''
        };
        if (action === 'create' || action === 'auto-create') {
            // For create entries, snapshot the initial values of tracked fields.
            const snap = {};
            TRACKED_FIELDS.forEach(f => { if (req[f] != null) snap[f] = _normalize(req[f]); });
            entry.snapshot = snap;
        } else if (action === 'edit' || action === 'auto-update' || action === 'reconcile' || action === 'archive') {
            entry.changes = diff(prev, req);
            // Skip the entry entirely when nothing tracked actually changed.
            if (Object.keys(entry.changes).length === 0 && action !== 'archive') return;
        } else if (action === 'delete' || action === 'restore') {
            entry.changes = diff(prev || {}, req);
        }
        req.history.push(entry);
        // Hard cap to keep history bounded — keep the most recent 200 entries.
        if (req.history.length > 200) req.history.splice(0, req.history.length - 200);
    }
    function getHistory(req) {
        if (!req || !Array.isArray(req.history)) return [];
        return req.history.slice().reverse();   // newest first for display
    }
    // Soft-delete and restore. Stores expose mutate-in-place behavior;
    // delete here flips a flag rather than splicing the array.
    function softDelete(req) {
        if (!req || req.deleted) return false;
        const prev = JSON.parse(JSON.stringify(req));
        req.deleted = true;
        req.deletedAt = Date.now();
        record(req, 'delete', prev);
        return true;
    }
    function restore(req) {
        if (!req || !req.deleted) return false;
        const prev = JSON.parse(JSON.stringify(req));
        req.deleted = false;
        delete req.deletedAt;
        record(req, 'restore', prev);
        return true;
    }
    // Generator labels for entry display.
    const ACTION_LABELS = {
        'create':       'Created',
        'edit':         'Edited',
        'auto-create':  'Auto-generated',
        'auto-update':  'Auto-regenerated',
        'reconcile':    'Reconciled (AC↔Sys dedup)',
        'archive':      'Archived',
        'delete':       'Deleted',
        'restore':      'Restored'
    };
    const FIELD_LABELS = {
        'text':                'Statement',
        'rat':                 'Rationale',
        'level':               'Level',
        'type':                'Type',
        'traceId':             'Trace',
        'traceIds':            'Traces',
        'validationMethod':    'Validation method',
        'validationStatus':    'Validation status',
        'validationEvidence':  'Validation evidence',
        'verifMethod':         'Verification method',
        'verifStatus':         'Verification status',
        'verifEvidence':       'Verification evidence',
        'status':              'Status',
        'deleted':             'Deleted flag'
    };
    return { diff, record, getHistory, softDelete, restore, ACTION_LABELS, FIELD_LABELS, TRACKED_FIELDS };
})();
window.ReqHistory = ReqHistory;

const AiClient = (function(){
    // S8 (20 Sep 2026) — the page no longer keeps AI keys in localStorage. SecretStore decides
    // the door: on any door with a backend the key is in the server-side vault and the page
    // can only ask WHETHER one is saved; the value is used by the proxy, never here. On the
    // browser-only door (no backend, nowhere else to put it) it is in sessionStorage and the
    // page still calls the provider directly, as it must.
    function _store()          { return (typeof window !== 'undefined' && window.SecretStore) ? window.SecretStore : null; }
    function _byoViaProxy()    { const st = _store(); return !!(st && st.door() === 'vault'); }
    function getAnthropicKey() { const st = _store(); return st ? st.get('anthropic_key') : ''; }   // '' on the vault door, by design
    function getVoyageKey()    { const st = _store(); return st ? st.get('voyage_key')    : ''; }
    function _hasByo(kind)     { const st = _store(); return !!(st && st.has(kind)); }
    // Phase 53.66b — AI is available when EITHER the Pro+ hosted proxy is usable
    // (license token + Pro+ tier active) OR the user has a BYO Anthropic key saved.
    // 2 Oct 2026 — the desktop key door: the user's own Anthropic key sits in the OS keychain and
    // the desktop's main process makes the call (window.slabAi). No proxy, no server, nothing of
    // ours in the path. The shell sets the flag only when AI mode is "my own key".
    // 24 Oct 2026 (customer report, open item NS-6): a failed AI call used to throw a bare Error with only
    // the message, so the drafting turns could not tell "this server has no AI key" (a 503 from
    // the server's AI service) from a busy provider, and retried it twice with a pause each time
    // before saying so. Every failure now carries the HTTP status and the error type the backend
    // sent, and isPermanentError() is the one rule for "no retry can clear this": a missing key or
    // credentials, a refused key, no permission, no credit or quota. Callers stop at once and say
    // the backend's own words. A busy, overloaded or unreachable backend is still retried.
    const _PERMANENT_TYPES = { no_server_key: 1, authentication_error: 1, permission_error: 1, billing_error: 1 };
    const _PERMANENT_RE = /credit balance|plans & billing|purchase credits|quota|insufficient_quota|payment required|invalid[_ ]api[_ ]key|authentication|unauthorized|forbidden|permission|not entitled|account (is )?(suspended|disabled)|has no ai key|no ai key|no ai credentials|no embedding credentials|no embeddings key|sign in again/i;
    function isPermanentError(e) {
        try {
            if (!e) return false;
            if (e.stoppedByUser || e.studentTier) return true;
            if (e.permanent === true) return true;
            if (e.status === 401 || e.status === 402 || e.status === 403) return true;
            if (e.type && _PERMANENT_TYPES[e.type]) return true;
            return _PERMANENT_RE.test(String((e && e.message) || e));
        } catch (_) { return false; }
    }
    function _aiError(message, status, type) {
        const e = new Error(message);
        if (status) e.status = status;
        if (type) e.type = String(type);
        e.permanent = isPermanentError(e);
        return e;
    }
    // 22 Oct 2026 (a customer saw "fetch failed" and "Failed to fetch"): a request that never got an answer
    // says, in plain words, which address could not be reached and what fixes it. Errors that did get an
    // answer keep their own message.
    function _plainNetError(e, viaProxy) {
        const m = String((e && e.message) || e || '');
        if (!/failed to fetch|fetch failed|networkerror|network error|load failed|err_(connection|name|internet|address)/i.test(m)) return e;
        let host = 'api.anthropic.com';
        if (viaProxy) { try { host = new URL(String(AI_PROXY_BASE_URL)).host || 'your AI service'; } catch (_) { host = 'your AI service'; } }
        return new Error(viaProxy
            ? 'Safety Lab cannot reach the AI service at ' + host + '. Check that this computer can reach that server and that the server is running.'
            : 'This computer cannot reach api.anthropic.com. Ask IT to allow outbound HTTPS (port 443) to api.anthropic.com.');
    }
    function _desktopKeyDoor()  { try { return !!(typeof window !== 'undefined' && window.__SLAB_AI_DESKTOP_KEY__ && window.slabAi && typeof window.slabAi.messages === 'function'); } catch (_) { return false; } }
    function isProxyMode()     { return !_desktopKeyDoor() && !!(typeof isProPlusLicensed === 'function' && isProPlusLicensed() && getLicenseToken()); }
    // 1 Nov 2026 (Waqas): the free student tier has no AI at all, not even with a key the student pastes in
    function _studentNoAI() { try { return typeof isAcademicAccount === 'function' && isAcademicAccount(); } catch (_) { return false; } }
    const STUDENT_NO_AI = 'AI is not part of the free student tier: every analysis here is yours to build.';
    function isConfigured()    { if (_studentNoAI()) return false; return isProxyMode() || _hasByo('anthropic_key'); }
    function hasMemory()       { return isProxyMode() || _hasByo('voyage_key'); }

    // Token allowance tracker — measured in Sonnet-equivalent tokens / calendar month.
    function _currentMonth() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
    // Monthly allowance for the active license tier. Enterprise / owner licenses are
    // UNCAPPED (the proxy mirrors this on the license_tokens row); Pro+ keeps the
    // standard Sonnet-equivalent budget. Returns Infinity for the uncapped case.
    function _monthlyAllowance() {
        // AI usage is UNCAPPED by default — calls are never blocked on a monthly token
        // allowance. Usage is still tracked (below) for the usage/cost summary. A per-customer
        // ceiling, when a customer requests one, is applied via the optional session cost cap ($).
        // NOTE: the hosted proxy enforces its own allowance on the license_tokens row — to fully
        // uncap, that server-side allowance must also be set uncapped.
        return Infinity;
    }
    function _tokenUsage() {
        const allowance = _monthlyAllowance();
        if (!projectConfig) return { month: _currentMonth(), used: 0, allowance: allowance };
        if (!projectConfig.aiTokenUsage || projectConfig.aiTokenUsage.month !== _currentMonth()) {
            projectConfig.aiTokenUsage = { month: _currentMonth(), used: 0, allowance: allowance };
        }
        // Re-sync allowance to the current tier every read — tier can change after sign-in,
        // and Infinity must not be left frozen as a stale 2,000,000 from a prior session
        // (it also serializes to null in saved projects, so it's recomputed here on load).
        projectConfig.aiTokenUsage.allowance = allowance;
        return projectConfig.aiTokenUsage;
    }
    function getTokenUsage() { return _tokenUsage(); }
    function _consumeTokens(model, tokensIn, tokensOut, cacheWrite, cacheRead) {
        if (!isProxyMode()) return;       // BYO key — user pays the provider directly; no allowance tracking
        const weight = MODEL_TOKEN_WEIGHTS[model] || 1.0;
        const weighted = _billableTokens({ input_tokens: tokensIn, output_tokens: tokensOut,
                                           cache_creation_input_tokens: cacheWrite, cache_read_input_tokens: cacheRead }) * weight;
        const u = _tokenUsage();
        u.used = (u.used || 0) + weighted;
    }
    function _allowanceRemaining() {
        const u = _tokenUsage();
        if (!isFinite(u.allowance)) return Infinity;   // enterprise / owner — uncapped
        return Math.max(0, (u.allowance || 0) - (u.used || 0));
    }

    function _settings(){
        const cfg = (projectConfig && projectConfig.aiSettings) || {};
        return {
            anthropicModel: cfg.anthropicModel || ((typeof window !== 'undefined' && window.SLAiRequest) ? window.SLAiRequest.defaultModel('reason') : 'claude-opus-4-8'),
            voyageModel:    cfg.voyageModel    || 'voyage-3-large',
            maxTokens:      cfg.maxTokens      || 4096,
            costCap:        (cfg.costCap != null ? cfg.costCap : 0),   // 0 = no cap (default); set per-customer to enforce
            topK:           cfg.topK           || 5
        };
    }

    // 12 Sep 2026 — prompt caching. Anthropic bills a cached prefix at these multiples of
    // the plain input price: a cache WRITE (first sight of the prefix, 5-minute life) at
    // 1.25x, a cache READ (every repeat within the window) at 0.10x. Kept in one place so the
    // session cost, the Pro+ allowance and the proxy's meter all price the same way.
    const CACHE_WRITE_MULT = 1.25;
    const CACHE_READ_MULT  = 0.10;
    // Sonnet-equivalent tokens for one call, cache-aware: what the allowance and the
    // proxy count. usage = { input_tokens, output_tokens, cache_creation_input_tokens?,
    // cache_read_input_tokens? }. Missing cache fields (pre-caching responses, Azure
    // translations) count as zero, so old response shapes bill exactly as before.
    function _billableTokens(usage){
        const u = usage || {};
        return (u.input_tokens || 0) + (u.output_tokens || 0)
             + (u.cache_creation_input_tokens || 0) * CACHE_WRITE_MULT
             + (u.cache_read_input_tokens || 0) * CACHE_READ_MULT;
    }
    function _addCost(model, tokensIn, tokensOut, cacheWrite, cacheRead){
        const price = AI_PRICES_USD_PER_MTOK[model];
        if (!price) return 0;
        const cost = (tokensIn / 1e6) * price.input + (tokensOut / 1e6) * price.output
                   + ((cacheWrite || 0) / 1e6) * price.input * CACHE_WRITE_MULT
                   + ((cacheRead  || 0) / 1e6) * price.input * CACHE_READ_MULT;
        try {
            const cur = parseFloat(localStorage.getItem(AI_LS_COST) || '0');
            localStorage.setItem(AI_LS_COST, String(cur + cost));
        } catch(_) {}
        return cost;
    }

    function getSessionCost(){
        try { return parseFloat(localStorage.getItem(AI_LS_COST) || '0'); } catch(_) { return 0; }
    }
    function resetSessionCost(){
        try { localStorage.setItem(AI_LS_COST, '0'); } catch(_) {}
    }

    // Call Anthropic Messages API. opts = { system, messages, maxTokens?, model? }.
    // messages: [{role: 'user'|'assistant', content: string | [{type:'image', source:{...}}, {type:'text', text:'...'}]}].
    // Phase 53.66b — when the user has a Pro+ license, requests go through the
    // Safety Lab Aero proxy (which holds the real Anthropic / Azure keys). When the user
    // pasted a BYO key in Advanced settings, requests go direct to Anthropic. ITAR-
    // controlled projects always go via the proxy (which routes to Azure OpenAI in a
    // US-only private deployment); BYO mode is blocked for ITAR projects to avoid
    // accidentally sending controlled diagrams to public Anthropic.
    // Phase 66 — parse an Anthropic SSE stream into the SAME shape messages() used to
    // return when buffering (content[]/model/stop_reason/usage), so every caller that
    // reads r.content[0].text keeps working unchanged. Streaming is what lets long
    // Opus generations through the proxy without tripping Cloudflare's 524 timeout.
    async function _readAnthropicStream(response){
        const reader = response.body.getReader();
        const dec = new TextDecoder();
        let buf = '', text = '', model = '', stopReason = null, streamErr = null;
        // 12 Sep 2026 — the two prompt-cache counters ride message_start next to input_tokens
        // (which, once caching is on, counts only the tokens AFTER the last cached prefix).
        const usage = { input_tokens: 0, output_tokens: 0, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 };
        const handle = function(raw){
            const line = raw.split('\n').find(function(l){ return l.indexOf('data:') === 0; });
            if (!line) return;
            const ds = line.slice(5).trim();
            if (!ds || ds === '[DONE]') return;
            let p; try { p = JSON.parse(ds); } catch(_) { return; }
            if (p.type === 'message_start' && p.message) {
                model = p.message.model || model;
                if (p.message.usage) {
                    usage.input_tokens  = p.message.usage.input_tokens  || usage.input_tokens;
                    usage.output_tokens = p.message.usage.output_tokens || usage.output_tokens;
                    usage.cache_creation_input_tokens = p.message.usage.cache_creation_input_tokens || usage.cache_creation_input_tokens;
                    usage.cache_read_input_tokens     = p.message.usage.cache_read_input_tokens     || usage.cache_read_input_tokens;
                }
            } else if (p.type === 'content_block_delta' && p.delta && p.delta.type === 'text_delta') {
                text += p.delta.text || '';
            } else if (p.type === 'message_delta') {
                if (p.delta && p.delta.stop_reason) stopReason = p.delta.stop_reason;
                if (p.usage && p.usage.output_tokens != null) usage.output_tokens = p.usage.output_tokens;
            } else if (p.type === 'error') {
                streamErr = (p.error && p.error.message) || 'stream error';
            }
        };
        for (;;) {
            const r = await reader.read();
            if (r.done) break;
            buf += dec.decode(r.value, { stream: true });
            let idx;
            while ((idx = buf.indexOf('\n\n')) !== -1) {
                handle(buf.slice(0, idx));
                buf = buf.slice(idx + 2);
            }
        }
        if (buf.trim()) handle(buf);
        if (streamErr) throw new Error(streamErr);
        return { id: 'stream', type: 'message', role: 'assistant', model: model || null,
                 stop_reason: stopReason, content: [{ type: 'text', text: text }], usage: usage };
    }

    // Anthropic deprecates temperature/top_p/top_k model family by model family: sending them
    // returns 400 "temperature is deprecated for this model". Opus 4.7+ was the first (e.g.
    // claude-opus-4-8); Sonnet 4.6 does it too, observed live on 16 Sep 2026 during the first
    // customer-path run — every Sonnet-4.6 call sent temperature, took a 400, and was rescued by
    // the retry below, so the model never received a temperature anyway and each AI call uploaded
    // its (130 KB) payload twice. Omitting it here changes nothing the model sees; it removes a
    // guaranteed failed round-trip. Opus <=4.6 and Sonnet <=4.5 still accept one.
    //
    // CONSEQUENCE, established 5 Sep 2026 and worth stating here because it cost
    // three paid measurement runs: the DEFAULT analytical model is
    // claude-opus-4-8, so on the default configuration a requested temperature
    // is never sent. Any consistency work that leans on sampling temperature
    // must first change the model — and that is eval-gated — or it is leaning on
    // nothing. Callers can now see this per call: the audit record carries
    // temperatureAsked and temperatureApplied.
    function _modelAcceptsTemperature(model){
        // 15 Oct 2026: the generation rules live in ai_request.js (SLAiRequest); the families below are its fallback
        try { if (typeof window !== 'undefined' && window.SLAiRequest) return window.SLAiRequest.acceptsTemperature(model); } catch (_) {}
        var m = String(model || '');
        var om = m.match(/opus-(\d+)-(\d+)/i);
        if (om) { var maj = +om[1], min = +om[2]; if (maj > 4 || (maj === 4 && min >= 7)) return false; }
        var sm = m.match(/sonnet-(\d+)-(\d+)/i);
        if (sm) { var smaj = +sm[1], smin = +sm[2]; if (smaj > 4 || (smaj === 4 && smin >= 6)) return false; }
        return true;
    }
    // The family rules above are a fast path, and a fast path is all they can ever be: they only
    // recognise ids carrying an "opus-N-N" or "sonnet-N-N" token. On 16 Sep 2026 the customer-path
    // run drafted an FHA on the HL-1 demo project, whose configured model is claude-fable-5 — no
    // family token at all — so the predicate said yes, the request took a 400, and the self-heal
    // retry below rescued it by re-uploading the whole 130 KB payload. Correct output, doubled
    // upload, on every single call. Widening the family list only moves the goalposts to the next
    // id nobody predicted, so the retry LEARNS instead: the first 400 records the model id here,
    // and no later call on this install sends the parameter to it. Cost of an unknown deprecating
    // model drops from one wasted round-trip per call to one, ever.
    var _TEMP_DENY_KEY = 'safetyLab.ai.temperatureDeprecated';
    var _tempDenyMem = null;
    function _tempDenySet(){
        if (_tempDenyMem) return _tempDenyMem;
        _tempDenyMem = {};
        try {
            var raw = localStorage.getItem(_TEMP_DENY_KEY);
            if (raw) { var a = JSON.parse(raw); if (Array.isArray(a)) a.forEach(function (k) { _tempDenyMem[String(k)] = true; }); }
        } catch (_) {}   // private mode, blocked storage, corrupt value: an empty set is correct
        return _tempDenyMem;
    }
    function _tempDenied(model){ try { return !!_tempDenySet()[String(model || '')]; } catch (_) { return false; } }
    function _denyTemperature(model){
        try {
            var k = String(model || ''); if (!k) return;
            var set = _tempDenySet(); if (set[k]) return;
            set[k] = true;
            try { localStorage.setItem(_TEMP_DENY_KEY, JSON.stringify(Object.keys(set))); } catch (_) {}
        } catch (_) {}
    }
    // 6 Sep 2026 — THE controlled-data fence for every AI request that leaves the
    // browser. This function is the one place chat, drafts, batch, report prose, the
    // connection test and embeddings all pass through, so the rule lives here and
    // nowhere else. Waqas's rule: customer data never touches Safety Lab's cloud, at
    // any point — and that includes transiting the proxy on its way to Azure Gov.
    // So a project marked export-controlled, or any uploaded document marked
    // controlled, refuses outright. The only backends that may process controlled
    // data are the customer's own: Claude via their GovCloud, their Azure Government,
    // or an on-prem model — none of which come through here (Provider routes
    // 'local' straight to the endpoint). Fails CLOSED when the project
    // configuration cannot be read. Returns a reason string, or null when clear.
    //
    // 3 Oct 2026 — the customer-hosted build. Waqas: ITAR projects work fully on the customer's
    // own system and stay locked out on ours. The fence is now two questions kept apart:
    //   controlledReason(opts) — is anything about this request controlled? (the project flag,
    //                            a controlled document on file; on the customer's own server also
    //                            the caller's own marks, opts.controlled / opts.natl)
    //   _ownServerRoute()      — will this request go ONLY to the customer's own AI endpoint?
    //                            True only on a customer's own server (SLConfig.ownServer, which
    //                            slab_config sets only after proving nothing points at us), and
    //                            only on the two paths that use this install's AI endpoint (the
    //                            licensed path, or a saved key the endpoint uses). The desktop
    //                            own-key door and the browser's direct path go to public
    //                            Anthropic and are NEVER an own-server route.
    // On our cloud nothing changes: controlled data refuses exactly as before, and the caller's
    // marks are ignored there (they never decided anything on our cloud). On the customer's own
    // server it goes to their endpoint with the ITAR flag set (_itarFlag), and their endpoint
    // sends it only to their government model or refuses (itar_unconfigured). Non-US regimes
    // (opts.natl) stay on the local backend only, own server included. An unreadable project
    // configuration refuses everywhere.
    function controlledRefusal(opts){
        const reason = controlledReason(opts);
        if (!reason) return null;
        if (reason === 'the project configuration could not be read') return reason;   // fail CLOSED
        if (_ownServerInstall() && opts && opts.natl) return reason + ' under a non-US regime, which runs on the local backend only';
        return _ownServerRoute() ? null : reason;
    }
    function controlledReason(opts){
        try {
            let reason = null;
            const SC = (typeof window !== 'undefined') ? window.SLControlled : null;
            if (SC && typeof SC.controlledReason === 'function') {
                reason = SC.controlledReason(null);
            } else if (SC && typeof SC.blocksCloud === 'function') {
                reason = SC.blocksCloud(null);
            } else if (typeof projectConfig !== 'undefined' && projectConfig) {
                reason = projectConfig.isITARControlled ? 'this project is marked export-controlled' : null;
            } else {
                reason = 'the project configuration could not be read';
            }
            if (!reason) {
                const api = (typeof window !== 'undefined') ? window.SafetyLabSourceDocs : null;
                const list = (api && typeof api.list === 'function') ? (api.list() || []) : [];
                const ctrl = list.filter(function(d){ return d && d.controlled; });
                if (ctrl.length) reason = 'a controlled document is on file (' + ctrl.map(function(d){ return d.name || 'document'; }).join(', ') + ')';
            }
            if (!reason && opts && (opts.controlled || opts.natl) && _ownServerInstall()) reason = 'this request carries controlled content';
            return reason;
        } catch (_) { return 'the project configuration could not be read'; }
    }
    function _ownServerInstall(){
        try { const C = (typeof window !== 'undefined') ? window.SLConfig : null; return !!(C && C.ownServer === true && !C.fatal); }
        catch (_) { return false; }
    }
    function _ownServerRoute(){
        try {
            if (!_ownServerInstall()) return false;
            if (_desktopKeyDoor()) return false;            // own key: straight to public Anthropic
            if (!AI_PROXY_BASE_URL) return false;           // no endpoint of theirs to go to
            return !!(isProxyMode() || _byoViaProxy());     // the two paths that use this install's endpoint
        } catch (_) { return false; }
    }
    // The ITAR flag on the wire. Our cloud: the project flag, exactly as before (a controlled
    // request never gets this far there). The customer's own server: set whenever anything
    // about the request is controlled, so their endpoint keeps it on their government model.
    function _itarFlag(opts){
        try {
            const flag = !!(projectConfig && projectConfig.isITARControlled);
            if (!_ownServerInstall()) return flag;
            return flag || !!controlledReason(opts) || !!(opts && (opts.controlled || opts.natl));
        } catch (_) { return true; }
    }
    function controlledRefusalMessage(reason){
        return 'AI is off because ' + reason + '. Controlled data can only run on your own Claude (GovCloud), Azure Government, or on-prem backend — choose one under AI Settings.';
    }
    // 6 Sep 2026 — no AI endpoint at all (browser-only install, or AI switched off): refuse
    // here, at the one choke point, in plain words. Never fall back to a Safety Lab address.
    function unconfiguredRefusal(){
        try { return (AI_PROXY_BASE_URL || _desktopKeyDoor()) ? null : 'AI is not set up on this install. Choose an AI backend under Settings (your own Claude, Azure, or on-prem endpoint).'; }
        catch (_) { return 'AI is not set up on this install.'; }
    }
    // 12 Sep 2026 — PROMPT CACHING, packaging only. The system prompt arrives here as the
    // one string the caller assembled (every lane, the chat, and the customer's own
    // OpenAI-style endpoint all speak strings; that contract does not change). What
    // changes is the WIRE SHAPE for Anthropic: opts.cacheBreaks is an ascending list of
    // character offsets into that string, each one the end of a prefix that repeats from
    // call to call (the skill body; the uploaded source document). The string is cut at
    // those offsets into text blocks, and every block except the last carries a cache
    // marker, so Anthropic stores the prefix once (5-minute life, refreshed on every hit)
    // and bills repeats at a tenth of the input price. The text is not touched: the
    // blocks joined back together ARE the original string, byte for byte — this is not a
    // prompt change and needs no eval (rule 29). A break that is not a clean cut (out of
    // range, out of order, not on a paragraph seam) is dropped rather than guessed at;
    // with no usable break the string goes as it always did.
    const CACHE_MAX_MARKERS = 4;   // Anthropic's limit per request; the user turn carries none
    function systemBlocks(system, cacheBreaks){
        if (typeof system !== 'string' || !system) return system;
        if (!Array.isArray(cacheBreaks) || !cacheBreaks.length) return system;
        const len = system.length;
        const cuts = [];
        for (let i = 0; i < cacheBreaks.length; i++) {
            const o = cacheBreaks[i];
            if (typeof o !== 'number' || !isFinite(o) || o !== Math.floor(o)) continue;
            if (o <= 0 || o >= len) continue;                          // nothing before, or nothing after
            if (cuts.length && o <= cuts[cuts.length - 1]) continue;   // ascending only
            // Cut only on a paragraph seam, with the seam kept in the EARLIER block, so the
            // model sees paragraph then paragraph exactly as the string had them.
            if (system.slice(o - 2, o) !== '\n\n') continue;
            cuts.push(o);
            if (cuts.length === CACHE_MAX_MARKERS) break;
        }
        if (!cuts.length) return system;
        const blocks = [];
        let from = 0;
        cuts.forEach(function(o){ blocks.push({ type: 'text', text: system.slice(from, o), cache_control: { type: 'ephemeral' } }); from = o; });
        blocks.push({ type: 'text', text: system.slice(from) });
        return blocks;
    }
    // 31 Oct 2026 (Waqas: "we need to give user an interface to be able to stop an AI run too"). stop() calls off every
    // request still waiting for an answer: the fetch is aborted, so the backend stops working on it and nothing more is
    // billed, and the caller gets one error marked stoppedByUser (a permanent one: never retried). Until everything
    // that was running has wound down (no request in flight and the "AI working" indicator gone), a new request from
    // the same run is refused the same way, so a batch's remaining turns, retries and follow-up passes never go out.
    // The next run starts clean.
    const _halt = { on: false, ctrls: new Set(), stopped: 0 };
    function _stoppedError() { const e = new Error('Stopped by you.'); e.stoppedByUser = true; e.permanent = true; return e; }
    function _busyCount() { try { return (typeof _aiBusy !== 'undefined' && _aiBusy) ? (_aiBusy.n || 0) : 0; } catch (_) { return 0; } }
    function _idleCheck() {
        if (_halt.on && _halt.ctrls.size === 0 && _busyCount() === 0) { _halt.on = false; try { window.dispatchEvent(new CustomEvent('slab-ai-idle', { detail: { afterStop: true } })); } catch (_) {} }
    }
    function stop() {
        const n = _halt.ctrls.size;
        _halt.on = true; _halt.stopped++;
        _halt.ctrls.forEach(function (c) { try { c.abort(); } catch (_) {} });
        try { window.dispatchEvent(new CustomEvent('slab-ai-stopping', { detail: { requests: n } })); } catch (_) {}
        if (typeof setTimeout === 'function') setTimeout(_idleCheck, 0); else _idleCheck();
        return n;
    }
    function stopping() { return _halt.on; }
    function inFlight() { return _halt.ctrls.size; }
    async function messages(opts){
        // 31 Oct 2026: Stop (see stop() above). A stopped run sends nothing more; this request's fetch is tied to Stop.
        if (_halt.on) throw _stoppedError();
        if (_studentNoAI()) { const se = new Error(STUDENT_NO_AI); se.permanent = true; se.studentTier = true; throw se; }
        const _ac = (typeof AbortController === 'function') ? new AbortController() : null;
        if (_ac) _halt.ctrls.add(_ac);
        const _sig = _ac ? _ac.signal : undefined;
        const _abortedP = new Promise(function (_, rej) { if (_ac) _ac.signal.addEventListener('abort', function () { rej(_stoppedError()); }); });
        _abortedP.catch(function () {});
        try {
        const s = _settings();
        const _cap = Number(s.costCap) || 0;   // 0 = uncapped (default); a per-customer cap is honored when set
        if (_cap > 0 && getSessionCost() >= _cap) throw new Error('Session cost cap ($' + _cap + ') reached. Raise or clear the cap in AI Settings, or reset the session.');
        let model = opts.model || s.anthropicModel;
        // 23 Sep 2026 (G10) — the per-project off switch also guards direct callers (reports,
        // the settings connection test) that do not go through Provider.complete.
        try { if (projectConfig && projectConfig.aiSettings && projectConfig.aiSettings.projectAiOff === true) throw new Error('AI is switched off for this project (AI Settings). Nothing was sent.'); } catch (e) { if (/switched off/.test(e.message)) throw e; }
        const _refused = controlledRefusal(opts);
        if (_refused) throw new Error(controlledRefusalMessage(_refused));
        const _unset = unconfiguredRefusal();
        if (_unset) throw new Error(_unset);
        const itar = _itarFlag(opts);
        const proxy = isProxyMode();
        if (proxy && _allowanceRemaining() <= 0) {
            const u = _tokenUsage();
            throw new Error('Pro+ monthly token allowance exhausted (' + u.allowance.toLocaleString() + ' tokens, Sonnet-equivalent). Resets on the 1st of next month. Add a top-up at Settings → Billing, or fall back to BYO key.');
        }
        const body = {
            model: model,
            max_tokens: opts.maxTokens || s.maxTokens,
            messages: opts.messages || [],
            stream: true    // Phase 66 — stream SSE so long generations don't 524 at the proxy edge
        };
        // Sampling temperature — Provider sets this per feature (tiered: 0.0 eval/validators,
        // 0.2 analytical drafting, 0.3 ANEM chat). Default low for repeatability if unset.
        // Omitted entirely for models that deprecated it (Opus 4.7+) — see _modelAcceptsTemperature.
        // 5 Sep 2026 — this used to drop a caller's temperature SILENTLY. On
        // 5 Sep every analytical lane was switched to temperature 0 to make the
        // FHA repeatable, three identical-input draws were taken to measure the
        // effect, and only a code read that evening established that the default
        // drafting model is claude-opus-4-8, i.e. an Opus 4.7+ that does not
        // accept the parameter at all. The setting never reached the model and
        // nothing said so, so three paid draws were scored believing they
        // measured something they did not. Omitting the parameter is still
        // correct — sending it to these models returns 400 — but doing it
        // quietly is not. Record both the value asked for and whether it landed,
        // so a run's own audit trail answers the question.
        const _tempAsked = (typeof opts.temperature === 'number') ? opts.temperature : 0.2;
        let _tempApplied = _modelAcceptsTemperature(model) && !_tempDenied(model);
        if (_tempApplied) body.temperature = _tempAsked;
        // 15 Oct 2026: Claude 5.x (Opus 5.5, Sonnet 5.5, Haiku 5.5, Fable 5.1): no sampling parameters, no thinking field
        // (adaptive thinking, always on for Opus 5.5 and Fable 5.1), an explicit effort in output_config, max_tokens with room
        // for thinking, and no prefilled assistant turn (ai_request.js quotes the migration guide)
        let _shape = null;
        try { if (typeof window !== 'undefined' && window.SLAiRequest && window.SLAiRequest.gen5(model)) { _shape = window.SLAiRequest.shape(body, model, { temperature: _tempAsked, feature: opts.feature, effort: opts.effort }); _tempApplied = false; } } catch (_) {}
        if (_shape && _shape.prefillRefused) throw new Error('This model does not accept a prefilled assistant turn; the request was not sent.');
        if (opts.system) body.system = systemBlocks(opts.system, opts.cacheBreaks);
        const _cached = Array.isArray(body.system) ? (body.system.length - 1) : 0;   // markers on the wire
        const startedAt = Date.now();
        // One request send (proxy or BYO). Extracted so we can retry cleanly.
        async function _send(b) {
            if (_desktopKeyDoor()) {
                // The key never enters this process: the shell reads it from the keychain and
                // makes the request, streaming the answer back as a Response. The ITAR fence
                // above already refused controlled projects before we got here.
                if (!_hasByo('anthropic_key')) throw new Error('No AI key on this computer yet. Paste your Anthropic key under Advanced, or choose an AI endpoint in Settings.');
                const _dk = window.slabAi.messages(b, { feature: opts.feature || 'messages', itar: itar }); return (typeof _abortedP !== 'undefined') ? Promise.race([_dk, _abortedP]) : _dk;   // 31 Oct 2026: Stop does not wait for the shell
            }
            if (proxy) {
                // Route via Safety Lab Aero proxy. Proxy handles Anthropic vs Azure OpenAI
                // routing based on the isITAR flag we pass through.
                return fetch(AI_PROXY_BASE_URL + '/anthropic/messages', {
                    method: 'POST',
                    headers: {
                        'content-type': 'application/json',
                        'authorization': 'Bearer ' + getLicenseToken(),
                        'x-safetylab-itar': itar ? '1' : '0',
                        'x-safetylab-feature': opts.feature || 'messages'
                    },
                    body: JSON.stringify(b),
                    signal: (typeof _sig !== 'undefined' ? _sig : undefined)
                });
            }
            // BYO Anthropic key path.
            if (_byoViaProxy()) {
                // S8: the key is in the vault. The proxy reads it with the user's session token,
                // makes the call, and the same ITAR fence applies as for licensed traffic. The
                // key never arrives in this process.
                if (!_hasByo('anthropic_key')) throw new Error('No AI key saved for this account. Add your Anthropic key under Advanced.');
                const jwt = _store().sessionJwt();
                if (!jwt) throw new Error('Sign in again to use your saved AI key.');
                return fetch(AI_PROXY_BASE_URL + '/anthropic/messages', {
                    method: 'POST',
                    headers: {
                        'content-type': 'application/json',
                        'authorization': 'Bearer ' + jwt,
                        'x-safetylab-itar': itar ? '1' : '0',
                        'x-safetylab-feature': opts.feature || 'messages'
                    },
                    body: JSON.stringify(b),
                    signal: (typeof _sig !== 'undefined' ? _sig : undefined)
                });
            }
            // Browser-only door: no backend, no proxy. The key is in sessionStorage for this tab.
            const key = getAnthropicKey();
            if (!key) throw new Error('No AI credentials configured. Either upgrade to Pro+ or paste a BYO Anthropic key in Advanced.');
            return fetch('https://api.anthropic.com/v1/messages', {
                method: 'POST',
                headers: {
                    'content-type': 'application/json',
                    'x-api-key': key,
                    'anthropic-version': '2023-06-01',
                    'anthropic-dangerous-direct-browser-access': 'true'
                },
                body: JSON.stringify(b),
                signal: (typeof _sig !== 'undefined' ? _sig : undefined)
            });
        }
        let response, _preErr = null, _preType = '';   // _preErr: error already read off the first response (body is single-use)
        try {
            response = await _send(body);
            // Self-heal: newer models (Opus 4.7+ and reasoning/extended-thinking models)
            // reject `temperature` with a 400 "temperature is deprecated for this model".
            // _modelAcceptsTemperature already strips it for known ids; this catches the
            // case where an unrecognized model id (codename/date-suffix) slipped through —
            // retry ONCE without temperature so a chat turn never dies on a sampling param.
            if (!response.ok && body.temperature !== undefined) {
                let ej = {}; try { ej = await response.json(); } catch (_) {}
                const em = (ej.error && ej.error.message) || ('HTTP ' + response.status);
                if (response.status === 400 && /temperature/i.test(em)) {
                    _denyTemperature(model);   // so this install never pays this round-trip for this model again
                    delete body.temperature;
                    response = await _send(body);   // retry once, without the sampling param
                } else {
                    _preErr = em;   // real error — hand to the throw block below (body already consumed)
                    _preType = (ej.error && ej.error.type) || '';
                }
            }
            // 22 Dec 2026: the model itself was refused (Opus 5.6 needs an account whose data retention setting allows it,
            // and an older proxy or cloud may not serve it yet): ask its named fallback once. The answer, the cost and the
            // audit record all carry the model that answered.
            if (!response.ok && !_preErr && typeof window !== 'undefined' && window.SLAiRequest && window.SLAiRequest.fallbackFor) {
                let fj = {}; try { fj = await response.json(); } catch (_) {}
                const fm = (fj.error && fj.error.message) || ('HTTP ' + response.status), ft = (fj.error && fj.error.type) || '';
                const alt = window.SLAiRequest.fallbackFor(model, response.status, fm, ft);
                if (alt) {
                    _logCall({ feature: opts.feature || 'messages', model, ok: false, error: fm, startedAt, proxy, itar, observed: _proxyAudited(response), temperatureAsked: _tempAsked, temperatureApplied: _tempApplied, effort: _shape ? _shape.effort : null, retriedWith: alt });
                    model = alt; body.model = alt; response = await _send(body);
                } else { _preErr = fm; _preType = ft; }
            }
        } catch (e) {
            e = _plainNetError(e, proxy || _byoViaProxy());
            _logCall({ feature: opts.feature || 'messages', model, ok: false, error: String(e), startedAt, proxy, itar, temperatureAsked: _tempAsked, temperatureApplied: _tempApplied, effort: _shape ? _shape.effort : null });
            throw e;
        }
        if (_preErr || !response.ok) {
            // Errors (401/402/503/5xx) come back as JSON even when we asked for a stream.
            let emsg = _preErr, etype = _preType;
            if (!emsg) { let errJson = {}; try { errJson = await response.json(); } catch (_) {} emsg = (errJson.error && errJson.error.message) || ('HTTP ' + response.status); etype = (errJson.error && errJson.error.type) || ''; }
            _logCall({ feature: opts.feature || 'messages', model, ok: false, error: emsg, startedAt, proxy, itar, observed: _proxyAudited(response), temperatureAsked: _tempAsked, temperatureApplied: _tempApplied, effort: _shape ? _shape.effort : null });
            throw _aiError(emsg, response && response.status, etype);   // 24 Oct 2026: with its status and type (isPermanentError)
        }
        // Phase 66 — assemble the SSE stream client-side (content-type text/event-stream).
        // Fall back to a buffered JSON body for any path that didn't stream (e.g. an
        // older proxy still buffering, or a future non-stream caller).
        const _ctype = (response.headers.get('content-type') || '');
        let json;
        if (_ctype.indexOf('text/event-stream') !== -1 && response.body && response.body.getReader) {
            json = await Promise.race([_readAnthropicStream(response), _abortedP]);
        } else {
            json = await response.json();
            // a buffered answer from a thinking model starts with thinking blocks: callers read content[0].text, so the
            // text blocks are joined into one (the thinking itself is never shown or stored)
            if (json && Array.isArray(json.content) && json.content.some(function (b) { return b && b.type !== 'text'; })) json.content = [{ type: 'text', text: json.content.filter(function (b) { return b && b.type === 'text'; }).map(function (b) { return b.text || ''; }).join('') }];
        }
        const usage = json.usage || {};
        const _cw = usage.cache_creation_input_tokens || 0, _cr = usage.cache_read_input_tokens || 0;
        const incCost = _addCost(model, usage.input_tokens || 0, usage.output_tokens || 0, _cw, _cr);
        _consumeTokens(model, usage.input_tokens || 0, usage.output_tokens || 0, _cw, _cr);
        // The audit record carries the cache counters so a run's own trail answers "did the
        // cache hit?" — cacheRead large and tokensIn small on the second call is the proof.
        _logCall({ feature: opts.feature || 'messages', model, ok: true, observed: _proxyAudited(response), tokensIn: usage.input_tokens, tokensOut: usage.output_tokens, cacheWrite: _cw, cacheRead: _cr, cacheMarkers: _cached, cost: incCost, startedAt, proxy, itar, temperatureAsked: _tempAsked, temperatureApplied: _tempApplied, effort: _shape ? _shape.effort : null });
        return json;
        } catch (e) {
            if (_ac && _ac.signal.aborted) throw _stoppedError();   // the fetch's own AbortError reads as the one plain stop
            throw e;
        } finally {
            if (_ac) _halt.ctrls.delete(_ac);
            if (typeof setTimeout === 'function') setTimeout(_idleCheck, 0); else _idleCheck();
        }
    }

    // Voyage embeddings — single text or batch. Same Pro+ proxy / BYO key routing as messages().
    async function embed(input, opts){
        opts = opts || {};
        const s = _settings();
        const model = opts.model || s.voyageModel;
        const inputArr = Array.isArray(input) ? input : [input];
        const proxy = isProxyMode();
        const _refusedEmb = controlledRefusal(opts);
        if (_refusedEmb) throw new Error(controlledRefusalMessage(_refusedEmb));
        const _unsetEmb = unconfiguredRefusal();
        if (_unsetEmb) throw new Error(_unsetEmb);
        const itar = _itarFlag(opts);
        if (proxy && _allowanceRemaining() <= 0) {
            throw new Error('Pro+ monthly token allowance exhausted. Resets next month.');
        }
        const startedAt = Date.now();
        let response;
        try {
            if (proxy) {
                response = await fetch(AI_PROXY_BASE_URL + '/voyage/embeddings', {
                    method: 'POST',
                    headers: {
                        'content-type': 'application/json',
                        'authorization': 'Bearer ' + getLicenseToken(),
                        'x-safetylab-itar': itar ? '1' : '0',
                        'x-safetylab-feature': 'embed'
                    },
                    body: JSON.stringify({ input: inputArr, model, input_type: opts.inputType || 'document' })
                });
            } else if (_byoViaProxy()) {
                // S8: vault-held Voyage key, used by the proxy.
                if (!_hasByo('voyage_key')) throw new Error('No embeddings key saved for this account. Add your Voyage key under Advanced.');
                const jwt = _store().sessionJwt();
                if (!jwt) throw new Error('Sign in again to use your saved embeddings key.');
                response = await fetch(AI_PROXY_BASE_URL + '/voyage/embeddings', {
                    method: 'POST',
                    headers: { 'content-type': 'application/json', 'authorization': 'Bearer ' + jwt, 'x-safetylab-itar': itar ? '1' : '0', 'x-safetylab-feature': 'embed' },
                    body: JSON.stringify({ input: inputArr, model, input_type: opts.inputType || 'document' })
                });
            } else {
                const key = getVoyageKey();
                if (!key) throw new Error('No embedding credentials configured. Either upgrade to Pro+ or paste a BYO Voyage key in Advanced.');
                response = await fetch('https://api.voyageai.com/v1/embeddings', {
                    method: 'POST',
                    headers: { 'content-type': 'application/json', 'authorization': 'Bearer ' + key },
                    body: JSON.stringify({ input: inputArr, model, input_type: opts.inputType || 'document' })
                });
            }
        } catch (e) {
            e = _plainNetError(e, proxy || _byoViaProxy());
            _logCall({ feature: 'embed', model, ok: false, error: String(e), startedAt, proxy, itar });
            throw e;
        }
        let json = {};
        try { json = await response.json(); } catch (_) { json = {}; }
        if (!response.ok) {
            // 22 Oct 2026: the proxy's errors are { error: { message } }; this used to show "[object Object]"
            const emsg = (json.error && typeof json.error === 'object' && json.error.message) || json.detail || (typeof json.error === 'string' ? json.error : '') || ('HTTP ' + response.status);
            _logCall({ feature: 'embed', model, ok: false, error: emsg, startedAt, proxy, itar, observed: _proxyAudited(response) });
            throw new Error(emsg);
        }
        const tokensIn = (json.usage && json.usage.total_tokens) || 0;
        const incCost = _addCost(model, tokensIn, 0);
        _consumeTokens(model, tokensIn, 0);
        _logCall({ feature: 'embed', model, ok: true, tokensIn, tokensOut: 0, cost: incCost, startedAt, proxy, itar, observed: _proxyAudited(response) });
        return Array.isArray(input) ? json.data.map(d => d.embedding) : json.data[0].embedding;
    }

    // ----- Audit log (lives on projectConfig so it travels with the file) -----
    // 18 Oct 2026 (SEC-3b): the proxy now writes the server ledger row itself, from what it saw, and says so
    // on the response (x-safetylab-audit: proxy). Then this page does not write a second, self-reported one.
    // Every other call is still recorded from here: a key held on the desktop or in this tab, a request the
    // proxy refused before the AI, a network failure, or a proxy with no ledger to write to.
    function _proxyAudited(r) { try { return !!(r && r.headers && typeof r.headers.get === 'function' && r.headers.get('x-safetylab-audit') === 'proxy'); } catch (_) { return false; } }
    function _logCall(entry){
        // 16 Sep 2026 — the per-call record ALSO goes to the server audit ledger. This local copy
        // lives inside projectConfig, which means it is ordinary project data: editable by anyone
        // who can edit the project, capped at 500, and gone with the project. SL-WP-0003 section
        // 17 describes something stronger than that — hash-chained, append-only, enforced by
        // database privilege — and that is audit_log, which until today nothing ever wrote to.
        // Fire and forget: an audit write must never fail the AI call it is recording.
        try {
            if (!(entry && entry.observed) && window.SLAudit && typeof window.SLAudit.aiCall === 'function') {
                window.SLAudit.aiCall({
                    feature: entry && entry.feature, model: entry && entry.model,
                    tokensIn: entry && entry.tokensIn, tokensOut: entry && entry.tokensOut,
                    itar: entry && entry.itar, ok: entry ? entry.ok !== false : true,
                    error: entry && entry.error,
                    latencyMs: (entry && entry.startedAt) ? (Date.now() - entry.startedAt) : null
                });
            }
        } catch (_) {}
        if (!projectConfig) return;
        if (!Array.isArray(projectConfig.aiAuditLog)) projectConfig.aiAuditLog = [];
        const e = Object.assign({ ts: Date.now() }, entry);
        if (e.startedAt) { e.latencyMs = Date.now() - e.startedAt; delete e.startedAt; }
        if (e.observed) { e.ledger = 'proxy'; } delete e.observed;   // the project's own copy says who wrote the server row
        projectConfig.aiAuditLog.push(e);
        // Keep most-recent 500 entries on the project; older purged.
        if (projectConfig.aiAuditLog.length > 500) projectConfig.aiAuditLog.splice(0, projectConfig.aiAuditLog.length - 500);
        try { if (typeof scheduleAutosave === 'function') scheduleAutosave(); } catch(_) {}
    }
    function getAuditLog(){ return (projectConfig && projectConfig.aiAuditLog) || []; }

    return { isPermanentError, isConfigured, hasMemory, isProxyMode, getTokenUsage, getSessionCost, resetSessionCost, messages, embed, stop, stopping, inFlight, _idleCheck, getAuditLog, controlledRefusal, controlledRefusalMessage, unconfiguredRefusal, systemBlocks, billableTokens: _billableTokens };
})();
window.AiClient = AiClient;

const SaveFs = (function() {
    const DB_NAME  = 'safetyLabSaveFs';
    const DB_STORE = 'handles';
    const KEY_DEFAULT_DIR = 'defaultDir';

    function _openDb() {
        return new Promise((resolve, reject) => {
            if (typeof indexedDB === 'undefined') { reject(new Error('IndexedDB unavailable')); return; }
            const req = indexedDB.open(DB_NAME, 1);
            req.onupgradeneeded = () => req.result.createObjectStore(DB_STORE);
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
    }
    async function _idbGet(key) {
        try {
            const db = await _openDb();
            return new Promise(resolve => {
                const tx = db.transaction(DB_STORE, 'readonly');
                const r = tx.objectStore(DB_STORE).get(key);
                r.onsuccess = () => resolve(r.result || null);
                r.onerror = () => resolve(null);
            });
        } catch (_) { return null; }
    }
    async function _idbPut(key, val) {
        try {
            const db = await _openDb();
            return new Promise(resolve => {
                const tx = db.transaction(DB_STORE, 'readwrite');
                tx.objectStore(DB_STORE).put(val, key);
                tx.oncomplete = () => resolve(true);
                tx.onerror = () => resolve(false);
            });
        } catch (_) { return false; }
    }
    async function _idbDel(key) {
        try {
            const db = await _openDb();
            return new Promise(resolve => {
                const tx = db.transaction(DB_STORE, 'readwrite');
                tx.objectStore(DB_STORE).delete(key);
                tx.oncomplete = () => resolve(true);
                tx.onerror = () => resolve(false);
            });
        } catch (_) { return false; }
    }

    function isSupported() {
        return typeof window !== 'undefined'
            && typeof window.showDirectoryPicker === 'function'
            && typeof window.showSaveFilePicker === 'function';
    }
    function isFileOrigin() {
        return typeof location !== 'undefined' && location.protocol === 'file:';
    }
    function unsupportedReason() {
        if (typeof window === 'undefined') return 'no window';
        if (isFileOrigin()) return 'Open this page via http(s) (or localhost) to enable folder picker — browsers block it on file:// for security.';
        if (typeof window.showDirectoryPicker !== 'function') return 'Your browser doesn\'t support the directory picker (try Chrome, Edge, or Brave).';
        return '';
    }

    async function getDefaultDirHandle(silent) {
        if (!isSupported()) return null;
        const h = await _idbGet(KEY_DEFAULT_DIR);
        if (!h) return null;
        // Permission may have lapsed since the handle was stored — re-request if needed.
        try {
            const opts = { mode: 'readwrite' };
            let perm = await h.queryPermission(opts);
            if (perm === 'granted') return h;
            if (!silent) {
                perm = await h.requestPermission(opts);
                if (perm === 'granted') return h;
            }
        } catch (_) {}
        return null;
    }

    async function getDefaultDirName() {
        const h = await _idbGet(KEY_DEFAULT_DIR);
        return (h && h.name) ? h.name : '';
    }

    async function chooseDefaultDir() {
        if (!isSupported()) {
            showToast(unsupportedReason() || 'Directory picker not available.', 'warning', 5000);
            return null;
        }
        try {
            const handle = await window.showDirectoryPicker({ mode: 'readwrite' });
            await _idbPut(KEY_DEFAULT_DIR, handle);
            try { localStorage.setItem('safetyLab.saveDir.name', handle.name || ''); } catch (_) {}   // #2Sep2026 synchronous hint so _requireSaveLocation skips re-prompt WITHOUT an await before the picker
            showToast('Save folder set: ' + handle.name, 'success', 3000);
            if (typeof _refreshSaveFolderMenu === 'function') _refreshSaveFolderMenu();
            return handle;
        } catch (e) {
            if (e && e.name === 'AbortError') return null;   // user canceled
            showToast('Could not set save folder: ' + (e && e.message || e), 'error', 4000);
            return null;
        }
    }

    async function clearDefaultDir() {
        await _idbDel(KEY_DEFAULT_DIR);
        try { localStorage.removeItem('safetyLab.saveDir.name'); } catch (_) {}   // #2Sep2026 clear the synchronous hint
        showToast('Save folder cleared. Files will download to the browser default.', 'info', 3000);
        if (typeof _refreshSaveFolderMenu === 'function') _refreshSaveFolderMenu();
    }

    // Universal save. Order of attempts:
    //   1. Write to the default dir if a handle exists and permission is granted.
    //   2. Show a save-file picker (one-shot) if File System Access is supported.
    //   3. Fall back to anchor.download (browser default Downloads/).
    //
    // suggestedName must include the extension. opts.skipPicker = true forces
    // anchor fallback (used by anything that should never prompt).
    async function saveBlob(blob, suggestedName, opts) {
        opts = opts || {};
        const fileTypes = opts.types || _typesForName(suggestedName);

        if (isSupported() && !opts.skipPicker) {
            // (1) Default directory
            try {
                const dir = await getDefaultDirHandle();
                if (dir) {
                    const fh = await dir.getFileHandle(suggestedName, { create: true });
                    const w = await fh.createWritable();
                    await w.write(blob);
                    await w.close();
                    showToast('Saved to ' + dir.name + '/' + suggestedName, 'success', 3000);
                    return { ok: true, mode: 'defaultDir', name: suggestedName };
                }
            } catch (e) {
                console.warn('Default dir write failed, will fall through:', e);
            }
            // (2) Save-file picker
            if (opts.allowPicker !== false) {
                try {
                    const handle = await window.showSaveFilePicker({
                        suggestedName,
                        types: fileTypes
                    });
                    const w = await handle.createWritable();
                    await w.write(blob);
                    await w.close();
                    showToast('Saved: ' + handle.name, 'success', 3000);
                    return { ok: true, mode: 'picker', name: handle.name };
                } catch (e) {
                    if (e && e.name === 'AbortError') return { ok: false, mode: 'cancelled' };
                    console.warn('Picker write failed, will fall through:', e);
                }
            }
        }
        // (3) Anchor.download fallback
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = suggestedName;
        a.click();
        URL.revokeObjectURL(url);
        return { ok: true, mode: 'download', name: suggestedName };
    }

    // Lightweight MIME guess for showSaveFilePicker.types[].
    function _typesForName(name) {
        const ext = (name.split('.').pop() || '').toLowerCase();
        const map = {
            sl:   { description: 'Safety Lab project', accept: { 'application/json': ['.sl'] } },
            slab: { description: 'Safety Lab project', accept: { 'application/json': ['.slab'] } },   // files the desktop wrote before 16 Sep 2026
            json: { description: 'JSON project', accept: { 'application/json': ['.json'] } },
            pdf:  { description: 'PDF',           accept: { 'application/pdf':  ['.pdf']  } },
            csv:  { description: 'CSV',           accept: { 'text/csv':         ['.csv']  } },
            xlsx: { description: 'Excel',         accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'] } }
        };
        return map[ext] ? [map[ext]] : [];
    }

    return {
        isSupported, isFileOrigin, unsupportedReason,
        chooseDefaultDir, clearDefaultDir,
        getDefaultDirHandle, getDefaultDirName,
        saveBlob
    };
})();
window.SaveFs = SaveFs;
