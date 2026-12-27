// Saved Scholarships Page Controller (authenticated)
import { fetchProfile } from './services/profile-service.js';
import {
  fetchSavedScholarships,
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
      setPage(
        pageHead('Saved Scholarships', 'Keep track of the opportunities you want to revisit.') +
        `<div class="scholarship-grid">${saved.length
          ? saved.map(s => scholarshipCard(s, { isSaved: true, profile })).join('')
          : '<div class="panel empty"><b>No saved scholarships yet</b>Use the bookmark icon on any scholarship card to save it here.<br><a class="btn primary" href="scholarships.html" style="margin-top:13px">Browse scholarships</a></div>'
        }</div>`
      );

      $$('[data-save]').forEach(btn => {
        btn.onclick = async () => {
          const sid = btn.dataset.save;
          btn.disabled = true;
          try {
            await removeSavedScholarship(user.id, sid);
            saved = saved.filter(s => s.scholarship_id !== sid);
            toast('Removed from saved scholarships');
            renderList();
          } catch (err) {
            btn.disabled = false;
            toast('Could not remove scholarship: ' + err.message);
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
