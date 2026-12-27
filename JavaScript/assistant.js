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

async function loadAssistant() {
  const auth = await requireAuth();
  if (!auth) return;
  const { user } = auth;

  try {
    const profile = await fetchProfile(user.id).catch(() => null);
    wireShellControls(user, profile);

    setPage(
      pageHead('AI Assistant', 'Get scholarship preparation guidance through a secure server-side AI endpoint.') +
      `<section class="panel">
        <div class="panel-head">
          <div>
            <h2>ScholarGuide Assistant</h2>
            <p>${isAIConfigured
              ? 'Connected to your configured backend endpoint. AI suggestions are not verified eligibility decisions.'
              : 'No server-side AI backend is configured yet.'}</p>
          </div>
          <span class="status ${isAIConfigured ? 'green' : 'amber'}">${isAIConfigured ? 'Backend configured' : 'Not configured'}</span>
        </div>
        ${!isAIConfigured
          ? `<div class="alert info">
              AI Assistant is currently disabled because no backend endpoint is configured in <code>JavaScript/config.js</code> (<code>aiEndpoint</code>).
              To keep API keys safe, this app never calls AI providers directly from the browser. Deploy <code>supabase/functions/ai-assistant/index.ts</code> with your provider key stored as a server secret (see <code>SUPABASE_SETUP.md</code>).
            </div>`
          : `<div class="notice" style="margin-bottom:12px">AI-generated suggestions are for guidance only and may be inaccurate. Always verify eligibility rules, award amounts, and deadlines on official provider portals.</div>`}
        <div class="chat-box" id="chat">
          <div class="chat-msg">
            ${isAIConfigured
              ? 'Hello! Ask a question about scholarship preparation, documents, or application planning.'
              : 'Configure your secure AI backend endpoint to enable live responses.'}
          </div>
        </div>
        <div class="row" style="margin:10px 0">
          <button class="btn small prompt" type="button" data-prompt="What documents are commonly required for Indian scholarships?" ${isAIConfigured ? '' : 'disabled'}>Common documents</button>
          <button class="btn small prompt" type="button" data-prompt="How should I verify scholarship eligibility?" ${isAIConfigured ? '' : 'disabled'}>Eligibility steps</button>
          <button class="btn small prompt" type="button" data-prompt="How can I organise multiple scholarship deadlines?" ${isAIConfigured ? '' : 'disabled'}>Deadline tips</button>
        </div>
        <form class="chat-compose" id="chat-form">
          <input id="chat-input" placeholder="${isAIConfigured ? 'Ask a scholarship-related question…' : 'AI backend not configured'}" maxlength="1000" autocomplete="off" ${isAIConfigured ? '' : 'disabled'}>
          <button class="btn primary" id="chat-send-btn" type="submit" ${isAIConfigured ? '' : 'disabled'}>Send</button>
        </form>
      </section>`
    );

    const chat = $('#chat');
    const send = async txt => {
      const prompt = String(txt || '').trim();
      if (!prompt) return;
      const sendBtn = $('#chat-send-btn');
      const input = $('#chat-input');
      chat.insertAdjacentHTML('beforeend', `<div class="chat-msg user">${esc(prompt)}</div>`);
      chat.insertAdjacentHTML('beforeend', '<div class="chat-msg" id="ai-pending">Thinking…</div>');
      chat.scrollTop = chat.scrollHeight;
      sendBtn.disabled = true;
      input.disabled = true;

      try {
        const res = await askAssistant(prompt);
        const pending = $('#ai-pending');
        if (pending) pending.remove();
        const disclaimer = res.disclaimer || 'AI suggestion — verify with the official scholarship provider.';
        chat.insertAdjacentHTML('beforeend', `<div class="chat-msg"><div>${esc(res.reply)}</div><div class="tiny muted" style="margin-top:6px;border-top:1px solid var(--line);padding-top:5px">${esc(disclaimer)}</div></div>`);
      } catch (err) {
        const pending = $('#ai-pending');
        if (pending) pending.remove();
        chat.insertAdjacentHTML('beforeend', `<div class="chat-msg" style="border-color:#f5c2c7;color:var(--red)">${esc(err.message || 'Request failed.')}</div>`);
      } finally {
        sendBtn.disabled = !isAIConfigured;
        input.disabled = !isAIConfigured;
        chat.scrollTop = chat.scrollHeight;
      }
    };

    $('#chat-form').onsubmit = e => {
      e.preventDefault();
      const val = $('#chat-input').value;
      $('#chat-input').value = '';
      send(val);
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
