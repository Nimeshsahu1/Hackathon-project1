// Application Tracker Page Controller (authenticated)
import { fetchProfile } from './services/profile-service.js';
import { fetchScholarships } from './services/scholarship-service.js';
import {
  fetchApplications,
  upsertApplication,
  updateApplication,
  removeApplication
} from './services/application-service.js';
import { APP_STATUSES } from './utils/constants.js';
import {
  $,
  $$,
  esc,
  daysUntil,
  toast,
  pageHead,
  stat,
  setPage,
  icon,
  showConfirmModal,
  showInputModal,
  requireAuth,
  wireShellControls,
  renderErrorState
} from './utils/ui.js';

function statusTone(st) {
  if (st === 'Selected' || st === 'Submitted') return 'green';
  if (st === 'In progress' || st === 'Under review') return 'blue';
  if (st === 'Not selected') return 'red';
  return 'amber';
}

async function loadApplications() {
  const auth = await requireAuth();
  if (!auth) return;
  const { user } = auth;

  try {
    let [profile, scholarships, applications] = await Promise.all([
      fetchProfile(user.id),
      fetchScholarships(),
      fetchApplications(user.id)
    ]);

    wireShellControls(user, profile);

    const preId = new URLSearchParams(window.location.search).get('id') || '';
    let filterStatus = '';

    const render = () => {
      const inProg = applications.filter(a => a.application_status === 'In progress').length;
      const submitted = applications.filter(a => a.application_status === 'Submitted' || a.application_status === 'Under review').length;
      const selected = applications.filter(a => a.application_status === 'Selected').length;
      const visibleApps = filterStatus
        ? applications.filter(a => a.application_status === filterStatus)
        : applications;

      setPage(
        pageHead('Application Tracker', 'Record, organize, and follow every scholarship application stage.') +
        `<div class="grid grid-4" style="margin-bottom:18px">
          ${stat('Total tracked', applications.length, 'In your workspace', 'tracker')}
          ${stat('In progress', inProg, 'Drafting or collecting docs', 'edit', 'amber')}
          ${stat('Submitted / review', submitted, 'Awaiting provider decision', 'checkCircle', 'purple')}
          ${stat('Selected', selected, 'Confirmed awards', 'award', 'green')}
        </div>
        <section class="panel">
          <div class="panel-head">
            <div><h2>Track an opportunity</h2><p>Add a new application or update an existing status and note.</p></div>
          </div>
          ${scholarships.length
            ? `<form id="app-form" class="filters" style="padding:0;border:0;margin:0;box-shadow:none">
                <div class="field" style="flex:1.5">
                  <label for="app-scheme">Scholarship</label>
                  <select id="app-scheme" required>
                    ${scholarships.map(s => `<option value="${esc(s.scholarship_id)}" ${preId === s.scholarship_id ? 'selected' : ''}>${esc(s.scholarship_name)}</option>`).join('')}
                  </select>
                </div>
                <div class="field">
                  <label for="app-status">Application status</label>
                  <select id="app-status">${APP_STATUSES.map(st => `<option>${st}</option>`).join('')}</select>
                </div>
                <div class="field" style="flex:1.2">
                  <label for="app-note">Personal note</label>
                  <input id="app-note" placeholder="Optional note (e.g. awaiting bonafide)" maxlength="500">
                </div>
                <button class="btn primary" id="app-add" type="submit" style="align-self:end">${icon('plus')} Add / Update</button>
              </form>`
            : '<p class="muted tiny">No scholarships found in the database yet. Add scholarships first before tracking applications.</p>'}
        </section>
        <section class="panel" style="margin-top:18px">
          <div class="panel-head">
            <div><h2>Tracked applications</h2><p>Filter by stage or update status inline.</p></div>
            <span class="status blue">${visibleApps.length} of ${applications.length}</span>
          </div>
          <div class="chip-bar" style="margin-bottom:14px">
            <button type="button" class="chip ${!filterStatus ? 'active' : ''}" data-status-filter="">All (${applications.length})</button>
            ${APP_STATUSES.map(st => {
              const cnt = applications.filter(a => a.application_status === st).length;
              return cnt ? `<button type="button" class="chip ${filterStatus === st ? 'active' : ''}" data-status-filter="${st}">${st} (${cnt})</button>` : '';
            }).join('')}
          </div>
          <div class="table-wrap mobile-cards">
            <table>
              <thead><tr><th>Scholarship</th><th>Status</th><th>Deadline</th><th>Note</th><th>Action</th></tr></thead>
              <tbody>
                ${visibleApps.length
                  ? visibleApps.map(app => {
                      const rem = app.deadline ? daysUntil(app.deadline) : null;
                      const dueBadge = rem === null ? '' : rem < 0 ? ' <span class="status red">Past</span>' : rem <= 14 ? ` <span class="status red">${rem}d</span>` : rem <= 35 ? ` <span class="status amber">${rem}d</span>` : '';
                      return `<tr>
                        <td class="scheme-name" data-label="Scholarship">
                          <a href="scholarship-details.html?id=${encodeURIComponent(app.scholarship_id)}" style="color:inherit">${esc(app.scholarship_name)}</a>
                          <span class="scheme-sub">${esc(app.provider || '')}</span>
                        </td>
                        <td data-label="Status">
                          <div class="row" style="gap:6px;flex-wrap:nowrap">
                            <span class="status ${statusTone(app.application_status)}" style="width:8px;height:8px;padding:0;border-radius:50%;flex-shrink:0" aria-hidden="true"></span>
                            <select class="form-control status-change" data-key="${esc(app.application_id)}" aria-label="Status for ${esc(app.scholarship_name)}" style="min-width:130px;padding:6px 8px;font-size:12px">
                              ${APP_STATUSES.map(st => `<option ${app.application_status === st ? 'selected' : ''}>${st}</option>`).join('')}
                            </select>
                          </div>
                        </td>
                        <td data-label="Deadline">${esc(app.deadline || '—')}${dueBadge}</td>
                        <td data-label="Note" style="white-space:normal;max-width:260px">${esc(app.notes || '—')}</td>
                        <td data-label="Action">
                          <div class="row" style="gap:6px;flex-wrap:nowrap">
                            <button type="button" class="btn small soft edit-note" data-key="${esc(app.application_id)}" title="Edit note">${icon('edit')} <span>Note</span></button>
                            <button type="button" class="btn small danger remove-app" data-key="${esc(app.application_id)}" data-name="${esc(app.scholarship_name)}">${icon('trash')} Remove</button>
                          </div>
                        </td>
                      </tr>`;
                    }).join('')
                  : `<tr><td colspan="5" class="empty"><b>${filterStatus ? 'No applications in this stage' : 'No applications tracked yet'}</b><p>${filterStatus ? 'Try selecting "All" to view your other records.' : 'Choose a scholarship above to start tracking your journey.'}</p></td></tr>`}
              </tbody>
            </table>
          </div>
        </section>`
      );

      $$('[data-status-filter]').forEach(btn => {
        btn.onclick = () => {
          filterStatus = btn.dataset.statusFilter;
          render();
        };
      });

      const form = $('#app-form');
      if (form) {
        form.onsubmit = async e => {
          e.preventDefault();
          const btn = $('#app-add');
          const sid = $('#app-scheme').value;
          const status = $('#app-status').value;
          const note = $('#app-note').value.trim();
          const existed = applications.some(a => a.scholarship_id === sid);
          btn.disabled = true;
          btn.textContent = 'Saving…';
          try {
            await upsertApplication(user.id, sid, status, note);
            applications = await fetchApplications(user.id);
            render();
            toast(existed ? 'Tracked application updated' : 'Application added to tracker', 'success');
          } catch (err) {
            btn.disabled = false;
            btn.innerHTML = `${icon('plus')} Add / Update`;
            toast('Failed to save application: ' + err.message, 'error');
          }
        };
      }

      $$('.status-change').forEach(sel => {
        sel.onchange = async () => {
          const id = sel.dataset.key;
          const nextStatus = sel.value;
          const target = applications.find(a => a.application_id === id);
          const prev = target?.application_status;
          sel.disabled = true;
          try {
            // Pass undefined for notes so existing notes are preserved
            await updateApplication(user.id, id, nextStatus, undefined);
            if (target) target.application_status = nextStatus;
            toast(`Status updated to "${nextStatus}"`, 'success');
            render();
          } catch (err) {
            if (prev) sel.value = prev;
            toast('Failed to update status: ' + err.message, 'error');
            sel.disabled = false;
          }
        };
      });

      $$('.edit-note').forEach(btn => {
        btn.onclick = async () => {
          const id = btn.dataset.key;
          const target = applications.find(a => a.application_id === id);
          if (!target) return;
          const updatedNote = await showInputModal({
            title: 'Update personal note',
            message: target.scholarship_name,
            value: target.notes || '',
            placeholder: 'e.g. Waiting for college bonafide certificate',
            confirmText: 'Save note',
            maxLength: 500
          });
          if (updatedNote === null) return;
          btn.disabled = true;
          try {
            await updateApplication(user.id, id, target.application_status, updatedNote.trim());
            target.notes = updatedNote.trim();
            toast('Note saved', 'success');
            render();
          } catch (err) {
            btn.disabled = false;
            toast('Could not update note: ' + err.message, 'error');
          }
        };
      });

      $$('.remove-app').forEach(btn => {
        btn.onclick = async () => {
          const name = btn.dataset.name || 'this application';
          const ok = await showConfirmModal({
            title: 'Remove application?',
            message: `This will remove "${name}" from your personal application tracker.`,
            confirmText: 'Remove',
            danger: true
          });
          if (!ok) return;
          const id = btn.dataset.key;
          btn.disabled = true;
          try {
            await removeApplication(user.id, id);
            applications = applications.filter(a => a.application_id !== id);
            render();
            toast('Application removed from tracker', 'info');
          } catch (err) {
            btn.disabled = false;
            toast('Failed to remove application: ' + err.message, 'error');
          }
        };
      });
    };

    render();
  } catch (err) {
    wireShellControls(user, null);
    renderErrorState('Application Tracker', err.message || 'Unable to load applications.', loadApplications);
  }
}

document.addEventListener('DOMContentLoaded', loadApplications);
