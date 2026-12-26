import { useState } from 'react';
import { CheckCircle2, Download, FileUp } from 'lucide-react';
import { api, downloadFile } from '../lib/api';
import { t } from '../lib/i18n';
import { Branch, Lang } from '../types';
import { readCsvFile } from './PartsImportPanel';

interface StockRow {
  row: number;
  sku: string;
  name_en: string;
  name_ar: string;
  status: 'change' | 'same' | 'skip' | 'error';
  errors: string[];
  system_qty: number | null;
  counted_qty: number | null;
}

interface StockReport {
  rows: StockRow[];
  counts: { change: number; same: number; skip: number; error: number };
  unknown_columns: string[];
  count_no: string | null;
  adjusted: number;
}

interface Props {
  lang: Lang;
  branchId: number | null;
  branches: Branch[];
  /** Called after the count was posted, to reload the stock */
  onPosted: () => void;
}

/** Opening stock (or any stock count) from Excel: download the count sheet, fill in what you counted, post it. */
export function StockImportPanel({ lang, branchId, branches, onPosted }: Props) {
  const [fileName, setFileName] = useState('');
  const [csvText, setCsvText] = useState('');
  const [legacy, setLegacy] = useState(false);
  const [report, setReport] = useState<StockReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState('');

  const branch = branches.find((b) => b.id === branchId);
  const branchName = branch ? (lang === 'ar' ? branch.name_ar : branch.name_en) : '';

  async function send(text: string, commit: boolean) {
    return api<StockReport>(`/api/setup/import-stock?commit=${commit}&lang=${lang}`, {
      method: 'POST',
      body: JSON.stringify({ csv_text: text, branch_id: branchId, notes: fileName ? `Imported from ${fileName}` : '' }),
    });
  }

  async function pickFile(file: File | undefined) {
    if (!file || !branchId) return;
    setFileName(file.name);
    setErr('');
    setDone('');
    setReport(null);
    const { text, legacy: isLegacy } = await readCsvFile(file);
    setCsvText(text);
    setLegacy(isLegacy);
    setBusy(true);
    try {
      setReport(await send(text, false));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function post() {
    if (!report || report.counts.error > 0 || report.counts.change + report.counts.same === 0) return;
    setBusy(true);
    setErr('');
    try {
      const rep = await send(csvText, true);
      setReport(null);
      setCsvText('');
      setFileName('');
      setDone(
        t(
          lang,
          `Stock count ${rep.count_no} saved. Parts with a new quantity: ${rep.adjusted}.`,
          `تم حفظ الجرد ${rep.count_no}. عدد القطع التي تغيرت كميتها: ${rep.adjusted}.`
        )
      );
      onPosted();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  // Errors first, then changes, then parts already right, then rows left empty
  const order = { error: 0, change: 1, same: 2, skip: 3 } as const;
  const rows = report ? [...report.rows].sort((a, b) => order[a.status] - order[b.status] || a.row - b.row) : [];
  const shownRows = rows.slice(0, 300);
  const toPost = report ? report.counts.change + report.counts.same : 0;

  return (
    <div data-stock-import className="rounded-xl border border-blue-100 bg-blue-50/40 p-4 space-y-3">
      <div className="font-bold text-slate-900">{t(lang, 'Count from Excel (CSV)', 'الجرد من ملف Excel (CSV)')}</div>
      <ol className="list-decimal ps-5 space-y-1 text-slate-600">
        <li>
          {t(
            lang,
            'Download the count sheet: every part, sorted by shelf, with the quantity in the system now.',
            'حمّل ورقة الجرد: كل القطع مرتبة حسب الرف، مع الكمية الموجودة في النظام الآن.'
          )}
        </li>
        <li>
          {t(
            lang,
            'Write what you counted in the "Counted quantity" column. Leave a cell empty for a part you did not count.',
            'اكتب ما عددته في عمود "الكمية المعدودة". اترك الخانة فارغة للقطعة التي لم تعدّها.'
          )}
        </li>
        <li>
          {t(
            lang,
            'Choose the file. The system checks every row first and changes nothing until you click Post.',
            'اختر الملف. النظام يفحص كل صف أولاً ولا يغيّر شيئاً حتى تضغط ترحيل.'
          )}
        </li>
      </ol>
      <p className="text-slate-500">
        {t(
          lang,
          'Each counted part gets exactly that quantity in this branch, saved as a normal stock count. Posting the same file twice does not add stock twice.',
          'كل قطعة معدودة تأخذ هذه الكمية بالضبط في هذا الفرع، وتُحفظ كجرد عادي. ترحيل نفس الملف مرتين لا يضاعف المخزون.'
        )}
      </p>

      {!branchId ? (
        <div className="text-amber-700">{t(lang, 'Select a branch first (top of the screen).', 'اختر فرعاً أولاً (أعلى الشاشة).')}</div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-slate-700">{branchName}</span>
          <button
            type="button"
            data-stock-sheet
            onClick={() => downloadFile(`/api/setup/stock-sheet.csv?branch_id=${branchId}&lang=${lang}`).catch((e: Error) => setErr(e.message))}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 font-semibold hover:bg-slate-50"
          >
            <Download className="w-4 h-4 text-emerald-600" />
            {t(lang, 'Download count sheet', 'تحميل ورقة الجرد')}
          </button>
          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 text-white font-bold cursor-pointer hover:brightness-105">
            <FileUp className="w-4 h-4" />
            {t(lang, 'Choose CSV file', 'اختيار ملف CSV')}
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              data-stock-file
              onChange={(e) => {
                pickFile(e.target.files?.[0]).catch((er: Error) => setErr(er.message));
                e.target.value = '';
              }}
            />
          </label>
          {fileName && <span className="text-slate-500 truncate max-w-[16rem]">{fileName}</span>}
          {busy && <span className="text-slate-500">{t(lang, 'Working...', 'جارٍ العمل...')}</span>}
        </div>
      )}

      {legacy && (
        <div className="rounded-xl bg-amber-50 text-amber-800 p-3">
          {t(
            lang,
            'This file is not saved as UTF-8. It was read as Arabic Windows text. If Arabic text looks wrong below, save it again as "CSV UTF-8".',
            'هذا الملف غير محفوظ بصيغة UTF-8، وتمت قراءته كنص عربي من ويندوز. إذا ظهر النص العربي بشكل خاطئ، احفظه مرة أخرى بصيغة "CSV UTF-8".'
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
          <div className="flex flex-wrap gap-2 font-bold" data-stock-counts>
            <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700">
              {t(lang, `${report.counts.change} to change`, `${report.counts.change} ستتغير`)}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600">
              {t(lang, `${report.counts.same} already right`, `${report.counts.same} صحيحة`)}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600">
              {t(lang, `${report.counts.skip} left empty (not changed)`, `${report.counts.skip} فارغة (لن تتغير)`)}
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
          <div className="max-h-72 overflow-y-auto rounded-xl ring-1 ring-slate-200 bg-white">
            <table className="w-full text-start">
              <thead className="bg-slate-50 text-slate-500 sticky top-0">
                <tr>
                  <th className="p-2 text-start">{t(lang, 'Row', 'الصف')}</th>
                  <th className="p-2 text-start">SKU</th>
                  <th className="p-2 text-start">{t(lang, 'Name', 'الاسم')}</th>
                  <th className="p-2 text-end">{t(lang, 'System', 'النظام')}</th>
                  <th className="p-2 text-end">{t(lang, 'Counted', 'المعدود')}</th>
                  <th className="p-2 text-start">{t(lang, 'Result', 'النتيجة')}</th>
                </tr>
              </thead>
              <tbody>
                {shownRows.map((r) => (
                  <tr key={r.row} className="border-t border-slate-100 align-top">
                    <td className="p-2 tabular-nums text-slate-500">{r.row}</td>
                    <td className="p-2 font-mono">{r.sku}</td>
                    <td className="p-2">{lang === 'ar' ? r.name_ar : r.name_en}</td>
                    <td className="p-2 text-end tabular-nums">{r.system_qty ?? ''}</td>
                    <td className="p-2 text-end tabular-nums font-semibold">{r.counted_qty ?? ''}</td>
                    <td className="p-2">
                      {r.status === 'change' && (
                        <span className="text-blue-700 font-semibold">
                          {t(lang, 'Will change', 'ستتغير')}{' '}
                          <span dir="ltr" className="tabular-nums">
                            ({(r.counted_qty ?? 0) - (r.system_qty ?? 0) > 0 ? '+' : ''}
                            {Math.round(((r.counted_qty ?? 0) - (r.system_qty ?? 0)) * 1000) / 1000})
                          </span>
                        </span>
                      )}
                      {r.status === 'same' && <span className="text-slate-500">{t(lang, 'Already right', 'صحيحة')}</span>}
                      {r.status === 'skip' && <span className="text-slate-400">{t(lang, 'Empty, not changed', 'فارغة، لن تتغير')}</span>}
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
              data-stock-commit
              disabled={busy || report.counts.error > 0 || toPost === 0}
              onClick={() => post()}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold disabled:opacity-40"
            >
              {t(lang, `Post count (changes: ${report.counts.change})`, `ترحيل الجرد (التغييرات: ${report.counts.change})`)}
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
  );
}
