// config_data.js — template column schemas + AI token/pricing tables, extracted verbatim from
// safety_lab.js (Phase 76). Loaded FIRST so bare-name references resolve. Byte-identical.

const TEMPLATE_SCHEMAS = {
    acFunc: {
        name: 'Aircraft Functions',
        description: 'Top-level aircraft functions and their sub-functions.',
        columns: [
            { id: 'funcId',       label: 'Function ID',     type: 'text',     builtIn: true, required: true,  width: 110 },
            { id: 'funcName',     label: 'Function',        type: 'text',     builtIn: true, required: true,  width: 200 },
            { id: 'subId',        label: 'Sub-Function ID', type: 'text',     builtIn: true, required: true,  width: 110 },
            { id: 'subName',      label: 'Sub-Function',    type: 'text',     builtIn: true, required: true,  width: 220 },
            { id: 'description',  label: 'Description',     type: 'longtext', builtIn: true, required: false, width: 280 },
            { id: 'phases',       label: 'Phases',          type: 'multiselect', builtIn: true, required: false, width: 180 },
            { id: 'comments',     label: 'Comments',        type: 'longtext', builtIn: true, required: false, width: 220 }
        ]
    },
    acFcim: {
        name: 'Aircraft FCIM',
        description: 'Failure Conditions, Indications and Mitigations at aircraft level.',
        columns: [
            { id: 'subId',       label: 'Sub-Function',   type: 'reference', refKind: 'acFunc', builtIn: true, required: true,  width: 160 },
            { id: 'fcId',        label: 'FC ID',          type: 'text',      builtIn: true, required: true,  width: 110 },
            { id: 'fcDesc',      label: 'Failure Condition', type: 'longtext', builtIn: true, required: true,  width: 280 },
            { id: 'awareness',   label: 'Crew Awareness', type: 'text',      builtIn: true, required: false, width: 200 },
            { id: 'tl',          label: 'Time Limit',     type: 'text',      builtIn: true, required: false, width: 120 },
            { id: 'pl',          label: 'Performance Limit', type: 'text',   builtIn: true, required: false, width: 140 },
            { id: 'm',           label: 'Mitigation',     type: 'longtext',  builtIn: true, required: false, width: 240 },
            { id: 'comments',    label: 'Comments',       type: 'longtext',  builtIn: true, required: false, width: 200 }
        ]
    },
    acFha: {
        name: 'Aircraft FHA',
        description: 'Aircraft-level Functional Hazard Assessment. One document per project.',
        columns: [
            { id: 'subId',           label: 'Sub-Function',     type: 'reference', refKind: 'acFunc', builtIn: true, required: true,  width: 160 },
            { id: 'fcId',            label: 'FC ID',            type: 'text',      builtIn: true, required: true,  width: 110 },
            { id: 'fcDesc',          label: 'Failure Condition', type: 'longtext', builtIn: true, required: true,  width: 240 },
            { id: 'phases',          label: 'Phases',           type: 'multiselect', builtIn: true, required: false, width: 160 },
            { id: 'effects',         label: 'Effects (AC/Crew/Pax)', type: 'composite', builtIn: true, required: true, width: 220 },
            { id: 'severity',        label: 'Severity',         type: 'enum',      options: ['Catastrophic','Hazardous','Major','Minor','Negligible'], builtIn: true, required: true, width: 130 },
            { id: 'assumptionIds',   label: 'Assumptions',      type: 'multiselect', refKind: 'acAsm', builtIn: true, required: false, width: 160 },
            { id: 'comments',        label: 'Comments',         type: 'longtext',  builtIn: true, required: false, width: 180 }
        ]
    },
    acReq: {
        name: 'Aircraft Requirements',
        description: 'Aircraft-level safety / functional requirements.',
        columns: [
            { id: 'reqId',       label: 'Req ID',     type: 'text',     builtIn: true, required: true,  width: 110 },
            { id: 'traceIds',    label: 'Trace',      type: 'multiselect', refKind: 'acFunc', builtIn: true, required: false, width: 160 },
            { id: 'text',        label: 'Requirement', type: 'longtext', builtIn: true, required: true,  width: 320 },
            { id: 'rationale',   label: 'Rationale',  type: 'longtext', builtIn: true, required: false, width: 220 },
            { id: 'verifMethod', label: 'V Method',   type: 'enum',     options: ['Analysis','Inspection','Test','Demonstration','Similarity'], builtIn: true, required: false, width: 130 },
            { id: 'verifStatus', label: 'V Status',   type: 'enum',     options: ['Planned','In Progress','Verified','Failed','N/A'], builtIn: true, required: false, width: 120 },
            { id: 'comments',    label: 'Comments',   type: 'longtext', builtIn: true, required: false, width: 180 }
        ]
    },
    acAsm: {
        name: 'Aircraft Assumptions',
        description: 'Aircraft-level safety assumptions, linked to functions and FHAs.',
        columns: [
            { id: 'asmId',       label: 'Assumption ID', type: 'text',     builtIn: true, required: true,  width: 110 },
            { id: 'statement',   label: 'Statement',     type: 'longtext', builtIn: true, required: true,  width: 320 },
            { id: 'rationale',   label: 'Rationale',     type: 'longtext', builtIn: true, required: false, width: 240 },
            { id: 'state',       label: 'State',         type: 'enum',     options: ['Open','Validated','Invalidated','Closed'], builtIn: true, required: false, width: 120 },
            { id: 'linkedFunctions', label: 'Linked Functions', type: 'multiselect', refKind: 'acFunc', builtIn: true, required: false, width: 200 },
            { id: 'type',        label: 'Type',          type: 'enum',     options: ['Human Factors','Design','Regulatory','Operational','Maintenance','Environmental','Software','Hardware','Reliability data'], builtIn: true, required: false, width: 140 },
            { id: 'credited',    label: 'Credited posture',   type: 'text', builtIn: true, required: false, width: 150 },
            { id: 'uncredited',  label: 'Uncredited posture', type: 'text', builtIn: true, required: false, width: 160 },
            { id: 'comments',    label: 'Comments',      type: 'longtext', builtIn: true, required: false, width: 180 }
        ]
    },
    sysFunc: {
        name: 'System Functions',
        description: 'Functions allocated to a specific system. One per system.',
        columns: [
            { id: 'funcId',       label: 'Function ID', type: 'text',     builtIn: true, required: true,  width: 110 },
            { id: 'funcName',     label: 'Function',    type: 'text',     builtIn: true, required: true,  width: 220 },
            { id: 'description',  label: 'Description', type: 'longtext', builtIn: true, required: false, width: 280 },
            { id: 'traceIds',     label: 'AC Trace',    type: 'multiselect', refKind: 'acFunc', builtIn: true, required: false, width: 180 },
            { id: 'comments',     label: 'Comments',    type: 'longtext', builtIn: true, required: false, width: 200 }
        ]
    },
    sysFcim: {
        name: 'System FCIM',
        description: 'Per-system Failure Conditions, Indications and Mitigations.',
        columns: [
            { id: 'funcId',     label: 'Function',       type: 'reference', refKind: 'sysFunc', builtIn: true, required: true,  width: 160 },
            { id: 'fcId',       label: 'FC ID',          type: 'text',      builtIn: true, required: true,  width: 110 },
            { id: 'fcDesc',     label: 'Failure Condition', type: 'longtext', builtIn: true, required: true,  width: 280 },
            { id: 'awareness',  label: 'Awareness',      type: 'text',      builtIn: true, required: false, width: 200 },
            { id: 'tl',         label: 'Time Limit',     type: 'text',      builtIn: true, required: false, width: 120 },
            { id: 'pl',         label: 'Performance Limit', type: 'text',   builtIn: true, required: false, width: 140 },
            { id: 'm',          label: 'Mitigation',     type: 'longtext',  builtIn: true, required: false, width: 240 },
            { id: 'comments',   label: 'Comments',       type: 'longtext',  builtIn: true, required: false, width: 200 }
        ]
    },
    sysFha: {
        name: 'System FHA',
        description: 'Per-system Functional Hazard Assessment. One document per system.',
        columns: [
            { id: 'funcId',         label: 'Function',         type: 'reference', refKind: 'sysFunc', builtIn: true, required: true, width: 160 },
            { id: 'fcId',           label: 'FC ID',            type: 'text',      builtIn: true, required: true,  width: 110 },
            { id: 'fcDesc',         label: 'Failure Condition', type: 'longtext', builtIn: true, required: true,  width: 240 },
            { id: 'effects',        label: 'Effects (AC/Crew/Pax)', type: 'composite', builtIn: true, required: true, width: 220 },
            { id: 'severity',       label: 'Severity',         type: 'enum',      options: ['Catastrophic','Hazardous','Major','Minor','Negligible'], builtIn: true, required: true, width: 130 },
            { id: 'assumptionIds',  label: 'Assumptions',      type: 'multiselect', refKind: 'sysAsm', builtIn: true, required: false, width: 160 },
            { id: 'comments',       label: 'Comments',         type: 'longtext',  builtIn: true, required: false, width: 180 }
        ]
    },
    sysReq: {
        name: 'System Requirements',
        description: 'Per-system safety / functional requirements.',
        columns: [
            { id: 'reqId',       label: 'Req ID',     type: 'text',     builtIn: true, required: true,  width: 110 },
            { id: 'traceIds',    label: 'Trace',      type: 'multiselect', refKind: 'sysFunc', builtIn: true, required: false, width: 160 },
            { id: 'text',        label: 'Requirement', type: 'longtext', builtIn: true, required: true,  width: 320 },
            { id: 'rationale',   label: 'Rationale',  type: 'longtext', builtIn: true, required: false, width: 220 },
            { id: 'verifMethod', label: 'V Method',   type: 'enum',     options: ['Analysis','Inspection','Test','Demonstration','Similarity'], builtIn: true, required: false, width: 130 },
            { id: 'verifStatus', label: 'V Status',   type: 'enum',     options: ['Planned','In Progress','Verified','Failed','N/A'], builtIn: true, required: false, width: 120 },
            { id: 'comments',    label: 'Comments',   type: 'longtext', builtIn: true, required: false, width: 180 }
        ]
    },
    sysAsm: {
        name: 'System Assumptions',
        description: 'Per-system safety assumptions.',
        columns: [
            { id: 'asmId',       label: 'Assumption ID', type: 'text',     builtIn: true, required: true,  width: 110 },
            { id: 'statement',   label: 'Statement',     type: 'longtext', builtIn: true, required: true,  width: 320 },
            { id: 'rationale',   label: 'Rationale',     type: 'longtext', builtIn: true, required: false, width: 240 },
            { id: 'state',       label: 'State',         type: 'enum',     options: ['Open','Validated','Invalidated','Closed'], builtIn: true, required: false, width: 120 },
            { id: 'type',        label: 'Type',          type: 'enum',     options: ['Human Factors','Design','Regulatory','Operational','Maintenance','Environmental','Software','Hardware','Reliability data'], builtIn: true, required: false, width: 140 },
            { id: 'credited',    label: 'Credited posture',   type: 'text', builtIn: true, required: false, width: 150 },
            { id: 'uncredited',  label: 'Uncredited posture', type: 'text', builtIn: true, required: false, width: 160 },
            { id: 'comments',    label: 'Comments',      type: 'longtext', builtIn: true, required: false, width: 180 }
        ]
    },
    pra: {
        name: 'Particular Risk Analysis',
        description: 'Particular Risk Analysis — 9 risk types covered (rotor burst, lightning, bird strike, etc.).',
        columns: [
            { id: 'praId',           label: 'PRA ID',       type: 'text',     builtIn: true, required: true,  width: 110 },
            { id: 'riskType',        label: 'Risk Type',    type: 'enum',     options: ['Rotor Burst','Bird Strike','Lightning','HIRF','Tire Burst','Engine Burst','Hail','Ice','Cabin Fire'], builtIn: true, required: true, width: 160 },
            { id: 'description',     label: 'Description',  type: 'longtext', builtIn: true, required: true,  width: 280 },
            { id: 'affectedZones',   label: 'Affected Zones', type: 'multiselect', refKind: 'zsa', builtIn: true, required: false, width: 180 },
            { id: 'exposedFunctions', label: 'Exposed Functions', type: 'multiselect', refKind: 'acFunc', builtIn: true, required: false, width: 200 },
            { id: 'mitigation',      label: 'Mitigation',   type: 'longtext', builtIn: true, required: false, width: 240 },
            { id: 'comments',        label: 'Comments',     type: 'longtext', builtIn: true, required: false, width: 180 }
        ]
    },
    zsa: {
        name: 'Zonal Safety Analysis',
        description: 'Zone definitions and housed-function tracking.',
        columns: [
            { id: 'zsaId',          label: 'Zone ID',       type: 'text',     builtIn: true, required: true,  width: 110 },
            { id: 'zoneName',       label: 'Zone',          type: 'text',     builtIn: true, required: true,  width: 200 },
            { id: 'description',    label: 'Description',   type: 'longtext', builtIn: true, required: false, width: 240 },
            { id: 'housedFunctions', label: 'Housed Functions', type: 'multiselect', refKind: 'acFunc', builtIn: true, required: false, width: 200 },
            { id: 'interferences',  label: 'Interferences', type: 'longtext', builtIn: true, required: false, width: 240 },
            { id: 'comments',       label: 'Comments',      type: 'longtext', builtIn: true, required: false, width: 180 }
        ]
    },
    cma: {
        name: 'Common Mode Analysis',
        description: 'Common Mode Analysis — independence claims and shared-resource tracking.',
        columns: [
            { id: 'cmaId',          label: 'CMA ID',       type: 'text',     builtIn: true, required: true,  width: 110 },
            { id: 'description',    label: 'Description',  type: 'longtext', builtIn: true, required: true,  width: 280 },
            { id: 'sharedResource', label: 'Shared Resource', type: 'text',  builtIn: true, required: false, width: 200 },
            { id: 'linkedGates',    label: 'Linked Gates', type: 'multiselect', refKind: 'ftaGate', builtIn: true, required: false, width: 180 },
            { id: 'severity',       label: 'Severity',     type: 'enum',     options: ['Catastrophic','Hazardous','Major','Minor','Negligible'], builtIn: true, required: false, width: 120 },
            { id: 'mitigation',     label: 'Mitigation',   type: 'longtext', builtIn: true, required: false, width: 240 },
            { id: 'comments',       label: 'Comments',     type: 'longtext', builtIn: true, required: false, width: 180 }
        ]
    },
    // Split 2 Aug 2026. The single `fmea` schema described a THIRD column set
    // (item / effect / mitigation) matching neither rendered mode — the template
    // editor was describing a table nobody has. These two mirror what the
    // worksheet actually renders (bindings_modules.js `_fmeaRowHtml` /
    // support_modules.js `_setFmeaTableHead`), which follows ARP4761A App J.
    // Column ids ARE the row fields the renderer reads — the wall pins that
    // correspondence (regression_fmea_lanes.test.js).
    // Legacy note: overrides saved under the old `fmea` key are ignored by
    // emptyTemplateOverrides/getEffectiveTemplate (unknown key → no-op). Nothing
    // is lost that ever rendered: the worksheet never consumed that schema.
    fmeaFunctional: {
        name: 'FMEA — Functional (Table J1)',
        description: 'Functional FMEA per ARP4761A App J Table J1 — one row per function failure mode, local → next-higher → end effect chain.',
        columns: [
            { id: 'fmeaId',       label: 'FMEA ID',                type: 'text',      builtIn: true, required: true,  width: 110 },
            { id: 'funcSubId',    label: 'Sub-Function',           type: 'reference', refKind: 'acFunc', builtIn: true, required: true, width: 180 },
            { id: 'funcMode',     label: 'Function Failure Mode',  type: 'enum',      options: ['loss','loss-of-integrity','inadvertent','degraded','loss-and-erroneous'], builtIn: true, required: true, width: 170 },
            { id: 'localEffect',  label: 'Local Effect',           type: 'longtext',  builtIn: true, required: true,  width: 220 },
            { id: 'nextEffect',   label: 'Next-Higher Effect',     type: 'longtext',  builtIn: true, required: false, width: 220 },
            { id: 'endEffect',    label: 'End Effect',             type: 'longtext',  builtIn: true, required: true,  width: 220 },
            { id: 'detection',    label: 'Detection',              type: 'longtext',  builtIn: true, required: false, width: 180 },
            { id: 'severity',     label: 'Severity',               type: 'enum',      options: ['Catastrophic','Hazardous','Major','Minor','Negligible'], builtIn: true, required: false, width: 120 },
            { id: 'compensating', label: 'Compensating Provision', type: 'longtext',  builtIn: true, required: false, width: 220 },
            { id: 'phase',        label: 'Phase',                  type: 'text',      builtIn: true, required: false, width: 130 }
        ]
    },
    fmeaPiecePart: {
        name: 'FMEA — Piece-Part (Table J2)',
        description: 'Piece-part (hardware) FMEA per ARP4761A App J Table J2 — one row per component failure mode, linked to its fault-tree basic event, with λ apportionment.',
        columns: [
            { id: 'fmeaId',      label: 'FMEA ID',            type: 'text',     builtIn: true, required: true,  width: 110 },
            { id: 'beId',        label: 'FTA Link',           type: 'text',     builtIn: true, required: true,  width: 130 },
            { id: 'part',        label: 'Component',          type: 'text',     builtIn: true, required: true,  width: 180 },
            { id: 'mode',        label: 'Failure Mode',       type: 'longtext', builtIn: true, required: true,  width: 220 },
            { id: 'localEffect', label: 'Local Effect',       type: 'longtext', builtIn: true, required: true,  width: 220 },
            { id: 'nextEffect',  label: 'Next-Higher Effect', type: 'longtext', builtIn: true, required: false, width: 220 },
            { id: 'endEffect',   label: 'End Effect',         type: 'longtext', builtIn: true, required: true,  width: 220 },
            { id: 'detection',   label: 'Detection',          type: 'longtext', builtIn: true, required: false, width: 180 },
            { id: 'severity',    label: 'Severity',           type: 'enum',     options: ['Catastrophic','Hazardous','Major','Minor','Negligible'], builtIn: true, required: false, width: 120 },
            { id: 'phase',       label: 'Phase',              type: 'text',     builtIn: true, required: false, width: 130 },
            { id: 'rate',        label: 'λ (/hr)',            type: 'number',   builtIn: true, required: false, width: 110 },
            { id: 'time',        label: 't (hr)',             type: 'number',   builtIn: true, required: false, width: 100 },
            { id: 'prob',        label: 'P',                  type: 'number',   builtIn: true, required: false, width: 110 }
        ]
    }
};

