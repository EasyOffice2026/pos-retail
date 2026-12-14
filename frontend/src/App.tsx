import { useEffect, useState } from 'react';
import {
  BarChart3,
  Boxes,
  LayoutDashboard,
  LogOut,
  Package,
  Receipt,
  Settings,
  ShoppingCart,
  Truck,
  Users,
  Wrench,
} from 'lucide-react';
import { api, getToken, setToken } from './lib/api';
import { t, tr, trRole } from './lib/i18n';
import { Branch, Lang, User } from './types';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { PosTerminalPage } from './pages/PosTerminalPage';
import { SalesHistoryPage } from './pages/SalesHistoryPage';
import { CatalogPage } from './pages/CatalogPage';
import { InventoryPage } from './pages/InventoryPage';
import { PurchasingPage } from './pages/PurchasingPage';
import { CustomersPage } from './pages/CustomersPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

export function App() {
  const [lang, setLang] = useState<Lang>('en');
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [page, setPage] = useState('pos');
  const [branches, setBranches] = useState<Branch[]>([]);
  const [branchId, setBranchId] = useState<number | null>(null);

  useEffect(() => {
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  }, [lang]);

  async function loadBranches(u: User) {
    const rows = await api<Branch[]>('/api/branches');
    setBranches(rows);
    setBranchId(u.branch_id ?? rows[0]?.id ?? null);
  }

  useEffect(() => {
    if (!getToken()) {
      setChecking(false);
      return;
    }
    api<User>('/api/auth/me')
      .then((u) => {
        setUser(u);
        return loadBranches(u);
      })
      .catch(() => setToken(null))
      .finally(() => setChecking(false));
  }, []);

  if (checking) {
    return <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">{t(lang, 'Loading...', 'جارٍ التحميل...')}</div>;
  }

  if (!user) {
    return (
      <LoginPage
        lang={lang}
        onToggleLang={() => setLang((l) => (l === 'en' ? 'ar' : 'en'))}
        onSuccess={(u) => {
          setUser(u);
          loadBranches(u).catch(() => {});
        }}
      />
    );
  }

  const navItems = [
    { id: 'pos', label: tr('posTerminal', lang), icon: ShoppingCart },
    { id: 'dashboard', label: tr('dashboard', lang), icon: LayoutDashboard },
    { id: 'sales', label: tr('salesHistory', lang), icon: Receipt },
    { id: 'catalog', label: tr('catalog', lang), icon: Package },
    { id: 'inventory', label: tr('inventory', lang), icon: Boxes },
    { id: 'purchasing', label: tr('purchasing', lang), icon: Truck },
    { id: 'customers', label: tr('customers', lang), icon: Users },
    { id: 'reports', label: tr('reports', lang), icon: BarChart3 },
    ...(user.role === 'admin' || user.role === 'manager'
      ? [{ id: 'settings', label: tr('settings', lang), icon: Settings }]
      : []),
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="no-print bg-slate-900 text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center">
            <Wrench className="w-4 h-4" />
          </div>
          <div>
            <div className="font-bold text-sm leading-tight">{tr('appName', lang)}</div>
            <div className="text-[10px] text-slate-400">{tr('appSub', lang)}</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={branchId ?? ''}
            onChange={(e) => setBranchId(e.target.value ? Number(e.target.value) : null)}
            className="bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
          >
            {user.role === 'admin' && <option value="">{tr('allBranches', lang)}</option>}
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {lang === 'ar' ? b.name_ar : b.name_en}
              </option>
            ))}
          </select>

          <button
            onClick={() => setLang((l) => (l === 'en' ? 'ar' : 'en'))}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 hover:bg-slate-700 font-semibold"
          >
            {lang === 'en' ? 'العربية' : 'EN'}
          </button>

          <span className="hidden sm:inline text-slate-300 px-1">
            {user.full_name} <span className="text-slate-500">({trRole(user.role, lang)})</span>
          </span>

          <button
            onClick={() => {
              setToken(null);
              setUser(null);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-red-600 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{tr('logout', lang)}</span>
          </button>
        </div>
      </header>

      <nav className="no-print bg-white border-b px-4 py-1.5 flex items-center gap-1 overflow-x-auto">
        {navItems.map((n) => {
          const Icon = n.icon;
          const active = page === n.id;
          return (
            <button
              key={n.id}
              onClick={() => setPage(n.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                active ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {n.label}
            </button>
          );
        })}
      </nav>

      <main className="flex-1 p-4 max-w-[1600px] w-full mx-auto">
        {page === 'pos' && <PosTerminalPage lang={lang} branchId={branchId} />}
        {page === 'dashboard' && <DashboardPage lang={lang} branchId={branchId} onNavigate={setPage} />}
        {page === 'sales' && <SalesHistoryPage lang={lang} branchId={branchId} />}
        {page === 'catalog' && <CatalogPage lang={lang} branchId={branchId} />}
        {page === 'inventory' && <InventoryPage lang={lang} branchId={branchId} branches={branches} />}
        {page === 'purchasing' && <PurchasingPage lang={lang} branchId={branchId} />}
        {page === 'customers' && <CustomersPage lang={lang} branchId={branchId} />}
        {page === 'reports' && <ReportsPage lang={lang} branchId={branchId} />}
        {page === 'settings' && (
          <SettingsPage lang={lang} currentUser={user} onBranchesChanged={() => loadBranches(user)} />
        )}
      </main>
    </div>
  );
}
