// AI Assistant Page Controller (authenticated; calls secure backend ONLY)
import { fetchProfile } from './services/profile-service.js';
import { isAIConfigured, askAssistant } from './services/ai-service.js';
import {
  $,
  $$,
  esc,
  pageHead,
  setPage,
  requireAuth,
  wireShellControls,
  renderErrorState
} from './utils/ui.js';

// Conversation history - store messages for potential future use
let conversationHistory = [];
const MAX_HISTORY = 50;

// Preset prompts for quick actions
const PRESET_PROMPTS = [
  { label: 'Common documents', prompt: 'What documents are commonly required for Indian scholarships?' },
  { label: 'Eligibility steps', prompt: 'How should I verify scholarship eligibility?' },
  { label: 'Deadline tips', prompt: 'How can I organise multiple scholarship deadlines?' }
];

// Load conversation from localStorage
function loadConversation() {
  try {
    const saved = localStorage.getItem('sg_ai_conversation');
    if (saved) {
      conversationHistory = JSON.parse(saved);
    }
  } catch (e) {
    conversationHistory = [];
  }
}

// Save conversation to localStorage
function saveConversation() {
  try {
    if (conversationHistory.length > 0) {
      localStorage.setItem('sg_ai_conversation', JSON.stringify(conversationHistory.slice(-MAX_HISTORY)));
    } else {
      localStorage.removeItem('sg_ai_conversation');
    }
  } catch (e) {
    // Ignore storage errors
  }
}

// Add message to history
function addToHistory(role, content) {
  conversationHistory.push({ role, content, timestamp: new Date().toISOString() });
  if (conversationHistory.length > MAX_HISTORY) {
    conversationHistory.shift();
  }
  saveConversation();
}

// Clear conversation history
function clearHistory() {
  conversationHistory = [];
  saveConversation();
}

// Toast helper
function showToast(msg, isError) {
  const t = document.getElementById('toast');
  if (t) {
    t.textContent = msg;
    t.style.opacity = '1';
    clearTimeout(window.__toastTimer);
    window.__toastTimer = setTimeout(() => { t.style.opacity = '0'; }, 2800);
  }
}

// Build the HTML for the chat history
function buildChatHTML() {
  if (conversationHistory.length === 0) {
    if (isAIConfigured) {
      return '<div class="chat-msg">Hello! Ask a question about scholarship preparation, documents, or application planning.</div>';
    }
    return '<div class="chat-msg">Configure your secure AI backend endpoint to enable live responses.</div>';
  }

  // Build the DOM from conversation history
  return conversationHistory.map(msg => {
    const isUser = msg.role === 'user';
    return `<div class="chat-msg ${isUser ? 'user' : ''}">${esc(msg.content)}</div>`;
  }).join('');
}

async function loadAssistant() {
  const auth = await requireAuth();
  if (!auth) return;
  const { user } = auth;

  try {
    const profile = await fetchProfile(user.id).catch(() => null);
    wireShellControls(user, profile);

    // Load saved conversation
    loadConversation();

    setPage(
      pageHead('AI Assistant', 'Get guidance on scholarships, eligibility and applications.') +
      `<section class="panel">
        <div class="panel-head">
          <div>
            <h2>ScholarGuide Assistant</h2>
            <p>${isAIConfigured
              ? 'Connected to Google Gemini AI. AI suggestions are not verified eligibility decisions.'
              : 'No server-side AI backend is configured yet.'}</p>
          </div>
          <span class="status ${isAIConfigured ? 'green' : 'amber'}">${isAIConfigured ? 'Connected' : 'Not configured'}</span>
        </div>

        ${!isAIConfigured
          ? `<div class="alert info">
              AI Assistant is currently disabled because no backend endpoint is configured in <code>JavaScript/config.js</code> (<code>aiEndpoint</code>).
              To enable, deploy <code>supabase/functions/ai-assistant/index.ts</code> with your Gemini API key stored as a server secret (see <code>SUPABASE_SETUP.md</code>).
            </div>`
          : `<div class="notice" style="margin-bottom:12px">AI-generated suggestions are for guidance only and may be inaccurate. Always verify eligibility rules, award amounts, and deadlines on official provider portals.</div>`}

        <div class="chat-box" id="chat">
          ${buildChatHTML()}
        </div>

        <div class="panel-head" style="margin-top:15px;gap:10px">
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            ${PRESET_PROMPTS.map(p =>
              `<button class="btn small prompt" type="button" data-prompt="${esc(p.prompt)}">${esc(p.label)}</button>`
            ).join('')}
          </div>
        </div>

        <form class="chat-compose" id="chat-form">
          <input id="chat-input" placeholder="${isAIConfigured ? 'Ask a scholarship-related question…' : 'AI backend not configured'}" maxlength="1000" autocomplete="off" ${isAIConfigured ? '' : 'disabled'}>
          <button class="btn primary" id="chat-send-btn" type="submit" ${isAIConfigured ? '' : 'disabled'}>Send</button>
        </form>
      </section>`
    );

    const chat = $('#chat');
    const sendBtn = $('#chat-send-btn');
    const input = $('#chat-input');

    const send = async (txt, showLoading) => {
      const prompt = String(txt || '').trim();
      if (!prompt) return;

      // Add user message to history
      addToHistory('user', prompt);
      chat.insertAdjacentHTML('beforeend', `<div class="chat-msg user">${esc(prompt)}</div>`);

      // Show loading indicator
      if (showLoading) {
        chat.insertAdjacentHTML('beforeend', '<div class="chat-msg" id="ai-pending">Thinking…</div>');
      }

      chat.scrollTop = chat.scrollHeight;
      sendBtn.disabled = true;
      input.disabled = true;
      input.value = '';

      try {
        const res = await askAssistant(prompt);

        // Remove loading indicator
        const pending = $('#ai-pending');
        if (pending) pending.remove();

        // Add AI response to history
        addToHistory('assistant', res.reply);

        const disclaimer = res.disclaimer || 'AI suggestion — verify with the official scholarship provider.';
        chat.insertAdjacentHTML('beforeend',
          `<div class="chat-msg">
            <div>${esc(res.reply)}</div>
            <div class="tiny muted" style="margin-top:6px;border-top:1px solid var(--line);padding-top:5px">${esc(disclaimer)}</div>
          </div>`
        );

        showToast('Response received');
      } catch (err) {
        const pending = $('#ai-pending');
        if (pending) pending.remove();
        chat.insertAdjacentHTML('beforeend',
          `<div class="chat-msg" style="border-color:#f5c2c7;color:var(--red)">${esc(err.message || 'Request failed.')}</div>`
        );
        showToast('Error: ' + (err.message || 'Request failed'));
      } finally {
        sendBtn.disabled = false;
        input.disabled = false;
        chat.scrollTop = chat.scrollHeight;
      }
    };

    // Handle form submission
    $('#chat-form').onsubmit = e => {
      e.preventDefault();
      const val = $('#chat-input').value;
      send(val, true);
    };

    // Handle preset button clicks
    $$('.prompt').forEach(btn => {
      btn.onclick = async () => {
        const prompt = btn.dataset.prompt;
        if (prompt) {
          send(prompt, true);
        }
      };
    });

  } catch (err) {
    wireShellControls(user, null);
    renderErrorState('AI Assistant', err.message || 'Unable to initialize AI Assistant.', loadAssistant);
  }
}

document.addEventListener('DOMContentLoaded', loadAssistant);