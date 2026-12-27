// Settings Page Controller (authenticated)
import { fetchProfile, fetchUserSettings, updateUserSettings } from './services/profile-service.js';
import { resetPassword, signOut } from './services/auth-service.js';
import {
  $,
  esc,
  toast,
  pageHead,
  setPage,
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

    setPage(
      pageHead('Settings', 'Manage your workspace preferences and account security.') +
      `<div id="settings-feedback"></div>
      <div class="grid grid-2">
        <section class="panel">
          <h2>Appearance & preferences</h2>
          <p class="muted tiny" style="margin:6px 0 15px">Preferences are saved in your Supabase account and synced across devices.</p>
          <label class="check-row">
            <input type="checkbox" id="dark-toggle" ${settings.theme === 'dark' ? 'checked' : ''}>
            <span>Use dark workspace theme</span>
          </label>
          <label class="check-row">
            <input type="checkbox" id="compact-toggle" ${settings.compact_view ? 'checked' : ''}>
            <span>Use compact table spacing</span>
          </label>
          <label class="check-row">
            <input type="checkbox" id="notify-toggle" ${settings.notification_preferences !== false ? 'checked' : ''}>
            <span>Show in-app deadline reminder prompts</span>
          </label>
          <div class="row" style="margin-top:16px">
            <button class="btn primary" id="save-settings">Save preferences</button>
          </div>
        </section>
        <section class="panel">
          <h2>Account</h2>
          <p class="muted tiny" style="margin:6px 0 15px">Signed in as <b>${esc(user.email || 'Student')}</b></p>
          <div class="grid">
            <button class="btn" id="send-reset-btn">Send password reset email</button>
            <button class="btn danger" id="settings-logout-btn">Sign out of this device</button>
          </div>
          <p class="tiny muted" style="margin-top:14px">To delete your account and stored data permanently, contact your project administrator.</p>
        </section>
      </div>`
    );

    const feedback = $('#settings-feedback');

    const savePrefs = async (patch, successMsg) => {
      feedback.innerHTML = '';
      try {
        settings = await updateUserSettings(user.id, patch);
        applyUiPreferences(settings);
        toast(successMsg);
      } catch (err) {
        feedback.innerHTML = `<div class="alert error" role="alert">${esc(err.message || 'Could not save settings.')}</div>`;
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
      btn.textContent = 'Save preferences';
    };

    $('#send-reset-btn').onclick = async () => {
      const btn = $('#send-reset-btn');
      btn.disabled = true;
      btn.textContent = 'Sending…';
      try {
        await resetPassword(user.email);
        feedback.innerHTML = '<div class="alert success">Password reset link sent to your email address.</div>';
      } catch (err) {
        feedback.innerHTML = `<div class="alert error">${esc(err.message || 'Could not send reset link.')}</div>`;
      } finally {
        btn.disabled = false;
        btn.textContent = 'Send password reset email';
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
        btn.textContent = 'Sign out of this device';
        toast('Sign out failed: ' + err.message);
      }
    };
  } catch (err) {
    wireShellControls(user, null);
    renderErrorState('Settings', err.message || 'Unable to load settings.', loadSettings);
  }
}

document.addEventListener('DOMContentLoaded', loadSettings);
