// Shared UI, Auth Guard, and Domain Helpers for ScholarGuide AI
import { isSupabaseConfigured, getConfigError } from '../services/supabase.js';
import { getCurrentUser, signOut, onAuthStateChange } from '../services/auth-service.js';
import { fetchUserSettings, updateUserSettings } from '../services/profile-service.js';
import { PROFILE_COMPLETION_FIELDS } from './constants.js';
import { icon } from './icons.js';
import { getLang, setLang, applyStaticTranslations, t } from './i18n.js';
import { initScrollReveal, animateCounters, initTopbarScroll, initScrollTopButton } from './motion.js';

export { icon, getLang, setLang, applyStaticTranslations, t, initScrollReveal, animateCounters };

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

export function toast(msg, kind = 'default') {
  let el = $('#toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    document.body.append(el);
  }
  const iconName = kind === 'success' ? 'checkCircle' : kind === 'error' ? 'alert' : 'info';
  el.className = kind !== 'default' ? `show ${kind}` : 'show';
  el.innerHTML = `${icon(iconName)}<span>${esc(msg)}</span>`;
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => {
    el.classList.remove('show');
  }, 3200);
}

export function showConfirmModal({ title, message, confirmText = 'Confirm', cancelText = 'Cancel', danger = false } = {}) {
  return new Promise(resolve => {
    const backdrop = document.createElement('div');
    backdrop.className = 'sg-modal-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.innerHTML = `
      <div class="sg-modal">
        <h3>${esc(title || 'Are you sure?')}</h3>
        <p>${esc(message || '')}</p>
        <div class="sg-modal-actions">
          <button type="button" class="btn" data-modal-cancel>${esc(cancelText)}</button>
          <button type="button" class="btn ${danger ? 'danger' : 'primary'}" data-modal-ok>${esc(confirmText)}</button>
        </div>
      </div>`;
    document.body.appendChild(backdrop);

    let closed = false;
    const cleanup = result => {
      if (closed) return;
      closed = true;
      document.removeEventListener('keydown', onKey);
      backdrop.classList.add('is-closing');
      setTimeout(() => {
        backdrop.remove();
        resolve(result);
      }, 170);
    };
    const onKey = e => {
      if (e.key === 'Escape') cleanup(false);
    };
    document.addEventListener('keydown', onKey);
    backdrop.addEventListener('click', e => {
      if (e.target === backdrop) cleanup(false);
    });
    backdrop.querySelector('[data-modal-cancel]').onclick = () => cleanup(false);
    const okBtn = backdrop.querySelector('[data-modal-ok]');
    okBtn.onclick = () => cleanup(true);
    okBtn.focus();
  });
}

export function showInputModal({ title, message, value = '', placeholder = '', confirmText = 'Save', cancelText = 'Cancel', maxLength = 500 } = {}) {
  return new Promise(resolve => {
    const backdrop = document.createElement('div');
    backdrop.className = 'sg-modal-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.innerHTML = `
      <form class="sg-modal" novalidate>
        <h3>${esc(title || 'Edit note')}</h3>
        ${message ? `<p style="margin-bottom:12px">${esc(message)}</p>` : ''}
        <div class="field" style="min-width:0">
          <textarea data-modal-input maxlength="${maxLength}" placeholder="${esc(placeholder)}" rows="3">${esc(value)}</textarea>
        </div>
        <div class="sg-modal-actions">
          <button type="button" class="btn" data-modal-cancel>${esc(cancelText)}</button>
          <button type="submit" class="btn primary" data-modal-ok>${esc(confirmText)}</button>
        </div>
      </form>`;
    document.body.appendChild(backdrop);

    const input = backdrop.querySelector('[data-modal-input]');
    let closed = false;
    const cleanup = result => {
      if (closed) return;
      closed = true;
      document.removeEventListener('keydown', onKey);
      backdrop.classList.add('is-closing');
      setTimeout(() => {
        backdrop.remove();
        resolve(result);
      }, 170);
    };
    const onKey = e => {
      if (e.key === 'Escape') cleanup(null);
    };
    document.addEventListener('keydown', onKey);
    backdrop.addEventListener('click', e => {
      if (e.target === backdrop) cleanup(null);
    });
    backdrop.querySelector('[data-modal-cancel]').onclick = () => cleanup(null);
    backdrop.querySelector('form').onsubmit = e => {
      e.preventDefault();
      cleanup(input.value);
    };
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  });
}

export function pageHead(title, desc, action = '') {
  return `<div class="page-heading">
    <div>
      <div class="eyebrow">${esc(t('eyebrow_workspace', 'Student workspace'))}</div>
      <h1>${esc(title)}</h1>
      <p>${esc(desc)}</p>
    </div>
    ${action ? `<div class="row">${action}</div>` : ''}
  </div>`;
}

export function stat(label, value, sub, iconName, cl = '', id = '') {
  const icoHtml = iconName && /^[a-zA-Z]+$/.test(iconName) ? icon(iconName) : esc(iconName || '');
  return `<div class="stat-card">
    <div>
      <label>${esc(label)}</label>
      <strong${id ? ` id="${esc(id)}"` : ''}>${esc(value)}</strong>
      <small>${esc(sub)}</small>
    </div>
    <div class="stat-icon ${esc(cl)}">${icoHtml}</div>
  </div>`;
}

export function emptyState(iconName, title, description, actionHtml = '') {
  return `<div class="panel empty">
    <div class="empty-icon">${icon(iconName)}</div>
    <b>${esc(title)}</b>
    <p>${esc(description)}</p>
    ${actionHtml ? `<div style="margin-top:16px">${actionHtml}</div>` : ''}
  </div>`;
}

export function setPage(html) {
  const el = $('#page-content');
  if (!el) return;
  el.innerHTML = html;
  initScrollReveal(el);
  animateCounters(el);
}

export function alertBox(message, kind = 'error') {
  const iconName = kind === 'success' ? 'checkCircle' : kind === 'info' ? 'info' : 'alert';
  return `<div class="alert ${esc(kind)}" role="alert">${icon(iconName)}<span>${esc(message)}</span></div>`;
}

export function noticeBox(html) {
  return `<div class="notice">${icon('info')}<span>${html}</span></div>`;
}

export function renderSetupNotice(title = 'Supabase configuration required') {
  const err = getConfigError() || 'Add your Supabase URL and publishable/anon key to JavaScript/config.js.';
  setPage(
    pageHead(title, 'Connect your Supabase project to enable live authentication, database storage, and document uploads.') +
    `<div class="panel">
      ${alertBox(err, 'info')}
      <p class="muted tiny" style="margin:14px 0 10px">Steps to configure:</p>
      <ol class="tiny muted" style="line-height:1.85;padding-left:20px;margin:0 0 16px">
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
      ${retryFn ? `<button class="btn primary small" id="retry-btn" style="margin-top:8px">${icon('refresh')} Try again</button>` : ''}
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
    btn.innerHTML = icon(activeTheme === 'dark' ? 'moon' : 'sun');
    btn.title = activeTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
    btn.setAttribute('aria-label', btn.title);
  }
}

export function wireShellControls(user, profile, onThemeChange) {
  applyStaticTranslations(getLang());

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
  if (sideRole) sideRole.textContent = user ? (user.email || t('student_account')) : t('guest_account');

  const helpBtn = $('#help-btn');
  if (helpBtn) helpBtn.onclick = () => { window.location.href = 'ai-assistant.html'; };

  // Language switcher (EN / हिंदी)
  const langBtn = $('#lang-toggle');
  if (langBtn) {
    langBtn.onclick = () => {
      const next = getLang() === 'hi' ? 'en' : 'hi';
      setLang(next);
      toast(next === 'hi' ? 'भाषा हिंदी में बदली गई' : 'Language switched to English', 'info');
    };
  }

  const themeBtn = $('#theme-toggle');
  if (themeBtn) {
    themeBtn.onclick = async () => {
      const next = document.body.classList.contains('dark') ? 'light' : 'dark';
      applyUiPreferences({ theme: next });
      if (user) {
        try {
          await updateUserSettings(user.id, { theme: next });
          if (onThemeChange) onThemeChange(next);
          toast(next === 'dark' ? 'Dark theme saved' : 'Light theme saved', 'success');
        } catch (err) {
          toast('Theme updated locally (could not sync: ' + err.message + ')', 'error');
        }
      } else {
        toast(next === 'dark' ? 'Dark theme enabled' : 'Light theme enabled', 'info');
      }
    };
  }

  // Wire mobile bottom "More" button + slide-over navigation drawer (one-handed access to all 9 pages)
  initTopbarScroll();
  initScrollTopButton();

  const sideNav = $('.side-nav');
  if (sideNav && !$('#mobile-more-btn')) {
    const moreBtn = document.createElement('button');
    moreBtn.type = 'button';
    moreBtn.id = 'mobile-more-btn';
    moreBtn.className = 'mobile-more-tab mobile-only';
    moreBtn.setAttribute('aria-label', 'Open full menu');
    moreBtn.setAttribute('aria-expanded', 'false');
    const currentHref = window.location.pathname.split('/').pop() || 'dashboard.html';
    const isSecondaryActive = !['dashboard.html', 'scholarships.html', 'eligibility.html', 'ai-assistant.html'].includes(currentHref);
    if (isSecondaryActive) moreBtn.classList.add('is-active');
    moreBtn.innerHTML = `${icon('menu')}<span>More</span>`;
    sideNav.appendChild(moreBtn);

    const backdrop = document.createElement('div');
    backdrop.className = 'drawer-backdrop';
    backdrop.id = 'mobile-drawer-backdrop';

    const drawer = document.createElement('aside');
    drawer.className = 'mobile-drawer';
    drawer.id = 'mobile-drawer';
    drawer.setAttribute('aria-label', 'Full workspace menu');
    drawer.setAttribute('aria-hidden', 'true');

    const navLinksHtml = [...sideNav.querySelectorAll('a')].map(a => {
      const active = a.classList.contains('active') ? ' class="active" aria-current="page"' : '';
      const iconEl = a.querySelector('.nav-icon')?.innerHTML || '';
      const labelEl = a.querySelector('span:last-child')?.textContent || '';
      return `<a href="${esc(a.getAttribute('href'))}"${active}><span class="nav-icon">${iconEl}</span><span>${esc(labelEl)}</span></a>`;
    }).join('');

    drawer.innerHTML = `
      <div class="drawer-head">
        <a class="brand" href="index.html"><span class="brand-mark">S</span><span>ScholarGuide<span class="brand-ai">AI</span></span></a>
        <button type="button" class="icon-btn" id="drawer-close-btn" aria-label="Close menu">${icon('x')}</button>
      </div>
      <div class="user-mini" style="padding:10px 10px 14px;border-bottom:1px solid var(--line);margin-bottom:10px">
        <div class="avatar">${esc(initial)}</div>
        <div><b>${esc(displayName)}</b><small>${esc(user ? (user.email || t('student_account')) : t('guest_account'))}</small></div>
      </div>
      <nav class="drawer-links" aria-label="All pages">${navLinksHtml}</nav>
      <div class="drawer-footer">
        <button type="button" class="btn small full" id="drawer-lang-btn">${icon('languages')} Switch Language (${getLang() === 'hi' ? 'EN' : 'हिंदी'})</button>
        <button type="button" class="btn small full" id="drawer-theme-btn">${icon(document.body.classList.contains('dark') ? 'sun' : 'moon')} Toggle Theme</button>
        <button type="button" class="btn ${user ? 'danger' : 'primary'} small full" id="drawer-auth-btn">${icon(user ? 'logout' : 'user')} ${esc(user ? t('sign_out', 'Sign out') : t('sign_in_cta', 'Log in / Sign up'))}</button>
      </div>`;

    document.body.appendChild(backdrop);
    document.body.appendChild(drawer);

    const setOpen = open => {
      drawer.classList.toggle('is-open', open);
      backdrop.classList.toggle('is-open', open);
      drawer.setAttribute('aria-hidden', String(!open));
      moreBtn.setAttribute('aria-expanded', String(open));
      document.body.style.overflow = open ? 'hidden' : '';
    };

    moreBtn.onclick = () => setOpen(true);
    backdrop.onclick = () => setOpen(false);
    drawer.querySelector('#drawer-close-btn').onclick = () => setOpen(false);
    drawer.querySelector('#drawer-lang-btn').onclick = () => {
      const next = getLang() === 'hi' ? 'en' : 'hi';
      setLang(next);
      drawer.querySelector('#drawer-lang-btn').innerHTML = `${icon('languages')} Switch Language (${next === 'hi' ? 'EN' : 'हिंदी'})`;
      toast(next === 'hi' ? 'भाषा हिंदी में बदली गई' : 'Language switched to English', 'info');
    };
    drawer.querySelector('#drawer-theme-btn').onclick = () => {
      $('#theme-toggle')?.click();
    };
    drawer.querySelector('#drawer-auth-btn').onclick = async () => {
      if (!user) {
        window.location.href = 'login.html';
        return;
      }
      setOpen(false);
      $('#auth-action-btn')?.click();
    };
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && drawer.classList.contains('is-open')) setOpen(false);
    });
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
      authAction.innerHTML = `${icon('logout')}<span>${esc(t('sign_out', 'Sign out'))}</span>`;
      authAction.onclick = async () => {
        authAction.disabled = true;
        authAction.textContent = 'Signing out…';
        try {
          await signOut();
          window.location.href = 'login.html';
        } catch (err) {
          authAction.disabled = false;
          authAction.innerHTML = `${icon('logout')}<span>${esc(t('sign_out', 'Sign out'))}</span>`;
          toast('Sign out failed: ' + err.message, 'error');
        }
      };
    } else {
      authAction.href = 'login.html';
      authAction.innerHTML = `${icon('user')}<span>${esc(t('sign_in_cta', 'Log in / Sign up'))}</span>`;
    }
  }
}

