// Eligibility Checker Controller (publicly viewable; loads user profile when signed in)
import { fetchScholarships } from './services/scholarship-service.js';
import { fetchProfile } from './services/profile-service.js';
import {
  $,
  esc,
  hasVal,
  money,
  safeHttpUrl,
  pageHead,
  noticeBox,
  emptyState,
  setPage,
  icon,
  optionalAuth,
  wireShellControls,
  renderErrorState,
  evalEligibility,
  verificationBadge,
  profileCompletion
} from './utils/ui.js';

async function loadEligibility() {
  const { configured, user } = await optionalAuth();
  if (!configured) return;

  try {
    const [scholarships, profile] = await Promise.all([
      fetchScholarships(),
      user ? fetchProfile(user.id).catch(() => null) : Promise.resolve(null)
    ]);

    wireShellControls(user, profile);

    if (!scholarships.length) {
      setPage(
        pageHead('Eligibility Checker', 'Compare your profile against scholarship requirements.') +
        emptyState('checkCircle', 'No scholarships available', 'Add scholarship records in Supabase to run eligibility checks.')
      );
      return;
    }

    const requestedId = new URLSearchParams(window.location.search).get('id');
    const selected = scholarships.find(x => x.scholarship_id === requestedId) || scholarships[0];
    const p = profile || {};
    const pct = profileCompletion(profile);

    setPage(
      pageHead(
        'Eligibility Checker',
        'Review listed criteria side-by-side against your student profile.',
        user ? `<a class="btn soft" href="matched.html">${icon('target')} All matched schemes</a>` : ''
      ) +
      (!user ? `<div class="alert info">${icon('info')}<span>Sign in and complete your profile to compare your academic details automatically. <a href="login.html?next=eligibility.html" style="text-decoration:underline;font-weight:700">Log in</a></span></div>` : '') +
      `<div class="detail-grid">
        <section class="panel">
          <div class="panel-head">
            <div><h2>Select a scholarship</h2><p>Choose an opportunity to inspect each listed requirement.</p></div>
          </div>
          <div class="field">
            <label for="elig-pick">Scholarship</label>
            <select id="elig-pick">
              ${scholarships.map(x => `<option value="${esc(x.scholarship_id)}" ${selected.scholarship_id === x.scholarship_id ? 'selected' : ''}>${esc(x.scholarship_name)} — ${esc(x.provider)}</option>`).join('')}
            </select>
          </div>
          <div id="elig-result" style="margin-top:22px"></div>
        </section>
        <aside class="panel">
          <div class="panel-head">
            <div><h2>Your student profile</h2><p>Used for automated comparison</p></div>
            ${user ? `<span class="status ${pct === 100 ? 'green' : 'blue'}">${pct}%</span>` : ''}
          </div>
          <div class="info-list">
            <div class="info-item"><small>Study level</small><b>${esc(p.education_level || 'Not added')}</b></div>
            <div class="info-item"><small>State</small><b>${esc(p.state || 'Not added')}</b></div>
            <div class="info-item"><small>Annual income</small><b>${hasVal(p.annual_family_income) ? money(p.annual_family_income) : 'Not added'}</b></div>
            <div class="info-item"><small>Academic marks</small><b>${hasVal(p.academic_marks) ? `${esc(p.academic_marks)}%` : 'Not added'}</b></div>
            <div class="info-item"><small>Stream</small><b>${esc(p.stream || 'Not added')}</b></div>
            <div class="info-item"><small>Category</small><b>${esc(p.category || 'Not added')}</b></div>
          </div>
          <a class="btn primary full" href="${user ? 'profile.html' : 'login.html?next=profile.html'}" style="margin-top:16px">${icon('user')} ${user ? 'Update profile' : 'Log in to add profile'}</a>
        </aside>
      </div>`
    );

    const renderResult = () => {
      const s = scholarships.find(x => x.scholarship_id === $('#elig-pick').value);
      if (!s) return;
      const { criteria, status, pass, fail, unknown, total, score } = evalEligibility(s, p);
      const label = status === 'match'
        ? 'Criteria appear to match'
        : status === 'unknown'
          ? 'More information needed'
          : 'Criteria may not match';
      const badge = status === 'match' ? 'green' : status === 'unknown' ? 'amber' : 'red';
      const progClass = status === 'match' ? 'green' : status === 'unknown' ? 'amber' : '';
      const officialUrl = safeHttpUrl(s.official_application_url);

      $('#elig-result').innerHTML = `
        <div class="info-item" style="margin-bottom:16px">
          <div class="row" style="justify-content:space-between;margin-bottom:8px">
            <h2 style="font-size:16px">${esc(s.scholarship_name)}</h2>
            <div class="row">${verificationBadge(s.verification_status)}<span class="status ${badge}">${label}</span></div>
          </div>
          <div class="progress ${progClass}" style="margin:8px 0"><span style="width:${score}%"></span></div>
          <div class="row tiny muted" style="justify-content:space-between">
            <span>${pass} passed · ${unknown} needs info · ${fail} review</span>
            <b style="color:var(--text)">${score}% of ${total} criteria matched</b>
          </div>
        </div>
        <div>
          ${criteria.map(c => {
            const st = c[2] === true ? 'green' : c[2] === false ? 'red' : 'amber';
            const ico = c[2] === true ? 'check' : c[2] === false ? 'alert' : 'help';
            const tag = c[2] === true ? 'Matches' : c[2] === false ? 'Mismatch' : 'Missing info';
            return `<div class="check-row">
              <span class="status ${st}" style="width:28px;height:28px;padding:0;justify-content:center">${icon(ico)}</span>
              <span style="flex:1"><b>${esc(c[0])}</b><small>Requirement: ${esc(c[1])}</small></span>
              <span class="status ${st}">${tag}</span>
            </div>`;
          }).join('')}
        </div>
        <div class="row" style="margin-top:18px;padding-top:14px;border-top:1px solid var(--line)">
          <a class="btn soft" href="scholarship-details.html?id=${encodeURIComponent(s.scholarship_id)}">View full details</a>
          <a class="btn" href="applications.html?id=${encodeURIComponent(s.scholarship_id)}">${icon('tracker')} Track application</a>
          ${officialUrl ? `<a class="btn primary" href="${esc(officialUrl)}" target="_blank" rel="noopener noreferrer" style="margin-left:auto">Official site ${icon('external')}</a>` : ''}
        </div>
        <div style="margin-top:14px">${noticeBox('This tool performs a basic profile comparison only. Additional scheme rules, quotas, documents, and institutional verification may apply.')}</div>`;
    };

    $('#elig-pick').onchange = renderResult;
    renderResult();
  } catch (err) {
    wireShellControls(user, null);
    renderErrorState('Eligibility Checker', err.message || 'Unable to load eligibility data.', loadEligibility);
  }
}

document.addEventListener('DOMContentLoaded', loadEligibility);
