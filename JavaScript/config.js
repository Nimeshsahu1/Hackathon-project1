// Supabase Configuration
// Replace with your actual Supabase project credentials
// 1. Create a free Supabase project at https://app.supabase.com
// 2. Go to Settings > API
// 3. Copy your Project URL and publishable/anon key
// 4. Replace the values below

// =============================================================================
// DEFAULT PLACEHOLDERS - REPLACE THESE WITH YOUR ACTUAL SUPABASE CREDENTIALS
// =============================================================================

// Your Supabase Project URL (from Supabase dashboard)
// Use: https://<your-project-ref>.supabase.co
window.SUPABASE_URL = 'https://lsytspjeazjitbzldgsf.supabase.co';

// Your Supabase Anonymous Key (from Supabase dashboard)
// Use: eyJhbGciOiJIUzI1NiIsInR5cCI6ICpXVCJ9... (jwt format, NOT starting with YOUR_)
// Replace this placeholder with your actual anon key from Supabase Settings > API
window.SUPABASE_ANON_KEY = 'sb_publishable_u6fXM-X2Tc99OKx5jpCwVg_fY2IjDNp';

// =============================================================================
// AI ASSISTANT ENDPOINT CONFIGURATION
// =============================================================================
// The AI Assistant uses Google Gemini API via a secure Supabase Edge Function.
//
// To enable the AI Assistant:
// 1. Set your GEMINI_API_KEY as a Supabase secret:
//    supabase secrets set GEMINI_API_KEY=<your-gemini-api-key>
// 2. Deploy the Edge Function:
//    supabase functions deploy ai-assistant
// 3. Configure aiEndpoint below with your Supabase Edge Function URL
//
// Your Supabase Project URL + /functions/v1/ai-assistant
window.aiEndpoint = 'https://lsytspjeazjitbzldgsf.supabase.co/functions/v1/ai-assistant'; // e.g., 'https://<your-project-ref>.supabase.co/functions/v1/ai-assistant'