// Copy values into JavaScript/config.js (for static hosting) and never commit real secrets.
// Frontend config may ONLY contain the Supabase Project URL and public anon/publishable key.
// NEVER place service_role keys, database passwords, or AI provider keys in frontend code.
window.SCHOLARGUIDE_CONFIG = {
  supabaseUrl: 'https://YOUR_PROJECT_REF.supabase.co',
  supabaseAnonKey: 'YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY',
  aiEndpoint: ''
};
