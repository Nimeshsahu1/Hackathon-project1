// ScholarGuide AI — Google Gemini AI Assistant Supabase Edge Function
// Secure server-side endpoint that authenticates the student, loads minimal
// non-sensitive academic context via RLS, and proxies requests to Google Gemini.
//
// Deploy with CLI:
//   supabase functions deploy ai-assistant --no-verify-jwt
//
// Required secret:
//   supabase secrets set GEMINI_API_KEY=<your-gemini-api-key>
//
// Optional secrets:
//   supabase secrets set AI_MODEL=gemini-1.5-flash
//   supabase secrets set ALLOWED_ORIGIN=https://your-domain.com
//
// SECURITY: Never expose GEMINI_API_KEY or SUPABASE_SERVICE_ROLE_KEY in frontend code.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const DEFAULT_MODEL = 'gemini-1.5-flash';
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const REQUEST_TIMEOUT_MS = 25_000;
const MAX_PROMPT_LENGTH = 2_000;
const MAX_HISTORY_MESSAGES = 12;
const DISCLAIMER_EN =
  'AI-generated guidance only — verify official eligibility rules, award amounts, and deadlines on the scholarship portal before applying.';
const DISCLAIMER_HI =
  'यह केवल AI मार्गदर्शन है — आवेदन से पहले आधिकारिक छात्रवृत्ति पोर्टल पर पात्रता, राशि और अंतिम तिथि अवश्य सत्यापित करें।';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface StudentContext {
  education_level?: string | null;
  current_year?: string | null;
  stream?: string | null;
  state?: string | null;
  city?: string | null;
  academic_marks?: number | null;
  annual_family_income?: number | null;
  category?: string | null;
}

export interface HandlerDeps {
  fetchFn?: typeof fetch;
  getEnv?: (key: string) => string | undefined;
  createSupabaseClient?: (
    url: string,
    key: string,
    options: { global: { headers: { Authorization: string } } }
  ) => {
    auth: {
      getUser: (token: string) => Promise<{
        data: { user: { id: string } | null };
        error: unknown;
      }>;
    };
    from: (table: string) => {
      select: (columns: string) => {
        eq: (column: string, value: string) => {
          maybeSingle: () => Promise<{ data: StudentContext | null; error: unknown }>;
        };
      };
    };
  };
  timeoutMs?: number;
  log?: (level: 'info' | 'warn' | 'error', event: string, meta?: Record<string, unknown>) => void;
}

interface GeminiPart {
  text?: string;
  thought?: boolean;
}

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: GeminiPart[];
      text?: string;
    };
    finishReason?: string;
  }>;
  promptFeedback?: {
    blockReason?: string;
  };
  error?: {
    code?: number;
    status?: string;
    message?: string;
  };
  text?: string;
}

function defaultLog(level: 'info' | 'warn' | 'error', event: string, meta: Record<string, unknown> = {}) {
  const line = JSON.stringify({ ts: new Date().toISOString(), fn: 'ai-assistant', level, event, ...meta });
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}

function getCorsHeaders(req: Request, allowedOriginConfig: string): Record<string, string> {
  const requestOrigin = req.headers.get('origin') || '';
  const configured = (allowedOriginConfig || '*').trim();

  let allowOrigin = '*';
  if (configured !== '*') {
    const allowedList = configured
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);
    if (requestOrigin && allowedList.includes(requestOrigin)) {
      allowOrigin = requestOrigin;
    } else if (allowedList.length > 0) {
      allowOrigin = allowedList[0];
    }
  }

  const headers: Record<string, string> = {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Max-Age': '86400'
  };
  if (allowOrigin !== '*') {
    headers['Vary'] = 'Origin';
  }
  return headers;
}

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  corsHeaders: Record<string, string>,
  extraHeaders: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders
    }
  });
}

function containsDevanagari(text: string): boolean {
  return /[\u0900-\u097F]/.test(text);
}

