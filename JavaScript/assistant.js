// AI Assistant Page Controller (authenticated; calls secure backend ONLY)
import { fetchProfile } from './services/profile-service.js';
import { isAIConfigured, askAssistant } from './services/ai-service.js';
import {
  $,
  $$,
  esc,
  pageHead,
  alertBox,
  noticeBox,
  setPage,
  icon,
  toast,
  showConfirmModal,
  requireAuth,
  wireShellControls,
  renderErrorState
} from './utils/ui.js';

let conversationHistory = [];
const MAX_HISTORY = 50;

const PRESET_PROMPTS = [
  { label: 'Common documents', prompt: 'What documents are commonly required for Indian scholarships?' },
  { label: 'Eligibility steps', prompt: 'How should I verify scholarship eligibility?' },
  { label: 'Deadline tips', prompt: 'How can I organise multiple scholarship deadlines?' },
  { label: 'हिंदी मार्गदर्शन', prompt: 'भारतीय छात्रों के लिए छात्रवृत्ति आवेदन करते समय किन दस्तावेज़ों की ज़रूरत होती है?' }
];

function loadConversation() {
  try {
    const saved = localStorage.getItem('sg_ai_conversation');
    conversationHistory = saved ? JSON.parse(saved) : [];
  } catch {
    conversationHistory = [];
  }
}

function saveConversation() {
  try {
    if (conversationHistory.length > 0) {
      localStorage.setItem('sg_ai_conversation', JSON.stringify(conversationHistory.slice(-MAX_HISTORY)));
    } else {
      localStorage.removeItem('sg_ai_conversation');
    }
  } catch {
    // Ignore storage errors
  }
}

function addToHistory(role, content) {
  conversationHistory.push({ role, content, timestamp: new Date().toISOString() });
  if (conversationHistory.length > MAX_HISTORY) conversationHistory.shift();
  saveConversation();
}

// Safely escape HTML first, then apply lightweight markdown-like formatting (bold, bullets, paragraphs)
function formatReplySafe(text) {
  const safe = esc(text);
  const lines = safe.split(/\r?\n/);
  let html = '';
  let inList = false;

  for (const rawLine of lines) {
    const line = rawLine.trim().replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    if (/^[-•*]\s+/.test(line)) {
      if (!inList) {
        html += '<ul>';
        inList = true;
      }
      html += `<li>${line.replace(/^[-•*]\s+/, '')}</li>`;
    } else {
      if (inList) {
        html += '</ul>';
        inList = false;
      }
      if (line) html += `<p>${line}</p>`;
    }
  }
  if (inList) html += '</ul>';
  return html || `<p>${safe}</p>`;
}

function renderMessageRow(role, content, { userInitial = 'S', disclaimer = '' } = {}) {
  const isUser = role === 'user';
  return `<div class="chat-row ${isUser ? 'user' : ''}">
    <div class="chat-avatar" aria-hidden="true">${isUser ? esc(userInitial) : icon('sparkles')}</div>
    <div class="chat-msg ${isUser ? 'user' : ''}">
      ${isUser ? esc(content) : formatReplySafe(content)}
      ${disclaimer ? `<div class="chat-disclaimer">${icon('info')}<span>${esc(disclaimer)}</span></div>` : ''}
    </div>
  </div>`;
}

