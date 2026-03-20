// ─── TheElect Connect Auth Page Logic ────────────────────────────────────────
'use strict';

// ── Toast ─────────────────────────────────────────────────────────────────────
function showToast(msg, type = 'info') {
  const stack = document.getElementById('toastStack');
  const t = document.createElement('div');
  const icons = { success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️' };
  t.className = `toast ${type}`;
  t.innerHTML = `<span>${icons[type] || 'ℹ️'}</span> <span>${msg}</span>`;
  stack.appendChild(t);
  setTimeout(() => {
    t.style.animation = 'toastOut 0.3s ease forwards';
    setTimeout(() => t.remove(), 300);
  }, 4000);
}

// ── Alert ─────────────────────────────────────────────────────────────────────
function showAlert(msg, type = 'error') {
  const area = document.getElementById('alertArea');
  const icons = { error: '❌', success: '✅', info: 'ℹ️' };
  area.innerHTML = `<div class="alert alert-${type}"><span>${icons[type]}</span><span>${msg}</span></div>`;
  area.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function clearAlert() {
  document.getElementById('alertArea').innerHTML = '';
}

// ── Screen Switching ──────────────────────────────────────────────────────────
function showScreen(id) {
  clearAlert();
  document.querySelectorAll('.auth-screen').forEach(s => s.classList.remove('active'));
  const screen = document.getElementById(id);
  if (screen) screen.classList.add('active');
}

// ── Loading Button ────────────────────────────────────────────────────────────
function setLoading(btn, loading) {
  btn.disabled = loading;
  btn.classList.toggle('loading', loading);
}

// ── Password Visibility Toggle ─────────────────────────────────────────────────
function setupPwdToggle(toggleId, inputId) {
  const toggle = document.getElementById(toggleId);
  const input = document.getElementById(inputId);
  if (!toggle || !input) return;
  toggle.addEventListener('click', () => {
    const isPassword = input.type === 'password';
    input.type = isPassword ? 'text' : 'password';
    toggle.innerHTML = isPassword
      ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`
      : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;
  });
}

setupPwdToggle('toggleLoginPwd', 'loginPassword');
setupPwdToggle('toggleRegPwd', 'regPassword');
setupPwdToggle('toggleResetPwd', 'resetPassword');

// ── Password Strength ─────────────────────────────────────────────────────────
function checkStrength(password) {
  let score = 0;
  if (password.length >= 8) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  return score;
}

document.getElementById('regPassword')?.addEventListener('input', function () {
  const score = checkStrength(this.value);
  const bars = ['sb1', 'sb2', 'sb3', 'sb4'];
  const labels = ['', 'Weak', 'Fair', 'Good', 'Strong'];
  const classes = ['', 'weak', 'fair', 'good', 'strong'];

  bars.forEach((id, i) => {
    const bar = document.getElementById(id);
    bar.className = `strength-bar${i < score ? ' ' + classes[score] : ''}`;
  });
  document.getElementById('strengthLabel').textContent =
    this.value.length > 0 ? labels[score] : '';
});

// ── Screen Navigation ─────────────────────────────────────────────────────────
document.getElementById('goRegister')?.addEventListener('click', () => showScreen('screenRegister'));
document.getElementById('goLogin')?.addEventListener('click', () => showScreen('screenLogin'));
document.getElementById('goForgot')?.addEventListener('click', () => showScreen('screenForgot'));
document.getElementById('backToLoginFromForgot')?.addEventListener('click', () => showScreen('screenLogin'));
document.getElementById('backToLoginFromVerify')?.addEventListener('click', () => showScreen('screenLogin'));

// ── Check URL params ──────────────────────────────────────────────────────────
const urlParams = new URLSearchParams(window.location.search);
const action = urlParams.get('action');
const urlToken = urlParams.get('token');
let registeredEmail = '';

(async function init() {
  // If already logged in, go to app
  if (localStorage.getItem('tec_access_token')) {
    window.location.href = '/';
    return;
  }

  if (action === 'verify-email' && urlToken) {
    // Auto verify
    try {
      const res = await fetch(`/api/auth/verify-email/${urlToken}`);
      const data = await res.json();
      if (data.success) {
        showScreen('screenLogin');
        showAlert('✅ Email verified! You can now sign in.', 'success');
      } else {
        showScreen('screenLogin');
        showAlert(data.message || 'Verification failed. Try again.', 'error');
      }
    } catch {
      showAlert('Network error. Please try again.', 'error');
    }
    // Clean URL
    window.history.replaceState({}, '', '/auth.html');
  } else if (action === 'reset-password' && urlToken) {
    showScreen('screenReset');
  }
})();

// ── LOGIN ─────────────────────────────────────────────────────────────────────
document.getElementById('loginForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearAlert();
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;
  const btn = document.getElementById('loginBtn');

  if (!email || !password) return showAlert('Please fill in all fields.');

  setLoading(btn, true);
  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();

    if (data.success) {
      localStorage.setItem('tec_access_token', data.accessToken);
      localStorage.setItem('tec_refresh_token', data.refreshToken);
      localStorage.setItem('tec_user', JSON.stringify(data.user));
      showToast('Welcome back! 🎉', 'success');
      setTimeout(() => { window.location.href = '/'; }, 500);
    } else if (data.code === 'EMAIL_NOT_VERIFIED') {
      registeredEmail = email;
      document.getElementById('verifyEmail').textContent = email;
      showScreen('screenVerify');
    } else {
      showAlert(data.message || 'Login failed.');
    }
  } catch {
    showAlert('Network error. Is the server running?');
  } finally {
    setLoading(btn, false);
  }
});

// ── REGISTER ──────────────────────────────────────────────────────────────────
document.getElementById('registerForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearAlert();
  const name = document.getElementById('regName').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const password = document.getElementById('regPassword').value;
  const confirmPassword = document.getElementById('regConfirm').value;
  const btn = document.getElementById('registerBtn');

  if (!name || !email || !password || !confirmPassword) return showAlert('Please fill in all fields.');
  if (password !== confirmPassword) return showAlert('Passwords do not match.');
  if (checkStrength(password) < 2) return showAlert('Password is too weak. Add uppercase letters and numbers.');

  setLoading(btn, true);
  try {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password, confirmPassword }),
    });
    const data = await res.json();

    if (data.success) {
      registeredEmail = email;
      document.getElementById('verifyEmail').textContent = email;
      showScreen('screenVerify');
    } else {
      showAlert(data.message || 'Registration failed.');
    }
  } catch {
    showAlert('Network error. Is the server running?');
  } finally {
    setLoading(btn, false);
  }
});

// ── RESEND VERIFICATION ───────────────────────────────────────────────────────
document.getElementById('resendVerifyBtn')?.addEventListener('click', async () => {
  const btn = document.getElementById('resendVerifyBtn');
  const email = registeredEmail || document.getElementById('loginEmail')?.value.trim();
  if (!email) return showAlert('Please enter your email first.', 'error');

  setLoading(btn, true);
  try {
    const res = await fetch('/api/auth/resend-verification', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const data = await res.json();
    showAlert(data.message || 'Email sent!', data.success ? 'success' : 'error');
  } catch {
    showAlert('Network error.');
  } finally {
    setLoading(btn, false);
  }
});

// ── FORGOT PASSWORD ───────────────────────────────────────────────────────────
document.getElementById('forgotForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearAlert();
  const email = document.getElementById('forgotEmail').value.trim();
  const btn = document.getElementById('forgotBtn');
  if (!email) return showAlert('Please enter your email address.');

  setLoading(btn, true);
  try {
    const res = await fetch('/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const data = await res.json();
    showAlert(data.message || 'Reset email sent.', 'success');
    document.getElementById('forgotForm').reset();
  } catch {
    showAlert('Network error.');
  } finally {
    setLoading(btn, false);
  }
});

// ── RESET PASSWORD ────────────────────────────────────────────────────────────
document.getElementById('resetForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearAlert();
  const password = document.getElementById('resetPassword').value;
  const confirmPassword = document.getElementById('resetConfirm').value;
  const btn = document.getElementById('resetBtn');
  const token = urlParams.get('token');

  if (!password || !confirmPassword) return showAlert('Please fill in all fields.');
  if (password !== confirmPassword) return showAlert('Passwords do not match.');
  if (!token) return showAlert('Invalid reset link. Please request a new one.');

  setLoading(btn, true);
  try {
    const res = await fetch(`/api/auth/reset-password/${token}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password, confirmPassword }),
    });
    const data = await res.json();

    if (data.success) {
      showAlert('Password reset successful! Redirecting to sign in...', 'success');
      setTimeout(() => {
        window.history.replaceState({}, '', '/auth.html');
        showScreen('screenLogin');
        clearAlert();
      }, 2500);
    } else {
      showAlert(data.message || 'Reset failed.');
    }
  } catch {
    showAlert('Network error.');
  } finally {
    setLoading(btn, false);
  }
});
