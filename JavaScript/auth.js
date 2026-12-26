document.addEventListener('DOMContentLoaded', () => {
  const form = document.querySelector('#auth-form');
  if (!form) return;
  const signup = location.pathname.endsWith('signup.html');
  const name = document.querySelector('#auth-name');
  if (name) name.parentElement.hidden = !signup;
  const readProfile = () => {
    try { return JSON.parse(localStorage.getItem('sg_profile') || '{}') || {}; }
    catch { return {}; }
  };
  form.addEventListener('submit', e => {
    e.preventDefault();
    const email = document.querySelector('#auth-email').value.trim();
    const nameValue = name?.value.trim() || '';
    if (signup && !nameValue) {
      alert('Please enter your name.');
      return;
    }
    const existing = readProfile();
    if (signup) {
      const updated = { ...existing, name: nameValue, email };
      localStorage.setItem('sg_profile', JSON.stringify(updated));
      localStorage.setItem('sg_user', JSON.stringify({ name: nameValue, email }));
    } else {
      const updated = { ...existing, email };
      localStorage.setItem('sg_profile', JSON.stringify(updated));
      localStorage.setItem('sg_user', JSON.stringify({ name: existing.name || 'Student', email }));
    }
    location.href = 'dashboard.html';
  });
});
