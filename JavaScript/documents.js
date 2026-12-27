// Document Checklist & Private Storage Controller (authenticated)
import { fetchProfile } from './services/profile-service.js';
import {
  fetchDocuments,
  uploadDocument,
  getSignedDocumentUrl,
  deleteDocument
} from './services/document-service.js';
import { DOCUMENT_CHECKLIST } from './utils/constants.js';
import {
  $,
  $$,
  esc,
  formatBytes,
  toast,
  pageHead,
  stat,
  setPage,
  requireAuth,
  wireShellControls,
  renderErrorState
} from './utils/ui.js';

function statusBadge(status) {
  if (status === 'Verified') return '<span class="status green">Verified</span>';
  if (status === 'Rejected') return '<span class="status red">Rejected</span>';
  return '<span class="status blue">Uploaded (unverified)</span>';
}

async function loadDocuments() {
  const auth = await requireAuth();
  if (!auth) return;
  const { user } = auth;

  try {
    let [profile, docs] = await Promise.all([
      fetchProfile(user.id),
      fetchDocuments(user.id)
    ]);

    wireShellControls(user, profile);

    const render = () => {
      const uploadedTypes = new Set(docs.map(d => String(d.document_name || '').toLowerCase()));
      const completed = DOCUMENT_CHECKLIST.filter(d => uploadedTypes.has(d.id) || uploadedTypes.has(d.name.toLowerCase())).length;
      const pending = DOCUMENT_CHECKLIST.length - completed;
      const pct = Math.round((completed / DOCUMENT_CHECKLIST.length) * 100);

      setPage(
        pageHead('Document Checklist', 'Upload documents securely to your private Supabase Storage folder.') +
        `<div class="grid grid-3">
          ${stat('Checklist items uploaded', completed, `of ${DOCUMENT_CHECKLIST.length} common documents`, '✓', 'green')}
          ${stat('Still to upload', pending, 'Common items remaining', '▧', 'amber')}
          ${stat('Checklist progress', `${pct}%`, `${docs.length} file${docs.length === 1 ? '' : 's'} stored privately`, '◴')}
        </div>
        <section class="panel" style="margin-top:17px">
          <div class="panel-head">
            <div><h2>Upload a document</h2><p>Private storage bucket (max 5 MB). Allowed types: PDF, JPG, PNG, WEBP.</p></div>
          </div>
          <div id="doc-feedback"></div>
          <form id="doc-upload-form" class="doc-upload-bar">
            <div class="field">
              <label for="doc-type">Document type</label>
              <select id="doc-type" required>
                ${DOCUMENT_CHECKLIST.map(d => `<option value="${esc(d.id)}">${esc(d.name)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="doc-file">Select file</label>
              <input id="doc-file" type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp" required>
            </div>
            <button class="btn primary" id="doc-upload-btn" type="submit">↑ Upload document</button>
          </form>
          <p class="tiny muted" style="margin-top:10px">Note: Uploading a document does <b>not</b> mark it as verified. Verification is performed only by an administrator.</p>
        </section>
        <section class="panel" style="margin-top:17px">
          <div class="panel-head">
            <div><h2>Your uploaded files</h2><p>Accessible only to you via short-lived signed URLs.</p></div>
            <span class="status blue">${docs.length} file${docs.length === 1 ? '' : 's'}</span>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Document</th><th>File</th><th>Size</th><th>Status</th><th>Uploaded</th><th>Actions</th></tr></thead>
              <tbody>
                ${docs.length
                  ? docs.map(d => {
                      const label = DOCUMENT_CHECKLIST.find(c => c.id === d.document_name)?.name || d.document_name;
                      return `<tr>
                        <td class="scheme-name">${esc(label)}</td>
                        <td>${esc(d.original_filename || d.file_path.split('/').pop())}</td>
                        <td>${formatBytes(d.file_size)}</td>
                        <td>${statusBadge(d.verification_status)}</td>
                        <td>${esc(String(d.uploaded_at || '').split('T')[0] || '—')}</td>
                        <td>
                          <div class="row">
                            <button class="btn small soft view-doc" data-path="${esc(d.file_path)}">View ↗</button>
                            <button class="btn small danger delete-doc" data-id="${esc(d.document_id)}">Delete</button>
                          </div>
                        </td>
                      </tr>`;
                    }).join('')
                  : '<tr><td colspan="6" class="empty">No documents uploaded yet.</td></tr>'}
              </tbody>
            </table>
          </div>
        </section>
        <section class="panel" style="margin-top:17px">
          <div class="panel-head">
            <div><h2>Common scholarship checklist</h2><p>Requirements vary by scheme. Check official provider notifications.</p></div>
            <span class="status blue">${completed}/${DOCUMENT_CHECKLIST.length} uploaded</span>
          </div>
          ${DOCUMENT_CHECKLIST.map(item => {
            const hasFile = uploadedTypes.has(item.id) || uploadedTypes.has(item.name.toLowerCase());
            return `<div class="check-row">
              <span class="status ${hasFile ? 'green' : 'amber'}">${hasFile ? '✓' : '•'}</span>
              <span style="flex:1"><b>${esc(item.name)}</b><small>${esc(item.detail)}</small></span>
              <span class="status ${hasFile ? 'blue' : 'amber'}">${hasFile ? 'Uploaded' : 'Pending'}</span>
            </div>`;
          }).join('')}
        </section>`
      );

      $('#doc-upload-form').onsubmit = async e => {
        e.preventDefault();
        const feedback = $('#doc-feedback');
        const btn = $('#doc-upload-btn');
        const docType = $('#doc-type').value;
        const fileInput = $('#doc-file');
        const file = fileInput.files?.[0];
        feedback.innerHTML = '';
        btn.disabled = true;
        btn.textContent = 'Uploading…';
        try {
          const uploaded = await uploadDocument(user.id, file, docType);
          docs = [uploaded, ...docs];
          render();
          toast('Document uploaded privately (awaiting verification)');
        } catch (err) {
          feedback.innerHTML = `<div class="alert error" role="alert">${esc(err.message)}</div>`;
          btn.disabled = false;
          btn.textContent = '↑ Upload document';
        }
      };

      $$('.view-doc').forEach(btn => {
        btn.onclick = async () => {
          const path = btn.dataset.path;
          btn.disabled = true;
          try {
            const url = await getSignedDocumentUrl(path, 300);
            window.open(url, '_blank', 'noopener,noreferrer');
          } catch (err) {
            toast(err.message || 'Could not open document');
          } finally {
            btn.disabled = false;
          }
        };
      });

      $$('.delete-doc').forEach(btn => {
        btn.onclick = async () => {
          if (!confirm('Permanently delete this document from storage and your checklist?')) return;
          const id = btn.dataset.id;
          const record = docs.find(d => d.document_id === id);
          btn.disabled = true;
          try {
            await deleteDocument(user.id, record);
            docs = docs.filter(d => d.document_id !== id);
            render();
            toast('Document deleted');
          } catch (err) {
            btn.disabled = false;
            toast(err.message || 'Failed to delete document');
          }
        };
      });
    };

    render();
  } catch (err) {
    wireShellControls(user, null);
    renderErrorState('Document Checklist', err.message || 'Unable to load documents.', loadDocuments);
  }
}

document.addEventListener('DOMContentLoaded', loadDocuments);
