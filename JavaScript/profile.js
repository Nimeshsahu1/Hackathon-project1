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
  setPage,
  requireAuth,
  wireShellControls,
  renderErrorState,
  profileCompletion
} from './utils/ui.js';

const FIELD_DEFS = [
  { name: 'full_name', label: 'Full name', type: 'text', placeholder: 'Your full name', required: true },
  { name: 'email', label: 'Email address', type: 'email', placeholder: 'name@example.com', required: true, readonly: true },
  { name: 'phone', label: 'Phone number', type: 'tel', placeholder: '10-digit mobile number' },
  { name: 'date_of_birth', label: 'Date of birth', type: 'date' },
  { name: 'college', label: 'College / Institution', type: 'text', placeholder: 'College or university name' },
  { name: 'education_level', label: 'Education level', type: 'select', options: EDUCATION_LEVELS },
  { name: 'current_year', label: 'Current year', type: 'select', options: ACADEMIC_YEARS },
  { name: 'stream', label: 'Stream / Branch', type: 'text', placeholder: 'e.g. Computer Science Engineering' },
  { name: 'state', label: 'Domicile state', type: 'select', options: INDIAN_STATES },
  { name: 'city', label: 'City', type: 'text', placeholder: 'Your city' },
  { name: 'category', label: 'Category', type: 'select', options: STUDENT_CATEGORIES },
  { name: 'annual_family_income', label: 'Annual family income (₹)', type: 'number', placeholder: 'Enter annual income', min: '0', step: 'any' },
  { name: 'academic_marks', label: 'Last qualifying marks (%)', type: 'number', placeholder: 'e.g. 78.5', min: '0', max: '100', step: 'any' }
];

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
      const inputsHtml = FIELD_DEFS.map(f => {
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
      }).join('');

      setPage(
        pageHead('Student Profile', 'Keep your personal and academic information accurate for better scholarship matching.') +
        `<div id="profile-feedback"></div>
        <form class="panel" id="profile-form">
          <div class="panel-head">
            <div><h2>Personal and academic information</h2><p>Saved securely to your Supabase account.</p></div>
            <span class="status blue">${pct}% complete</span>
          </div>
          <div class="profile-grid">${inputsHtml}</div>
          <div class="row" style="justify-content:flex-end;margin-top:20px">
            <button type="reset" class="btn">Reset changes</button>
            <button class="btn primary" id="profile-save-btn" type="submit">Save profile</button>
          </div>
        </form>
        <div class="notice" style="margin-top:15px">Your profile data is protected by PostgreSQL Row Level Security — only your authenticated account can read or update it.</div>`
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
          toast('Profile saved to your account');
        } catch (err) {
          feedback.innerHTML = `<div class="alert error" role="alert">${esc(err.message || 'Could not save profile.')}</div>`;
          btn.disabled = false;
          btn.textContent = 'Save profile';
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
