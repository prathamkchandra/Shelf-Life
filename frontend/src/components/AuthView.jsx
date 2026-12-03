import { useState } from 'react';
import { login, register } from '../api/authApi.js';
import { storeAuth } from '../api/client.js';
import { BasketIcon } from './icons.jsx';

const DEMO = { email: 'demo@shelflife.app', password: 'Password123!' };

export default function AuthView({ onAuthenticated, notice }) {
  const [mode, setMode] = useState('login'); // login | register
  const [joinMode, setJoinMode] = useState('create'); // create | join
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    householdName: '',
    inviteCode: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function update(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setError('');
  }

  function useDemo() {
    setMode('login');
    setForm((prev) => ({ ...prev, email: DEMO.email, password: DEMO.password }));
    setError('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const payload =
        mode === 'login'
          ? { email: form.email.trim(), password: form.password }
          : {
              name: form.name.trim(),
              email: form.email.trim(),
              password: form.password,
              ...(joinMode === 'create'
                ? { householdName: form.householdName.trim() }
                : { inviteCode: form.inviteCode.trim().toUpperCase() }),
            };

      const data = mode === 'login' ? await login(payload) : await register(payload);
      storeAuth(data);
      onAuthenticated(data);
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-canvas px-4 py-10">
      <div className="mx-auto max-w-5xl grid gap-8 lg:grid-cols-[1fr_440px] items-center">
        <div className="max-w-xl">
          <div className="flex items-center gap-2.5 mb-6">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-sm">
              <BasketIcon className="h-5 w-5" />
            </span>
            <span className="font-display text-2xl font-semibold text-ink">ShelfLife</span>
          </div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-700 mb-3">Smart pantry &amp; expiry tracker</p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight text-ink leading-[1.05]">
            Share a pantry. <span className="text-emerald-700">Waste less.</span>
          </h1>
          <p className="mt-4 text-stone-600 leading-relaxed">
            Create a household, invite others with a code, track expiry dates, and get reminders before food goes bad.
          </p>
          {notice && (
            <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              {notice}
            </div>
          )}
        </div>

        <div className="surface p-6 sm:p-7">
          <div className="flex rounded-xl border border-stone-200 bg-stone-50 p-1 mb-5">
            {['login', 'register'].map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => { setMode(tab); setError(''); }}
                className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition ${mode === tab ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500 hover:text-stone-800'}`}
              >
                {tab === 'login' ? 'Log in' : 'Create account'}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label htmlFor="auth-name" className="label">Name</label>
                <input id="auth-name" className="field" value={form.name} onChange={(e) => update('name', e.target.value)} required maxLength={80} autoComplete="name" />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="label">Email</label>
              <input id="auth-email" type="email" className="field" value={form.email} onChange={(e) => update('email', e.target.value)} required autoComplete="email" />
            </div>

            <div>
              <label htmlFor="auth-password" className="label">Password</label>
              <input id="auth-password" type="password" className="field" value={form.password} onChange={(e) => update('password', e.target.value)} required minLength={8} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
              {mode === 'register' && <p className="mt-1 text-[11px] text-stone-500">At least 8 characters.</p>}
            </div>

            {mode === 'register' && (
              <div className="rounded-xl border border-stone-200 p-3.5 bg-stone-50/70 space-y-3">
                <div className="flex gap-2">
                  {[
                    { id: 'create', label: 'Create household' },
                    { id: 'join', label: 'Join with code' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setJoinMode(opt.id)}
                      className={`flex-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold border transition ${joinMode === opt.id ? 'bg-emerald-700 text-white border-emerald-700' : 'bg-white text-stone-600 border-stone-200 hover:border-stone-300'}`}
                      aria-pressed={joinMode === opt.id}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {joinMode === 'create' ? (
                  <div>
                    <label htmlFor="auth-household" className="label">Household name</label>
                    <input id="auth-household" className="field" value={form.householdName} onChange={(e) => update('householdName', e.target.value)} required placeholder="e.g. The K Chandra Home" maxLength={80} />
                  </div>
                ) : (
                  <div>
                    <label htmlFor="auth-invite" className="label">Invite code</label>
                    <input id="auth-invite" className="field uppercase tracking-[0.2em]" value={form.inviteCode} onChange={(e) => update('inviteCode', e.target.value.toUpperCase())} required placeholder="DEMO01" maxLength={6} />
                  </div>
                )}
              </div>
            )}

            {error && (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
                {error}
              </div>
            )}

            <button type="submit" disabled={submitting} className="w-full rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-70 transition">
              {submitting ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}
            </button>
          </form>

          <div className="mt-4 pt-4 border-t border-stone-100">
            <button type="button" onClick={useDemo} className="w-full rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-50 transition">
              Use demo account
            </button>
            <p className="mt-2 text-[11px] text-center text-stone-500">Fills <span className="font-medium">demo@shelflife.app</span> / <span className="font-medium">Password123!</span></p>
          </div>
        </div>
      </div>
    </div>
  );
}