const MODEL_TOKEN_WEIGHTS = {
    // 15 Oct 2026: the Claude 5.x generation, weighted by price against Sonnet 4.6 ($3 / $15)
    'claude-fable-5-1':          3.33,   // $10 / $50
    'claude-opus-5-6':           1.33,   // $4 / $20
    'claude-opus-5-5':           1.33,   // $4 / $20
    'claude-sonnet-5-5':         0.67,   // $2 / $10
    'claude-haiku-5-5':          0.033,  // from $0.10 / $0.50
    'claude-opus-4-8':           5.0,    // newest Opus — same premium tier as 4.6
    'claude-opus-4-6':           5.0,    // Opus is ~5× Sonnet cost
    'claude-sonnet-4-6':         1.0,    // baseline
    'claude-haiku-4-5-20251001': 0.3,    // Haiku is cheaper
    'voyage-3-large':            0.05,   // embeddings are nearly free
    'voyage-3':                  0.02,
    'voyage-code-3':             0.05
};

const AI_PRICES_USD_PER_MTOK = {
    // 15 Oct 2026: models overview (platform.claude.com/docs/en/models/overview); Haiku 5.5 is "from" this price
    'claude-fable-5-1':          { input: 10.00, output: 50.00 },
    'claude-opus-5-6':           { input: 4.00,  output: 20.00 },
    'claude-opus-5-5':           { input: 4.00,  output: 20.00 },
    'claude-sonnet-5-5':         { input: 2.00,  output: 10.00 },
    'claude-haiku-5-5':          { input: 0.10,  output: 0.50 },
    'claude-sonnet-4-6':         { input: 3.00,  output: 15.00 },
    'claude-opus-4-8':           { input: 15.00, output: 75.00 },   // estimate — mirror 4.6 until confirmed
    'claude-opus-4-6':           { input: 15.00, output: 75.00 },
    'claude-haiku-4-5-20251001': { input: 0.80,  output: 4.00 },
    'voyage-3-large':            { input: 0.18,  output: 0 },
    'voyage-3':                  { input: 0.06,  output: 0 },
    'voyage-code-3':             { input: 0.18,  output: 0 }
};
