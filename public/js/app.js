(function () {
  const TOKEN_KEY = 'greenloop_token';
  const USER_KEY = 'greenloop_user';

  function getToken() {
    return localStorage.getItem(TOKEN_KEY);
  }

  function setSession(token, user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  }

  function clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }

  async function apiFetch(url, options = {}) {
    const headers = Object.assign({ 'Content-Type': 'application/json' }, options.headers || {});
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(url, Object.assign({}, options, { headers }));
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Terjadi kesalahan.');
    return data;
  }

  function initMobileMenu() {
    const toggle = document.getElementById('mobile-menu-toggle');
    const panel = document.getElementById('mobile-menu-panel');
    if (toggle && panel) {
      toggle.addEventListener('click', () => {
        panel.classList.toggle('hidden');
      });
    }
  }

  function showMessage(container, text, isError) {
    if (!container) return alert(text);
    container.textContent = text;
    container.className = isError
      ? 'mt-3 p-3 rounded-md bg-light-error-container text-light-on-error-container text-sm'
      : 'mt-3 p-3 rounded-md bg-light-primary-container text-light-on-primary-container text-sm';
    container.classList.remove('hidden');
  }

  function initAuthForms() {
    const path = window.location.pathname;
    const form = document.querySelector('form');
    if (!form) return;

    if (path.endsWith('/login.html')) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = form.querySelector('input[type="email"]')?.value || '';
        const password = form.querySelector('input[type="password"]')?.value || '';
        let msg = form.querySelector('.gl-form-msg');
        if (!msg) {
          msg = document.createElement('div');
          msg.className = 'gl-form-msg hidden';
          form.appendChild(msg);
        }
        try {
          const data = await apiFetch('/api/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email, password })
          });
          setSession(data.token, data.user);
          window.location.href = '/dashboard.html';
        } catch (err) {
          showMessage(msg, err.message, true);
        }
      });
    }

    if (path.endsWith('/register.html')) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const inputs = form.querySelectorAll('input');
        const name = form.querySelector('input[name="name"]')?.value || inputs[0]?.value || '';
        const email = form.querySelector('input[type="email"]')?.value || '';
        const password = form.querySelector('input[type="password"]')?.value || '';
        let msg = form.querySelector('.gl-form-msg');
        if (!msg) {
          msg = document.createElement('div');
          msg.className = 'gl-form-msg hidden';
          form.appendChild(msg);
        }
        try {
          const data = await apiFetch('/api/auth/register', {
            method: 'POST',
            body: JSON.stringify({ name, email, password })
          });
          setSession(data.token, data.user);
          window.location.href = '/dashboard.html';
        } catch (err) {
          showMessage(msg, err.message, true);
        }
      });
    }
  }

  function initLogout() {
    document.querySelectorAll('[data-logout], a[href="/login.html"]').forEach((el) => {
      if (el.textContent.toLowerCase().includes('keluar')) {
        el.addEventListener('click', (e) => {
          e.preventDefault();
          clearSession();
          window.location.href = '/login.html';
        });
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initMobileMenu();
    initAuthForms();
    initLogout();
  });

  window.GreenLoop = { apiFetch, getToken, setSession, clearSession };
})();
