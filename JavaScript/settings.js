// Settings Page Controller (authenticated)
import { fetchProfile, fetchUserSettings, updateUserSettings } from './services/profile-service.js';
import { resetPassword, signOut } from './services/auth-service.js';
import {
  $,
  esc,
  toast,
  pageHead,
  alertBox,
  setPage,
  icon,
  getLang,
  setLang,
  requireAuth,
  wireShellControls,
  applyUiPreferences,
  renderErrorState
} from './utils/ui.js';

async function loadSettings() {
  const auth = await requireAuth();
  if (!auth) return;
  const { user } = auth;

  try {
    let [profile, settings] = await Promise.all([
      fetchProfile(user.id),
      fetchUserSettings(user.id)
    ]);

    applyUiPreferences(settings);
    wireShellControls(user, profile, nextTheme => {
      settings.theme = nextTheme;
      const darkToggle = $('#dark-toggle');
      if (darkToggle) darkToggle.checked = nextTheme === 'dark';
    });

    const displayName = (profile?.full_name || user.email || 'Student').trim();
    const initials = (displayName[0] || 'S').toUpperCase();
    const activeLang = getLang();

    setPage(
      pageHead('Settings', 'Manage your workspace appearance, language, reminders, and account security.') +
      `<div id="settings-feedback"></div>
      <div class="grid grid-2">
        <section class="panel">
          <div class="panel-head"><div><h2>Appearance &amp; preferences</h2><p>Synced securely across devices via Supabase.</p></div></div>
          <label class="toggle-row">
            <span><b>Dark workspace theme</b><small>Easy on the eyes during late-night scholarship research.</small></span>
            <span class="switch"><input type="checkbox" id="dark-toggle" ${settings.theme === 'dark' ? 'checked' : ''}><span class="switch-track"></span></span>
          </label>
          <label class="toggle-row">
            <span><b>Compact table spacing</b><small>Fit more applications and documents on screen.</small></span>
            <span class="switch"><input type="checkbox" id="compact-toggle" ${settings.compact_view ? 'checked' : ''}><span class="switch-track"></span></span>
          </label>
          <label class="toggle-row">
            <span><b>Deadline reminder prompts</b><small>Show in-app alerts when saved deadlines are within 45 days.</small></span>
            <span class="switch"><input type="checkbox" id="notify-toggle" ${settings.notification_preferences !== false ? 'checked' : ''}><span class="switch-track"></span></span>
          </label>
          <div class="toggle-row" style="cursor:default">
            <span><b>Interface language</b><small>Switch navigation and guidance between English and हिंदी.</small></span>
            <select id="lang-select" class="form-control" style="width:auto;min-width:130px">
              <option value="en" ${activeLang === 'en' ? 'selected' : ''}>English</option>
              <option value="hi" ${activeLang === 'hi' ? 'selected' : ''}>हिंदी (Hindi)</option>
            </select>
          </div>
          <div class="row" style="margin-top:18px">
            <button type="button" class="btn primary" id="save-settings">${icon('check')} Save preferences</button>
          </div>
        </section>

        <section class="panel">
          <div class="panel-head"><div><h2>Account &amp; security</h2><p>Manage your signed-in student session.</p></div></div>
          <div class="info-item" style="display:flex;align-items:center;gap:12px;margin-bottom:18px">
            <div class="avatar" style="width:42px;height:42px;font-size:16px">${esc(initials)}</div>
            <div style="min-width:0">
              <b style="margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(displayName)}</b>
              <small>${esc(user.email || 'Student account')}</small>
            </div>
          </div>
          <div class="grid">
            <button type="button" class="btn" id="send-reset-btn">${icon('lock')} Send password reset email</button>
            <button type="button" class="btn danger" id="settings-logout-btn">${icon('logout')} Sign out of this device</button>
          </div>
          <p class="tiny muted" style="margin-top:16px;line-height:1.55">Your data is isolated by PostgreSQL Row Level Security. To delete your account and stored documents permanently, contact your project administrator.</p>
        </section>
      </div>`
    );

    const feedback = $('#settings-feedback');

    const savePrefs = async (patch, successMsg) => {
      feedback.innerHTML = '';
      try {
        settings = await updateUserSettings(user.id, patch);
        applyUiPreferences(settings);
        toast(successMsg, 'success');
      } catch (err) {
        feedback.innerHTML = alertBox(err.message || 'Could not save settings.', 'error');
      }
    };

    $('#dark-toggle').onchange = e => {
      const next = e.target.checked ? 'dark' : 'light';
      savePrefs({ theme: next }, next === 'dark' ? 'Dark theme saved' : 'Light theme saved');
    };

    $('#compact-toggle').onchange = e => {
      savePrefs({ compact_view: e.target.checked }, e.target.checked ? 'Compact spacing enabled' : 'Standard spacing enabled');
    };

    $('#notify-toggle').onchange = e => {
      savePrefs({ notification_preferences: e.target.checked }, e.target.checked ? 'Deadline reminders enabled' : 'Deadline reminders disabled');
    };

    $('#lang-select').onchange = e => {
      const next = setLang(e.target.value);
      toast(next === 'hi' ? 'भाषा हिंदी में बदली गई' : 'Language switched to English', 'info');
    };

    $('#save-settings').onclick = async () => {
      const btn = $('#save-settings');
      btn.disabled = true;
      btn.textContent = 'Saving…';
      await savePrefs({
        theme: $('#dark-toggle').checked ? 'dark' : 'light',
        compact_view: $('#compact-toggle').checked,
        notification_preferences: $('#notify-toggle').checked
      }, 'All settings saved to Supabase');
      btn.disabled = false;
      btn.innerHTML = `${icon('check')} Save preferences`;
    };

    $('#send-reset-btn').onclick = async () => {
      const btn = $('#send-reset-btn');
      btn.disabled = true;
      btn.textContent = 'Sending…';
      try {
        await resetPassword(user.email);
        feedback.innerHTML = alertBox('Password reset link sent to your email address.', 'success');
      } catch (err) {
        feedback.innerHTML = alertBox(err.message || 'Could not send reset link.', 'error');
      } finally {
        btn.disabled = false;
        btn.innerHTML = `${icon('lock')} Send password reset email`;
      }
    };

    $('#settings-logout-btn').onclick = async () => {
      const btn = $('#settings-logout-btn');
      btn.disabled = true;
      btn.textContent = 'Signing out…';
      try {
        await signOut();
        window.location.replace('login.html');
      } catch (err) {
        btn.disabled = false;
        btn.innerHTML = `${icon('logout')} Sign out of this device`;
        toast('Sign out failed: ' + err.message, 'error');
      }
    };
  } catch (err) {
    wireShellControls(user, null);
    renderErrorState('Settings', err.message || 'Unable to load settings.', loadSettings);
  }
}

document.addEventListener('DOMContentLoaded', loadSettings);
