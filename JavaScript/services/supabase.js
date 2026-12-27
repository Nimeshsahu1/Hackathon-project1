// Supabase client initialization (official SDK, pinned to v2)
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const cfg = window.SCHOLARGUIDE_CONFIG || {};
const SUPABASE_URL = String(cfg.supabaseUrl || window.SUPABASE_URL || '').trim();
const SUPABASE_ANON_KEY = String(cfg.supabaseAnonKey || window.SUPABASE_ANON_KEY || '').trim();
// Support both aiEndpoint and AI_ENDPOINT for flexibility
export const AI_ENDPOINT = String(cfg.aiEndpoint || window.aiEndpoint || window.AI_ENDPOINT || '').trim();

function isPlaceholder(val) {
  return !val || /^YOUR_/i.test(val) || /YOUR_PROJECT_REF/i.test(val) || /example-project-ref/i.test(val);
}

function isValidUrl(val) {
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'https:' || (parsed.protocol === 'http:' && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1'));
  } catch {
    return false;
  }
}

let configError = '';
let isConfigured = false;
let client = null;

if (isPlaceholder(SUPABASE_URL) || isPlaceholder(SUPABASE_ANON_KEY)) {
  configError = 'Supabase is not configured yet. Replace the placeholder values in JavaScript/config.js with your actual Supabase project URL and publishable/anon key (from Settings > API).';
} else if (!isValidUrl(SUPABASE_URL)) {
  configError = 'Invalid Supabase URL in JavaScript/config.js. Use your https://<project-ref>.supabase.co URL.';
} else if (/service_role/i.test(SUPABASE_ANON_KEY)) {
  configError = 'Refusing to initialize: never expose a service_role key in frontend JavaScript.';
} else {
  client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    }
  });
  isConfigured = true;
}

export const supabase = client;
export { isConfigured as isSupabaseConfigured, SUPABASE_ANON_KEY };

export function getConfigError() {
  return configError;
}

export function requireSupabase() {
  if (!client) {
    throw new Error(configError || 'Supabase client is not configured.');
  }
  return client;
}