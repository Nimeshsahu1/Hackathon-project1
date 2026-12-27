// Shared UI, Auth Guard, and Domain Helpers for ScholarGuide AI
import { isSupabaseConfigured, getConfigError } from '../services/supabase.js';
import { getCurrentUser, signOut, onAuthStateChange } from '../services/auth-service.js';
import { fetchUserSettings, updateUserSettings } from '../services/profile-service.js';
import { PROFILE_COMPLETION_FIELDS } from './constants.js';

export const $ = s => document.querySelector(s);
export const $$ = s => [...document.querySelectorAll(s)];

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

export function safeHttpUrl(url) {
  if (!url) return '';
  try {
    const parsed = new URL(String(url));
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : '';
  } catch {
    return '';
  }
}

export const hasVal = v => v !== undefined && v !== null && String(v).trim() !== '';
export const money = n => '₹' + Number(n || 0).toLocaleString('en-IN');
export const parseDue = d => new Date(String(d).split('T')[0] + 'T23:59:59');
export const daysUntil = d => Math.ceil((parseDue(d) - new Date()) / 86400000);

export function formatBytes(bytes) {
  const n = Number(bytes || 0);
  if (!n) return '—';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

export function toast(msg) {
  let t = $('#toast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'toast';
    document.body.append(t);
  }
  t.textContent = msg;
  t.style.opacity = '1';
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => { t.style.opacity = '0'; }, 2800);
}

export function pageHead(title, desc, action = '') {
  return `<div class="page-heading"><div><div class="eyebrow">Student workspace</div><h1>${esc(title)}</h1><p>${esc(desc)}</p></div>${action}</div>`;
}

export function stat(label, value, sub, icon, cl = '') {
  return `<div class="stat-card"><div><label>${esc(label)}</label><strong>${esc(value)}</strong><small>${esc(sub)}</small></div><div class="stat-icon ${esc(cl)}">${icon}</div></div>`;
}

export function setPage(html) {
  const el = $('#page-content');
  if (el) el.innerHTML = html;
}

export function alertBox(message, kind = 'error') {
  return `<div class="alert ${esc(kind)}" role="alert">${esc(message)}</div>`;
}

export function renderSetupNotice(title = 'Supabase configuration required') {
  const err = getConfigError() || 'Add your Supabase URL and publishable/anon key to JavaScript/config.js.';
  setPage(
    pageHead(title, 'Connect your Supabase project to enable live authentication, database storage, and document uploads.') +
    `<div class="panel">
      ${alertBox(err, 'info')}
      <p class="muted tiny" style="margin:14px 0 10px">Steps to configure:</p>
      <ol class="tiny muted" style="line-height:1.8;padding-left:18px;margin:0 0 14px">
        <li>Create a Supabase project and run <code>database/schema.sql</code>, <code>database/policies.sql</code>, and <code>database/seed.sql</code> in the SQL Editor.</li>
        <li>Copy your Project URL and publishable/anon key into <code>JavaScript/config.js</code> (never use <code>service_role</code>).</li>
        <li>Reload this page. See <code>SUPABASE_SETUP.md</code> for full instructions.</li>
      </ol>
      <a class="btn primary small" href="index.html">Back to home</a>
    </div>`
  );
}

export function renderErrorState(title, message, retryFn) {
  setPage(
    pageHead(title, 'Something went wrong while loading this page.') +
    `<div class="panel">
      ${alertBox(message || 'Unable to complete the request. Please try again.', 'error')}
      ${retryFn ? '<button class="btn primary small" id="retry-btn" style="margin-top:12px">Try again</button>' : ''}
    </div>`
  );
  if (retryFn && $('#retry-btn')) $('#retry-btn').onclick = retryFn;
}

// Non-sensitive UI preference cache only (Supabase user_settings is source of truth)
export function applyUiPreferences({ theme, compact_view } = {}) {
  const activeTheme = theme === 'dark' || theme === 'light' ? theme : (localStorage.getItem('sg_ui_theme') || 'light');
  const activeCompact = typeof compact_view === 'boolean' ? compact_view : (localStorage.getItem('sg_ui_compact') === 'true');
  localStorage.setItem('sg_ui_theme', activeTheme);
  localStorage.setItem('sg_ui_compact', String(activeCompact));
  document.body.classList.toggle('dark', activeTheme === 'dark');
  document.body.classList.toggle('compact', activeCompact);
  const btn = $('#theme-toggle');
  if (btn) {
    btn.textContent = activeTheme === 'dark' ? '☾' : '☼';
    btn.title = activeTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
  }
}

