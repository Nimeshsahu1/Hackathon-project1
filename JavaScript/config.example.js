// Copy values into JavaScript/config.js (for static hosting) and never commit real secrets.
// Frontend config may ONLY contain the Supabase Project URL and public anon/publishable key.
// NEVER place service_role keys, database passwords, or AI provider keys in frontend code.

window.SCHOLARGUIDE_CONFIG = {
  supabaseUrl: 'https://YOUR_PROJECT_REF.supabase.co',
  supabaseAnonKey: 'YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY',
  aiEndpoint: '' // Edge Function URL for Gemini AI (e.g., https://<project-ref>.supabase.co/functions/v1/ai-assistant)
};

// Or use the individual window properties:
// window.SUPABASE_URL = 'https://YOUR_PROJECT_REF.supabase.co';
// window.SUPABASE_ANON_KEY = 'YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY';
// window.aiEndpoint = ''; // Set to Edge Function URL after deployment