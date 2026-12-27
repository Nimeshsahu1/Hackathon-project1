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
  alertBox,
  noticeBox,
  setPage,
  icon,
  showConfirmModal,
  requireAuth,
  wireShellControls,
  renderErrorState
} from './utils/ui.js';

function statusBadge(status) {
  if (status === 'Verified') return `<span class="status green">${icon('shield')} Verified</span>`;
  if (status === 'Rejected') return `<span class="status red">${icon('alert')} Rejected</span>`;
  return `<span class="status blue">${icon('lock')} Uploaded (unverified)</span>`;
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
    let checklistFilter = 'all';

    const render = () => {
      const uploadedTypes = new Set(docs.map(d => String(d.document_name || '').toLowerCase()));
      const completed = DOCUMENT_CHECKLIST.filter(d => uploadedTypes.has(d.id) || uploadedTypes.has(d.name.toLowerCase())).length;
      const pending = DOCUMENT_CHECKLIST.length - completed;
      const pct = Math.round((completed / DOCUMENT_CHECKLIST.length) * 100);

      const visibleChecklist = DOCUMENT_CHECKLIST.filter(item => {
        const hasFile = uploadedTypes.has(item.id) || uploadedTypes.has(item.name.toLowerCase());
        if (checklistFilter === 'uploaded') return hasFile;
        if (checklistFilter === 'pending') return !hasFile;
        return true;
      });

      setPage(
        pageHead('Document Checklist', 'Prepare and store required certificates securely in your private Supabase Storage folder.') +
        `<div class="grid grid-3">
          ${stat('Checklist items uploaded', completed, `of ${DOCUMENT_CHECKLIST.length} common documents`, 'checkCircle', 'green')}
          ${stat('Still to upload', pending, 'Common items remaining', 'document', 'amber')}
          ${stat('Checklist readiness', `${pct}%`, `${docs.length} private file${docs.length === 1 ? '' : 's'} stored`, 'shield')}
        </div>

        <section class="panel" style="margin-top:18px">
          <div class="panel-head">
            <div><h2>Upload a document</h2><p>Private bucket (max 5 MB). Allowed formats: PDF, JPG, PNG, WEBP.</p></div>
            <span class="status green">${icon('lock')} Private RLS</span>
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
              <label for="doc-file">File</label>
              <label class="dropzone" id="doc-dropzone" for="doc-file">
                <input id="doc-file" type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp" required>
                <div class="dropzone-icon">${icon('upload')}</div>
                <b id="doc-file-label">Click to choose a file or drag &amp; drop</b>
                <small id="doc-file-meta">PDF, JPG, PNG or WEBP · up to 5 MB</small>
              </label>
            </div>
            <button class="btn primary lg" id="doc-upload-btn" type="submit">${icon('upload')} Upload</button>
          </form>
          <div style="margin-top:14px">${noticeBox('Uploading a document stores it privately as <b>Unverified</b>. Official verification is performed only by a scheme administrator.')}</div>
        </section>

        <section class="panel" style="margin-top:18px">
          <div class="panel-head">
            <div><h2>Your uploaded files</h2><p>Accessible only to your account via short-lived signed URLs.</p></div>
            <span class="status blue">${docs.length} file${docs.length === 1 ? '' : 's'}</span>
          </div>
          <div class="table-wrap mobile-cards">
            <table>
              <thead><tr><th>Document</th><th>File</th><th>Size</th><th>Status</th><th>Uploaded</th><th>Actions</th></tr></thead>
              <tbody>
                ${docs.length
                  ? docs.map(d => {
                      const label = DOCUMENT_CHECKLIST.find(c => c.id === d.document_name)?.name || d.document_name;
                      return `<tr>
                        <td class="scheme-name" data-label="Document">${esc(label)}</td>
                        <td data-label="File" style="word-break:break-word">${esc(d.original_filename || d.file_path.split('/').pop())}</td>
                        <td data-label="Size" class="tabular">${formatBytes(d.file_size)}</td>
                        <td data-label="Status">${statusBadge(d.verification_status)}</td>
                        <td data-label="Uploaded" class="tabular">${esc(String(d.uploaded_at || '').split('T')[0] || '—')}</td>
                        <td data-label="Actions">
                          <div class="row" style="flex-wrap:nowrap">
                            <button type="button" class="btn small soft view-doc" data-path="${esc(d.file_path)}">${icon('eye')} View</button>
                            <button type="button" class="btn small danger delete-doc" data-id="${esc(d.document_id)}" data-label="${esc(label)}">${icon('trash')} Delete</button>
                          </div>
                        </td>
                      </tr>`;
                    }).join('')
                  : '<tr><td colspan="6" class="empty"><b>No documents uploaded yet</b><p>Use the uploader above to store your certificates privately.</p></td></tr>'}
              </tbody>
            </table>
          </div>
        </section>

        <section class="panel" style="margin-top:18px">
          <div class="panel-head">
            <div><h2>Common scholarship checklist</h2><p>Requirements vary by scheme — always confirm on the official notification.</p></div>
            <span class="status blue">${completed}/${DOCUMENT_CHECKLIST.length} uploaded</span>
          </div>
          <div class="progress ${pct === 100 ? 'green' : ''}" style="margin-bottom:16px"><span style="width:${pct}%"></span></div>
          <div class="chip-bar">
            <button type="button" class="chip ${checklistFilter === 'all' ? 'active' : ''}" data-doc-filter="all">All (${DOCUMENT_CHECKLIST.length})</button>
            <button type="button" class="chip ${checklistFilter === 'pending' ? 'active' : ''}" data-doc-filter="pending">Pending (${pending})</button>
            <button type="button" class="chip ${checklistFilter === 'uploaded' ? 'active' : ''}" data-doc-filter="uploaded">Uploaded (${completed})</button>
          </div>
          <div>
            ${visibleChecklist.length
              ? visibleChecklist.map(item => {
                  const hasFile = uploadedTypes.has(item.id) || uploadedTypes.has(item.name.toLowerCase());
                  return `<div class="check-row">
                    <span class="check-icon ${hasFile ? 'green' : 'amber'}" style="width:28px;height:28px">${icon(hasFile ? 'check' : 'clock')}</span>
                    <span style="flex:1"><b>${esc(item.name)}</b><small>${esc(item.detail)}</small></span>
                    ${hasFile
                      ? `<span class="status green">Uploaded</span>`
                      : `<button type="button" class="btn soft small quick-select-doc" data-doc-id="${esc(item.id)}">Select to upload</button>`}
                  </div>`;
                }).join('')
              : '<div class="empty"><b>No items in this filter</b></div>'}
          </div>
        </section>`
      );

      // Checklist filter chips
      $$('[data-doc-filter]').forEach(ch => {
        ch.onclick = () => {
          checklistFilter = ch.dataset.docFilter;
          render();
        };
      });

      // Quick select doc button scrolls to uploader
      $$('.quick-select-doc').forEach(btn => {
        btn.onclick = () => {
          const sel = $('#doc-type');
          if (sel) sel.value = btn.dataset.docId;
          $('#doc-upload-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          toast('Document type selected — choose a file to upload', 'info');
        };
      });

      // Drag and drop + live file preview
      const dropzone = $('#doc-dropzone');
      const fileInput = $('#doc-file');
      const updateFileLabel = file => {
        if (!file) return;
        $('#doc-file-label').textContent = file.name;
        $('#doc-file-meta').textContent = `${formatBytes(file.size)} · ${file.type || 'ready to upload'}`;
      };
      if (fileInput) {
        fileInput.onchange = () => updateFileLabel(fileInput.files?.[0]);
      }
      if (dropzone) {
        ['dragenter', 'dragover'].forEach(ev => {
          dropzone.addEventListener(ev, e => {
            e.preventDefault();
            dropzone.classList.add('is-dragover');
          });
        });
        ['dragleave', 'drop'].forEach(ev => {
          dropzone.addEventListener(ev, e => {
            e.preventDefault();
            dropzone.classList.remove('is-dragover');
          });
        });
        dropzone.addEventListener('drop', e => {
          const droppedFile = e.dataTransfer?.files?.[0];
          if (droppedFile && fileInput) {
            const dt = new DataTransfer();
            dt.items.add(droppedFile);
            fileInput.files = dt.files;
            updateFileLabel(droppedFile);
          }
        });
      }

      $('#doc-upload-form').onsubmit = async e => {
        e.preventDefault();
        const feedback = $('#doc-feedback');
        const btn = $('#doc-upload-btn');
        const docType = $('#doc-type').value;
        const file = $('#doc-file')?.files?.[0];
        feedback.innerHTML = '';
        if (!file) {
          feedback.innerHTML = alertBox('Please choose a file before uploading.', 'error');
          return;
        }
        btn.disabled = true;
        btn.textContent = 'Uploading…';
        try {
          const uploaded = await uploadDocument(user.id, file, docType);
          docs = [uploaded, ...docs];
          render();
          toast('Document uploaded privately (awaiting verification)', 'success');
        } catch (err) {
          feedback.innerHTML = alertBox(err.message || 'Upload failed.', 'error');
          btn.disabled = false;
          btn.innerHTML = `${icon('upload')} Upload`;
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
            toast(err.message || 'Could not open document', 'error');
          } finally {
            btn.disabled = false;
          }
        };
      });

      $$('.delete-doc').forEach(btn => {
        btn.onclick = async () => {
          const label = btn.dataset.label || 'this document';
          const ok = await showConfirmModal({
            title: 'Delete document permanently?',
            message: `This will remove "${label}" from private storage and your checklist. This action cannot be undone.`,
            confirmText: 'Delete',
            danger: true
          });
          if (!ok) return;
          const id = btn.dataset.id;
          const record = docs.find(d => d.document_id === id);
          btn.disabled = true;
          try {
            await deleteDocument(user.id, record);
            docs = docs.filter(d => d.document_id !== id);
            render();
            toast('Document deleted', 'info');
          } catch (err) {
            btn.disabled = false;
            toast(err.message || 'Failed to delete document', 'error');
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
