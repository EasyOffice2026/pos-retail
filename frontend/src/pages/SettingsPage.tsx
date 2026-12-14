import { FormEvent, useEffect, useState } from 'react';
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

  async function load() {
    const b = await api<Branch[]>('/api/branches');
    setBranches(b);
    if (currentUser.role === 'admin' || currentUser.role === 'manager') {
      setUsers(await api<User[]>('/api/users'));
    }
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
      <h1 className="text-xl font-bold text-slate-900">{tr('settings', lang)}</h1>
      {msg && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">{msg}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
        <div className="bg-white rounded-xl border p-5 space-y-4">
          <h2 className="font-bold text-sm">{t(lang, 'Branches / Workshops', 'الفروع والورش')}</h2>
          <div className="divide-y">
            {branches.map((b) => (
              <div key={b.id} className="py-2 flex justify-between">
                <div>
                  <div className="font-semibold">{b.code} — {lang === 'ar' ? b.name_ar : b.name_en}</div>
                  <div className="text-slate-500">{lang === 'ar' ? b.name_en : b.name_ar} · {b.phone}</div>
                </div>
                <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 h-fit font-semibold">{trStatus('active', lang)}</span>
              </div>
            ))}
          </div>
          {currentUser.role === 'admin' && (
            <form onSubmit={addBranch} className="border-t pt-3 space-y-2">
              <div className="font-semibold">{t(lang, 'Add Branch', 'إضافة فرع')}</div>
              <div className="grid grid-cols-2 gap-2">
                <input required placeholder={t(lang, 'Code (e.g. AHM-03)', 'الرمز (مثال AHM-03)')} value={bCode} onChange={(e) => setBCode(e.target.value)} className="px-2.5 py-1.5 rounded border" />
                <input placeholder={t(lang, 'Phone', 'الهاتف')} value={bPhone} onChange={(e) => setBPhone(e.target.value)} className="px-2.5 py-1.5 rounded border" />
                <input required placeholder={t(lang, 'Name (EN)', 'الاسم (إنجليزي)')} value={bEn} onChange={(e) => setBEn(e.target.value)} className="px-2.5 py-1.5 rounded border" />
                <input placeholder={t(lang, 'Name (AR)', 'الاسم (عربي)')} value={bAr} onChange={(e) => setBAr(e.target.value)} className="px-2.5 py-1.5 rounded border" dir="rtl" />
              </div>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-blue-600 text-white font-semibold">{t(lang, 'Create Branch', 'إنشاء الفرع')}</button>
            </form>
          )}
        </div>

        <div className="bg-white rounded-xl border p-5 space-y-4">
          <h2 className="font-bold text-sm">{t(lang, 'Users & Roles', 'المستخدمون والصلاحيات')}</h2>
          <div className="divide-y">
            {users.map((u) => (
              <div key={u.id} className="py-2 flex justify-between">
                <div>
                  <div className="font-semibold">{u.full_name} <span className="font-mono text-slate-400">(@{u.username})</span></div>
                  <div className="text-slate-500">
                    {(lang === 'ar' ? u.branch_name_ar : u.branch_name_en) ?? tr('allBranches', lang)}
                    {u.has_pin ? ` · ${t(lang, 'PIN set', 'الرمز مفعّل')}` : ''}
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 h-fit font-bold uppercase text-[10px]">{trRole(u.role, lang)}</span>
              </div>
            ))}
          </div>
          {currentUser.role === 'admin' && (
            <form onSubmit={addUser} className="border-t pt-3 space-y-2">
              <div className="font-semibold">{t(lang, 'Add User', 'إضافة مستخدم')}</div>
              <div className="grid grid-cols-2 gap-2">
                <input required placeholder={tr('username', lang)} value={uName} onChange={(e) => setUName(e.target.value)} className="px-2.5 py-1.5 rounded border" />
                <input required placeholder={t(lang, 'Full Name', 'الاسم الكامل')} value={uFull} onChange={(e) => setUFull(e.target.value)} className="px-2.5 py-1.5 rounded border" />
                <select value={uRole} onChange={(e) => setURole(e.target.value)} className="px-2.5 py-1.5 rounded border">
                  <option value="admin">{trRole('admin', lang)}</option>
                  <option value="manager">{trRole('manager', lang)}</option>
                  <option value="cashier">{trRole('cashier', lang)}</option>
                  <option value="storekeeper">{trRole('storekeeper', lang)}</option>
                </select>
                <select value={uBranch} onChange={(e) => setUBranch(e.target.value ? Number(e.target.value) : '')} className="px-2.5 py-1.5 rounded border">
                  <option value="">{tr('allBranches', lang)}</option>
                  {branches.map((b) => <option key={b.id} value={b.id}>{lang === 'ar' ? b.name_ar : b.name_en}</option>)}
                </select>
                <input placeholder={t(lang, 'PIN (optional)', 'رمز الكاشير (اختياري)')} value={uPin} onChange={(e) => setUPin(e.target.value)} className="px-2.5 py-1.5 rounded border" />
                <input required type="password" placeholder={tr('password', lang)} value={uPass} onChange={(e) => setUPass(e.target.value)} className="px-2.5 py-1.5 rounded border" />
              </div>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-blue-600 text-white font-semibold">{t(lang, 'Create User', 'إنشاء المستخدم')}</button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