export function wireShellControls(user, profile, onThemeChange) {
  const displayName = (profile?.full_name || user?.user_metadata?.full_name || user?.email || 'Guest').trim();
  const initial = (displayName[0] || 'S').toUpperCase();

  ['side-name', 'top-name'].forEach(id => {
    const el = $('#' + id);
    if (el) el.textContent = displayName;
  });
  ['side-avatar', 'top-avatar'].forEach(id => {
    const el = $('#' + id);
    if (el) el.textContent = initial;
  });

  const sideRole = $('.user-mini small');
  if (sideRole) sideRole.textContent = user ? (user.email || 'Student account') : 'Not signed in';

  const helpBtn = $('#help-btn');
  if (helpBtn) helpBtn.onclick = () => { window.location.href = 'ai-assistant.html'; };

  const themeBtn = $('#theme-toggle');
  if (themeBtn) {
    themeBtn.onclick = async () => {
      const next = document.body.classList.contains('dark') ? 'light' : 'dark';
      applyUiPreferences({ theme: next });
      if (user) {
        try {
          await updateUserSettings(user.id, { theme: next });
          if (onThemeChange) onThemeChange(next);
          toast(next === 'dark' ? 'Dark theme saved' : 'Light theme saved');
        } catch (err) {
          toast('Theme updated locally (could not sync: ' + err.message + ')');
        }
      } else {
        toast(next === 'dark' ? 'Dark theme enabled' : 'Light theme enabled');
      }
    };
  }

  // Add sign-out or sign-in action button to sidebar bottom cleanly
  const sidebarBottom = $('.sidebar-bottom');
  if (sidebarBottom) {
    let authAction = $('#auth-action-btn');
    if (!authAction) {
      authAction = document.createElement(user ? 'button' : 'a');
      authAction.id = 'auth-action-btn';
      authAction.className = 'btn small full';
      authAction.style.marginTop = '10px';
      sidebarBottom.appendChild(authAction);
    }
    if (user) {
      authAction.textContent = 'Sign out';
      authAction.onclick = async () => {
        authAction.disabled = true;
        authAction.textContent = 'Signing out…';
        try {
          await signOut();
          window.location.href = 'login.html';
        } catch (err) {
          authAction.disabled = false;
          authAction.textContent = 'Sign out';
          toast('Sign out failed: ' + err.message);
        }
      };
    } else {
      authAction.href = 'login.html';
      authAction.textContent = 'Log in / Sign up';
    }
  }
}

export async function requireAuth() {
  applyUiPreferences();
  if (!isSupabaseConfigured) {
    wireShellControls(null, null);
    renderSetupNotice();
    return null;
  }
  const user = await getCurrentUser();
  if (!user) {
    const next = encodeURIComponent(window.location.pathname.split('/').pop() + window.location.search);
    window.location.replace(`login.html?next=${next}`);
    return null;
  }
  onAuthStateChange(event => {
    if (event === 'SIGNED_OUT') {
      window.location.replace('login.html');
    }
  });
  let settings = null;
  try {
    settings = await fetchUserSettings(user.id);
    applyUiPreferences(settings);
  } catch {
    // Continue with cached UI theme preference
  }
  return { user, settings };
}

export async function optionalAuth() {
  applyUiPreferences();
  if (!isSupabaseConfigured) {
    wireShellControls(null, null);
    renderSetupNotice();
    return { configured: false, user: null, settings: null };
  }
  const user = await getCurrentUser();
  let settings = null;
  if (user) {
    try {
      settings = await fetchUserSettings(user.id);
      applyUiPreferences(settings);
    } catch {
      // Ignore non-critical settings error
    }
  }
  return { configured: true, user, settings };
}

export function profileCompletion(profile) {
  if (!profile) return 0;
  const filled = PROFILE_COMPLETION_FIELDS.filter(k => hasVal(profile[k])).length;
  return Math.round((filled / PROFILE_COMPLETION_FIELDS.length) * 100);
}

export function hasEligibilityProfile(profile) {
  if (!profile) return false;
  return ['education_level', 'annual_family_income', 'academic_marks', 'state', 'stream', 'category']
    .some(k => hasVal(profile[k]));
}

