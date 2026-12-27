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
  esc,
  parseDue,
  toast,
  pageHead,
  emptyState,
  setPage,
  icon,
  optionalAuth,
  wireShellControls,
  renderErrorState,
  hasEligibilityProfile,
  evalEligibility,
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
    const canFilterMatches = hasEligibilityProfile(profile);

    let selectedType = initialType;
    let onlyMatches = false;
    let viewMode = 'grid';

    setPage(
      pageHead(
        'Scholarship Discovery',
        'Search and filter opportunities from the ScholarGuide AI database.',
        user ? `<a class="btn soft" href="matched.html">${icon('target')} View matched shortlist</a>` : ''
      ) +
      (!user ? `<div class="alert info">${icon('info')}<span>Browsing as a guest. <a href="login.html?next=scholarships.html" style="text-decoration:underline;font-weight:700">Log in</a> to save scholarships and see personalized match scores.</span></div>` : '') +
      `<div class="chip-bar" role="tablist" aria-label="Filter by provider type">
        <button type="button" class="chip ${!selectedType ? 'active' : ''}" data-chip-type="">All categories (${scholarships.length})</button>
        ${SCHOLARSHIP_TYPES.map(t => {
          const count = scholarships.filter(s => s.scholarship_type === t).length;
          return `<button type="button" class="chip ${selectedType === t ? 'active' : ''}" data-chip-type="${t}">${t} (${count})</button>`;
        }).join('')}
        ${canFilterMatches ? `<button type="button" class="chip" id="match-only-btn">${icon('checkCircle')} Eligible matches only</button>` : ''}
      </div>
      <button type="button" class="btn small mobile-filter-toggle" id="mobile-filter-toggle" aria-expanded="false" aria-controls="filters-panel">
        <span class="row" style="gap:6px">${icon('filter')} More filters &amp; sorting</span>
        <span class="tiny muted" id="mobile-filter-state">Show</span>
      </button>
      <div class="filters mobile-collapsible is-collapsed" id="filters-panel">
        <div class="field field-search-full" style="flex:1.6">
          <label for="search">Search scholarship</label>
          <div class="input-with-icon">
            ${icon('search')}
            <input id="search" placeholder="Search by name, provider, or stream">
          </div>
        </div>
        <div class="field filter-extra">
          <label for="type">Provider type</label>
          <select id="type"><option value="">All types</option>${SCHOLARSHIP_TYPES.map(t => `<option value="${t}" ${initialType === t ? 'selected' : ''}>${t}</option>`).join('')}</select>
        </div>
        <div class="field filter-extra">
          <label for="level">Study level</label>
          <select id="level"><option value="">All levels</option>${levels.map(l => `<option value="${esc(l)}">${esc(l)}</option>`).join('')}</select>
        </div>
        <div class="field filter-extra">
          <label for="sort">Sort by</label>
          <select id="sort">
            <option value="deadline">Upcoming deadline</option>
            <option value="amount">Highest award</option>
            ${canFilterMatches ? '<option value="match">Best profile match</option>' : ''}
          </select>
        </div>
        <div class="row filter-extra" style="align-self:end;gap:6px">
          <button type="button" class="btn ghost small" id="clear-filters" hidden>Clear</button>
          <button type="button" class="btn primary" id="filter-btn">${icon('filter')} Apply</button>
        </div>
      </div>
      <div class="row" style="justify-content:space-between;margin:0 0 14px">
        <span class="muted tiny" id="result-count"></span>
        <div class="row" style="gap:10px">
          <span class="tiny muted">Verify all eligibility rules with official providers.</span>
          <div class="row" style="gap:4px">
            <button type="button" class="icon-btn" id="view-grid" title="Grid view" aria-label="Grid view" style="width:32px;height:32px">${icon('grid')}</button>
            <button type="button" class="icon-btn" id="view-list" title="List view" aria-label="List view" style="width:32px;height:32px">${icon('list')}</button>
          </div>
        </div>
      </div>
      <div class="scholarship-grid" id="scholarship-list"></div>`
    );

    const run = () => {
      const q = $('#search').value.trim().toLowerCase();
      const type = $('#type').value;
      const level = $('#level').value;
      const sort = $('#sort').value;
      selectedType = type;

      $$('[data-chip-type]').forEach(ch => {
        ch.classList.toggle('active', ch.dataset.chipType === type);
      });
      const matchBtn = $('#match-only-btn');
      if (matchBtn) matchBtn.classList.toggle('active', onlyMatches);

      const hasActiveFilters = Boolean(q || type || level || onlyMatches);
      const clearBtn = $('#clear-filters');
      if (clearBtn) clearBtn.hidden = !hasActiveFilters;

      const list = scholarships.filter(s =>
        (!q || `${s.scholarship_name} ${s.provider} ${s.stream || ''} ${s.basis || ''}`.toLowerCase().includes(q)) &&
        (!type || s.scholarship_type === type) &&
        (!level || s.education_level === level) &&
        (!onlyMatches || evalEligibility(s, profile).fail === 0)
      );

      list.sort((a, b) => {
        if (sort === 'amount') return Number(b.scholarship_amount) - Number(a.scholarship_amount);
        if (sort === 'match') return evalEligibility(b, profile).score - evalEligibility(a, profile).score;
        return parseDue(a.deadline) - parseDue(b.deadline);
      });

      const container = $('#scholarship-list');
      container.classList.toggle('list-view', viewMode === 'list');
      $('#view-grid').style.borderColor = viewMode === 'grid' ? 'var(--blue)' : '';
      $('#view-grid').style.color = viewMode === 'grid' ? 'var(--blue)' : '';
      $('#view-list').style.borderColor = viewMode === 'list' ? 'var(--blue)' : '';
      $('#view-list').style.color = viewMode === 'list' ? 'var(--blue)' : '';

      $('#result-count').textContent = `Showing ${list.length} of ${scholarships.length} opportunit${list.length === 1 ? 'y' : 'ies'}`;
      container.innerHTML = list.length
        ? list.map(s => scholarshipCard(s, { isSaved: savedIds.has(s.scholarship_id), profile })).join('')
        : emptyState(
            'search',
            'No scholarships match your filters',
            'Try clearing your search term or relaxing one of the selected criteria.',
            '<button type="button" class="btn primary small" id="empty-reset">Reset all filters</button>'
          );

      const emptyReset = $('#empty-reset');
      if (emptyReset) {
        emptyReset.onclick = () => {
          $('#search').value = '';
          $('#type').value = '';
          $('#level').value = '';
          onlyMatches = false;
          run();
        };
      }

      $$('#scholarship-list [data-save]').forEach(btn => {
        btn.onclick = async () => {
          if (!user) {
            toast('Please log in to save scholarships.', 'info');
            window.location.href = `login.html?next=${encodeURIComponent('scholarships.html' + window.location.search)}`;
            return;
          }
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
            run();
          } catch (err) {
            toast('Failed to update saved scholarship: ' + err.message, 'error');
          } finally {
            btn.disabled = false;
          }
        };
      });
    };

    $$('[data-chip-type]').forEach(ch => {
      ch.onclick = () => {
        $('#type').value = ch.dataset.chipType;
        run();
      };
    });

    const matchOnlyBtn = $('#match-only-btn');
    if (matchOnlyBtn) {
      matchOnlyBtn.onclick = () => {
        onlyMatches = !onlyMatches;
        run();
      };
    }

    $('#clear-filters').onclick = () => {
      $('#search').value = '';
      $('#type').value = '';
      $('#level').value = '';
      onlyMatches = false;
      run();
    };

    const mobileFilterBtn = $('#mobile-filter-toggle');
    const filtersPanel = $('#filters-panel');
    if (mobileFilterBtn && filtersPanel) {
      mobileFilterBtn.onclick = () => {
        const collapsed = filtersPanel.classList.toggle('is-collapsed');
        mobileFilterBtn.setAttribute('aria-expanded', String(!collapsed));
        const lbl = $('#mobile-filter-state');
        if (lbl) lbl.textContent = collapsed ? 'Show' : 'Hide';
      };
    }

    $('#view-grid').onclick = () => { viewMode = 'grid'; run(); };
    $('#view-list').onclick = () => { viewMode = 'list'; run(); };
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
