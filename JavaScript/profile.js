// Student Profile Page Controller (authenticated)
import { fetchProfile, updateProfile } from './services/profile-service.js';
import {
  EDUCATION_LEVELS,
  ACADEMIC_YEARS,
  INDIAN_STATES,
  STUDENT_CATEGORIES
} from './utils/constants.js';
import {
  $,
  esc,
  toast,
  pageHead,
  alertBox,
  noticeBox,
  setPage,
  icon,
  requireAuth,
  wireShellControls,
  renderErrorState,
  profileCompletion
} from './utils/ui.js';

const FIELD_GROUPS = [
  {
    title: 'Personal details',
    desc: 'Basic identity and contact information.',
    icon: 'user',
    fields: [
      { name: 'full_name', label: 'Full name', type: 'text', placeholder: 'Your full name', required: true },
      { name: 'email', label: 'Email address', type: 'email', placeholder: 'name@example.com', required: true, readonly: true },
      { name: 'phone', label: 'Phone number', type: 'tel', placeholder: '10-digit mobile number' },
      { name: 'date_of_birth', label: 'Date of birth', type: 'date' }
    ]
  },
  {
    title: 'Academic information',
    desc: 'Used to filter study level, stream, and merit requirements.',
    icon: 'graduation',
    fields: [
      { name: 'college', label: 'College / Institution', type: 'text', placeholder: 'College or university name' },
      { name: 'education_level', label: 'Education level', type: 'select', options: EDUCATION_LEVELS },
      { name: 'current_year', label: 'Current year', type: 'select', options: ACADEMIC_YEARS },
      { name: 'stream', label: 'Stream / Branch', type: 'text', placeholder: 'e.g. Computer Science Engineering' },
      { name: 'academic_marks', label: 'Last qualifying marks (%)', type: 'number', placeholder: 'e.g. 78.5', min: '0', max: '100', step: 'any' }
    ]
  },
  {
    title: 'Domicile & financial details',
    desc: 'Helps match state-level, category, and income-based schemes.',
    icon: 'landmark',
    fields: [
      { name: 'state', label: 'Domicile state', type: 'select', options: INDIAN_STATES },
      { name: 'city', label: 'City', type: 'text', placeholder: 'Your city' },
      { name: 'category', label: 'Category', type: 'select', options: STUDENT_CATEGORIES },
      { name: 'annual_family_income', label: 'Annual family income (₹)', type: 'number', placeholder: 'Enter annual income', min: '0', step: 'any' }
    ]
  }
];

function renderField(f, profile) {
  const val = profile[f.name] ?? '';
  if (f.type === 'select') {
    return `<div class="field">
      <label for="pf-${f.name}">${esc(f.label)}</label>
      <select id="pf-${f.name}" name="${f.name}">
        <option value="">Select ${esc(f.label.toLowerCase())}</option>
        ${f.options.map(opt => `<option value="${esc(opt)}" ${val === opt ? 'selected' : ''}>${esc(opt)}</option>`).join('')}
      </select>
    </div>`;
  }
  return `<div class="field">
    <label for="pf-${f.name}">${esc(f.label)}</label>
    <input
      id="pf-${f.name}"
      name="${f.name}"
      type="${f.type}"
      value="${esc(val)}"
      placeholder="${esc(f.placeholder || '')}"
      ${f.required ? 'required' : ''}
      ${f.readonly ? 'readonly' : ''}
      ${f.min !== undefined ? `min="${f.min}"` : ''}
      ${f.max !== undefined ? `max="${f.max}"` : ''}
      ${f.step ? `step="${f.step}"` : ''}
    >
  </div>`;
}

async function loadProfile() {
  const auth = await requireAuth();
  if (!auth) return;
  const { user } = auth;

  try {
    let profile = await fetchProfile(user.id) || {
      user_id: user.id,
      full_name: user.user_metadata?.full_name || 'Student',
      email: user.email || ''
    };

    wireShellControls(user, profile);

    const render = () => {
      const pct = profileCompletion(profile);
      setPage(
        pageHead(
          'Student Profile',
          'Keep your personal, academic, and financial details accurate for better scholarship matching.',
          `<a class="btn soft" href="matched.html">${icon('target')} View matched schemes</a>`
        ) +
        `<div id="profile-feedback"></div>
        <div class="panel" style="margin-bottom:18px">
          <div class="row" style="justify-content:space-between;margin-bottom:8px">
            <b style="font-size:13px">Profile completeness</b>
            <span class="status ${pct === 100 ? 'green' : 'blue'}">${pct}% complete</span>
          </div>
          <div class="progress ${pct === 100 ? 'green' : ''}"><span style="width:${pct}%"></span></div>
          <p class="tiny muted" style="margin:8px 0 0">${pct === 100 ? 'Great! Every eligibility field is filled in.' : 'Adding missing academic, state, and income details unlocks more accurate eligibility checks.'}</p>
        </div>
        <form id="profile-form" class="grid">
          ${FIELD_GROUPS.map(g => `
            <section class="panel">
              <div class="panel-head">
                <div class="row">
                  <span class="check-icon">${icon(g.icon)}</span>
                  <div><h2>${esc(g.title)}</h2><p>${esc(g.desc)}</p></div>
                </div>
              </div>
              <div class="profile-grid">
                ${g.fields.map(f => renderField(f, profile)).join('')}
              </div>
            </section>
          `).join('')}
          <div class="panel row" style="justify-content:space-between;padding:16px 22px">
            <span class="tiny muted">Saved securely under Row Level Security.</span>
            <div class="row">
              <button type="reset" class="btn">Reset changes</button>
              <button class="btn primary" id="profile-save-btn" type="submit">${icon('check')} Save profile</button>
            </div>
          </div>
        </form>
        <div style="margin-top:16px">${noticeBox('Your profile data is protected by PostgreSQL Row Level Security — only your authenticated account can read or update it.')}</div>`
      );

      $('#profile-form').onsubmit = async e => {
        e.preventDefault();
        const feedback = $('#profile-feedback');
        const btn = $('#profile-save-btn');
        feedback.innerHTML = '';
        btn.disabled = true;
        btn.textContent = 'Saving…';
        try {
          const fd = new FormData(e.target);
          const payload = Object.fromEntries(fd.entries());
          profile = await updateProfile(user.id, payload);
          wireShellControls(user, profile);
          render();
          toast('Profile saved to your account', 'success');
        } catch (err) {
          feedback.innerHTML = alertBox(err.message || 'Could not save profile.', 'error');
          btn.disabled = false;
          btn.innerHTML = `${icon('check')} Save profile`;
        }
      };
    };

    render();
  } catch (err) {
    wireShellControls(user, null);
    renderErrorState('Student Profile', err.message || 'Unable to load profile.', loadProfile);
  }
}

document.addEventListener('DOMContentLoaded', loadProfile);
