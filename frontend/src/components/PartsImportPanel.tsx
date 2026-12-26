import { useState } from 'react';
import { CheckCircle2, Download, FileUp, X } from 'lucide-react';
import { api, downloadFile } from '../lib/api';
import { t } from '../lib/i18n';
import { Lang } from '../types';

interface ImportRow {
  row: number;
  sku: string;
  name_en: string;
  name_ar: string;
  status: 'new' | 'exists' | 'error';
  errors: string[];
}

interface ImportReport {
  rows: ImportRow[];
  counts: { new: number; exists: number; error: number };
  unknown_columns: string[];
  imported: number;
}

interface Props {
  lang: Lang;
  onClose: () => void;
  /** Called after parts were added, to reload the list */
  onImported: () => void;
}

/** Excel can save a CSV as UTF-8 or in the Windows Arabic code page; read both. */
export async function readCsvFile(file: File): Promise<{ text: string; legacy: boolean }> {
  const buf = await file.arrayBuffer();
  try {
    return { text: new TextDecoder('utf-8', { fatal: true }).decode(buf), legacy: false };
  } catch {
    return { text: new TextDecoder('windows-1256').decode(buf), legacy: true };
  }
}

export function PartsImportPanel({ lang, onClose, onImported }: Props) {
  const [fileName, setFileName] = useState('');
  const [csvText, setCsvText] = useState('');
  const [legacy, setLegacy] = useState(false);
  const [report, setReport] = useState<ImportReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState('');

  async function check(text: string) {
    setBusy(true);
    setErr('');
    setDone('');
    setReport(null);
    try {
      const rep = await api<ImportReport>(`/api/setup/import-parts?commit=false&lang=${lang}`, {
        method: 'POST',
        body: JSON.stringify({ csv_text: text }),
      });
      setReport(rep);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function pickFile(file: File | undefined) {
    if (!file) return;
    setFileName(file.name);
    const { text, legacy: isLegacy } = await readCsvFile(file);
    setCsvText(text);
    setLegacy(isLegacy);
    await check(text);
  }

  async function doImport() {
    if (!report || report.counts.error > 0 || report.counts.new === 0) return;
    setBusy(true);
    setErr('');
    try {
      const rep = await api<ImportReport>(`/api/setup/import-parts?commit=true&lang=${lang}`, {
        method: 'POST',
        body: JSON.stringify({ csv_text: csvText }),
      });
      setReport(null);
      setCsvText('');
      setFileName('');
      setDone(t(lang, `${rep.imported} new parts added.`, `تمت إضافة ${rep.imported} قطعة جديدة.`));
      onImported();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  // Rows with errors first, then parts that already exist, then new parts
  const order = { error: 0, exists: 1, new: 2 } as const;
  const rows = report ? [...report.rows].sort((a, b) => order[a.status] - order[b.status] || a.row - b.row) : [];
  const shownRows = rows.slice(0, 300);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div
        data-parts-import
        className="bg-white rounded-2xl shadow-2xl ring-1 ring-slate-200 w-full max-w-3xl max-h-[90vh] overflow-y-auto my-auto p-6 space-y-4 text-xs"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-sm text-slate-900">{t(lang, 'Import parts from Excel (CSV)', 'استيراد القطع من Excel (CSV)')}</h3>
          <button type="button" onClick={onClose} aria-label={t(lang, 'Close', 'إغلاق')}>
            <X className="w-5 h-5" />
          </button>
        </div>

        <ol className="list-decimal ps-5 space-y-1 text-slate-600">
          <li>{t(lang, 'Download the template and fill in one part per row in Excel.', 'حمّل النموذج واكتب قطعة واحدة في كل صف في Excel.')}</li>
          <li>
            {t(
              lang,
              'Save it as "CSV UTF-8 (Comma delimited)". Makes and models must already be in the car list.',
              'احفظه بصيغة "CSV UTF-8 (مفصول بفواصل)". الشركات والموديلات يجب أن تكون موجودة في قائمة السيارات.'
            )}
          </li>
          <li>
            {t(
              lang,
              'Choose the file. The system checks every row first and adds nothing until you click Add.',
              'اختر الملف. النظام يفحص كل صف أولاً ولا يضيف شيئاً حتى تضغط إضافة.'
            )}
          </li>
        </ol>
        <p className="text-slate-500">
          {t(
            lang,
            'Only new parts are added. A row whose SKU already exists is skipped; existing parts are never changed. Opening stock is entered afterwards under Inventory > Stock Count > Count from Excel (CSV).',
            'تتم إضافة القطع الجديدة فقط. الصف الذي يوجد رمزه مسبقاً يتم تجاهله، ولا تتغير القطع الموجودة. المخزون الافتتاحي يُدخل بعد ذلك من المخزون > جرد المخزون > الجرد من ملف Excel (CSV).'
          )}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => downloadFile(`/api/setup/parts-template.csv?lang=${lang}`).catch((e: Error) => setErr(e.message))}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 font-semibold hover:bg-slate-50"
          >
            <Download className="w-4 h-4 text-emerald-600" />
            {t(lang, 'Download template', 'تحميل النموذج')}
          </button>
          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 text-white font-bold cursor-pointer hover:brightness-105">
            <FileUp className="w-4 h-4" />
            {t(lang, 'Choose CSV file', 'اختيار ملف CSV')}
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              data-import-file
              onChange={(e) => {
                pickFile(e.target.files?.[0]).catch((er: Error) => setErr(er.message));
                e.target.value = '';
              }}
            />
          </label>
          {fileName && <span className="text-slate-500 truncate max-w-[16rem]">{fileName}</span>}
          {busy && <span className="text-slate-500">{t(lang, 'Working...', 'جارٍ العمل...')}</span>}
        </div>

        {legacy && (
          <div className="rounded-xl bg-amber-50 text-amber-800 p-3">
            {t(
              lang,
              'This file is not saved as UTF-8. It was read as Arabic Windows text. If Arabic names look wrong below, save it again as "CSV UTF-8".',
              'هذا الملف غير محفوظ بصيغة UTF-8، وتمت قراءته كنص عربي من ويندوز. إذا ظهرت الأسماء العربية بشكل خاطئ، احفظه مرة أخرى بصيغة "CSV UTF-8".'
            )}
          </div>
        )}
        {err && <div className="rounded-xl bg-red-50 text-red-700 p-3">{err}</div>}
        {done && (
          <div className="rounded-xl bg-emerald-50 text-emerald-800 p-3 inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            {done}
          </div>
        )}

        {report && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2 font-bold" data-import-counts>
              <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700">
                {t(lang, `${report.counts.new} new`, `${report.counts.new} جديدة`)}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600">
                {t(lang, `${report.counts.exists} already exist (skipped)`, `${report.counts.exists} موجودة مسبقاً (تجاهل)`)}
              </span>
              <span className={`px-2.5 py-1 rounded-lg ${report.counts.error ? 'bg-red-50 text-red-700' : 'bg-slate-100 text-slate-600'}`}>
                {t(lang, `${report.counts.error} with errors`, `${report.counts.error} فيها أخطاء`)}
              </span>
            </div>
            {report.unknown_columns.length > 0 && (
              <p className="text-amber-700">
                {t(lang, 'Columns not used: ', 'أعمدة غير مستخدمة: ')}
                {report.unknown_columns.join(', ')}
              </p>
            )}
            <div className="max-h-72 overflow-y-auto rounded-xl ring-1 ring-slate-200">
              <table className="w-full text-start">
                <thead className="bg-slate-50 text-slate-500 sticky top-0">
                  <tr>
                    <th className="p-2 text-start">{t(lang, 'Row', 'الصف')}</th>
                    <th className="p-2 text-start">SKU</th>
                    <th className="p-2 text-start">{t(lang, 'Name', 'الاسم')}</th>
                    <th className="p-2 text-start">{t(lang, 'Result', 'النتيجة')}</th>
                  </tr>
                </thead>
                <tbody>
                  {shownRows.map((r) => (
                    <tr key={r.row} className="border-t border-slate-100 align-top">
                      <td className="p-2 tabular-nums text-slate-500">{r.row}</td>
                      <td className="p-2 font-mono">{r.sku}</td>
                      <td className="p-2">{lang === 'ar' ? r.name_ar : r.name_en}</td>
                      <td className="p-2">
                        {r.status === 'new' && <span className="text-emerald-700 font-semibold">{t(lang, 'New', 'جديدة')}</span>}
                        {r.status === 'exists' && <span className="text-slate-500">{t(lang, 'Already exists, skipped', 'موجودة مسبقاً، تجاهل')}</span>}
                        {r.status === 'error' && <span className="text-red-700">{r.errors.join(' · ')}</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {rows.length > shownRows.length && (
              <p className="text-slate-500">
                {t(lang, `Showing the first ${shownRows.length} of ${rows.length} rows.`, `عرض أول ${shownRows.length} من ${rows.length} صف.`)}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-import-commit
                disabled={busy || report.counts.error > 0 || report.counts.new === 0}
                onClick={() => doImport()}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold disabled:opacity-40"
              >
                {t(lang, `Add ${report.counts.new} new parts`, `إضافة ${report.counts.new} قطعة جديدة`)}
              </button>
              {report.counts.error > 0 && (
                <span className="text-red-700">
                  {t(lang, 'Fix the rows with errors in Excel, then choose the file again.', 'صحح الصفوف التي فيها أخطاء في Excel، ثم اختر الملف مرة أخرى.')}
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