function sanitizeModelName(raw: string | undefined): string {
  const cleaned = String(raw || '').trim().replace(/^models\//i, '');
  if (!cleaned) return DEFAULT_MODEL;
  if (!/^[a-zA-Z0-9._-]+$/.test(cleaned)) return DEFAULT_MODEL;
  return cleaned;
}

function parseAndValidateBody(rawBody: unknown): {
  messages?: ChatMessage[];
  language?: 'en' | 'hi';
  error?: string;
} {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    return { error: 'Request body must be a JSON object.' };
  }

  const body = rawBody as Record<string, unknown>;
  const language: 'en' | 'hi' | undefined =
    body.language === 'hi' ? 'hi' : body.language === 'en' ? 'en' : undefined;

  const normalized: ChatMessage[] = [];

  if (Array.isArray(body.messages)) {
    for (const item of body.messages.slice(-MAX_HISTORY_MESSAGES)) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        return { error: 'Each item in messages must be an object with role and content.' };
      }
      const entry = item as Record<string, unknown>;
      const role = entry.role === 'user' || entry.role === 'assistant' || entry.role === 'model'
        ? (entry.role === 'user' ? 'user' : 'assistant')
        : null;
      if (!role) {
        return { error: 'Message role must be "user" or "assistant".' };
      }
      if (typeof entry.content !== 'string') {
        return { error: 'Message content must be a string.' };
      }
      const content = entry.content.trim();
      if (!content) continue;
      normalized.push({
        role,
        content: content.slice(0, MAX_PROMPT_LENGTH)
      });
    }
  }

  const rawPrompt = typeof body.prompt === 'string'
    ? body.prompt
    : typeof body.message === 'string'
      ? body.message
      : undefined;

  if (rawPrompt !== undefined) {
    const prompt = rawPrompt.trim();
    if (!prompt && normalized.length === 0) {
      return { error: 'Message cannot be empty. Please enter a scholarship question.' };
    }
    if (prompt.length > MAX_PROMPT_LENGTH) {
      return { error: `Message is too long. Maximum allowed length is ${MAX_PROMPT_LENGTH} characters.` };
    }
    if (prompt) {
      const last = normalized[normalized.length - 1];
      if (!last || last.role !== 'user' || last.content !== prompt) {
        normalized.push({ role: 'user', content: prompt });
      }
    }
  }

  if (normalized.length === 0) {
    return { error: 'Message cannot be empty. Provide a "prompt" string or a non-empty "messages" array.' };
  }

  const lastMessage = normalized[normalized.length - 1];
  if (lastMessage.role !== 'user') {
    return { error: 'The latest message must come from the user.' };
  }

  if (lastMessage.content.length > MAX_PROMPT_LENGTH) {
    return { error: `Message is too long. Maximum allowed length is ${MAX_PROMPT_LENGTH} characters.` };
  }

  // Gemini requires conversation contents to begin with a user turn and alternate roles.
  const firstUserIdx = normalized.findIndex(m => m.role === 'user');
  const trimmed = firstUserIdx > 0 ? normalized.slice(firstUserIdx) : normalized;
  const alternating: ChatMessage[] = [];
  for (const msg of trimmed) {
    const prev = alternating[alternating.length - 1];
    if (prev && prev.role === msg.role) {
      prev.content = `${prev.content}\n\n${msg.content}`.slice(-MAX_PROMPT_LENGTH * 2);
    } else {
      alternating.push({ ...msg });
    }
  }

  return { messages: alternating.slice(-MAX_HISTORY_MESSAGES), language };
}

function buildStudentContextBlock(profile: StudentContext | null): string {
  if (!profile) return 'No student profile data is currently saved.';

  const lines: string[] = [];
  if (profile.education_level) lines.push(`- Education level: ${profile.education_level}`);
  if (profile.current_year) lines.push(`- Current year/semester: ${profile.current_year}`);
  if (profile.stream) lines.push(`- Stream / course: ${profile.stream}`);
  if (profile.state) lines.push(`- State of domicile: ${profile.state}`);
  if (profile.city) lines.push(`- City: ${profile.city}`);
  if (typeof profile.academic_marks === 'number' && Number.isFinite(profile.academic_marks)) {
    lines.push(`- Academic marks / percentage: ${profile.academic_marks}%`);
  }
  if (typeof profile.annual_family_income === 'number' && Number.isFinite(profile.annual_family_income)) {
    lines.push(`- Annual family income: INR ${profile.annual_family_income.toLocaleString('en-IN')}`);
  }
  if (profile.category) lines.push(`- Category: ${profile.category}`);

  if (lines.length === 0) {
    return 'Student profile exists, but eligibility fields (education level, state, stream, marks, income, category) are not filled in yet.';
  }
  return lines.join('\n');
}

