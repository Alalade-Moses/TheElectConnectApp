import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { API, Auth } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

const SCREENS = { LOGIN: 'login', REGISTER: 'register', FORGOT: 'forgot', RESET: 'reset', VERIFY: 'verify' };

function Alert({ type, msg }) {
  if (!msg) return null;
  const colors = { error: '#ef4444', success: '#22c55e', info: '#00b4d8' };
  return (
    <div style={{ background: `${colors[type]}22`, border: `1px solid ${colors[type]}`, color: colors[type], padding: '10px 14px', borderRadius: 8, marginBottom: 16, fontSize: 14 }}>
      {msg}
    </div>
  );
}

export default function AuthPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [screen, setScreen] = useState(searchParams.get('token') ? SCREENS.RESET : SCREENS.LOGIN);
  const [loading, setLoading] = useState(false);
  const [alert, setAlert] = useState({ type: 'error', msg: '' });
  const [verifyEmail, setVerifyEmail] = useState('');
  const [showPwd, setShowPwd] = useState(false);

  // Form states
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [regForm, setRegForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetPwd, setResetPwd] = useState({ password: '', confirm: '' });

  const setErr = (msg) => setAlert({ type: 'error', msg });
  const setSuccess = (msg) => setAlert({ type: 'success', msg });
  const clearAlert = () => setAlert({ type: 'error', msg: '' });

  useEffect(() => { clearAlert(); }, [screen]);

  // LOGIN
  const handleLogin = async (e) => {
    e.preventDefault();
    if (!loginForm.email || !loginForm.password) return setErr('Please fill in all fields.');
    setLoading(true); clearAlert();
    try {
      const res = await API.login(loginForm);
      const data = await res.json();
      if (data.success) {
        login(data.accessToken, data.refreshToken, data.user);
        navigate('/');
      } else if (data.code === 'EMAIL_NOT_VERIFIED') {
        setVerifyEmail(loginForm.email);
        setScreen(SCREENS.VERIFY);
      } else {
        setErr(data.message || 'Login failed');
      }
    } catch (_) { setErr('Network error. Please try again.'); }
    setLoading(false);
  };

  // REGISTER
  const handleRegister = async (e) => {
    e.preventDefault();
    if (!regForm.name || !regForm.email || !regForm.password) return setErr('Please fill in all fields.');
    if (regForm.password !== regForm.confirm) return setErr('Passwords do not match.');
    if (regForm.password.length < 8) return setErr('Password must be at least 8 characters.');
    setLoading(true); clearAlert();
    try {
      const res = await API.register({ name: regForm.name, email: regForm.email, password: regForm.password });
      const data = await res.json();
      if (data.success) { setVerifyEmail(regForm.email); setScreen(SCREENS.VERIFY); }
      else setErr(data.message || 'Registration failed');
    } catch (_) { setErr('Network error.'); }
    setLoading(false);
  };

  // FORGOT
  const handleForgot = async (e) => {
    e.preventDefault();
    if (!forgotEmail) return setErr('Enter your email address.');
    setLoading(true); clearAlert();
    try {
      const res = await API.forgotPassword({ email: forgotEmail });
      const data = await res.json();
      if (data.success) setSuccess('Reset link sent! Check your inbox.');
      else setErr(data.message || 'Failed to send reset link.');
    } catch (_) { setErr('Network error.'); }
    setLoading(false);
  };

  // RESET
  const handleReset = async (e) => {
    e.preventDefault();
    if (resetPwd.password !== resetPwd.confirm) return setErr('Passwords do not match.');
    if (resetPwd.password.length < 8) return setErr('Password must be at least 8 characters.');
    setLoading(true); clearAlert();
    try {
      const token = searchParams.get('token');
      const res = await API.resetPassword(token, { password: resetPwd.password });
      const data = await res.json();
      if (data.success) { setSuccess('Password reset! Redirecting...'); setTimeout(() => setScreen(SCREENS.LOGIN), 1500); }
      else setErr(data.message || 'Reset failed.');
    } catch (_) { setErr('Network error.'); }
    setLoading(false);
  };

  // RESEND
  const handleResend = async () => {
    setLoading(true);
    try {
      await API.resendVerify({ email: verifyEmail });
      setSuccess('Verification email resent!');
    } catch (_) { setErr('Failed to resend.'); }
    setLoading(false);
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-logo">
          <div className="auth-logo-icon">⚡</div>
          <h1>TheElect <span>Connect</span></h1>
        </div>

        <Alert type={alert.type} msg={alert.msg} />

        {screen === SCREENS.LOGIN && (
          <form onSubmit={handleLogin}>
            <h2 className="screen-title">Welcome back</h2>
            <p className="screen-subtitle">Sign in to your account</p>
            <div className="form-group">
              <label className="form-label">Email Address</label>
              <input className="form-input" type="email" value={loginForm.email} onChange={e => setLoginForm(p => ({ ...p, email: e.target.value }))} placeholder="you@example.com" required />
            </div>
            <div className="form-group" style={{ position: 'relative' }}>
              <label className="form-label">Password</label>
              <input className="form-input" type={showPwd ? 'text' : 'password'} value={loginForm.password} onChange={e => setLoginForm(p => ({ ...p, password: e.target.value }))} placeholder="Your password" required />
              <span className="input-icon" onClick={() => setShowPwd(p => !p)} style={{ cursor: 'pointer' }}>👁</span>
            </div>
            <div className="form-row">
              <span style={{ fontSize: 13, color: 'var(--muted)' }}>&nbsp;</span>
              <a className="text-link" onClick={() => setScreen(SCREENS.FORGOT)}>Forgot password?</a>
            </div>
            <button className="btn-primary" type="submit" disabled={loading}>
              {loading ? <span className="btn-spinner"></span> : 'Sign in'}
            </button>
            <div className="divider"><span>Don't have an account?</span></div>
            <div className="auth-footer" style={{ marginTop: 0 }}>
              <a onClick={() => setScreen(SCREENS.REGISTER)}>Create account</a>
            </div>
          </form>
        )}

        {screen === SCREENS.REGISTER && (
          <form onSubmit={handleRegister}>
            <h2 className="screen-title">Create account</h2>
            <p className="screen-subtitle">Join TheElect Connect for free</p>
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input className="form-input" type="text" value={regForm.name} onChange={e => setRegForm(p => ({ ...p, name: e.target.value }))} placeholder="Your full name" required />
            </div>
            <div className="form-group">
              <label className="form-label">Email Address</label>
              <input className="form-input" type="email" value={regForm.email} onChange={e => setRegForm(p => ({ ...p, email: e.target.value }))} placeholder="you@example.com" required />
            </div>
            <div className="form-group">
              <label className="form-label">Password</label>
              <input className="form-input" type="password" value={regForm.password} onChange={e => setRegForm(p => ({ ...p, password: e.target.value }))} placeholder="Min. 8 chars" required />
            </div>
            <div className="form-group">
              <label className="form-label">Confirm Password</label>
              <input className="form-input" type="password" value={regForm.confirm} onChange={e => setRegForm(p => ({ ...p, confirm: e.target.value }))} placeholder="Repeat password" required />
            </div>
            <button className="btn-primary" type="submit" disabled={loading}>
              {loading ? <span className="btn-spinner"></span> : 'Create Account'}
            </button>
            <div className="auth-footer">Already have an account? <a onClick={() => setScreen(SCREENS.LOGIN)}>Sign in</a></div>
          </form>
        )}

        {screen === SCREENS.FORGOT && (
          <form onSubmit={handleForgot}>
            <h2 className="screen-title">Forgot password?</h2>
            <p className="screen-subtitle">We'll send you a reset link</p>
            <div className="form-group">
              <label className="form-label">Email Address</label>
              <input className="form-input" type="email" value={forgotEmail} onChange={e => setForgotEmail(e.target.value)} placeholder="you@example.com" required />
            </div>
            <button className="btn-primary" type="submit" disabled={loading}>
              {loading ? <span className="btn-spinner"></span> : 'Send Reset Link'}
            </button>
            <div className="auth-footer"><a className="text-link" onClick={() => setScreen(SCREENS.LOGIN)}>← Back to sign in</a></div>
          </form>
        )}

        {screen === SCREENS.RESET && (
          <form onSubmit={handleReset}>
            <h2 className="screen-title">Set new password</h2>
            <div className="form-group">
              <label className="form-label">New Password</label>
              <input className="form-input" type="password" value={resetPwd.password} onChange={e => setResetPwd(p => ({ ...p, password: e.target.value }))} placeholder="Min. 8 chars" required />
            </div>
            <div className="form-group">
              <label className="form-label">Confirm Password</label>
              <input className="form-input" type="password" value={resetPwd.confirm} onChange={e => setResetPwd(p => ({ ...p, confirm: e.target.value }))} placeholder="Repeat password" required />
            </div>
            <button className="btn-primary" type="submit" disabled={loading}>
              {loading ? <span className="btn-spinner"></span> : 'Reset Password'}
            </button>
          </form>
        )}

        {screen === SCREENS.VERIFY && (
          <div className="verify-notice">
            <div className="verify-icon">📬</div>
            <h2>Check your email</h2>
            <p>We've sent a verification link to <strong>{verifyEmail}</strong>.</p>
            <button className="btn-primary" onClick={handleResend} disabled={loading}>
              {loading ? <span className="btn-spinner"></span> : 'Re-send email'}
            </button>
            <div><a className="text-link" onClick={() => setScreen(SCREENS.LOGIN)}>← Back to sign in</a></div>
          </div>
        )}
      </div>
    </div>
  );
}