export async function requireAuth() {
  applyUiPreferences();
  applyStaticTranslations(getLang());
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
  applyStaticTranslations(getLang());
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
  const total = criteria.length || 1;
  const score = Math.round((pass / total) * 100);
  const status = fail > 0 ? 'mismatch' : unknown > 0 ? 'unknown' : 'match';
  return { criteria, pass, fail, unknown, total, score, status };
}

export function verificationBadge(status) {
  if (status === 'Verified') return `<span class="status green">${icon('shield')} Verified</span>`;
  if (status === 'Demo') return `<span class="status amber">${icon('info')} Demo entry</span>`;
  return '<span class="status">Unverified</span>';
}

export function logoToneForType(type) {
  if (type === 'Private') return 'green';
  if (type === 'International') return 'amber';
  return '';
}

export function scholarshipCard(s, { isSaved = false, profile = null, showEligibility = true } = {}) {
  const sid = s.scholarship_id;
  const hrefId = encodeURIComponent(sid);
  const res = evalEligibility(s, profile);
  const hasProf = hasEligibilityProfile(profile);
  const eligBadge = !hasProf
    ? `<span class="status amber">${icon('user')} Complete profile</span>`
    : res.status === 'match'
      ? `<span class="status green">${icon('checkCircle')} Potential match</span>`
      : res.status === 'unknown'
        ? `<span class="status blue">${icon('help')} More info needed</span>`
        : `<span class="status amber">${icon('warning')} Review criteria</span>`;
  const remaining = daysUntil(s.deadline);
  const dueText = remaining < 0 ? 'Deadline passed' : remaining === 0 ? 'Closes today' : remaining === 1 ? '1 day left' : `${remaining} days left`;
  const dueClass = remaining < 0 ? 'red' : remaining <= 14 ? 'red' : remaining <= 35 ? 'amber' : 'blue';
  const logoChar = (s.provider || s.scholarship_name || '?')[0].toUpperCase();
  const tone = logoToneForType(s.scholarship_type);
  const progressClass = res.status === 'match' ? 'green' : res.status === 'unknown' ? '' : 'amber';

  return `<article class="scholarship-card">
    <div class="scholarship-top">
      <div style="display:flex;gap:12px;min-width:0;align-items:flex-start">
        <div class="scheme-logo ${tone}">${esc(logoChar)}</div>
        <div style="min-width:0">
          <h3>${esc(s.scholarship_name)}</h3>
          <div class="org">${esc(s.provider)} · ${esc(s.scholarship_type)}</div>
        </div>
      </div>
      <button class="icon-btn save-btn ${isSaved ? 'is-saved' : ''}" data-save="${esc(sid)}" title="${isSaved ? 'Remove from saved' : 'Save scholarship'}" aria-label="${isSaved ? 'Remove from saved' : 'Save scholarship'}" aria-pressed="${isSaved ? 'true' : 'false'}">${icon(isSaved ? 'heartFilled' : 'heart')}</button>
    </div>
    <div class="amount-row">
      <div class="amount">${money(s.scholarship_amount)}<small>${s.verification_status === 'Verified' ? 'Award amount' : 'Illustrative award amount'}</small></div>
      ${hasProf && showEligibility ? `
        <div class="match-meter">
          <small>${res.pass}/${res.total} criteria matched</small>
          <div class="progress ${progressClass}"><span style="width:${res.score}%"></span></div>
        </div>` : ''}
    </div>
    <div class="card-meta">
      <span>${icon('calendar')} Deadline: ${esc(s.deadline)}</span>
      <span>${icon('graduation')} ${esc(s.education_level)}</span>
      <span>${icon('award')} ${esc(s.basis || s.stream || s.scholarship_type)}</span>
    </div>
    <div class="row">
      ${showEligibility ? eligBadge : ''}
      ${verificationBadge(s.verification_status)}
      <span class="status ${dueClass}">${icon('clock')} ${dueText}</span>
    </div>
    <div class="card-actions">
      <a class="btn soft" href="scholarship-details.html?id=${hrefId}">View details</a>
      <a class="btn primary" href="eligibility.html?id=${hrefId}">Check eligibility ${icon('arrowRight')}</a>
    </div>
  </article>`;
}