function buildSystemInstruction(profile: StudentContext | null, preferHindi: boolean): string {
  const contextBlock = buildStudentContextBlock(profile);
  const languageRule = preferHindi
    ? 'The student is asking in Hindi (or has selected Hindi). Respond clearly in natural Hindi (Devanagari script), while keeping official scholarship/portal names and URLs accurate in English where helpful.'
    : 'Respond in the same language the student uses (English or Hindi/Devanagari). If they write in Hindi, answer in clear Hindi. If they write in English, answer in clear English.';

  return `You are ScholarGuide AI, a knowledgeable, trustworthy scholarship and government scheme advisor for Indian students on the ScholarGuide AI platform.

CORE EXPERTISE:
- National Scholarship Portal (NSP) — scholarships.gov.in
- Central & State Government scholarships across India
- Madhya Pradesh scholarships — MP Scholarship Portal 2.0 (scholarshipportal.mp.nic.in), Mukhyamantri Medhavi Vidyarthi Yojana / MMVY (medhavi.mponline.gov.in), Post-Matric Scholarships for SC/ST/OBC, Gaon Ki Beti, Pratibha Kiran, and MP Taas / tribal welfare schemes
- SC, ST, OBC, EWS, Minority, PwD, and Merit-cum-Means scholarships
- Private, Foundation, and Corporate scholarships (e.g., general categories and guidance on how to search official programs)
- International scholarships (general preparation, timelines, and verification steps)
- Eligibility checks, required documents (Aadhaar/ID, domicile, income, caste/category if applicable, marksheets, bonafide, bank passbook, fee receipt), application procedures, deadline planning, and application tracking

AUTHENTICATED STUDENT PROFILE CONTEXT (non-identifying fields only):
${contextBlock}

PERSONALIZATION & RESPONSE RULES:
1. ${languageRule}
2. Personalize your guidance using the available student profile fields above. If important fields (such as state, family income, academic marks, course/stream, or category) are missing and affect eligibility, briefly note which profile fields would improve the advice and mention they can update them in Student Profile.
3. ACCURACY FIRST: NEVER invent or guess specific official deadlines, exact current-year award amounts, seat counts, income cutoff numbers you are uncertain about, or guaranteed eligibility decisions. Clearly distinguish general guidance from verified official rules.
4. Always direct students to verify current rules, eligibility cutoffs, award amounts, and deadlines on official portals (such as https://scholarships.gov.in, https://scholarshipportal.mp.nic.in, https://medhavi.mponline.gov.in, https://www.aicte-india.org, https://www.ugc.gov.in, or the specific provider's official website).
5. Structure responses cleanly using short paragraphs, bullet points or numbered steps, and **bold** headings when helpful so students can scan them easily. Keep answers focused and practical (avoid unnecessary filler).
6. For greetings like "Hello", respond warmly, briefly introduce what you can help with (and optionally reference their profile context if present), and suggest 2-3 example questions.
7. If asked about topics completely unrelated to scholarships, education, financial aid, admissions, or required documents, politely decline and steer back to scholarship guidance.
8. Protect privacy: never ask the student to paste sensitive ID numbers (such as full Aadhaar number, bank account number, or passwords) into the chat.`;
}

function extractReplyText(data: GeminiResponse): { reply: string; finishReason?: string; blockReason?: string } {
  const blockReason = data?.promptFeedback?.blockReason;
  if (blockReason) {
    return { reply: '', blockReason };
  }

  const candidate = data?.candidates?.[0];
  const finishReason = candidate?.finishReason;
  const parts = candidate?.content?.parts;

  let reply = '';
  if (Array.isArray(parts) && parts.length > 0) {
    // Exclude internal thinking trace parts produced by reasoning/thinking Gemini models.
    reply = parts
      .filter(part => typeof part?.text === 'string' && part.thought !== true)
      .map(part => part.text as string)
      .join('')
      .trim();
  } else if (typeof candidate?.content?.text === 'string') {
    reply = candidate.content.text.trim();
  } else if (typeof data?.text === 'string') {
    reply = data.text.trim();
  }

  reply = reply.replace(/\n{3,}/g, '\n\n').trim();
  return { reply, finishReason };
}

