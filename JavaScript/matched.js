// Matched Opportunities Page Controller (authenticated)
import { fetchProfile } from './services/profile-service.js';
import {
  fetchScholarships,
  fetchSavedIds,
  saveScholarship,
  removeSavedScholarship
} from './services/scholarship-service.js';
import {
  $,
  $$,
  toast,
  pageHead,
  stat,
  noticeBox,
  emptyState,
  setPage,
  icon,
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
    const evaluated = hasProfile
      ? scholarships.map(s => ({ s, eval: evalEligibility(s, profile) }))
      : [];
    const strong = evaluated.filter(x => x.eval.status === 'match');
    const partial = evaluated.filter(x => x.eval.status === 'unknown');
    const list = evaluated.filter(x => x.eval.fail === 0).sort((a, b) => b.eval.score - a.eval.score);

    const renderList = () => {
      const container = $('#matched-list');
      if (!container) return;
      if (!hasProfile) {
        container.innerHTML = emptyState(
          'user',
          'Complete your profile to see matches',
          'Add your study level, family income, marks, state, stream, or category to unlock personalized matching.',
          '<a class="btn primary" href="profile.html">Go to Student Profile</a>'
        );
        return;
      }
      container.innerHTML = list.length
        ? list.map(item => scholarshipCard(item.s, { isSaved: savedIds.has(item.s.scholarship_id), profile })).join('')
        : emptyState(
            'search',
            'No potential matches found yet',
            'Update your profile details or browse the complete scholarship catalog.',
            '<a class="btn primary" href="scholarships.html">Browse scholarships</a>'
          );

      $$('#matched-list [data-save]').forEach(btn => {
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
            renderList();
          } catch (err) {
            toast('Failed to update saved scholarship: ' + err.message, 'error');
          } finally {
            btn.disabled = false;
          }
        };
      });
    };

    setPage(
      pageHead(
        'Relevant Opportunities',
        'A starting shortlist aligned with your student profile.',
        `<a class="btn" href="profile.html">${icon('edit')} Update profile</a><a class="btn primary" href="scholarships.html">${icon('search')} Browse all</a>`
      ) +
      noticeBox('These are possible matches based on listed criteria only. A match does not guarantee eligibility or selection — always verify official scheme guidelines.') +
      `<div class="grid grid-3" style="margin-top:18px">
        ${stat('Schemes reviewed', scholarships.length, 'In ScholarGuide database', 'search')}
        ${stat('Strong matches', strong.length, 'All listed criteria met', 'checkCircle', 'green')}
        ${stat('Needs more info', partial.length, 'Complete profile to confirm', 'help', 'amber')}
      </div>
      <div class="row" style="justify-content:space-between;margin:20px 0 12px">
        <b>${list.length} potential match${list.length === 1 ? '' : 'es'}</b>
        <span class="tiny muted">Sorted by highest criteria match</span>
      </div>
      <div class="scholarship-grid" id="matched-list"></div>`
    );
    renderList();
  } catch (err) {
    wireShellControls(user, null);
    renderErrorState('Relevant Opportunities', err.message || 'Unable to load matched scholarships.', loadMatched);
  }
}

document.addEventListener('DOMContentLoaded', loadMatched);
