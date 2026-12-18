import fs from 'node:fs';
import path from 'node:path';

function loadLocalEnv() {
  const envPath = path.resolve(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) return {};
  const vars = {};
  for (const line of fs.readFileSync(envPath, 'utf-8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const val = trimmed.slice(eqIndex + 1).trim().replace(/^["']|["']$/g, '');
    vars[key] = val;
  }
  return vars;
}

async function pingSupabase() {
  const localEnv = loadLocalEnv();
  const rawUrl =
    process.env.SUPABASE_URL ||
    process.env.PUBLIC_SUPABASE_URL ||
    localEnv.PUBLIC_SUPABASE_URL ||
    '';
  const anonKey =
    process.env.SUPABASE_ANON_KEY ||
    process.env.PUBLIC_SUPABASE_ANON_KEY ||
    localEnv.PUBLIC_SUPABASE_ANON_KEY ||
    '';

  if (!rawUrl || !anonKey) {
    console.error(
      'Missing SUPABASE_URL / PUBLIC_SUPABASE_URL or SUPABASE_ANON_KEY / PUBLIC_SUPABASE_ANON_KEY.'
    );
    process.exit(1);
  }

  const baseUrl = rawUrl.trim().replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
  const endpoint = `${baseUrl}/rest/v1/lessons?select=id&limit=1`;

  const headers = { apikey: anonKey.trim() };
  if (anonKey.trim().startsWith('eyJ')) {
    headers.Authorization = `Bearer ${anonKey.trim()}`;
  }

  console.log(`Pinging Supabase at ${endpoint} ...`);
  const res = await fetch(endpoint, { headers });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    console.error(`Supabase ping failed with HTTP ${res.status}: ${body}`);
    process.exit(1);
  }

  console.log(`✓ Supabase is active (HTTP ${res.status}) at ${new Date().toISOString()}`);
}

pingSupabase().catch((err) => {
  console.error('Supabase ping error:', err instanceof Error ? err.message : err);
  process.exit(1);
});
