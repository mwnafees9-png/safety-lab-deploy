/**
 * notify-contact — Safety Lab Supabase Edge Function (14 Dec 2026)
 * ============================================================================
 * Called by the public "Contact us" form on the website. No sign-in: the caller
 * is a visitor, so this function is deployed with JWT verification OFF and does
 * its own checks instead.
 *
 *   POST /functions/v1/notify-contact
 *   Content-Type: application/json
 *   { name, email, company, role, program, team_size, message, source_url, website }
 *
 * What it does:
 *   1. Accepts requests only from our own website (Origin allowlist).
 *   2. Drops bot submissions quietly (the hidden "website" field must be empty).
 *   3. Validates and trims every field.
 *   4. Rate-limits: 5 per visitor address per hour, 60 in total per hour.
 *   5. Saves the request to public.contact_requests.
 *   6. Emails it to ADMIN_EMAIL through Resend, with reply-to set to the visitor.
 *
 * Environment (same set as the other notify functions):
 *   RESEND_API_KEY, NOTIFY_FROM_EMAIL, ADMIN_EMAIL, SUPABASE_URL (auto),
 *   SUPABASE_SECRET_KEYS (auto; legacy SUPABASE_SERVICE_ROLE_KEY until a secret key exists)
 * ============================================================================
 */

// deno-lint-ignore-file no-explicit-any
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.0';

const RESEND_API_KEY    = Deno.env.get('RESEND_API_KEY')    ?? '';
const NOTIFY_FROM_EMAIL = Deno.env.get('NOTIFY_FROM_EMAIL') ?? 'Safety Lab <onboarding@resend.dev>';
const ADMIN_EMAIL       = Deno.env.get('ADMIN_EMAIL')       ?? 'waqas.nafees@safetylabaero.com';
const SUPABASE_URL      = Deno.env.get('SUPABASE_URL')      ?? '';

function serverKey(): string {
  try {
    const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}');
    if (keys && typeof keys.default === 'string' && keys.default) return keys.default;
  } catch (_) { /* not set, or not JSON: fall back */ }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
}
const SERVICE_ROLE_KEY = serverKey();

const ALLOWED_ORIGINS = ['https://safetylabaero.com', 'https://www.safetylabaero.com'];
const PER_VISITOR_PER_HOUR = 5;
const TOTAL_PER_HOUR = 60;
const TEAM_SIZES = ['1 to 5', '6 to 20', '21 to 50', 'More than 50', ''];

