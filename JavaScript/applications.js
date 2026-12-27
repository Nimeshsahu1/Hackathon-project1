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
  toast,
  pageHead,
  setPage,
  requireAuth,
  wireShellControls,
  renderErrorState
} from './utils/ui.js';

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

    const render = () => {
      setPage(
        pageHead('Application Tracker', 'Record and follow the status of your scholarship applications.') +
        `<section class="panel">
          <div class="panel-head">
            <div><h2>Track an opportunity</h2><p>Add a new application or update an existing record.</p></div>
          </div>
          ${scholarships.length
            ? `<form id="app-form" class="filters" style="padding:0;border:0;margin:0">
                <div class="field">
                  <label for="app-scheme">Scholarship</label>
                  <select id="app-scheme" required>
                    ${scholarships.map(s => `<option value="${esc(s.scholarship_id)}" ${preId === s.scholarship_id ? 'selected' : ''}>${esc(s.scholarship_name)}</option>`).join('')}
                  </select>
                </div>
                <div class="field">
                  <label for="app-status">Application status</label>
                  <select id="app-status">${APP_STATUSES.map(st => `<option>${st}</option>`).join('')}</select>
                </div>
                <div class="field">
                  <label for="app-note">Personal note</label>
                  <input id="app-note" placeholder="Optional note (max 500 chars)" maxlength="500">
                </div>
                <button class="btn primary" id="app-add" type="submit" style="align-self:end">＋ Add / Update</button>
              </form>`
            : '<p class="muted tiny">No scholarships found in the database yet. Add scholarships first before tracking applications.</p>'}
        </section>
        <section class="panel" style="margin-top:17px">
          <div class="panel-head">
            <h2>Tracked applications</h2>
            <span class="status blue">${applications.length} record${applications.length === 1 ? '' : 's'}</span>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Scholarship</th><th>Status</th><th>Deadline</th><th>Note</th><th>Action</th></tr></thead>
              <tbody>
                ${applications.length
                  ? applications.map(app => `<tr>
                      <td class="scheme-name">${esc(app.scholarship_name)}<span class="scheme-sub">${esc(app.provider || '')}</span></td>
                      <td>
                        <select class="form-control status-change" data-key="${esc(app.application_id)}" aria-label="Status for ${esc(app.scholarship_name)}">
                          ${APP_STATUSES.map(st => `<option ${app.application_status === st ? 'selected' : ''}>${st}</option>`).join('')}
                        </select>
                      </td>
                      <td>${esc(app.deadline || '—')}</td>
                      <td>${esc(app.notes || '—')}</td>
                      <td><button class="btn small danger remove-app" data-key="${esc(app.application_id)}">Remove</button></td>
                    </tr>`).join('')
                  : '<tr><td colspan="5" class="empty">No applications tracked yet.</td></tr>'}
              </tbody>
            </table>
          </div>
        </section>`
      );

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
            toast(existed ? 'Tracked application updated' : 'Application added to tracker');
          } catch (err) {
            btn.disabled = false;
            btn.textContent = '＋ Add / Update';
            toast('Failed to save application: ' + err.message);
          }
        };
      }

      $$('.status-change').forEach(sel => {
        sel.onchange = async () => {
          const id = sel.dataset.key;
          const nextStatus = sel.value;
          const prev = applications.find(a => a.application_id === id)?.application_status;
          sel.disabled = true;
          try {
            // Pass undefined for notes so existing notes are preserved
            await updateApplication(user.id, id, nextStatus, undefined);
            const target = applications.find(a => a.application_id === id);
            if (target) target.application_status = nextStatus;
            toast('Status updated');
          } catch (err) {
            if (prev) sel.value = prev;
            toast('Failed to update status: ' + err.message);
          } finally {
            sel.disabled = false;
          }
        };
      });

      $$('.remove-app').forEach(btn => {
        btn.onclick = async () => {
          if (!confirm('Remove this application from your tracker?')) return;
          const id = btn.dataset.key;
          btn.disabled = true;
          try {
            await removeApplication(user.id, id);
            applications = applications.filter(a => a.application_id !== id);
            render();
            toast('Application removed from tracker');
          } catch (err) {
            btn.disabled = false;
            toast('Failed to remove application: ' + err.message);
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