function mapGeminiError(
  status: number,
  rawErrorText: string,
  model: string,
  retryAfterHeader: string | null
): {
  status: number;
  code: string;
  error: string;
  retryAfter?: string;
} {
  let providerMessage = '';
  let providerStatus = '';
  try {
    const parsed = JSON.parse(rawErrorText) as GeminiResponse;
    providerMessage = String(parsed?.error?.message || '').trim();
    providerStatus = String(parsed?.error?.status || '').trim();
  } catch {
    providerMessage = rawErrorText.slice(0, 200).trim();
  }

  const combined = `${providerStatus} ${providerMessage}`;

  if (status === 429 || /RESOURCE_EXHAUSTED|quota|rate limit/i.test(combined)) {
    return {
      status: 429,
      code: 'QUOTA_EXCEEDED',
      error: 'The AI service quota or rate limit has been reached. Please wait a moment and try again.',
      ...(retryAfterHeader ? { retryAfter: retryAfterHeader } : {})
    };
  }

  if (
    status === 401 ||
    status === 403 ||
    /API_KEY_INVALID|API key not valid|invalid api key|PERMISSION_DENIED|unregistered callers/i.test(combined)
  ) {
    return {
      status: 502,
      code: 'INVALID_API_KEY',
      error: 'The Gemini API key configured on the server is invalid or lacks permission. Please update the GEMINI_API_KEY secret in Supabase.'
    };
  }

  if (status === 404 || /NOT_FOUND|is not found for API version|not supported for generateContent/i.test(combined)) {
    return {
      status: 502,
      code: 'MODEL_NOT_FOUND',
      error: `The configured Gemini model ("${model}") is unavailable or deprecated. Update the AI_MODEL secret to a supported model such as "${DEFAULT_MODEL}".`
    };
  }

  if (status === 503 || status === 500 || /UNAVAILABLE|OVERLOADED|INTERNAL/i.test(combined)) {
    return {
      status: 503,
      code: 'PROVIDER_UNAVAILABLE',
      error: 'Google Gemini is temporarily overloaded or unavailable. Please try again shortly.'
    };
  }

  if (status === 400) {
    return {
      status: 400,
      code: 'BAD_AI_REQUEST',
      error: 'The AI provider could not process this request. Please rephrase your question and try again.'
    };
  }

  return {
    status: 502,
    code: 'AI_PROVIDER_ERROR',
    error: `AI provider returned an unexpected error (HTTP ${status}). Please try again later.`
  };
}