const sbAdmin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function cors(origin: string): Record<string, string> {
  return {
    'access-control-allow-origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    'access-control-allow-headers': 'content-type',
    'access-control-allow-methods': 'POST, OPTIONS',
    'vary': 'origin',
  };
}
function json(status: number, body: any, origin: string) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...cors(origin) },
  });
}
function esc(s: string): string {
  return (s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
// One line of plain text: trimmed, control characters and line breaks removed, capped.
function line(v: unknown, max: number): string {
  return String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}
// Free text: keeps line breaks, drops other control characters, capped.
function block(v: unknown, max: number): string {
  return String(v ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, ' ').trim().slice(0, max);
}
async function sha256(s: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Array.from(new Uint8Array(d)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get('origin') ?? '';
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== 'POST') return json(405, { ok: false, error: 'method_not_allowed' }, origin);
  if (!ALLOWED_ORIGINS.includes(origin)) return json(403, { ok: false, error: 'origin_not_allowed' }, origin);

  let body: any = null;
  try {
    const raw = await req.text();
    if (raw.length > 20000) return json(413, { ok: false, error: 'too_large' }, origin);
    body = JSON.parse(raw);
  } catch (_) {
    return json(400, { ok: false, error: 'bad_json' }, origin);
  }
  if (!body || typeof body !== 'object') return json(400, { ok: false, error: 'bad_json' }, origin);

  // Bots fill every field. A person never sees this one. Answer as if it worked and keep nothing.
  if (line(body.website, 200) !== '') return json(200, { ok: true }, origin);

  const name     = line(body.name, 120);
  const email    = line(body.email, 254).toLowerCase();
  const company  = line(body.company, 160);
  const role     = line(body.role, 120);
  const program  = line(body.program, 200);
  const teamSize = line(body.team_size, 40);
  const message  = block(body.message, 4000);
  const source   = line(body.source_url, 500);

  const problems: string[] = [];
  if (!name) problems.push('name');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) problems.push('email');
  if (!company) problems.push('company');
  if (!TEAM_SIZES.includes(teamSize)) problems.push('team_size');
  if (problems.length) return json(422, { ok: false, error: 'invalid_fields', fields: problems }, origin);

  // ----- Rate limits -----
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown';
  const ipHash = await sha256('slab-contact-v1|' + ip);
  const sinceIso = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const mine = await sbAdmin.from('contact_requests').select('*', { count: 'exact', head: true })
    .eq('ip_hash', ipHash).gte('created_at', sinceIso);
  const all = await sbAdmin.from('contact_requests').select('*', { count: 'exact', head: true })
    .gte('created_at', sinceIso);
  if (mine.error || all.error) {
    console.error('rate check failed', mine.error?.message || all.error?.message);
    return json(500, { ok: false, error: 'server_error' }, origin);
  }
  if ((mine.count ?? 0) >= PER_VISITOR_PER_HOUR || (all.count ?? 0) >= TOTAL_PER_HOUR) {
    return json(429, { ok: false, error: 'rate_limited' }, origin);
  }

  // ----- Save first, so a request is never lost if the email fails -----
  const ins = await sbAdmin.from('contact_requests').insert({
    name, email, company,
    role: role || null, program: program || null, team_size: teamSize || null,
    message: message || null, source_url: source || null, ip_hash: ipHash,
  }).select('id').single();
  if (ins.error || !ins.data) {
    console.error('insert failed', ins.error?.message);
    return json(500, { ok: false, error: 'server_error' }, origin);
  }
  const id = ins.data.id as string;

  // ----- Email -----
  const rows: [string, string][] = [
    ['Name', name], ['Email', email], ['Company', company], ['Role', role],
    ['Aircraft or program', program], ['Team size', teamSize],
  ];
  const html =
    '<h2 style="font-family:Arial,sans-serif;margin:0 0 12px">New contact request from the website</h2>' +
    '<table style="font-family:Arial,sans-serif;font-size:14px;border-collapse:collapse">' +
    rows.filter((r) => r[1]).map((r) =>
      `<tr><td style="padding:4px 14px 4px 0;color:#555;vertical-align:top">${esc(r[0])}</td><td style="padding:4px 0"><b>${esc(r[1])}</b></td></tr>`).join('') +
    '</table>' +
    (message ? `<p style="font-family:Arial,sans-serif;font-size:14px;margin-top:14px">${esc(message).replace(/\n/g, '<br>')}</p>` : '') +
    `<p style="font-family:Arial,sans-serif;font-size:12px;color:#777;margin-top:18px">Reply to this email to answer ${esc(name)} directly. Request ${esc(id)}.</p>`;
  const text = rows.filter((r) => r[1]).map((r) => `${r[0]}: ${r[1]}`).join('\n') +
    (message ? `\n\n${message}` : '') + `\n\nReply to this email to answer ${name} directly. Request ${id}.`;

  let status = 'sent';
  let emailId = '';
  if (!RESEND_API_KEY) {
    status = 'failed: RESEND_API_KEY not configured';
  } else {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { 'authorization': `Bearer ${RESEND_API_KEY}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          from: NOTIFY_FROM_EMAIL, to: [ADMIN_EMAIL], reply_to: email,
          subject: `Contact request: ${company} (${name})`, html, text,
        }),
      });
      const rb = await res.json().catch(() => ({}));
      if (res.ok) emailId = rb?.id ?? '';
      else status = 'failed: ' + line(rb?.message || `Resend HTTP ${res.status}`, 200);
    } catch (e) {
      status = 'failed: ' + line((e as any)?.message ?? e, 200);
    }
  }
  const upd = await sbAdmin.from('contact_requests').update({ email_status: status, email_id: emailId || null }).eq('id', id);
  if (upd.error) console.error('status update failed', upd.error.message);
  if (status !== 'sent') console.error('contact email not sent', id, status);

  // The request is saved either way, so the visitor is told it was received.
  return json(200, { ok: true }, origin);
});
