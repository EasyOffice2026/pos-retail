import { useState } from 'react';
import { FileSpreadsheet } from 'lucide-react';
import { downloadFile } from '../lib/api';
import { t } from '../lib/i18n';
import { Lang } from '../types';
import { FitmentFilterState } from './FitmentFilterBar';

interface Props {
  lang: Lang;
  /** Called on click, so the file always uses the filters on screen at that moment */
  path: () => string;
  /** Optional JSON body (sent as POST), e.g. the ids of the rows on screen */
  body?: () => unknown;
  label?: string;
}

/** "Export to Excel (CSV)" button. The server builds the file (UTF-8 with BOM) and applies the cost rule. */
export function ExportCsvButton({ lang, path, body, label }: Props) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function run() {
    setBusy(true);
    setErr('');
    try {
      await downloadFile(path(), body?.());
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={run}
        disabled={busy}
        data-export-csv
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-bold hover:bg-emerald-100 disabled:opacity-60 transition"
      >
        <FileSpreadsheet className="w-4 h-4" />
        {busy ? t(lang, 'Preparing file...', 'جارٍ تجهيز الملف...') : label ?? t(lang, 'Export to Excel (CSV)', 'تصدير إلى Excel (CSV)')}
      </button>
      {err && <span className="text-[11px] font-semibold text-rose-700">{err}</span>}
    </span>
  );
}

/** Same query parameters as the screens send for the car / system filter bar. */
export function fitmentParams(qs: URLSearchParams, f: FitmentFilterState): URLSearchParams {
  if (f.originId) qs.set('origin_id', String(f.originId));
  if (f.partSystemId) qs.set('part_system_id', String(f.partSystemId));
  if (f.partSubsystemId) qs.set('part_subsystem_id', String(f.partSubsystemId));
  if (f.makeId) qs.set('make_id', String(f.makeId));
  if (f.modelId) qs.set('model_id', String(f.modelId));
  if (f.year) qs.set('year', String(f.year));
  if (f.partGrade) qs.set('part_grade', f.partGrade);
  qs.set('include_universal', String(f.includeUniversal));
  return qs;
}

/** Local date as YYYY-MM-DD (not UTC), for date inputs. */
export function localIsoDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