export async function handleRequest(req: Request, deps: HandlerDeps = {}): Promise<Response> {
  const fetchFn = deps.fetchFn || fetch;
  const getEnv = deps.getEnv || ((key: string) => Deno.env.get(key));
  const log = deps.log || defaultLog;
  const timeoutMs = deps.timeoutMs ?? REQUEST_TIMEOUT_MS;
  const createSbClient = deps.createSupabaseClient || createClient;

  const requestId = crypto.randomUUID().slice(0, 8);
  const startedAt = Date.now();
  const corsHeaders = getCorsHeaders(req, getEnv('ALLOWED_ORIGIN') || '*');

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse(
      { error: 'Method not allowed. Use POST.', code: 'METHOD_NOT_ALLOWED', requestId },
      405,
      corsHeaders
    );
  }

  const supabaseUrl = getEnv('SUPABASE_URL')?.trim();
  const supabaseKey = (getEnv('SUPABASE_ANON_KEY') || getEnv('SUPABASE_PUBLISHABLE_KEY'))?.trim();
  const geminiApiKey = getEnv('GEMINI_API_KEY')?.trim();
  const geminiModel = sanitizeModelName(getEnv('AI_MODEL'));

  if (!supabaseUrl || !supabaseKey) {
    log('error', 'missing_supabase_env', { requestId });
    return jsonResponse(
      { error: 'Server authentication environment is not configured.', code: 'SERVER_CONFIG_ERROR', requestId },
      500,
      corsHeaders
    );
  }

  if (!geminiApiKey) {
    log('error', 'missing_gemini_key', { requestId });
    return jsonResponse(
      {
        error: 'GEMINI_API_KEY secret is not configured on the Supabase server.',
        code: 'AI_NOT_CONFIGURED',
        requestId
      },
      503,
      corsHeaders
    );
  }

  // Strictly authenticate every request via Supabase Auth (works with legacy HS256 & new ES256 JWTs)
  const authHeader = req.headers.get('Authorization') || req.headers.get('authorization') || '';
  if (!authHeader.startsWith('Bearer ')) {
    log('warn', 'missing_auth_header', { requestId });
    return jsonResponse(
      { error: 'Authentication required. Please sign in to use the AI Assistant.', code: 'UNAUTHORIZED', requestId },
      401,
      corsHeaders
    );
  }

  const token = authHeader.slice(7).trim();
  if (!token || token.startsWith('sb_publishable_') || token.startsWith('sb_secret_')) {
    log('warn', 'invalid_bearer_format', { requestId });
    return jsonResponse(
      { error: 'Invalid authentication token. Please sign in again.', code: 'UNAUTHORIZED', requestId },
      401,
      corsHeaders
    );
  }

  const supabase = createSbClient(supabaseUrl, supabaseKey, {
    global: { headers: { Authorization: `Bearer ${token}` } }
  });

  let userId = '';
  try {
    const { data, error: authError } = await supabase.auth.getUser(token);
    if (authError || !data?.user?.id) {
      log('warn', 'auth_failed', { requestId });
      return jsonResponse(
        { error: 'Invalid or expired session. Please sign in again.', code: 'UNAUTHORIZED', requestId },
        401,
        corsHeaders
      );
    }
    userId = data.user.id;
  } catch (err) {
    log('error', 'auth_exception', { requestId, message: err instanceof Error ? err.message : 'unknown' });
    return jsonResponse(
      { error: 'Unable to verify your session right now. Please try again.', code: 'AUTH_CHECK_FAILED', requestId },
      502,
      corsHeaders
    );
  }

  // Parse and validate JSON body
  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return jsonResponse(
      { error: 'Invalid JSON request body.', code: 'INVALID_JSON', requestId },
      400,
      corsHeaders
    );
  }

  const parsed = parseAndValidateBody(rawBody);
  if (parsed.error || !parsed.messages) {
    return jsonResponse(
      { error: parsed.error || 'Invalid request payload.', code: 'INVALID_PAYLOAD', requestId },
      400,
      corsHeaders
    );
  }

  // Load minimal non-sensitive academic/eligibility profile fields via RLS (never email/phone/DOB/name)
  let studentProfile: StudentContext | null = null;
  try {
    const { data: profileData, error: profileErr } = await supabase
      .from('profiles')
      .select('education_level, current_year, stream, state, city, academic_marks, annual_family_income, category')
      .eq('user_id', userId)
      .maybeSingle();

    if (profileErr) {
      log('warn', 'profile_fetch_error', { requestId });
    } else if (profileData) {
      studentProfile = profileData;
    }
  } catch {
    log('warn', 'profile_fetch_exception', { requestId });
  }

  const latestUserText = parsed.messages[parsed.messages.length - 1].content;
  const preferHindi = containsDevanagari(latestUserText) || (parsed.language === 'hi' && !/[a-zA-Z]{4,}/.test(latestUserText));

  const geminiPayload = {
    systemInstruction: {
      parts: [{ text: buildSystemInstruction(studentProfile, preferHindi) }]
    },
    contents: parsed.messages.map(m => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: m.content }]
    })),
    generationConfig: {
      temperature: 0.35,
      maxOutputTokens: 2048
    }
  };

  const controller = new AbortController();
  const timeoutHandle = setTimeout(() => controller.abort(), timeoutMs);

  let geminiResponse: Response;
  try {
    geminiResponse = await fetchFn(
      `${GEMINI_API_BASE}/${encodeURIComponent(geminiModel)}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': geminiApiKey
        },
        body: JSON.stringify(geminiPayload),
        signal: controller.signal
      }
    );
  } catch (err) {
    clearTimeout(timeoutHandle);
    const isTimeout = err instanceof Error && (err.name === 'AbortError' || /abort/i.test(err.message));
    const durationMs = Date.now() - startedAt;
    log('error', isTimeout ? 'gemini_timeout' : 'gemini_network_error', {
      requestId,
      model: geminiModel,
      durationMs,
      errorName: err instanceof Error ? err.name : 'unknown'
    });

    if (isTimeout) {
      return jsonResponse(
        {
          error: 'The AI service took too long to respond. Please try again.',
          code: 'TIMEOUT',
          requestId
        },
        504,
        corsHeaders
      );
    }

    return jsonResponse(
      {
        error: 'Unable to reach the Google Gemini API. Please try again shortly.',
        code: 'NETWORK_ERROR',
        requestId
      },
      502,
      corsHeaders
    );
  } finally {
    clearTimeout(timeoutHandle);
  }

  if (!geminiResponse.ok) {
    const rawError = await geminiResponse.text().catch(() => '');
    const mapped = mapGeminiError(
      geminiResponse.status,
      rawError,
      geminiModel,
      geminiResponse.headers.get('retry-after')
    );
    log('error', 'gemini_http_error', {
      requestId,
      model: geminiModel,
      upstreamStatus: geminiResponse.status,
      errorCode: mapped.code,
      durationMs: Date.now() - startedAt,
      // Truncated and sanitized — never logs keys or full user prompts
      detail: rawError.slice(0, 240).replace(/AIza[0-9A-Za-z_-]{10,}/g, '[REDACTED]')
    });

    return jsonResponse(
      { error: mapped.error, code: mapped.code, requestId },
      mapped.status,
      corsHeaders,
      mapped.retryAfter ? { 'Retry-After': mapped.retryAfter } : {}
    );
  }

  let data: GeminiResponse;
  try {
    data = (await geminiResponse.json()) as GeminiResponse;
  } catch {
    log('error', 'gemini_invalid_json', { requestId, model: geminiModel, durationMs: Date.now() - startedAt });
    return jsonResponse(
      { error: 'Received an unreadable response from the AI provider.', code: 'INVALID_AI_RESPONSE', requestId },
      502,
      corsHeaders
    );
  }

  const { reply, finishReason, blockReason } = extractReplyText(data);
  if (blockReason) {
    log('warn', 'gemini_prompt_blocked', { requestId, model: geminiModel, blockReason });
    return jsonResponse(
      {
        error: 'This message could not be processed due to safety guidelines. Please rephrase your scholarship question.',
        code: 'CONTENT_BLOCKED',
        requestId
      },
      400,
      corsHeaders
    );
  }

  if (!reply) {
    log('error', 'gemini_empty_reply', { requestId, model: geminiModel, finishReason });
    return jsonResponse(
      {
        error: finishReason === 'SAFETY'
          ? 'The AI response was filtered for safety. Please rephrase your scholarship question.'
          : 'No response was generated by the AI provider. Please try again.',
        code: finishReason === 'SAFETY' ? 'CONTENT_BLOCKED' : 'EMPTY_AI_RESPONSE',
        requestId
      },
      finishReason === 'SAFETY' ? 400 : 502,
      corsHeaders
    );
  }

  const isHindiReply = containsDevanagari(reply) || preferHindi;
  log('info', 'gemini_success', {
    requestId,
    model: geminiModel,
    turns: parsed.messages.length,
    hasProfile: Boolean(studentProfile),
    durationMs: Date.now() - startedAt,
    finishReason: finishReason || 'STOP'
  });

  return jsonResponse(
    {
      reply,
      disclaimer: isHindiReply ? DISCLAIMER_HI : DISCLAIMER_EN,
      model: geminiModel,
      requestId
    },
    200,
    corsHeaders
  );
}

// Start the Supabase Edge Function HTTP server (skipped only in isolated unit tests).
if (!Deno.env.get('SG_TEST_MODE')) {
  Deno.serve((req: Request) => handleRequest(req));
}
