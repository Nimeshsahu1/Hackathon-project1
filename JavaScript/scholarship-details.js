// Scholarship Details Controller (publicly viewable; saving & doc cross-check when signed in)
import {
  fetchScholarshipById,
  fetchSavedIds,
  saveScholarship,
  removeSavedScholarship
} from './services/scholarship-service.js';
import { fetchProfile } from './services/profile-service.js';
import { fetchDocuments } from './services/document-service.js';
import { DOCUMENT_CHECKLIST } from './utils/constants.js';
import {
  $,
  esc,
  safeHttpUrl,
  money,
  daysUntil,
  toast,
  pageHead,
  noticeBox,
  emptyState,
  setPage,
  icon,
  optionalAuth,
  wireShellControls,
  renderErrorState,
  verificationBadge,
  logoToneForType
} from './utils/ui.js';

async function loadDetails() {
  const { configured, user } = await optionalAuth();
  if (!configured) return;

  const scholarshipId = new URLSearchParams(window.location.search).get('id');
  if (!scholarshipId) {
    wireShellControls(user, null);
    setPage(
      pageHead('Scholarship Overview', 'No scholarship was selected.') +
      emptyState('search', 'Select a scholarship to inspect its details', 'Open any card from Scholarship Discovery to review requirements and documents.', '<a class="btn primary" href="scholarships.html">Browse scholarships</a>')
    );
    return;
  }

  try {
    const [scholarship, profile, savedIds, userDocs] = await Promise.all([
      fetchScholarshipById(scholarshipId),
      user ? fetchProfile(user.id).catch(() => null) : Promise.resolve(null),
      user ? fetchSavedIds(user.id).catch(() => new Set()) : Promise.resolve(new Set()),
      user ? fetchDocuments(user.id).catch(() => []) : Promise.resolve([])
    ]);

    wireShellControls(user, profile);

    if (!scholarship) {
      setPage(
        pageHead('Scholarship Overview', 'The requested scholarship could not be found.') +
        emptyState('alert', 'Scholarship not found', 'It may have been removed or the link may be invalid.', '<a class="btn primary" href="scholarships.html">Browse scholarships</a>')
      );
      return;
    }

    const s = scholarship;
    const hrefId = encodeURIComponent(s.scholarship_id);
    const officialUrl = safeHttpUrl(s.official_application_url);
    const isSaved = savedIds.has(s.scholarship_id);
    const docsList = Array.isArray(s.required_documents) ? s.required_documents : [];
    const uploadedDocKeys = new Set(userDocs.map(d => String(d.document_name || '').toLowerCase()));
    const remaining = daysUntil(s.deadline);
    const dueLabel = remaining < 0 ? 'Deadline passed' : remaining === 0 ? 'Closes today' : `${remaining} days left`;
    const dueClass = remaining < 0 ? 'red' : remaining <= 14 ? 'red' : remaining <= 35 ? 'amber' : 'blue';
    const readyCount = docsList.filter(id => uploadedDocKeys.has(String(id).toLowerCase())).length;

    setPage(
      pageHead(
        'Scholarship Overview',
        'Review listed details and verify them with the official provider before applying.',
        `<a class="btn no-print" href="scholarships.html">← Back to discovery</a><button type="button" class="btn no-print" id="print-btn">${icon('printer')} Print summary</button>`
      ) +
      `<div class="detail-hero">
        <div class="scheme-logo ${logoToneForType(s.scholarship_type)}" style="width:52px;height:52px;font-size:20px">${esc((s.provider || s.scholarship_name || '?')[0].toUpperCase())}</div>
        <div style="flex:1;min-width:0">
          <div class="row">
            <span class="status blue">${esc(s.scholarship_type)}</span>
            ${verificationBadge(s.verification_status)}
            <span class="status ${dueClass}">${icon('clock')} ${dueLabel}</span>
          </div>
          <h2>${esc(s.scholarship_name)}</h2>
          <div class="muted tiny">${esc(s.provider)} · ${esc(s.education_level)}</div>
        </div>
        <button type="button" class="btn no-print ${isSaved ? 'danger' : ''}" id="detail-save-btn">${icon(isSaved ? 'heartFilled' : 'heart')} ${isSaved ? 'Saved' : 'Save'}</button>
      </div>
      <div class="detail-grid" style="margin-top:18px">
        <div class="grid">
          <section class="panel">
            <div class="panel-head"><h2>Scholarship overview</h2></div>
            <p class="muted" style="margin:0 0 18px;font-size:13.5px;line-height:1.65">${esc(s.description || s.eligibility_criteria || 'No description provided.')}</p>
            <div class="info-list">
              <div class="info-item"><small>${s.verification_status === 'Verified' ? 'Award amount' : 'Illustrative award amount'}</small><b class="tabular" style="font-size:18px;color:var(--blue)">${money(s.scholarship_amount)}</b></div>
              <div class="info-item"><small>Application deadline</small><b>${esc(s.deadline)}</b></div>
              <div class="info-item"><small>Scholarship basis</small><b>${esc(s.basis || 'Not specified')}</b></div>
              <div class="info-item"><small>Study stream</small><b>${esc(s.stream || 'All streams')}</b></div>
            </div>
          </section>
          <section class="panel">
            <div class="panel-head"><h2>Basic eligibility criteria</h2></div>
            ${s.eligibility_criteria ? `<p class="muted tiny" style="margin:0 0 12px;line-height:1.6">${esc(s.eligibility_criteria)}</p>` : ''}
            <div class="check-row"><span class="muted">Study level</span><b style="margin-left:auto">${esc(s.education_level)}</b></div>
            <div class="check-row"><span class="muted">Family income limit</span><b style="margin-left:auto" class="tabular">${s.income_limit ? `Up to ${money(s.income_limit)}` : 'No limit specified'}</b></div>
            <div class="check-row"><span class="muted">Minimum academic marks</span><b style="margin-left:auto">${s.minimum_marks ? `${esc(s.minimum_marks)}%` : 'No minimum specified'}</b></div>
            <div class="check-row"><span class="muted">Category</span><b style="margin-left:auto">${esc(s.category || 'All')}</b></div>
            <div class="check-row"><span class="muted">Domicile</span><b style="margin-left:auto">${esc(s.state || 'No state restriction listed')}</b></div>
          </section>
        </div>
        <aside class="grid">
          <section class="panel no-print">
            <h2>Next steps</h2>
            <p class="muted tiny" style="margin:6px 0 14px">Use these actions to verify eligibility and organize your application.</p>
            <a class="btn primary full" href="eligibility.html?id=${hrefId}">${icon('checkCircle')} Check eligibility</a>
            <a class="btn full" href="applications.html?id=${hrefId}" style="margin-top:9px">${icon('tracker')} Track this application</a>
            ${officialUrl
              ? `<a class="btn soft full" href="${esc(officialUrl)}" target="_blank" rel="noopener noreferrer" style="margin-top:9px">Official provider site ${icon('external')}</a>`
              : `<div class="tiny muted" style="margin-top:10px">No external official URL listed for this entry.</div>`}
          </section>
          <section class="panel">
            <div class="panel-head">
              <h2>Documents to prepare</h2>
              ${user && docsList.length ? `<span class="status ${readyCount === docsList.length ? 'green' : 'amber'}">${readyCount}/${docsList.length} uploaded</span>` : ''}
            </div>
            ${docsList.length
              ? docsList.map(docId => {
                  const found = DOCUMENT_CHECKLIST.find(x => x.id === docId);
                  const hasIt = user && uploadedDocKeys.has(String(docId).toLowerCase());
                  return `<div class="check-row">
                    <span class="check-icon ${hasIt ? 'green' : ''}" style="width:26px;height:26px">${icon(hasIt ? 'check' : 'document')}</span>
                    <span style="flex:1"><b>${esc(found ? found.name : docId)}</b>${hasIt ? '<small>Already in your vault</small>' : ''}</span>
                  </div>`;
                }).join('')
              : '<p class="muted tiny" style="margin:0">No specific documents listed for this entry.</p>'}
            ${user ? `<a class="btn soft small full no-print" href="documents.html" style="margin-top:12px">Open Document Checklist ${icon('arrowRight')}</a>` : ''}
          </section>
        </aside>
      </div>
      <div style="margin-top:18px">${noticeBox('<b>Important:</b> Always verify the scheme name, award amount, deadline, and eligibility criteria directly on the official provider website before submitting any application.')}</div>`
    );

    const printBtn = $('#print-btn');
    if (printBtn) printBtn.onclick = () => window.print();

    const saveBtn = $('#detail-save-btn');
    let currentlySaved = isSaved;
    saveBtn.onclick = async () => {
      if (!user) {
        toast('Please log in to save scholarships.', 'info');
        window.location.href = `login.html?next=${encodeURIComponent('scholarship-details.html?id=' + encodeURIComponent(s.scholarship_id))}`;
        return;
      }
      saveBtn.disabled = true;
      try {
        if (currentlySaved) {
          await removeSavedScholarship(user.id, s.scholarship_id);
          currentlySaved = false;
          saveBtn.className = 'btn no-print';
          saveBtn.innerHTML = `${icon('heart')} Save`;
          toast('Removed from saved scholarships', 'info');
        } else {
          await saveScholarship(user.id, s.scholarship_id);
          currentlySaved = true;
          saveBtn.className = 'btn no-print danger';
          saveBtn.innerHTML = `${icon('heartFilled')} Saved`;
          toast('Scholarship saved', 'success');
        }
      } catch (err) {
        toast('Could not update saved status: ' + err.message, 'error');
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
