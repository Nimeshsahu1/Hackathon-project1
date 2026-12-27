// AI Assistant Service — calls a secure server-side endpoint ONLY.
// NEVER put AI provider API keys in frontend JavaScript.
import { AI_ENDPOINT, SUPABASE_ANON_KEY } from './supabase.js';
import { getSession } from './auth-service.js';

export const isAIConfigured = Boolean(AI_ENDPOINT && /^https?:\/\//i.test(AI_ENDPOINT));

export async function askAssistant(prompt) {
  const message = String(prompt || '').trim();
  if (!message) throw new Error('Please enter a question.');
  if (message.length > 1000) throw new Error('Question is too long (maximum 1,000 characters).');

  if (!isAIConfigured) {
    const err = new Error('AI backend is not configured yet. Deploy the server-side function (supabase/functions/ai-assistant) and set aiEndpoint in JavaScript/config.js.');
    err.code = 'AI_NOT_CONFIGURED';
    throw err;
  }

  const session = await getSession();
  if (!session?.access_token) {
    throw new Error('Please sign in to use the AI Assistant.');
  }

  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${session.access_token}`
  };
  if (SUPABASE_ANON_KEY) {
    headers['apikey'] = SUPABASE_ANON_KEY;
  }

  let response;
  try {
    response = await fetch(AI_ENDPOINT, {
      method: 'POST',
      headers,
      body: JSON.stringify({ prompt: message })
    });
  } catch {
    throw new Error(
      'AI Edge Function tak connect nahi ho pa raha (network/CORS error ya function deploy nahi hua hai). Run: supabase functions deploy ai-assistant'
    );
  }

  let payload = {};
  try {
    payload = await response.json();
  } catch {
    payload = {};
  }

  if (response.status === 404 || payload.code === 'NOT_FOUND') {
    throw new Error(
      'Supabase Edge Function "ai-assistant" abhi deploy nahi hua hai (404 NOT_FOUND). Run: supabase functions deploy ai-assistant'
    );
  }

  if (!response.ok) {
    throw new Error(payload.error || payload.message || `AI request failed (${response.status}).`);
  }

  if (!payload.reply) {
    throw new Error('Received an empty response from the AI backend.');
  }

  return payload;
}