async function loadAssistant() {
  const auth = await requireAuth();
  if (!auth) return;
  const { user } = auth;

  try {
    const profile = await fetchProfile(user.id).catch(() => null);
    wireShellControls(user, profile);
    loadConversation();

    const userInitial = ((profile?.full_name || user.email || 'S').trim()[0] || 'S').toUpperCase();

    const buildChatHTML = () => {
      if (!conversationHistory.length) {
        const welcome = isAIConfigured
          ? 'Hello! Ask me anything about scholarship preparation, common documents, eligibility checks, or organizing deadlines. You can ask in English or हिंदी.'
          : 'Configure your secure AI backend endpoint in JavaScript/config.js to enable live responses.';
        return renderMessageRow('assistant', welcome, { userInitial });
      }
      return conversationHistory.map(m => renderMessageRow(m.role, m.content, { userInitial })).join('');
    };

    setPage(
      pageHead(
        'AI Assistant',
        'Ask questions in English or हिंदी about scholarships, eligibility checks, and application prep.',
        `<button type="button" class="btn small" id="clear-chat-btn">${icon('trash')} Clear chat</button>`
      ) +
      `<div class="chat-layout">
        <section class="panel">
          <div class="panel-head">
            <div>
              <h2>ScholarGuide Assistant</h2>
              <p>${isAIConfigured
                ? 'Connected securely to Google Gemini via Supabase Edge Function.'
                : 'No server-side AI backend endpoint is configured yet.'}</p>
            </div>
            <span class="status ${isAIConfigured ? 'green' : 'amber'}">${isAIConfigured ? '<span class="live-dot" aria-hidden="true"></span>' : icon('alert')} ${isAIConfigured ? 'Connected' : 'Not configured'}</span>
          </div>

          ${!isAIConfigured
            ? alertBox('AI Assistant is currently disabled because no backend endpoint is configured in JavaScript/config.js (aiEndpoint). Deploy supabase/functions/ai-assistant/index.ts with your Gemini API key stored as a server secret.', 'info')
            : `<div style="margin-bottom:12px">${noticeBox('AI suggestions are for guidance only. Always verify eligibility rules, award amounts, and deadlines on official provider portals.')}</div>`}

          <div class="chat-box" id="chat" role="log" aria-live="polite">
            ${buildChatHTML()}
          </div>

          <div class="chip-bar" style="margin:14px 0 0">
            ${PRESET_PROMPTS.map(p =>
              `<button class="chip prompt" type="button" data-prompt="${esc(p.prompt)}" ${isAIConfigured ? '' : 'disabled'}>${esc(p.label)}</button>`
            ).join('')}
          </div>

          <form class="chat-compose" id="chat-form">
            <input id="chat-input" placeholder="${isAIConfigured ? 'Ask a scholarship question in English or हिंदी…' : 'AI backend not configured'}" maxlength="1000" autocomplete="off" ${isAIConfigured ? '' : 'disabled'}>
            <button class="btn primary" id="chat-send-btn" type="submit" ${isAIConfigured ? '' : 'disabled'}>${icon('send')} Send</button>
          </form>
        </section>

        <aside class="grid">
          <section class="panel">
            <div class="panel-head"><div><h2>Official portals</h2><p>Always verify scheme rules directly</p></div></div>
            <div>
              <a class="check-row" href="https://scholarships.gov.in" target="_blank" rel="noopener noreferrer">
                <span class="check-icon">${icon('landmark')}</span>
                <span><b>National Scholarship Portal</b><small>scholarships.gov.in</small></span>
                <span class="muted" style="margin-left:auto">${icon('external')}</span>
              </a>
              <a class="check-row" href="https://www.aicte-india.org" target="_blank" rel="noopener noreferrer">
                <span class="check-icon green">${icon('graduation')}</span>
                <span><b>AICTE India</b><small>aicte-india.org</small></span>
                <span class="muted" style="margin-left:auto">${icon('external')}</span>
              </a>
              <a class="check-row" href="https://www.ugc.gov.in" target="_blank" rel="noopener noreferrer">
                <span class="check-icon purple">${icon('award')}</span>
                <span><b>University Grants Commission</b><small>ugc.gov.in</small></span>
                <span class="muted" style="margin-left:auto">${icon('external')}</span>
              </a>
            </div>
          </section>

          <section class="panel">
            <div class="panel-head"><div><h2>Your context</h2><p>Quick reminder while chatting</p></div></div>
            <div class="info-list" style="grid-template-columns:1fr">
              <div class="info-item"><small>Study level</small><b>${esc(profile?.education_level || 'Not set yet')}</b></div>
              <div class="info-item"><small>Domicile state</small><b>${esc(profile?.state || 'Not set yet')}</b></div>
              <div class="info-item"><small>Stream</small><b>${esc(profile?.stream || 'Not set yet')}</b></div>
            </div>
            <a class="btn soft small full" href="profile.html" style="margin-top:12px">Update profile</a>
          </section>
        </aside>
      </div>`
    );

    const chat = $('#chat');
    const sendBtn = $('#chat-send-btn');
    const input = $('#chat-input');
    chat.scrollTop = chat.scrollHeight;

    const send = async txt => {
      const prompt = String(txt || '').trim();
      if (!prompt || !isAIConfigured) return;

      addToHistory('user', prompt);
      chat.insertAdjacentHTML('beforeend', renderMessageRow('user', prompt, { userInitial }));
      chat.insertAdjacentHTML('beforeend', `<div class="chat-row" id="ai-pending"><div class="chat-avatar">${icon('sparkles')}</div><div class="chat-msg"><div class="typing-dots" aria-label="Thinking"><span></span><span></span><span></span></div></div></div>`);
      chat.scrollTop = chat.scrollHeight;

      sendBtn.disabled = true;
      input.disabled = true;
      input.value = '';

      try {
        const res = await askAssistant(prompt);
        $('#ai-pending')?.remove();
        addToHistory('assistant', res.reply);
        const disclaimer = res.disclaimer || 'AI suggestion — verify with the official scholarship provider.';
        chat.insertAdjacentHTML('beforeend', renderMessageRow('assistant', res.reply, { userInitial, disclaimer }));
        toast('Response received', 'success');
      } catch (err) {
        $('#ai-pending')?.remove();
        chat.insertAdjacentHTML('beforeend',
          `<div class="chat-row"><div class="chat-avatar">${icon('alert')}</div><div class="chat-msg" style="border-color:var(--red-border);color:var(--red)">${esc(err.message || 'Request failed.')}</div></div>`
        );
        toast(err.message || 'Request failed', 'error');
      } finally {
        sendBtn.disabled = false;
        input.disabled = false;
        input.focus();
        chat.scrollTop = chat.scrollHeight;
      }
    };

    $('#clear-chat-btn').onclick = async () => {
      if (!conversationHistory.length) return;
      const ok = await showConfirmModal({
        title: 'Clear conversation history?',
        message: 'This removes the chat history stored in this browser.',
        confirmText: 'Clear chat',
        danger: true
      });
      if (!ok) return;
      conversationHistory = [];
      saveConversation();
      chat.innerHTML = buildChatHTML();
      toast('Chat cleared', 'info');
    };

    $('#chat-form').onsubmit = e => {
      e.preventDefault();
      send(input.value);
    };

    $$('.prompt').forEach(btn => {
      btn.onclick = () => send(btn.dataset.prompt);
    });
  } catch (err) {
    wireShellControls(user, null);
    renderErrorState('AI Assistant', err.message || 'Unable to initialize AI Assistant.', loadAssistant);
  }
}

document.addEventListener('DOMContentLoaded', loadAssistant);
