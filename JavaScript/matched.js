// Matched Opportunities Page Controller (authenticated)
import { fetchProfile } from './services/profile-service.js';
import {
  fetchScholarships,
  fetchSavedIds,
  saveScholarship,
  removeSavedScholarship
} from './services/scholarship-service.js';
import {
  $$,
  toast,
  pageHead,
  setPage,
  requireAuth,
  wireShellControls,
  renderErrorState,
  hasEligibilityProfile,
  evalEligibility,
  scholarshipCard
} from './utils/ui.js';

async function loadMatched() {
  const auth = await requireAuth();
  if (!auth) return;
  const { user } = auth;

  try {
    const [profile, scholarships, savedIds] = await Promise.all([
      fetchProfile(user.id),
      fetchScholarships(),
      fetchSavedIds(user.id)
    ]);

    wireShellControls(user, profile);

    const hasProfile = hasEligibilityProfile(profile);
    const list = hasProfile
      ? scholarships.filter(s => evalEligibility(s, profile).fail === 0)
      : [];

    const renderList = () => {
      const container = document.querySelector('#matched-list');
      if (!container) return;
      if (!hasProfile) {
        container.innerHTML = '<div class="panel empty"><b>Complete your profile to see matches</b>Add your study level, income, marks, state, stream, or category.<br><a class="btn primary" href="profile.html" style="margin-top:13px">Go to Student Profile</a></div>';
        return;
      }
      container.innerHTML = list.length
        ? list.map(s => scholarshipCard(s, { isSaved: savedIds.has(s.scholarship_id), profile })).join('')
        : '<div class="panel empty"><b>No potential matches found</b>Update your profile or browse all scholarships.<br><a class="btn primary" href="scholarships.html" style="margin-top:13px">Browse scholarships</a></div>';

      $$('#matched-list [data-save]').forEach(btn => {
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
            renderList();
          } catch (err) {
            toast('Failed to update saved scholarship: ' + err.message);
          } finally {
            btn.disabled = false;
          }
        };
      });
    };

    setPage(
      pageHead('Relevant Opportunities', 'A starting shortlist aligned with your student profile.') +
      '<div class="notice">These are possible matches based on listed criteria only. A match does not guarantee eligibility or selection — verify official scheme guidelines.</div>' +
      `<div class="row" style="justify-content:space-between;margin:18px 0 12px"><b>${list.length} potential match${list.length === 1 ? '' : 'es'}</b><a class="btn small" href="profile.html">Update profile</a></div>` +
      '<div class="scholarship-grid" id="matched-list"></div>'
    );
    renderList();
  } catch (err) {
    wireShellControls(user, null);
    renderErrorState('Relevant Opportunities', err.message || 'Unable to load matched scholarships.', loadMatched);
  }
}

document.addEventListener('DOMContentLoaded', loadMatched);
