// Scholarship Discovery Controller (publicly viewable; saving requires login)
import { fetchProfile } from './services/profile-service.js';
import {
  fetchScholarships,
  fetchSavedIds,
  saveScholarship,
  removeSavedScholarship
} from './services/scholarship-service.js';
import { SCHOLARSHIP_TYPES } from './utils/constants.js';
import {
  $,
  $$,
  parseDue,
  toast,
  pageHead,
  setPage,
  optionalAuth,
  wireShellControls,
  renderErrorState,
  scholarshipCard
} from './utils/ui.js';

async function loadScholarships() {
  const { configured, user } = await optionalAuth();
  if (!configured) return;

  try {
    const [scholarships, profile, savedIds] = await Promise.all([
      fetchScholarships(),
      user ? fetchProfile(user.id).catch(() => null) : Promise.resolve(null),
      user ? fetchSavedIds(user.id).catch(() => new Set()) : Promise.resolve(new Set())
    ]);

    wireShellControls(user, profile);

    const params = new URLSearchParams(window.location.search);
    const initialType = SCHOLARSHIP_TYPES.includes(params.get('type')) ? params.get('type') : '';
    const uniqueLevels = [...new Set(scholarships.map(s => s.education_level).filter(Boolean))];
    const levels = uniqueLevels.length ? uniqueLevels : ['Undergraduate', 'Postgraduate', 'Class 11-12', 'Diploma'];

    setPage(
      pageHead('Scholarship Discovery', 'Search and filter opportunities from the ScholarGuide AI database.') +
      (!user ? '<div class="alert info">Browsing as a guest. <a href="login.html?next=scholarships.html" style="text-decoration:underline;font-weight:700">Log in</a> to save scholarships and see personalized matches.</div>' : '') +
      `<div class="filters">
        <div class="field"><label for="search">Search scholarship</label><input id="search" placeholder="Search by name or provider"></div>
        <div class="field"><label for="type">Provider type</label><select id="type"><option value="">All types</option>${SCHOLARSHIP_TYPES.map(t => `<option value="${t}" ${initialType === t ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
        <div class="field"><label for="level">Study level</label><select id="level"><option value="">All levels</option>${levels.map(l => `<option value="${l}">${l}</option>`).join('')}</select></div>
        <div class="field"><label for="sort">Sort by</label><select id="sort"><option value="deadline">Upcoming deadline</option><option value="amount">Award amount</option></select></div>
        <button class="btn primary" id="filter-btn" style="align-self:end">Apply filters</button>
      </div>
      <div class="row" style="justify-content:space-between;margin:0 0 12px">
        <span class="muted tiny" id="result-count"></span>
        <span class="tiny muted">Verify all eligibility rules and deadlines with official providers.</span>
      </div>
      <div class="scholarship-grid" id="scholarship-list"></div>`
    );

    const run = () => {
      const q = $('#search').value.trim().toLowerCase();
      const type = $('#type').value;
      const level = $('#level').value;
      const sort = $('#sort').value;

      const list = scholarships.filter(s =>
        (!q || `${s.scholarship_name} ${s.provider} ${s.stream || ''}`.toLowerCase().includes(q)) &&
        (!type || s.scholarship_type === type) &&
        (!level || s.education_level === level)
      );
      list.sort((a, b) => sort === 'amount'
        ? Number(b.scholarship_amount) - Number(a.scholarship_amount)
        : parseDue(a.deadline) - parseDue(b.deadline)
      );

      $('#result-count').textContent = `Showing ${list.length} opportunit${list.length === 1 ? 'y' : 'ies'}`;
      $('#scholarship-list').innerHTML = list.length
        ? list.map(s => scholarshipCard(s, { isSaved: savedIds.has(s.scholarship_id), profile })).join('')
        : '<div class="panel empty"><b>No scholarships found</b>Try adjusting your filters or search keywords.</div>';

      $$('#scholarship-list [data-save]').forEach(btn => {
        btn.onclick = async () => {
          if (!user) {
            toast('Please log in to save scholarships.');
            window.location.href = `login.html?next=${encodeURIComponent('scholarships.html' + window.location.search)}`;
            return;
          }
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
            run();
          } catch (err) {
            toast('Failed to update saved scholarship: ' + err.message);
          } finally {
            btn.disabled = false;
          }
        };
      });
    };

    $('#filter-btn').onclick = run;
    $('#search').oninput = run;
    $('#type').onchange = run;
    $('#level').onchange = run;
    $('#sort').onchange = run;
    run();
  } catch (err) {
    wireShellControls(user, null);
    renderErrorState('Scholarship Discovery', err.message || 'Unable to load scholarships from Supabase.', loadScholarships);
  }
}

document.addEventListener('DOMContentLoaded', loadScholarships);
