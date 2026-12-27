// Scholarship Details Controller (publicly viewable; saving requires login)
import {
  fetchScholarshipById,
  fetchSavedIds,
  saveScholarship,
  removeSavedScholarship
} from './services/scholarship-service.js';
import { fetchProfile } from './services/profile-service.js';
import { DOCUMENT_CHECKLIST } from './utils/constants.js';
import {
  $,
  esc,
  safeHttpUrl,
  money,
  toast,
  pageHead,
  setPage,
  optionalAuth,
  wireShellControls,
  renderErrorState,
  verificationBadge
} from './utils/ui.js';

async function loadDetails() {
  const { configured, user } = await optionalAuth();
  if (!configured) return;

  const scholarshipId = new URLSearchParams(window.location.search).get('id');
  if (!scholarshipId) {
    wireShellControls(user, null);
    setPage(
      pageHead('Scholarship Overview', 'No scholarship was selected.') +
      '<div class="panel empty"><b>Select a scholarship to inspect its details.</b><br><a class="btn primary" href="scholarships.html" style="margin-top:12px">Browse scholarships</a></div>'
    );
    return;
  }

  try {
    const [scholarship, profile, savedIds] = await Promise.all([
      fetchScholarshipById(scholarshipId),
      user ? fetchProfile(user.id).catch(() => null) : Promise.resolve(null),
      user ? fetchSavedIds(user.id).catch(() => new Set()) : Promise.resolve(new Set())
    ]);

    wireShellControls(user, profile);

    if (!scholarship) {
      setPage(
        pageHead('Scholarship Overview', 'The requested scholarship could not be found.') +
        '<div class="panel empty"><b>Scholarship not found</b>It may have been removed or the link is invalid.<br><a class="btn primary" href="scholarships.html" style="margin-top:12px">Browse scholarships</a></div>'
      );
      return;
    }

    const s = scholarship;
    const hrefId = encodeURIComponent(s.scholarship_id);
    const officialUrl = safeHttpUrl(s.official_application_url);
    const isSaved = savedIds.has(s.scholarship_id);
    const docsList = Array.isArray(s.required_documents) ? s.required_documents : [];

    setPage(
      pageHead('Scholarship Overview', 'Review the listed details and verify them with the official provider before applying.') +
      `<div class="detail-hero">
        <div class="scheme-logo" style="width:48px;height:48px">${esc((s.provider || s.scholarship_name || '?')[0].toUpperCase())}</div>
        <div style="flex:1;min-width:0">
          <div class="row">
            <span class="status blue">${esc(s.scholarship_type)}</span>
            ${verificationBadge(s.verification_status)}
          </div>
          <h2 style="margin-top:8px">${esc(s.scholarship_name)}</h2>
          <div class="muted tiny">${esc(s.provider)} · ${esc(s.education_level)}</div>
        </div>
        <button class="btn" id="detail-save-btn">${isSaved ? '♥ Saved' : '♡ Save'}</button>
      </div>
      <div class="detail-grid" style="margin-top:17px">
        <div class="grid">
          <section class="panel">
            <h2>Scholarship overview</h2>
            <p class="muted tiny" style="margin:9px 0 16px">${esc(s.description || s.eligibility_criteria || 'No description provided.')}</p>
            <div class="info-list">
              <div class="info-item"><small>${s.verification_status === 'Verified' ? 'Award amount' : 'Illustrative award amount'}</small><b>${money(s.scholarship_amount)}</b></div>
              <div class="info-item"><small>Application deadline</small><b>${esc(s.deadline)}</b></div>
              <div class="info-item"><small>Scholarship basis</small><b>${esc(s.basis || 'Not specified')}</b></div>
              <div class="info-item"><small>Study stream</small><b>${esc(s.stream || 'All streams')}</b></div>
            </div>
          </section>
          <section class="panel">
            <h2>Basic eligibility criteria</h2>
            ${s.eligibility_criteria ? `<p class="muted tiny" style="margin:6px 0 12px">${esc(s.eligibility_criteria)}</p>` : ''}
            <div class="check-row">Study level <b style="margin-left:auto">${esc(s.education_level)}</b></div>
            <div class="check-row">Family income <b style="margin-left:auto">${s.income_limit ? `Up to ${money(s.income_limit)}` : 'No limit specified'}</b></div>
            <div class="check-row">Minimum marks <b style="margin-left:auto">${s.minimum_marks ? `${esc(s.minimum_marks)}%` : 'No minimum specified'}</b></div>
            <div class="check-row">Category <b style="margin-left:auto">${esc(s.category || 'All')}</b></div>
            <div class="check-row">Domicile <b style="margin-left:auto">${esc(s.state || 'No state restriction listed')}</b></div>
          </section>
        </div>
        <aside class="grid">
          <section class="panel">
            <h2>Next steps</h2>
            <p class="muted tiny">Use these actions to organise your research.</p>
            <a class="btn primary full" href="eligibility.html?id=${hrefId}" style="margin-top:12px">Check eligibility</a>
            <a class="btn full" href="applications.html?id=${hrefId}" style="margin-top:8px">Track an application</a>
            ${officialUrl ? `<a class="btn soft full" href="${esc(officialUrl)}" target="_blank" rel="noopener noreferrer" style="margin-top:8px">Official provider site ↗</a>` : ''}
          </section>
          <section class="panel">
            <h2>Documents to prepare</h2>
            ${docsList.length
              ? docsList.map(docId => {
                  const found = DOCUMENT_CHECKLIST.find(x => x.id === docId);
                  return `<div class="check-row"><span>▧</span><span>${esc(found ? found.name : docId)}</span></div>`;
                }).join('')
              : '<div class="check-row"><span class="muted">No specific documents listed.</span></div>'}
          </section>
        </aside>
      </div>
      <div class="notice" style="margin-top:17px">Important: Verify scheme name, award amount, deadline, and eligibility directly on the official provider website before submitting any application.</div>`
    );

    const saveBtn = $('#detail-save-btn');
    let currentlySaved = isSaved;
    saveBtn.onclick = async () => {
      if (!user) {
        toast('Please log in to save scholarships.');
        window.location.href = `login.html?next=${encodeURIComponent('scholarship-details.html?id=' + encodeURIComponent(s.scholarship_id))}`;
        return;
      }
      saveBtn.disabled = true;
      try {
        if (currentlySaved) {
          await removeSavedScholarship(user.id, s.scholarship_id);
          currentlySaved = false;
          saveBtn.textContent = '♡ Save';
          toast('Removed from saved scholarships');
        } else {
          await saveScholarship(user.id, s.scholarship_id);
          currentlySaved = true;
          saveBtn.textContent = '♥ Saved';
          toast('Scholarship saved');
        }
      } catch (err) {
        toast('Could not update saved status: ' + err.message);
      } finally {
        saveBtn.disabled = false;
      }
    };
  } catch (err) {
    wireShellControls(user, null);
    renderErrorState('Scholarship Overview', err.message || 'Unable to load scholarship details.', loadDetails);
  }
}

document.addEventListener('DOMContentLoaded', loadDetails);
