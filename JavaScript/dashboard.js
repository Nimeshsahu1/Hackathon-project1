// Dashboard Page Controller
import { fetchProfile } from './services/profile-service.js';
import {
  fetchScholarships,
  fetchSavedIds,
  saveScholarship,
  removeSavedScholarship
} from './services/scholarship-service.js';
import { fetchApplications } from './services/application-service.js';
import { fetchDocuments } from './services/document-service.js';
import { DOCUMENT_CHECKLIST } from './utils/constants.js';
import {
  $$,
  esc,
  daysUntil,
  toast,
  pageHead,
  stat,
  setPage,
  requireAuth,
  wireShellControls,
  renderErrorState,
  profileCompletion,
  hasEligibilityProfile,
  evalEligibility,
  scholarshipCard
} from './utils/ui.js';

async function loadDashboard() {
  const auth = await requireAuth();
  if (!auth) return;
  const { user, settings } = auth;

  try {
    const [profile, scholarships, savedIds, applications, documents] = await Promise.all([
      fetchProfile(user.id),
      fetchScholarships(),
      fetchSavedIds(user.id),
      fetchApplications(user.id),
      fetchDocuments(user.id)
    ]);

    wireShellControls(user, profile);

    const hasProfile = hasEligibilityProfile(profile);
    const matches = hasProfile
      ? scholarships.filter(s => evalEligibility(s, profile).fail === 0)
      : [];
    const uploadedNames = new Set(documents.map(d => String(d.document_name || '').toLowerCase()));
    const preparedCount = DOCUMENT_CHECKLIST.filter(d => uploadedNames.has(d.id) || uploadedNames.has(d.name.toLowerCase())).length;
    const pendingDocs = Math.max(DOCUMENT_CHECKLIST.length - preparedCount, 0);
    const completion = profileCompletion(profile);
    const firstName = (profile?.full_name || user.user_metadata?.full_name || '').trim().split(/\s+/)[0] || '';
    const featured = matches.length ? matches.slice(0, 2) : scholarships.slice(0, 2);

    const renderCards = () => {
      const grid = document.querySelector('#dashboard-featured');
      if (!grid) return;
      grid.innerHTML = featured.length
        ? featured.map(s => scholarshipCard(s, { isSaved: savedIds.has(s.scholarship_id), profile })).join('')
        : '<div class="panel empty"><b>No scholarships available</b>Add listings to your Supabase scholarships table.</div>';

      $$('#dashboard-featured [data-save]').forEach(btn => {
        btn.onclick = async () => {
          const sid = btn.dataset.save;
          btn.disabled = true;
          try {
            if (savedIds.has(sid)) {
              await removeSavedScholarship(user.id, sid);
              savedIds.delete(sid);
              toast('Removed from saved scholarships');
            } else {
              await saveScholarship(user.id, sid);
              savedIds.add(sid);
              toast('Scholarship saved');
            }
            const savedCountEl = document.querySelector('#stat-saved-count');
            if (savedCountEl) savedCountEl.textContent = String(savedIds.size);
            renderCards();
          } catch (err) {
            toast('Could not update saved scholarship: ' + err.message);
          } finally {
            btn.disabled = false;
          }
        };
      });
    };

    setPage(
      pageHead(
        'Welcome back' + (firstName ? `, ${firstName}` : ''),
        'Here is an overview of your scholarship activity.',
        '<a class="btn primary" href="scholarships.html">＋ Explore scholarships</a>'
      ) +
      `<div class="grid grid-4">
        ${stat('Potential matches', matches.length, hasProfile ? 'Based on your profile' : 'Complete profile to match', '⌕')}
        <div class="stat-card"><div><label>Saved scholarships</label><strong id="stat-saved-count">${savedIds.size}</strong><small>Opportunities bookmarked</small></div><div class="stat-icon green">♡</div></div>
        ${stat('Applications tracked', applications.length, 'Across your workspace', '▤', 'purple')}
        ${stat('Documents pending', pendingDocs, 'Checklist items without upload', '▧', 'amber')}
      </div>
      <div class="grid grid-2" style="margin-top:18px">
        <section class="panel">
          <div class="panel-head">
            <div><h2>Scholarship discovery</h2><p>Explore opportunities across categories</p></div>
            <a class="btn small" href="scholarships.html">View all ↗</a>
          </div>
          <div class="grid grid-3">
            <a class="info-item" href="scholarships.html?type=Government"><b>Government</b><small>Central and state schemes</small></a>
            <a class="info-item" href="scholarships.html?type=Private"><b>Private</b><small>Foundations and trusts</small></a>
            <a class="info-item" href="scholarships.html?type=International"><b>International</b><small>Global opportunities</small></a>
          </div>
          <div style="margin-top:18px">
            <div class="row" style="justify-content:space-between">
              <b class="tiny">Profile completion</b>
              <b class="tiny">${completion}%</b>
            </div>
            <div class="progress" style="margin:9px 0"><span style="width:${completion}%"></span></div>
            <a class="btn soft small" href="profile.html">${completion === 100 ? 'Review student profile' : 'Complete student profile'}</a>
          </div>
        </section>
        <section class="panel">
          <div class="panel-head"><div><h2>Quick actions</h2><p>Continue where you left off</p></div></div>
          <div class="grid">
            <a class="check-row" href="eligibility.html">✓ <span><b>Check eligibility</b><small>Review scholarship requirements</small></span><span style="margin-left:auto">→</span></a>
            <a class="check-row" href="ai-assistant.html">✦ <span><b>Ask AI Assistant</b><small>Get help understanding the process</small></span><span style="margin-left:auto">→</span></a>
            <a class="check-row" href="documents.html">▧ <span><b>Upload documents</b><small>Manage your private document checklist</small></span><span style="margin-left:auto">→</span></a>
          </div>
        </section>
      </div>
      <section class="panel" style="margin-top:18px">
        <div class="panel-head">
          <div>
            <h2>${matches.length ? 'Recommended opportunities' : 'Available opportunities'}</h2>
            <p>Always verify scheme details, amounts, and deadlines with the official provider.</p>
          </div>
          <a class="btn small" href="matched.html">See all matches ↗</a>
        </div>
        <div class="scholarship-grid" id="dashboard-featured"></div>
      </section>`
    );

    renderCards();

    if (settings?.notification_preferences !== false) {
      const trackedIds = new Set(applications.map(a => a.scholarship_id));
      const soon = scholarships.filter(s =>
        (savedIds.has(s.scholarship_id) || trackedIds.has(s.scholarship_id)) &&
        daysUntil(s.deadline) >= 0 &&
        daysUntil(s.deadline) <= 45
      );
      if (soon.length) {
        toast(`Reminder: ${soon.length} saved or tracked deadline${soon.length > 1 ? 's' : ''} within 45 days.`);
      }
    }
  } catch (err) {
    wireShellControls(user, null);
    renderErrorState('Dashboard', esc(err.message || 'Unable to load dashboard data.'), loadDashboard);
  }
}

document.addEventListener('DOMContentLoaded', loadDashboard);