export function evalEligibility(s, profile) {
  const p = profile || {};
  const criteria = [
    ['Study level', s.education_level || 'Not specified', !s.education_level ? true : !hasVal(p.education_level) ? null : p.education_level === s.education_level],
    ['Family income', s.income_limit ? `Up to ${money(s.income_limit)}` : 'No limit specified', !s.income_limit ? true : !hasVal(p.annual_family_income) ? null : Number(p.annual_family_income) <= Number(s.income_limit)],
    ['Academic marks', s.minimum_marks ? `${s.minimum_marks}% minimum` : 'No minimum specified', !s.minimum_marks ? true : !hasVal(p.academic_marks) ? null : Number(p.academic_marks) >= Number(s.minimum_marks)],
    ['Domicile', s.state || 'No state restriction', !s.state ? true : !hasVal(p.state) ? null : p.state === s.state]
  ];
  if (s.stream && /engineering/i.test(s.stream)) {
    criteria.push(['Study stream', s.stream, !hasVal(p.stream) ? null : /engineering|b\.?tech|computer/i.test(p.stream)]);
  }
  if (s.category && s.category !== 'All') {
    const allowed = s.category.split('/').map(x => x.trim().toLowerCase());
    criteria.push(['Category', s.category, !hasVal(p.category) ? null : allowed.includes(String(p.category).trim().toLowerCase())]);
  }
  const pass = criteria.filter(c => c[2] === true).length;
  const fail = criteria.filter(c => c[2] === false).length;
  const unknown = criteria.filter(c => c[2] === null).length;
  const status = fail > 0 ? 'mismatch' : unknown > 0 ? 'unknown' : 'match';
  return { criteria, pass, fail, unknown, status };
}

export function verificationBadge(status) {
  if (status === 'Verified') return '<span class="status green">Verified</span>';
  if (status === 'Demo') return '<span class="status amber">Demo entry</span>';
  return '<span class="status">Unverified</span>';
}

export function scholarshipCard(s, { isSaved = false, profile = null, showEligibility = true } = {}) {
  const sid = s.scholarship_id;
  const hrefId = encodeURIComponent(sid);
  const res = evalEligibility(s, profile);
  const hasProf = hasEligibilityProfile(profile);
  const eligBadge = !hasProf
    ? '<span class="status amber">Complete profile</span>'
    : res.status === 'match'
      ? '<span class="status green">Potential match</span>'
      : res.status === 'unknown'
        ? '<span class="status blue">More info needed</span>'
        : '<span class="status amber">Review criteria</span>';
  const remaining = daysUntil(s.deadline);
  const dueText = remaining >= 0 ? `${remaining} days left` : 'Deadline passed';
  const dueClass = remaining >= 0 ? 'blue' : 'red';
  const logoChar = (s.provider || s.scholarship_name || '?')[0].toUpperCase();

  return `<article class="scholarship-card">
    <div class="scholarship-top">
      <div style="display:flex;gap:11px;min-width:0">
        <div class="scheme-logo">${esc(logoChar)}</div>
        <div style="min-width:0">
          <h3>${esc(s.scholarship_name)}</h3>
          <div class="org">${esc(s.provider)} · ${esc(s.scholarship_type)}</div>
        </div>
      </div>
      <button class="icon-btn save-btn" data-save="${esc(sid)}" title="${isSaved ? 'Remove from saved' : 'Save scholarship'}" aria-label="${isSaved ? 'Remove from saved' : 'Save scholarship'}">${isSaved ? '♥' : '♡'}</button>
    </div>
    <div><div class="amount">${money(s.scholarship_amount)}<small>${s.verification_status === 'Verified' ? 'Award amount' : 'Illustrative award amount'}</small></div></div>
    <div class="card-meta">
      <span>◷ Deadline: ${esc(s.deadline)}</span>
      <span>▣ ${esc(s.education_level)}</span>
      <span>⌁ ${esc(s.basis || s.stream || s.scholarship_type)}</span>
    </div>
    <div class="row">
      ${showEligibility ? eligBadge : ''}
      ${verificationBadge(s.verification_status)}
      <span class="status ${dueClass}">${dueText}</span>
    </div>
    <div class="card-actions">
      <a class="btn soft" href="scholarship-details.html?id=${hrefId}">View details</a>
      <a class="btn primary" href="eligibility.html?id=${hrefId}">Check eligibility</a>
    </div>
  </article>`;
}
