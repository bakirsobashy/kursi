import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { api, ApiError } from '../api';
import { useAuth } from '../auth';
import { Notice } from '../components';

const DEMO_PASSWORD = 'demo-password';

const DEMO_ACCOUNTS = [
  {
    initial: 'S',
    name: 'Dr. Sara Kareem',
    note: 'A GP in Baghdad who books seats. She already has two bookings.',
    email: 'sara@kursi.test',
  },
  {
    initial: 'M',
    name: 'Medvia events team',
    note: 'Runs Medvia Pharma’s events: creates, publishes and manages them.',
    email: 'events@kursi.test',
  },
  {
    initial: 'K',
    name: 'Kursi Admin',
    note: 'Can edit, publish and cancel any event.',
    email: 'admin@kursi.test',
  },
];

/** Only paths inside the app, so a crafted link can't send people elsewhere after logging in. */
const safeNext = (next: string | null) =>
  next && next.startsWith('/') && !next.startsWith('//') ? next : '/';

export function LoginPage({ mode }: { mode: 'login' | 'register' }) {
  const { session, logIn } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  if (session.status === 'signed-in') return <Navigate to={next} replace />;

  const isLogin = mode === 'login';
  const query = params.toString() ? `?${params.toString()}` : '';

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setFieldErrors({});
    try {
      if (!isLogin) await api.register({ name, email, password });
      await logIn(email, password);
      navigate(next, { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.kind === 'validation-failed') {
        setFieldErrors(Object.fromEntries(err.fields.map((f) => [f.path, f.message])));
        setError('Some fields need fixing.');
      } else if (err instanceof ApiError) {
        setError(
          {
            'invalid-credentials': 'Wrong email or password. Check both and try again.',
            'email-taken': 'An account with this email already exists. Log in instead.',
            'too-many-requests': 'Too many attempts. Wait a minute, then try again.',
          }[err.kind] ?? err.message,
        );
      } else {
        setError('Something went wrong. Try again.');
      }
    } finally {
      setBusy(false);
    }
  }

  function pickDemo(demoEmail: string) {
    if (!isLogin) navigate(`/login${query}`);
    setEmail(demoEmail);
    setPassword(DEMO_PASSWORD);
    setError(null);
  }

  const fieldError = (path: string) =>
    fieldErrors[path] && (
      <span className="field-error" id={`${path}-error`}>
        {sentence(path, fieldErrors[path])}
      </span>
    );

  return (
    <div className="login-layout">
      <section className="login-form">
        <div className="tabs" role="tablist" aria-label="Account">
          <Link
            to={`/login${query}`}
            role="tab"
            aria-selected={isLogin}
            className={isLogin ? 'tab on' : 'tab'}
          >
            Log in
          </Link>
          <Link
            to={`/register${query}`}
            role="tab"
            aria-selected={!isLogin}
            className={!isLogin ? 'tab on' : 'tab'}
          >
            Create an account
          </Link>
        </div>
        <h1 className="display">{isLogin ? 'Welcome back' : 'Create an account'}</h1>
        <form className="stack" onSubmit={submit} noValidate>
          {!isLogin && (
            <label className="field">
              Your name
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                required
                maxLength={100}
                aria-invalid={Boolean(fieldErrors.name)}
                aria-describedby={fieldErrors.name ? 'name-error' : undefined}
              />
              {fieldError('name')}
            </label>
          )}
          <label className="field">
            Email
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? 'email-error' : undefined}
            />
            {fieldError('email')}
          </label>
          <label className="field">
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={isLogin ? 'current-password' : 'new-password'}
              required
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? 'password-error' : 'password-hint'}
            />
            {!isLogin && !fieldErrors.password && (
              <span className="hint" id="password-hint">
                At least 10 characters.
              </span>
            )}
            {fieldError('password')}
          </label>
          {error && (
            <Notice tone="danger" role="alert">
              {error}
            </Notice>
          )}
          <button type="submit" className="btn btn-primary btn-big" disabled={busy}>
            {busy
              ? isLogin
                ? 'Logging in…'
                : 'Creating your account…'
              : isLogin
                ? 'Log in'
                : 'Create account'}
          </button>
        </form>
      </section>

      <section className="demo-panel" aria-labelledby="demo-title">
        <h2 id="demo-title">Try it with a demo account</h2>
        <p>
          Pick one to fill in the form. They all use the password <code>{DEMO_PASSWORD}</code>.
        </p>
        <ul>
          {DEMO_ACCOUNTS.map((account) => (
            <li key={account.email}>
              <span className="avatar avatar-saffron" aria-hidden="true">
                {account.initial}
              </span>
              <span className="demo-who">
                <strong>{account.name}</strong>
                <span>{account.note}</span>
              </span>
              <button
                type="button"
                className="btn btn-on-dark"
                onClick={() => pickDemo(account.email)}
              >
                Use this account
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/** The API says "must be at least 10 characters"; the form says "Password must be…". */
function sentence(path: string, message: string) {
  const label = { name: 'Your name', email: 'Email', password: 'Password' }[path] ?? path;
  return `${label} ${message}.`;
}
