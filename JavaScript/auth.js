// Login, Signup, Password Reset, and Recovery Controller
import { isSupabaseConfigured, getConfigError } from './services/supabase.js';
import {
  signUp,
  signIn,
  resetPassword,
  updatePassword,
  getCurrentUser,
  onAuthStateChange
} from './services/auth-service.js';
import { $, $$, icon, alertBox, applyUiPreferences } from './utils/ui.js';

function showMessage(container, text, kind = 'error') {
  if (!container) return;
  container.innerHTML = text ? alertBox(text, kind) : '';
}

function getSafeNextUrl() {
  const raw = new URLSearchParams(window.location.search).get('next') || '';
  // Allow only simple relative HTML filenames in this app (prevents open redirects)
  if (/^[a-zA-Z0-9_-]+\.html(\?[a-zA-Z0-9_=&%-]*)?$/.test(raw)) {
    return raw;
  }
  return 'dashboard.html';
}

document.addEventListener('DOMContentLoaded', async () => {
  applyUiPreferences();

  // Wire theme toggle on auth pages
  const themeBtn = $('#theme-toggle');
  if (themeBtn) {
    themeBtn.onclick = () => {
      const next = document.body.classList.contains('dark') ? 'light' : 'dark';
      applyUiPreferences({ theme: next });
    };
  }

  // Wire password visibility toggles
  $$('[data-toggle-pass]').forEach(btn => {
    const targetId = btn.dataset.togglePass;
    const input = document.getElementById(targetId);
    if (!input) return;
    btn.innerHTML = icon('eye');
    btn.onclick = () => {
      const showing = input.type === 'text';
      input.type = showing ? 'password' : 'text';
      btn.innerHTML = icon(showing ? 'eye' : 'eyeOff');
      btn.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
    };
  });

  const mode = document.body.dataset.authMode || (window.location.pathname.endsWith('signup.html') ? 'signup' : 'login');
  const feedback = $('#auth-feedback');
  const form = $('#auth-form');
  const submitBtn = $('#auth-submit');
  const resetToggle = $('#forgot-password-btn');
  const resetForm = $('#reset-form');
  const recoveryForm = $('#recovery-form');

  if (!isSupabaseConfigured) {
    showMessage(feedback, getConfigError() || 'Supabase is not configured. Edit JavaScript/config.js first.', 'info');
    if (submitBtn) submitBtn.disabled = true;
    return;
  }

  // Handle PASSWORD_RECOVERY callback from Supabase reset email link
  onAuthStateChange(event => {
    if (event === 'PASSWORD_RECOVERY' && recoveryForm) {
      if (form) form.hidden = true;
      if (resetForm) resetForm.hidden = true;
      recoveryForm.hidden = false;
      const title = $('#auth-title');
      const desc = $('#auth-desc');
      if (title) title.textContent = 'Set a new password';
      if (desc) desc.textContent = 'Choose a strong password for your ScholarGuide AI account.';
      showMessage(feedback, 'Reset link verified. Enter your new password below.', 'info');
    }
  });

  // Redirect authenticated users away from login/signup unless resetting password
  const hashIsRecovery = /type=recovery/i.test(window.location.hash);
  if (!hashIsRecovery) {
    try {
      const user = await getCurrentUser();
      if (user) {
        window.location.replace(getSafeNextUrl());
        return;
      }
    } catch {
      // Let user sign in manually if session check fails
    }
  }

  if (form) {
    form.addEventListener('submit', async e => {
      e.preventDefault();
      showMessage(feedback, '');
      const email = $('#auth-email')?.value.trim() || '';
      const password = $('#auth-password')?.value || '';
      const fullName = $('#auth-name')?.value.trim() || '';

      if (mode === 'signup' && !fullName) {
        showMessage(feedback, 'Please enter your full name.');
        return;
      }
      if (!email || !password) {
        showMessage(feedback, 'Please enter your email address and password.');
        return;
      }

      const defaultLabel = submitBtn.textContent;
      submitBtn.disabled = true;
      submitBtn.textContent = mode === 'signup' ? 'Creating account…' : 'Signing in…';

      try {
        if (mode === 'signup') {
          const data = await signUp(email, password, fullName);
          if (data.session) {
            window.location.replace(getSafeNextUrl());
          } else {
            showMessage(
              feedback,
              'Account created! Please check your email inbox to confirm your address before logging in.',
              'success'
            );
            form.reset();
          }
        } else {
          await signIn(email, password);
          window.location.replace(getSafeNextUrl());
        }
      } catch (err) {
        showMessage(feedback, err.message || 'Authentication failed. Please try again.');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = defaultLabel;
      }
    });
  }

  if (resetToggle && resetForm) {
    resetToggle.addEventListener('click', () => {
      const showingReset = !resetForm.hidden;
      resetForm.hidden = showingReset;
      if (form) form.hidden = !showingReset;
      resetToggle.textContent = showingReset ? 'Forgot password?' : 'Back to log in';
      showMessage(feedback, '');
      if (!showingReset && $('#auth-email')?.value && $('#reset-email')) {
        $('#reset-email').value = $('#auth-email').value.trim();
      }
    });
  }

  if (resetForm) {
    resetForm.addEventListener('submit', async e => {
      e.preventDefault();
      showMessage(feedback, '');
      const btn = $('#reset-submit');
      const email = $('#reset-email')?.value.trim() || '';
      if (!email) {
        showMessage(feedback, 'Please enter your email address.');
        return;
      }
      btn.disabled = true;
      btn.textContent = 'Sending link…';
      try {
        await resetPassword(email);
        showMessage(
          feedback,
          'If an account exists for that email, a password reset link has been sent.',
          'success'
        );
      } catch (err) {
        showMessage(feedback, err.message || 'Could not send reset email.');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Send reset link';
      }
    });
  }

  if (recoveryForm) {
    recoveryForm.addEventListener('submit', async e => {
      e.preventDefault();
      showMessage(feedback, '');
      const btn = $('#recovery-submit');
      const newPass = $('#recovery-password')?.value || '';
      const confirmPass = $('#recovery-confirm')?.value || '';
      if (newPass.length < 6) {
        showMessage(feedback, 'Password must be at least 6 characters.');
        return;
      }
      if (newPass !== confirmPass) {
        showMessage(feedback, 'Passwords do not match.');
        return;
      }
      btn.disabled = true;
      btn.textContent = 'Updating…';
      try {
        await updatePassword(newPass);
        showMessage(feedback, 'Password updated! Redirecting to dashboard…', 'success');
        setTimeout(() => { window.location.replace('dashboard.html'); }, 1200);
      } catch (err) {
        showMessage(feedback, err.message || 'Could not update password.');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Update password';
      }
    });
  }
});
