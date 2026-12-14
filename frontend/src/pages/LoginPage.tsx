import { FormEvent, useState } from 'react';
import { Wrench, KeyRound, Lock } from 'lucide-react';
import { api, setToken } from '../lib/api';
import { t, tr } from '../lib/i18n';
import { Lang, User } from '../types';

interface Props {
  lang: Lang;
  onToggleLang: () => void;
  onSuccess: (user: User) => void;
}

export function LoginPage({ lang, onToggleLang, onSuccess }: Props) {
  const [mode, setMode] = useState<'password' | 'pin'>('password');
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('admin123');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data =
        mode === 'password'
          ? await api<{ access_token: string; user: User }>('/api/auth/login', {
              method: 'POST',
              body: JSON.stringify({ username, password }),
            })
          : await api<{ access_token: string; user: User }>('/api/auth/pin-login', {
              method: 'POST',
              body: JSON.stringify({ pin_code: pin }),
            });
      setToken(data.access_token);
      onSuccess(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : t(lang, 'Sign in failed', 'فشل تسجيل الدخول'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-blue-950 p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-8">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-blue-600 text-white flex items-center justify-center">
              <Wrench className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">{tr('appName', lang)}</h1>
              <p className="text-xs text-slate-500">{tr('appSub', lang)}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleLang}
            className="px-3 py-1 rounded-lg border text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {lang === 'en' ? 'العربية' : 'English'}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl mb-5">
          <button
            type="button"
            onClick={() => setMode('password')}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold ${
              mode === 'password' ? 'bg-white shadow text-slate-900' : 'text-slate-600'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            {tr('passwordLogin', lang)}
          </button>
          <button
            type="button"
            onClick={() => setMode('pin')}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold ${
              mode === 'pin' ? 'bg-white shadow text-slate-900' : 'text-slate-600'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            {tr('pinLogin', lang)}
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'password' ? (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{tr('username', lang)}</label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{tr('password', lang)}</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{tr('pinLogin', lang)}</label>
              <input
                type="password"
                inputMode="numeric"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="1234"
                required
                className="w-full px-3.5 py-3 rounded-lg border border-slate-300 text-center text-xl tracking-widest font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg bg-blue-600 text-white font-semibold text-sm hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? '...' : tr('signIn', lang)}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t text-xs text-slate-500 space-y-1">
          <div className="font-semibold text-slate-700">{t(lang, 'Demo Accounts:', 'حسابات تجريبية:')}</div>
          <div>{t(lang, 'Admin:', 'مدير النظام:')} <span className="font-mono">admin / admin123</span> ({t(lang, 'PIN', 'الرمز')} 1111)</div>
          <div>{t(lang, 'Manager:', 'مدير الفرع:')} <span className="font-mono">manager / manager123</span> ({t(lang, 'PIN', 'الرمز')} 2222)</div>
          <div>{t(lang, 'Cashier:', 'كاشير:')} <span className="font-mono">cashier / cashier123</span> ({t(lang, 'PIN', 'الرمز')} 1234)</div>
          <div>{t(lang, 'Storekeeper:', 'أمين مخزن:')} <span className="font-mono">storekeeper / store123</span> ({t(lang, 'PIN', 'الرمز')} 3333)</div>
        </div>
      </div>
    </div>
  );
}
