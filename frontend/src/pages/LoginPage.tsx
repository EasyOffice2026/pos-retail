import { FormEvent, useEffect, useState } from 'react';
import {
  Barcode,
  Boxes,
  Delete,
  Globe,
  KeyRound,
  Lock,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { api, setToken } from '../lib/api';
import { t, tr } from '../lib/i18n';
import { Lang, User } from '../types';

interface Props {
  lang: Lang;
  onToggleLang: () => void;
  onSuccess: (user: User) => void;
}

// Demo accounts come from the server, and only on a demo system (DEMO_MODE on): no password is kept in this page.
interface DemoAccount {
  role: string;
  username: string;
  password: string;
  pin: string;
}

const ROLE_LABELS: Record<string, { en: string; ar: string }> = {
  admin: { en: 'Admin', ar: 'مدير النظام' },
  manager: { en: 'Manager', ar: 'مدير فرع' },
  cashier: { en: 'Cashier', ar: 'كاشير' },
  storekeeper: { en: 'Storekeeper', ar: 'أمين مخزن' },
};

export function LoginPage({ lang, onToggleLang, onSuccess }: Props) {
  const [mode, setMode] = useState<'password' | 'pin'>('password');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [demoAccounts, setDemoAccounts] = useState<DemoAccount[]>([]);

  useEffect(() => {
    // 404 on a real garage system: no demo buttons, empty form
    api<DemoAccount[]>('/api/auth/demo-accounts')
      .then((accounts) => {
        setDemoAccounts(accounts);
        if (accounts[0]) {
          setUsername(accounts[0].username);
          setPassword(accounts[0].password);
        }
      })
      .catch(() => setDemoAccounts([]));
  }, []);

  async function submitCredentials(nextMode: 'password' | 'pin', u = username, p = password, pinVal = pin) {
    setError('');
    setLoading(true);
    try {
      const data =
        nextMode === 'password'
          ? await api<{ access_token: string; user: User }>('/api/auth/login', {
              method: 'POST',
              body: JSON.stringify({ username: u, password: p }),
            })
          : await api<{ access_token: string; user: User }>('/api/auth/pin-login', {
              method: 'POST',
              body: JSON.stringify({ pin_code: pinVal }),
            });
      setToken(data.access_token);
      onSuccess(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : t(lang, 'Sign in failed', 'فشل تسجيل الدخول'));
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    submitCredentials(mode);
  }

  const features = [
    {
      icon: Barcode,
      title: t(lang, 'Fast Barcode & Job Checkout', 'كاشير سريع بالباركود وتذاكر الصيانة'),
      desc: t(lang, 'Scan spare parts, attach vehicles & odometer, park jobs, and accept split KNET/Cash.', 'امسح قطع الغيار، اربط المركبة والعداد، علق التذاكر، واقبل الدفع المقسّم.'),
    },
    {
      icon: Wrench,
      title: t(lang, 'Bundled Garage Services', 'باقات الصيانة وخصم القطع تلقائياً'),
      desc: t(lang, 'Service packages automatically deduct bundled oil, filters, and spare parts from stock.', 'باقات الورشة تخصم الزيت والفلاتر والقطع المدمجة تلقائياً من المخزون.'),
    },
    {
      icon: Boxes,
      title: t(lang, 'Multi-Branch Purchasing & Stock', 'المشتريات والمخزون متعدد الفروع'),
      desc: t(lang, 'POs, goods receipt, weighted cost updates, stock counts, and inter-branch transfers.', 'أوامر الشراء، استلام البضائع، تحديث متوسط التكلفة، الجرد، والتحويلات.'),
    },
  ];

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-[#f4f6f9]">
      {/* Brand Showcase Panel */}
      <div className="hidden lg:flex lg:col-span-6 xl:col-span-7 flex-col justify-between bg-slate-950 text-white p-10 xl:p-14 relative overflow-hidden">
        <div className="absolute -top-24 -end-24 w-96 h-96 rounded-full bg-blue-600/20 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -start-24 w-96 h-96 rounded-full bg-indigo-600/20 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-500/30">
            <Wrench className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="font-bold text-lg tracking-tight">{tr('appName', lang)}</div>
            <div className="text-xs text-slate-400">{tr('appSub', lang)}</div>
          </div>
        </div>

        <div className="relative z-10 max-w-xl space-y-6 my-auto">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/15 border border-blue-400/20 text-blue-300 text-xs font-semibold mb-4">
              <ShieldCheck className="w-3.5 h-3.5" />
              {t(lang, 'Built for Kuwait Garages & Auto Parts Retail (KWD)', 'مصمم لورش السيارات ومبيعات قطع الغيار في الكويت (د.ك)')}
            </span>
            <h2 className="text-3xl xl:text-4xl font-extrabold tracking-tight leading-tight text-white">
              {t(lang, 'Workshop services, spare parts & inventory in one fast POS.', 'خدمات الورشة وقطع الغيار والمخزون في نظام نقطة بيع واحد سريع.')}
            </h2>
          </div>

          <div className="space-y-4 pt-2">
            {features.map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-white/5 border border-white/10">
                  <div className="w-9 h-9 rounded-xl bg-blue-500/20 text-blue-300 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="font-semibold text-sm text-white">{f.title}</div>
                    <div className="text-xs text-slate-400 mt-0.5 leading-relaxed">{f.desc}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative z-10 text-xs text-slate-500 flex items-center justify-between">
          <span>{t(lang, 'Bilingual English / العربية · KWD 3-decimal precision', 'ثنائي اللغة عربي / إنجليزي · دقة 3 خانات للدينار الكويتي')}</span>
        </div>
      </div>

      {/* Login Form Panel */}
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col items-center justify-center p-5 sm:p-8">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-xl shadow-slate-200/70 ring-1 ring-slate-200/80 p-7 sm:p-8">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-blue-600/20 lg:hidden">
                <Wrench className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold text-slate-900">{tr('signIn', lang)}</h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t(lang, 'Access your branch POS terminal', 'سجل الدخول إلى نقطة بيع فرعك')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleLang}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
            >
              <Globe className="w-3.5 h-3.5 text-blue-600" />
              {lang === 'en' ? 'العربية' : 'English'}
            </button>
          </div>

          {/* Auth Mode Switcher */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl mb-5">
            <button
              type="button"
              onClick={() => {
                setMode('password');
                setError('');
              }}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition ${
                mode === 'password' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              {tr('passwordLogin', lang)}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('pin');
                setError('');
              }}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition ${
                mode === 'pin' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              {tr('pinLogin', lang)}
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'password' ? (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">{tr('username', lang)}</label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">{tr('password', lang)}</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition"
                  />
                </div>
              </>
            ) : (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">{tr('pinLogin', lang)}</label>
                  <input
                    type="password"
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="••••"
                    required
                    className="w-full px-3.5 py-3 rounded-xl border border-slate-200 bg-slate-50/70 text-center text-2xl tracking-[0.4em] font-mono focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                  />
                </div>
                {/* Touch-friendly PIN Keypad */}
                <div className="grid grid-cols-3 gap-2" dir="ltr">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'].map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        if (key === 'C') setPin('');
                        else if (key === '⌫') setPin((p) => p.slice(0, -1));
                        else setPin((p) => p + key);
                      }}
                      className={`py-2.5 rounded-xl text-sm font-bold border transition active:scale-95 ${
                        key === 'C'
                          ? 'bg-red-50 text-red-600 border-red-100 hover:bg-red-100'
                          : key === '⌫'
                            ? 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200 flex items-center justify-center'
                            : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50 shadow-2xs'
                      }`}
                    >
                      {key === '⌫' ? <Delete className="w-4 h-4" /> : key}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-semibold text-sm shadow-md shadow-blue-600/20 hover:shadow-lg hover:brightness-105 disabled:opacity-50 transition"
            >
              {loading ? t(lang, 'Signing in...', 'جارٍ الدخول...') : tr('signIn', lang)}
            </button>
          </form>

          {/* One-Click Demo Account Chips (demo system only) */}
          {demoAccounts.length > 0 && (
          <div className="mt-6 pt-5 border-t border-slate-100">
            <div className="text-[11px] font-semibold text-slate-500 mb-2.5">
              {t(lang, 'Quick Demo Login (click to fill):', 'حسابات تجريبية سريعة (انقر للتعبئة):')}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {demoAccounts.map((acc) => (
                <button
                  key={acc.username}
                  type="button"
                  onClick={() => {
                    if (mode === 'password') {
                      setUsername(acc.username);
                      setPassword(acc.password);
                    } else {
                      setPin(acc.pin);
                    }
                  }}
                  className="text-start p-2 rounded-xl border border-slate-200/80 bg-slate-50/70 hover:bg-blue-50/60 hover:border-blue-200 transition"
                >
                  <div className="text-xs font-bold text-slate-800">
                    {lang === 'ar' ? ROLE_LABELS[acc.role]?.ar ?? acc.role : ROLE_LABELS[acc.role]?.en ?? acc.role}
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                    {mode === 'password' ? `${acc.username} / ${acc.password}` : `PIN: ${acc.pin}`}
                  </div>
                </button>
              ))}
            </div>
          </div>
          )}
        </div>
      </div>
    </div>
  );
}
