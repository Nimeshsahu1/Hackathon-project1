
// Google Gemini AI Assistant Edge Function for ScholarGuide AI
// Secure backend endpoint that calls Google Gemini API server-side.
//
// Deploy with: supabase functions deploy ai-assistant
// Set secrets with:
//   supabase secrets set GEMINI_API_KEY=<your-gemini-api-key>
//   supabase secrets set AI_MODEL=gemini-2.0-flash (or gemini-1.5-pro, gemini-1.5-flash)
//
// NEVER expose GEMINI_API_KEY in frontend JavaScript.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const ALLOWED_ORIGIN = Deno.env.get('ALLOWED_ORIGIN') || '*';
const corsHeaders = {
  'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' }
  });
}

Deno.serve(async (req: Request) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  // Only allow POST requests
  if (req.method !== 'POST') {
    return json({ error: 'Method not allowed.' }, 405);
  }

  // Get environment variables from Supabase secrets
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const geminiApiKey = Deno.env.get('GEMINI_API_KEY');
  const geminiModel = Deno.env.get('AI_MODEL') || 'gemini-2.0-flash';

  // Validate required environment variables
  if (!supabaseUrl || !supabaseAnonKey) {
    return json({ error: 'Supabase environment variables are not configured on the function.' }, 500);
  }

  if (!geminiApiKey) {
    return json({ error: 'GEMINI_API_KEY secret is not configured on the server.' }, 503);
  }

  // Authenticate the user via Supabase
  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return json({ error: 'Missing Authorization header.' }, 401);
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } }
  });

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return json({ error: 'Invalid or expired session.' }, 401);
  }

  // Parse and validate the request body
  let prompt = '';
  try {
    const body = await req.json();
    prompt = String(body?.prompt || '').trim();
  } catch {
    return json({ error: 'Invalid JSON request body.' }, 400);
  }

  // Validate prompt length
  if (!prompt || prompt.length > 1000) {
    return json({ error: 'Prompt must be between 1 and 1,000 characters.' }, 400);
  }

  // Call Google Gemini API (key passed via header, never in URL query string)
  const geminiResponse = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(geminiModel)}:generateContent`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': geminiApiKey
      },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `You are ScholarGuide AI, a concise helper for Indian students researching scholarships.

Guidelines:
- Provide helpful, accurate information about scholarships, eligibility, documents, and applications
- Be concise but thorough (1-2 short paragraphs max)
- Never invent specific scholarship deadlines, award amounts, or guaranteed eligibility decisions
- Always advise users to verify information with official scholarship provider websites
- If the question is about documents, list common documents required for Indian scholarships
- If the question is about eligibility, explain general eligibility verification steps
- If the question is about deadlines, suggest organization strategies
- If the question is unrelated to scholarships or education, politely decline to answer

Question: ${prompt}`
              }
            ]
          }
        ],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 1000,
          responseMimeType: 'text/plain'
        }
      })
    }
  );

  // Handle Gemini API errors
  if (!geminiResponse.ok) {
    const errorText = await geminiResponse.text();
    console.error('Gemini API error:', geminiResponse.status, errorText);
    return json({
      error: `AI provider error (${geminiResponse.status}). Please check GEMINI_API_KEY and AI_MODEL secrets.`
    }, 502);
  }

  const data = await geminiResponse.json();

  // Parse Gemini response - handle different response formats
  let reply = '';

  if (data?.candidates?.[0]?.content?.parts?.[0]?.text) {
    reply = data.candidates[0].content.parts[0].text.trim();
  } else if (data?.candidates?.[0]?.content?.text) {
    reply = data.candidates[0].content.text.trim();
  } else if (data?.text) {
    reply = data.text.trim();
  }

  // Return error if no response generated
  if (!reply) {
    return json({
      error: 'No response generated by AI provider.',
      rawResponse: JSON.stringify(data).substring(0, 500)
    }, 502);
  }

  // Clean up any extra whitespace from Gemini response
  reply = reply.replace(/\n\s*\n/g, '\n\n').trim();

  return json({
    reply,
    disclaimer: 'AI-generated suggestion only — verify eligibility rules, award amounts, and deadlines with the official scholarship provider.'
  });
});