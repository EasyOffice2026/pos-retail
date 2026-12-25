import { useMemo, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { api } from '../lib/api';
import { t } from '../lib/i18n';
import { CatalogItem, DiagramView, Lang, PartSubsystem, TaxonomyData } from '../types';

interface Props {
  lang: Lang;
  taxonomy: TaxonomyData;
  items: CatalogItem[];
  onClose: () => void;
  /** Called after parts were moved, to reload the list */
  onMoved: () => void;
}

// Same names as the tabs of the Car Structure explorer
const VIEW_ORDER: Array<[DiagramView, string, string]> = [
  ['front', 'Front', 'الأمام'],
  ['left', 'Left Side', 'الجانب الأيسر'],
  ['right', 'Right Side', 'الجانب الأيمن'],
  ['rear', 'Rear', 'الخلف'],
  ['interior', 'Interior & Cabin', 'المقصورة والداخلية'],
  ['engine', 'Engine Bay', 'حجرة المحرك'],
  ['chassis', 'Underbody', 'أسفل السيارة'],
  ['exterior', 'Body – General (old wide areas)', 'البودي – عام (الأجزاء القديمة الواسعة)'],
];

const NONE = 'none';

export function MovePartsZonePanel({ lang, taxonomy, items, onClose, onMoved }: Props) {
  const parts = useMemo(() => items.filter((i) => i.item_type === 'part'), [items]);
  const countByZone = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of parts) {
      const k = p.part_subsystem_id == null ? NONE : String(p.part_subsystem_id);
      m.set(k, (m.get(k) ?? 0) + 1);
    }
    return m;
  }, [parts]);

  // Start on the old wide areas when parts are still linked to them, as that is the usual clean-up
  const firstOld = taxonomy.part_subsystems.find((s) => s.diagram_view === 'exterior' && countByZone.get(String(s.id)));
  const [from, setFrom] = useState<string>(firstOld ? String(firstOld.id) : NONE);
  const [to, setTo] = useState<string>('');
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState('');

  const zoneName = (s: PartSubsystem) => (lang === 'ar' ? s.name_ar : s.name_en);
  const grouped = VIEW_ORDER.map(([view, en, ar]) => ({
    view,
    label: t(lang, en, ar),
    zones: taxonomy.part_subsystems.filter((s) => s.diagram_view === view),
  })).filter((g) => g.zones.length > 0);

  const q = search.trim().toLowerCase();
  const inFrom = parts.filter((p) => (from === NONE ? p.part_subsystem_id == null : String(p.part_subsystem_id) === from));
  const listed = inFrom.filter(
    (p) => !q || [p.sku, p.name_en, p.name_ar, p.oem_number, p.brand].some((v) => (v ?? '').toLowerCase().includes(q))
  );
  const allListedPicked = listed.length > 0 && listed.every((p) => picked.has(p.id));

  function changeFrom(v: string) {
    setFrom(v);
    setPicked(new Set());
    setDone('');
    setErr('');
  }

  function toggle(id: number) {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setPicked((prev) => {
      const next = new Set(prev);
      if (allListedPicked) listed.forEach((p) => next.delete(p.id));
      else listed.forEach((p) => next.add(p.id));
      return next;
    });
  }

  async function move() {
    if (!picked.size || !to || to === from) return;
    setBusy(true);
    setErr('');
    setDone('');
    try {
      const res = await api<{ moved: number }>(`/api/setup/move-parts-zone?lang=${lang}`, {
        method: 'POST',
        body: JSON.stringify({ item_ids: [...picked], part_subsystem_id: to === NONE ? null : Number(to) }),
      });
      const target = to === NONE ? t(lang, 'No car area', 'بدون جزء') : zoneName(taxonomy.part_subsystems.find((s) => String(s.id) === to)!);
      setDone(t(lang, `${res.moved} parts moved to ${target}.`, `تم نقل ${res.moved} قطعة إلى ${target}.`));
      setPicked(new Set());
      onMoved();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function zoneOptions(withCounts: boolean) {
    return grouped.map((g) => (
      <optgroup key={g.view} label={g.label}>
        {g.zones.map((s) => (
          <option key={s.id} value={String(s.id)}>
            {zoneName(s)}
            {withCounts ? ` (${countByZone.get(String(s.id)) ?? 0})` : ''}
          </option>
        ))}
      </optgroup>
    ));
  }

  const selectCls = 'w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs';

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div
        data-move-zone
        className="bg-white rounded-2xl shadow-2xl ring-1 ring-slate-200 w-full max-w-3xl max-h-[90vh] overflow-y-auto my-auto p-6 space-y-4 text-xs"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-sm text-slate-900">{t(lang, 'Move parts to a car area', 'نقل القطع إلى جزء من السيارة')}</h3>
          <button type="button" onClick={onClose} aria-label={t(lang, 'Close', 'إغلاق')}>
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="text-slate-500">
          {t(
            lang,
            'Pick the area the parts are in now, tick the parts, pick the new area, then click Move. Use it to move parts off the old wide areas, or to link parts after an import.',
            'اختر الجزء الحالي للقطع، حدد القطع، اختر الجزء الجديد، ثم اضغط نقل. استخدمه لنقل القطع من الأجزاء القديمة الواسعة، أو لربط القطع بعد الاستيراد.'
          )}
        </p>

        <div className="grid sm:grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="font-semibold text-slate-600">{t(lang, '1. Parts now in', '1. القطع الموجودة في')}</span>
            <select data-move-from className={selectCls} value={from} onChange={(e) => changeFrom(e.target.value)}>
              <option value={NONE}>
                {t(lang, 'No car area', 'بدون جزء')} ({countByZone.get(NONE) ?? 0})
              </option>
              {zoneOptions(true)}
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-slate-600">{t(lang, '3. Move them to', '3. انقلها إلى')}</span>
            <select data-move-to className={selectCls} value={to} onChange={(e) => setTo(e.target.value)}>
              <option value="">{t(lang, 'Choose the new area...', 'اختر الجزء الجديد...')}</option>
              {zoneOptions(false)}
              <option value={NONE}>{t(lang, 'No car area (take off)', 'بدون جزء (إزالة الربط)')}</option>
            </select>
          </label>
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-slate-600">
              {t(lang, `2. Tick the parts (${picked.size} of ${inFrom.length})`, `2. حدد القطع (${picked.size} من ${inFrom.length})`)}
            </span>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t(lang, 'Search SKU, name, OEM...', 'بحث بالرمز، الاسم، رقم الوكالة...')}
              className="px-3 py-1.5 rounded-xl border border-slate-200 w-56"
            />
          </div>
          <div className="max-h-72 overflow-y-auto rounded-xl ring-1 ring-slate-200">
            <table className="w-full">
              <thead className="bg-slate-50 text-slate-500 sticky top-0">
                <tr>
                  <th className="p-2 w-8">
                    <input type="checkbox" data-move-all checked={allListedPicked} onChange={toggleAll} aria-label={t(lang, 'Tick all', 'تحديد الكل')} />
                  </th>
                  <th className="p-2 text-start">SKU</th>
                  <th className="p-2 text-start">{t(lang, 'Name', 'الاسم')}</th>
                  <th className="p-2 text-start">{t(lang, 'Brand', 'الماركة')}</th>
                </tr>
              </thead>
              <tbody>
                {listed.map((p) => (
                  <tr key={p.id} className="border-t border-slate-100 cursor-pointer hover:bg-slate-50" onClick={() => toggle(p.id)}>
                    <td className="p-2 text-center">
                      <input type="checkbox" checked={picked.has(p.id)} onChange={() => toggle(p.id)} onClick={(e) => e.stopPropagation()} />
                    </td>
                    <td className="p-2 font-mono">{p.sku}</td>
                    <td className="p-2">{lang === 'ar' ? p.name_ar : p.name_en}</td>
                    <td className="p-2 text-slate-500">{p.brand}</td>
                  </tr>
                ))}
                {listed.length === 0 && (
                  <tr>
                    <td colSpan={4} className="p-4 text-center text-slate-400">
                      {t(lang, 'No parts here.', 'لا توجد قطع هنا.')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {err && <div className="rounded-xl bg-red-50 text-red-700 p-3">{err}</div>}
        {done && (
          <div className="rounded-xl bg-emerald-50 text-emerald-800 p-3 inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            {done}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            data-move-commit
            disabled={busy || picked.size === 0 || !to || to === from}
            onClick={() => move()}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold disabled:opacity-40"
          >
            {t(lang, `Move ${picked.size} parts`, `نقل ${picked.size} قطعة`)}
          </button>
        </div>
      </div>
    </div>
  );
}
