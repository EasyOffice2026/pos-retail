import { FormEvent, useEffect, useState } from 'react';
import { Building2, CheckCircle2, PackageX, Shield, Users } from 'lucide-react';
import { api } from '../lib/api';
import { t, tr, trRole, trStatus } from '../lib/i18n';
import { Branch, Lang, User } from '../types';

interface Props {
  lang: Lang;
  currentUser: User;
  onBranchesChanged: () => void;
}

export function SettingsPage({ lang, currentUser, onBranchesChanged }: Props) {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [users, setUsers] = useState<User[]>([]);

  // New branch
  const [bCode, setBCode] = useState('');
  const [bEn, setBEn] = useState('');
  const [bAr, setBAr] = useState('');
  const [bPhone, setBPhone] = useState('');

  // New user
  const [uName, setUName] = useState('');
  const [uFull, setUFull] = useState('');
  const [uRole, setURole] = useState('cashier');
  const [uPin, setUPin] = useState('');
  const [uPass, setUPass] = useState('');
  const [uBranch, setUBranch] = useState<number | ''>('');
  const [msg, setMsg] = useState('');
  // On by default (sell even with no stock). Off: checkout is refused when a part would go below its stock
  const [allowBeyondStock, setAllowBeyondStock] = useState<boolean | null>(null);
  const canChangeSettings = currentUser.role === 'admin' || currentUser.role === 'manager';

  async function load() {
    const b = await api<Branch[]>('/api/branches');
    setBranches(b);
    if (currentUser.role === 'admin' || currentUser.role === 'manager') {
      setUsers(await api<User[]>('/api/users'));
    }
    const st = await api<{ allow_sell_beyond_stock: boolean }>('/api/settings');
    setAllowBeyondStock(st.allow_sell_beyond_stock);
  }

  async function toggleBeyondStock(next: boolean) {
    const st = await api<{ allow_sell_beyond_stock: boolean }>('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify({ allow_sell_beyond_stock: next }),
    });
    setAllowBeyondStock(st.allow_sell_beyond_stock);
    setMsg(t(lang, 'Setting saved', 'تم حفظ الإعداد'));
  }

  useEffect(() => {
    load().catch(() => {});
  }, []);

  async function addBranch(e: FormEvent) {
    e.preventDefault();
    await api('/api/branches', {
      method: 'POST',
      body: JSON.stringify({ code: bCode, name_en: bEn, name_ar: bAr || bEn, phone: bPhone }),
    });
    setBCode('');
    setBEn('');
    setBAr('');
    setBPhone('');
    setMsg(t(lang, 'Branch created', 'تم إنشاء الفرع'));
    await load();
    onBranchesChanged();
  }

  async function addUser(e: FormEvent) {
    e.preventDefault();
    await api('/api/users', {
      method: 'POST',
      body: JSON.stringify({
        username: uName,
        full_name: uFull,
        role: uRole,
        pin_code: uPin || null,
        password: uPass,
        branch_id: uBranch || null,
      }),
    });
    setUName('');
    setUFull('');
    setUPin('');
    setUPass('');
    setMsg(t(lang, 'User created', 'تم إنشاء المستخدم'));
    await load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">{tr('settings', lang)}</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          {t(lang, 'Manage workshop branches, staff accounts, and role permissions', 'إدارة فروع الورشة وحسابات الموظفين والصلاحيات')}
        </p>
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{msg}</span>
        </div>
      )}

      {allowBeyondStock !== null && (
        <div className="bg-white rounded-2xl ring-1 ring-slate-200/80 shadow-2xs p-5 text-xs" data-setting-beyond-stock>
          <h2 className="font-bold text-sm text-slate-900 flex items-center gap-2">
            <PackageX className="w-4 h-4 text-amber-600" />
            {t(lang, 'Sales rules', 'قواعد البيع')}
          </h2>
          <label className="mt-3 flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              className="mt-0.5 w-4 h-4"
              checked={allowBeyondStock}
              disabled={!canChangeSettings}
              onChange={(e) => toggleBeyondStock(e.target.checked).catch((err) => setMsg(err instanceof Error ? err.message : String(err)))}
            />
            <span>
              <span className="block font-semibold text-slate-800">
                {t(lang, 'Allow selling more than in stock', 'السماح بالبيع أكثر من المخزون')}
              </span>
              <span className="block text-slate-500 mt-0.5">
                {t(
                  lang,
                  'Off: the sale is stopped when a part (or a part in a service package) is not in stock in the branch. On: the sale goes through and the stock goes below zero.',
                  'مغلق: يتوقف البيع إذا كانت القطعة (أو قطعة داخل باقة خدمة) غير متوفرة في الفرع. مفتوح: يتم البيع ويصبح المخزون بالسالب.',
                )}
              </span>
            </span>
          </label>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
        <div className="bg-white rounded-2xl ring-1 ring-slate-200/80 shadow-2xs p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-blue-600" />
              {t(lang, 'Branches / Workshops', 'الفروع والورش')}
            </h2>
            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-bold tabular-nums">
              {branches.length}
            </span>
          </div>
          <div className="divide-y divide-slate-100">
            {branches.map((b) => (
              <div key={b.id} className="py-2.5 flex justify-between items-center gap-3">
                <div>
                  <div className="font-bold text-slate-900">
                    <span className="font-mono text-blue-600">{b.code}</span> — {lang === 'ar' ? b.name_ar : b.name_en}
                  </div>
                  <div className="text-slate-500 mt-0.5">
                    {lang === 'ar' ? b.name_en : b.name_ar} {b.phone ? `· ${b.phone}` : ''}
                  </div>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70 h-fit font-bold text-[10px]">
                  {trStatus('active', lang)}
                </span>
              </div>
            ))}
          </div>
          {currentUser.role === 'admin' && (
            <form onSubmit={addBranch} className="border-t border-slate-100 pt-4 space-y-2.5">
              <div className="font-bold text-slate-800">{t(lang, 'Add Branch', 'إضافة فرع')}</div>
              <div className="grid grid-cols-2 gap-2">
                <input required placeholder={t(lang, 'Code (e.g. AHM-03)', 'الرمز (مثال AHM-03)')} value={bCode} onChange={(e) => setBCode(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 font-mono" />
                <input placeholder={t(lang, 'Phone', 'الهاتف')} value={bPhone} onChange={(e) => setBPhone(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200" />
                <input required placeholder={t(lang, 'Name (EN)', 'الاسم (إنجليزي)')} value={bEn} onChange={(e) => setBEn(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200" />
                <input placeholder={t(lang, 'Name (AR)', 'الاسم (عربي)')} value={bAr} onChange={(e) => setBAr(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200" dir="rtl" />
              </div>
              <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold transition">
                {t(lang, 'Create Branch', 'إنشاء الفرع')}
              </button>
            </form>
          )}
        </div>

        <div className="bg-white rounded-2xl ring-1 ring-slate-200/80 shadow-2xs p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-indigo-600" />
              {t(lang, 'Users & Roles', 'المستخدمون والصلاحيات')}
            </h2>
            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-bold tabular-nums">
              {users.length}
            </span>
          </div>
          <div className="divide-y divide-slate-100">
            {users.map((u) => (
              <div key={u.id} className="py-2.5 flex justify-between items-center gap-3">
                <div>
                  <div className="font-bold text-slate-900">
                    {u.full_name} <span className="font-mono font-normal text-slate-400">(@{u.username})</span>
                  </div>
                  <div className="text-slate-500 mt-0.5">
                    {(lang === 'ar' ? u.branch_name_ar : u.branch_name_en) ?? tr('allBranches', lang)}
                    {u.has_pin ? ` · ${t(lang, 'PIN set', 'الرمز مفعّل')}` : ''}
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 h-fit font-bold uppercase text-[10px]">
                  <Shield className="w-3 h-3 text-slate-400" />
                  {trRole(u.role, lang)}
                </span>
              </div>
            ))}
          </div>
          {currentUser.role === 'admin' && (
            <form onSubmit={addUser} className="border-t border-slate-100 pt-4 space-y-2.5">
              <div className="font-bold text-slate-800">{t(lang, 'Add User', 'إضافة مستخدم')}</div>
              <div className="grid grid-cols-2 gap-2">
                <input required placeholder={tr('username', lang)} value={uName} onChange={(e) => setUName(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200" />
                <input required placeholder={t(lang, 'Full Name', 'الاسم الكامل')} value={uFull} onChange={(e) => setUFull(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200" />
                <select value={uRole} onChange={(e) => setURole(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 bg-white">
                  <option value="admin">{trRole('admin', lang)}</option>
                  <option value="manager">{trRole('manager', lang)}</option>
                  <option value="cashier">{trRole('cashier', lang)}</option>
                  <option value="storekeeper">{trRole('storekeeper', lang)}</option>
                </select>
                <select value={uBranch} onChange={(e) => setUBranch(e.target.value ? Number(e.target.value) : '')} className="px-3 py-2 rounded-xl border border-slate-200 bg-white">
                  <option value="">{tr('allBranches', lang)}</option>
                  {branches.map((b) => <option key={b.id} value={b.id}>{lang === 'ar' ? b.name_ar : b.name_en}</option>)}
                </select>
                <input placeholder={t(lang, 'PIN (optional)', 'رمز الكاشير (اختياري)')} value={uPin} onChange={(e) => setUPin(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 font-mono" />
                <input required type="password" placeholder={tr('password', lang)} value={uPass} onChange={(e) => setUPass(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold transition">
                {t(lang, 'Create User', 'إنشاء المستخدم')}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
