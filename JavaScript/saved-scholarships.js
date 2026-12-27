// Saved Scholarships Page Controller (authenticated)
import { fetchProfile } from './services/profile-service.js';
import {
  fetchSavedScholarships,
  removeSavedScholarship
} from './services/scholarship-service.js';
import {
  $$,
  money,
  daysUntil,
  toast,
  pageHead,
  stat,
  emptyState,
  setPage,
  icon,
  requireAuth,
  wireShellControls,
  renderErrorState,
  scholarshipCard
} from './utils/ui.js';

async function loadSaved() {
  const auth = await requireAuth();
  if (!auth) return;
  const { user } = auth;

  try {
    let [profile, saved] = await Promise.all([
      fetchProfile(user.id),
      fetchSavedScholarships(user.id)
    ]);

    wireShellControls(user, profile);

    const renderList = () => {
      const totalAward = saved.reduce((sum, s) => sum + Number(s.scholarship_amount || 0), 0);
      const closingSoon = saved.filter(s => {
        const d = daysUntil(s.deadline);
        return d >= 0 && d <= 30;
      }).length;

      setPage(
        pageHead(
          'Saved Scholarships',
          'Keep track of bookmarked opportunities and revisit upcoming deadlines.',
          `<a class="btn primary" href="scholarships.html">${icon('search')} Explore more</a>`
        ) +
        (saved.length ? `<div class="grid grid-3" style="margin-bottom:18px">
          ${stat('Saved opportunities', saved.length, 'Bookmarked in your account', 'heart', 'green')}
          ${stat('Combined listed value', money(totalAward), 'Illustrative — verify official awards', 'award')}
          ${stat('Closing within 30 days', closingSoon, 'Prioritize these first', 'clock', closingSoon > 0 ? 'amber' : '')}
        </div>` : '') +
        `<div class="scholarship-grid">${saved.length
          ? saved.map(s => scholarshipCard(s, { isSaved: true, profile })).join('')
          : emptyState(
              'heart',
              'No saved scholarships yet',
              'Tap the heart icon on any scholarship card to bookmark it here for quick access.',
              '<a class="btn primary" href="scholarships.html">Browse scholarships</a>'
            )
        }</div>`
      );

      $$('[data-save]').forEach(btn => {
        btn.onclick = async () => {
          const sid = btn.dataset.save;
          btn.disabled = true;
          try {
            await removeSavedScholarship(user.id, sid);
            saved = saved.filter(s => s.scholarship_id !== sid);
            toast('Removed from saved scholarships', 'info');
            renderList();
          } catch (err) {
            btn.disabled = false;
            toast('Could not remove scholarship: ' + err.message, 'error');
          }
        };
      });
    };

    renderList();
  } catch (err) {
    wireShellControls(user, null);
    renderErrorState('Saved Scholarships', err.message || 'Unable to load saved scholarships.', loadSaved);
  }
}

document.addEventListener('DOMContentLoaded', loadSaved);
