import { useEffect, useState } from 'react';
import {
  BarChart3,
  Boxes,
  Building2,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Receipt,
  Settings,
  ShoppingCart,
  Truck,
  Users,
  Wrench,
  X,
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

function getInitialLang(): Lang {
  try {
    const saved = localStorage.getItem('pos_retail_lang');
    if (saved === 'ar' || saved === 'en') return saved;
  } catch {
    // ignore storage errors
  }
  return 'en';
}

export function App() {
  const [lang, setLang] = useState<Lang>(getInitialLang);
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [page, setPage] = useState('pos');
  const [branches, setBranches] = useState<Branch[]>([]);
  const [branchId, setBranchId] = useState<number | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (!sidebarOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSidebarOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sidebarOpen]);

  useEffect(() => {
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
    try {
      localStorage.setItem('pos_retail_lang', lang);
    } catch {
      // ignore storage errors
    }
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
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[#f4f6f9]">
        <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-blue-600/20 animate-pulse">
          <Wrench className="w-5 h-5" />
        </div>
        <div className="text-sm font-medium text-slate-500">{t(lang, 'Loading POS Retail...', 'جارٍ تحميل نقطة البيع...')}</div>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginPage
        lang={lang}
        onToggleLang={() => setLang((l) => (l === 'en' ? 'ar' : 'en'))}
        onSuccess={(u) => {
          // Every login starts on the POS screen, never on the page the previous user left open,
          // and with the slide-in menu closed (its backdrop would swallow the first click)
          setPage('pos');
          setSidebarOpen(false);
          setUser(u);
          loadBranches(u).catch(() => {});
        }}
      />
    );
  }

  // Cashiers never see cost or margin: no Dashboard, Reports or Purchasing for them (the API refuses too)
  const canSeeCosts = user.role !== 'cashier';
  // Sales and report files: admin and manager only (same rule as the API)
  const canExport = user.role === 'admin' || user.role === 'manager';
  const navGroups = [
    {
      title: t(lang, 'Operations', 'العمليات'),
      items: [
        { id: 'pos', label: tr('posTerminal', lang), icon: ShoppingCart },
        ...(canSeeCosts ? [{ id: 'dashboard', label: tr('dashboard', lang), icon: LayoutDashboard }] : []),
        { id: 'sales', label: tr('salesHistory', lang), icon: Receipt },
      ],
    },
    {
      title: t(lang, 'Stock & Garage', 'المخزون والورشة'),
      items: [
        { id: 'catalog', label: tr('catalog', lang), icon: Package },
        { id: 'inventory', label: tr('inventory', lang), icon: Boxes },
        ...(canSeeCosts ? [{ id: 'purchasing', label: tr('purchasing', lang), icon: Truck }] : []),
      ],
    },
    {
      title: t(lang, 'Management', 'الإدارة'),
      items: [
        { id: 'customers', label: tr('customers', lang), icon: Users },
        ...(canSeeCosts ? [{ id: 'reports', label: tr('reports', lang), icon: BarChart3 }] : []),
        ...(user.role === 'admin' || user.role === 'manager'
          ? [{ id: 'settings', label: tr('settings', lang), icon: Settings }]
          : []),
      ],
    },
  ];

  const allNavItems = navGroups.flatMap((g) => g.items);
  const activeNav = allNavItems.find((n) => n.id === page);
  const initials = user.full_name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const SidebarContent = (
    <div className="flex flex-col h-full bg-slate-950 text-slate-200 select-none">
      {/* Brand */}
      <div className="px-4 py-4 flex items-center justify-between border-b border-slate-800/80">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-blue-500/25">
            <Wrench className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-sm text-white leading-tight truncate">{tr('appName', lang)}</div>
            <div className="text-[10px] text-slate-400 truncate mt-0.5">{tr('appSub', lang)}</div>
          </div>
        </div>
        <button
          onClick={() => setSidebarOpen(false)}
          className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white transition"
          aria-label={t(lang, 'Close menu', 'إغلاق القائمة')}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation Groups */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {navGroups.map((group) => (
          <div key={group.title}>
            <div className="px-2.5 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              {group.title}
            </div>
            <div className="space-y-0.5">
              {group.items.map((n) => {
                const Icon = n.icon;
                const active = page === n.id;
                return (
                  <button
                    key={n.id}
                    onClick={() => {
                      setPage(n.id);
                      setSidebarOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                      active
                        ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-600/25'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-400'}`} />
                    <span className="truncate">{n.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* User Footer */}
      <div className="p-3 border-t border-slate-800/80">
        <div className="flex items-center gap-2.5 p-2 rounded-xl bg-slate-900/90 border border-slate-800">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-slate-700 to-slate-800 text-blue-300 font-bold text-xs flex items-center justify-center shrink-0">
            {initials || 'U'}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-white truncate">{user.full_name}</div>
            <div className="text-[10px] text-slate-400 truncate">{trRole(user.role, lang)}</div>
          </div>
          <button
            onClick={() => {
              setToken(null);
              setUser(null);
              setPage('pos');
              setSidebarOpen(false);
            }}
            title={tr('logout', lang)}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-red-500/20 hover:text-red-400 transition"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f4f6f9]">
      {/* Collapsible Sidebar Drawer (hidden by default for full-width workspace) */}
      {sidebarOpen && (
        <div className="no-print fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-64 max-w-[82vw] h-full z-10 shadow-2xl">{SidebarContent}</aside>
        </div>
      )}

      {/* Main Content Area (full width) */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print sticky top-0 z-20 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 lg:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen((v) => !v)}
              className="p-2 -ms-1 rounded-xl text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition"
              aria-label={t(lang, 'Open menu', 'فتح القائمة')}
              title={t(lang, 'Menu', 'القائمة')}
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              {activeNav && <activeNav.icon className="w-4 h-4 text-blue-600 shrink-0 hidden sm:block" />}
              <h2 className="font-bold text-sm sm:text-base text-slate-900 truncate">
                {activeNav?.label ?? tr('appName', lang)}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            {/* Branch Selector */}
            <div className="relative flex items-center">
              <Building2 className="w-3.5 h-3.5 text-slate-400 absolute start-2.5 pointer-events-none" />
              <select
                value={branchId ?? ''}
                onChange={(e) => setBranchId(e.target.value ? Number(e.target.value) : null)}
                className="ps-8 pe-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition"
              >
                {user.role === 'admin' && <option value="">{tr('allBranches', lang)}</option>}
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {lang === 'ar' ? b.name_ar : b.name_en}
                  </option>
                ))}
              </select>
            </div>

            {/* Language Switcher */}
            <button
              onClick={() => setLang((l) => (l === 'en' ? 'ar' : 'en'))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100 hover:border-slate-300 font-semibold transition"
            >
              <Globe className="w-3.5 h-3.5 text-blue-600" />
              <span>{lang === 'en' ? 'العربية' : 'EN'}</span>
            </button>

            {/* Quick POS Terminal Shortcut when on another page */}
            {page !== 'pos' && (
              <button
                onClick={() => setPage('pos')}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-semibold shadow-xs hover:shadow-md hover:brightness-105 transition"
              >
                <ShoppingCart className="w-3.5 h-3.5" />
                <span>{tr('posTerminal', lang)}</span>
              </button>
            )}
          </div>
        </header>

        <main className={`flex-1 p-3 sm:p-4 lg:p-5 w-full mx-auto ${page === 'pos' ? '' : 'max-w-[1640px]'}`}>
          {page === 'pos' && <PosTerminalPage lang={lang} branchId={branchId} />}
          {page === 'dashboard' && canSeeCosts && <DashboardPage lang={lang} branchId={branchId} onNavigate={setPage} />}
          {page === 'sales' && <SalesHistoryPage lang={lang} branchId={branchId} canExport={canExport} />}
          {page === 'catalog' && <CatalogPage lang={lang} branchId={branchId} canSeeCosts={canSeeCosts} />}
          {page === 'inventory' && <InventoryPage lang={lang} branchId={branchId} branches={branches} canSeeCosts={canSeeCosts} />}
          {page === 'purchasing' && canSeeCosts && <PurchasingPage lang={lang} branchId={branchId} />}
          {page === 'customers' && <CustomersPage lang={lang} branchId={branchId} />}
          {page === 'reports' && canSeeCosts && <ReportsPage lang={lang} branchId={branchId} canExport={canExport} />}
          {page === 'settings' && (user.role === 'admin' || user.role === 'manager') && (
            <SettingsPage lang={lang} currentUser={user} onBranchesChanged={() => loadBranches(user)} />
          )}
        </main>
      </div>
    </div>
  );
}
