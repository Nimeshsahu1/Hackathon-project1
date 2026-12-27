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
  money,
  toast,
  pageHead,
  stat,
  emptyState,
  setPage,
  icon,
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

    const trackedIds = new Set(applications.map(a => a.scholarship_id));
    const upcomingDeadlines = scholarships
      .filter(s => daysUntil(s.deadline) >= 0)
      .sort((a, b) => daysUntil(a.deadline) - daysUntil(b.deadline))
      .slice(0, 4);

    const renderCards = () => {
      const grid = document.querySelector('#dashboard-featured');
      if (!grid) return;
      grid.innerHTML = featured.length
        ? featured.map(s => scholarshipCard(s, { isSaved: savedIds.has(s.scholarship_id), profile })).join('')
        : emptyState('search', 'No scholarships available', 'Add listings to your Supabase scholarships table to see them here.');

      $$('#dashboard-featured [data-save]').forEach(btn => {
        btn.onclick = async () => {
          const sid = btn.dataset.save;
          btn.disabled = true;
          try {
            if (savedIds.has(sid)) {
              await removeSavedScholarship(user.id, sid);
              savedIds.delete(sid);
              toast('Removed from saved scholarships', 'info');
            } else {
              await saveScholarship(user.id, sid);
              savedIds.add(sid);
              toast('Scholarship saved', 'success');
            }
            const savedCountEl = document.querySelector('#stat-saved-count');
            if (savedCountEl) savedCountEl.textContent = String(savedIds.size);
            renderCards();
          } catch (err) {
            toast('Could not update saved scholarship: ' + err.message, 'error');
          } finally {
            btn.disabled = false;
          }
        };
      });
    };

    const docPct = Math.round((preparedCount / DOCUMENT_CHECKLIST.length) * 100);
    const step1Done = completion >= 60;
    const step2Done = savedIds.size > 0 || matches.length > 0;
    const step3Done = preparedCount > 0;
    const step4Done = applications.length > 0;
    const stepsDone = [step1Done, step2Done, step3Done, step4Done].filter(Boolean).length;

    setPage(
      pageHead(
        'Welcome back' + (firstName ? `, ${firstName}` : ''),
        'Here is a calm overview of your scholarship discovery, readiness, and upcoming deadlines.',
        `<a class="btn" href="eligibility.html">${icon('checkCircle')} Check eligibility</a><a class="btn primary" href="scholarships.html">${icon('plus')} Explore scholarships</a>`
      ) +
      `<section class="journey-strip" aria-label="Scholarship journey progress">
        <div class="journey-head">
          <div>
            <b>Your scholarship journey</b>
            <div class="tiny muted" style="margin-top:2px">${stepsDone === 4 ? 'All steps active — keep tracking deadlines before submission.' : 'Follow these 4 simple steps to stay organized and never miss a scheme.'}</div>
          </div>
          <span class="status ${stepsDone === 4 ? 'green' : 'blue'}">${stepsDone}/4 started</span>
        </div>
        <div class="journey-steps">
          <a class="journey-step ${step1Done ? 'is-done' : ''}" href="profile.html">
            <span class="journey-step-num">${step1Done ? icon('check') : '1'}</span>
            <span><b>Build profile</b><small>${completion}% complete</small></span>
          </a>
          <a class="journey-step ${step2Done ? 'is-done' : ''}" href="scholarships.html">
            <span class="journey-step-num">${step2Done ? icon('check') : '2'}</span>
            <span><b>Discover schemes</b><small>${matches.length} matched · ${savedIds.size} saved</small></span>
          </a>
          <a class="journey-step ${step3Done ? 'is-done' : ''}" href="documents.html">
            <span class="journey-step-num">${step3Done ? icon('check') : '3'}</span>
            <span><b>Prepare docs</b><small>${preparedCount}/${DOCUMENT_CHECKLIST.length} uploaded</small></span>
          </a>
          <a class="journey-step ${step4Done ? 'is-done' : ''}" href="applications.html">
            <span class="journey-step-num">${step4Done ? icon('check') : '4'}</span>
            <span><b>Track applications</b><small>${applications.length} tracked</small></span>
          </a>
        </div>
      </section>
      <div class="grid grid-4">
        ${stat('Potential matches', matches.length, hasProfile ? 'Aligned with your profile' : 'Complete profile to match', 'target')}
        ${stat('Saved scholarships', savedIds.size, 'Opportunities bookmarked', 'heart', 'green', 'stat-saved-count')}
        ${stat('Applications tracked', applications.length, 'Across your workspace', 'tracker', 'purple')}
        ${stat('Documents pending', pendingDocs, `${docPct}% checklist uploaded`, 'document', 'amber')}
      </div>

      <div class="grid grid-2" style="margin-top:18px">
        <section class="panel">
          <div class="panel-head">
            <div><h2>Scholarship discovery</h2><p>Jump straight into a funding category</p></div>
            <a class="btn small" href="scholarships.html">View all ${icon('arrowUpRight')}</a>
          </div>
          <div class="grid grid-3 dashboard-cat-grid">
            <a class="cat-card" href="scholarships.html?type=Government">
              <span class="check-icon">${icon('landmark')}</span>
              <b>Government</b>
              <small>Central &amp; state schemes</small>
            </a>
            <a class="cat-card" href="scholarships.html?type=Private">
              <span class="check-icon green">${icon('building')}</span>
              <b>Private</b>
              <small>Foundations &amp; trusts</small>
            </a>
            <a class="cat-card" href="scholarships.html?type=International">
              <span class="check-icon amber">${icon('globe')}</span>
              <b>International</b>
              <small>Global opportunities</small>
            </a>
          </div>
          <div style="margin-top:20px;padding-top:16px;border-top:1px solid var(--line)">
            <div class="row" style="justify-content:space-between">
              <b class="tiny">Profile completion</b>
              <span class="status ${completion === 100 ? 'green' : 'blue'}">${completion}%</span>
            </div>
            <div class="progress ${completion === 100 ? 'green' : ''}" style="margin:10px 0"><span style="width:${completion}%"></span></div>
            <div class="row" style="justify-content:space-between">
              <span class="tiny muted">${completion === 100 ? 'Your profile is ready for accurate matching.' : 'Fill in marks, income, and state for better matches.'}</span>
              <a class="btn soft small" href="profile.html">${completion === 100 ? 'Review profile' : 'Complete profile'}</a>
            </div>
          </div>
        </section>

        <section class="panel">
          <div class="panel-head"><div><h2>Quick actions</h2><p>Pick up right where you left off</p></div></div>
          <div>
            <a class="check-row" href="eligibility.html">
              <span class="check-icon green">${icon('checkCircle')}</span>
              <span><b>Check eligibility</b><small>Review scholarship criteria side-by-side</small></span>
              <span class="muted" style="margin-left:auto">${icon('arrowRight')}</span>
            </a>
            <a class="check-row" href="ai-assistant.html">
              <span class="check-icon purple">${icon('sparkles')}</span>
              <span><b>Ask AI Assistant</b><small>Get help with documents and deadlines</small></span>
              <span class="muted" style="margin-left:auto">${icon('arrowRight')}</span>
            </a>
            <a class="check-row" href="documents.html">
              <span class="check-icon amber">${icon('upload')}</span>
              <span><b>Upload documents</b><small>${pendingDocs > 0 ? `${pendingDocs} common document${pendingDocs === 1 ? '' : 's'} remaining` : 'All common documents uploaded'}</small></span>
              <span class="muted" style="margin-left:auto">${icon('arrowRight')}</span>
            </a>
            <a class="check-row" href="applications.html">
              <span class="check-icon">${icon('tracker')}</span>
              <span><b>Update application tracker</b><small>${applications.length ? `${applications.length} tracked record${applications.length === 1 ? '' : 's'}` : 'Start tracking your first application'}</small></span>
              <span class="muted" style="margin-left:auto">${icon('arrowRight')}</span>
            </a>
          </div>
        </section>
      </div>

      ${upcomingDeadlines.length ? `
      <section class="panel" style="margin-top:18px">
        <div class="panel-head">
          <div><h2>Upcoming deadlines</h2><p>Stay ahead of closing dates — verify official windows before applying</p></div>
          <a class="btn small" href="applications.html">Tracker ${icon('arrowUpRight')}</a>
        </div>
        <div class="grid grid-2">
          ${upcomingDeadlines.map(s => {
            const rem = daysUntil(s.deadline);
            const badgeClass = rem <= 14 ? 'red' : rem <= 35 ? 'amber' : 'blue';
            const isTracked = trackedIds.has(s.scholarship_id) || savedIds.has(s.scholarship_id);
            return `<a class="check-row" href="scholarship-details.html?id=${encodeURIComponent(s.scholarship_id)}" style="border:1px solid var(--line);border-radius:10px;padding:12px 14px;margin:0">
              <span class="check-icon ${rem <= 14 ? 'amber' : ''}">${icon('calendar')}</span>
              <span style="min-width:0;flex:1">
                <b style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(s.scholarship_name)}</b>
                <small>${esc(s.deadline)} · ${money(s.scholarship_amount)}${isTracked ? ' · Saved/Tracked' : ''}</small>
              </span>
              <span class="status ${badgeClass}">${rem === 0 ? 'Today' : `${rem}d`}</span>
            </a>`;
          }).join('')}
        </div>
      </section>` : ''}

      <section class="panel" style="margin-top:18px">
        <div class="panel-head">
          <div>
            <h2>${matches.length ? 'Recommended opportunities' : 'Available opportunities'}</h2>
            <p>Always verify scheme details, award amounts, and deadlines with the official provider.</p>
          </div>
          <a class="btn small" href="matched.html">See all matches ${icon('arrowUpRight')}</a>
        </div>
        <div class="scholarship-grid" id="dashboard-featured"></div>
      </section>`
    );

    renderCards();

    if (settings?.notification_preferences !== false) {
      const soon = scholarships.filter(s =>
        (savedIds.has(s.scholarship_id) || trackedIds.has(s.scholarship_id)) &&
        daysUntil(s.deadline) >= 0 &&
        daysUntil(s.deadline) <= 45
      );
      if (soon.length) {
        toast(`Reminder: ${soon.length} saved or tracked deadline${soon.length > 1 ? 's' : ''} within 45 days.`, 'info');
      }
    }
  } catch (err) {
    wireShellControls(user, null);
    renderErrorState('Dashboard', esc(err.message || 'Unable to load dashboard data.'), loadDashboard);
  }
}

document.addEventListener('DOMContentLoaded', loadDashboard);
