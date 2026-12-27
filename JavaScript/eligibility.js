// Eligibility Checker Controller (publicly viewable; loads user profile when signed in)
import { fetchScholarships } from './services/scholarship-service.js';
import { fetchProfile } from './services/profile-service.js';
import {
  $,
  esc,
  hasVal,
  money,
  pageHead,
  setPage,
  optionalAuth,
  wireShellControls,
  renderErrorState,
  evalEligibility,
  verificationBadge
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
        '<div class="panel empty"><b>No scholarships available</b>Add scholarship records in Supabase to run eligibility checks.</div>'
      );
      return;
    }

    const requestedId = new URLSearchParams(window.location.search).get('id');
    const selected = scholarships.find(x => x.scholarship_id === requestedId) || scholarships[0];
    const p = profile || {};

    setPage(
      pageHead('Eligibility Checker', 'Review listed criteria against your student profile.') +
      (!user ? '<div class="alert info">Sign in and complete your profile to compare your own academic details automatically. <a href="login.html?next=eligibility.html" style="text-decoration:underline;font-weight:700">Log in</a></div>' : '') +
      `<div class="detail-grid">
        <section class="panel">
          <div class="panel-head"><div><h2>Select a scholarship</h2><p>Choose an opportunity to review its listed criteria.</p></div></div>
          <div class="field">
            <label for="elig-pick">Scholarship</label>
            <select id="elig-pick">
              ${scholarships.map(x => `<option value="${esc(x.scholarship_id)}" ${selected.scholarship_id === x.scholarship_id ? 'selected' : ''}>${esc(x.scholarship_name)}</option>`).join('')}
            </select>
          </div>
          <div id="elig-result" style="margin-top:20px"></div>
        </section>
        <aside class="panel">
          <h2>Your student profile</h2>
          <p class="muted tiny" style="margin:7px 0 14px">Eligibility checks are more accurate when your profile is complete.</p>
          <div class="info-list">
            <div class="info-item"><small>Study level</small><b>${esc(p.education_level || 'Not added')}</b></div>
            <div class="info-item"><small>State</small><b>${esc(p.state || 'Not added')}</b></div>
            <div class="info-item"><small>Annual family income</small><b>${hasVal(p.annual_family_income) ? money(p.annual_family_income) : 'Not added'}</b></div>
            <div class="info-item"><small>Marks</small><b>${hasVal(p.academic_marks) ? `${esc(p.academic_marks)}%` : 'Not added'}</b></div>
            <div class="info-item"><small>Stream</small><b>${esc(p.stream || 'Not added')}</b></div>
            <div class="info-item"><small>Category</small><b>${esc(p.category || 'Not added')}</b></div>
          </div>
          <a class="btn primary full" href="${user ? 'profile.html' : 'login.html?next=profile.html'}" style="margin-top:15px">${user ? 'Update profile' : 'Log in to add profile'}</a>
        </aside>
      </div>`
    );

    const renderResult = () => {
      const s = scholarships.find(x => x.scholarship_id === $('#elig-pick').value);
      if (!s) return;
      const { criteria, status } = evalEligibility(s, p);
      const label = status === 'match'
        ? 'Criteria appear to match'
        : status === 'unknown'
          ? 'More information needed'
          : 'Criteria may not match';
      const badge = status === 'match' ? 'green' : status === 'unknown' ? 'amber' : 'red';

      $('#elig-result').innerHTML = `
        <div class="row" style="justify-content:space-between">
          <h2>${esc(s.scholarship_name)}</h2>
          <div class="row">${verificationBadge(s.verification_status)}<span class="status ${badge}">${label}</span></div>
        </div>
        <p class="muted tiny">Basic profile comparison only — confirm all rules on the official provider notification.</p>
        ${criteria.map(c => `<div class="check-row"><span class="status ${c[2] === true ? 'green' : c[2] === false ? 'red' : 'amber'}">${c[2] === true ? '✓' : c[2] === false ? '!' : '?'}</span><span><b>${esc(c[0])}</b><small>${esc(c[1])}</small></span></div>`).join('')}
        <div class="notice" style="margin-top:15px">This tool cannot confirm final eligibility. Other rules, documents, and verification may apply.</div>`;
    };

    $('#elig-pick').onchange = renderResult;
    renderResult();
  } catch (err) {
    wireShellControls(user, null);
    renderErrorState('Eligibility Checker', err.message || 'Unable to load eligibility data.', loadEligibility);
  }
}

document.addEventListener('DOMContentLoaded', loadEligibility);
