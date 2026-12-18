import { useState } from 'react';
import { api } from '../lib/api';
import { t } from '../lib/i18n';
import { BodyType, Lang, TaxonomyData } from '../types';
import { BODY_TYPES } from './carExplorer/bodyType';

interface Props {
  lang: Lang;
  taxonomy: TaxonomyData;
  makeId: number | '';
  onSaved: () => Promise<void> | void;
}

/** Body type of the existing models of one make (it picks the Car Structure drawings). Saves on change. */
export function ModelBodyTypeList({ lang, taxonomy, makeId, onSaved }: Props) {
  const [savingId, setSavingId] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const models = taxonomy.models.filter((md) => md.make_id === makeId);

  async function save(modelId: number, name: string, value: BodyType | '') {
    setSavingId(modelId);
    setMsg(null);
    try {
      await api(`/api/catalog/taxonomy/models/${modelId}`, {
        method: 'PATCH',
        body: JSON.stringify({ body_type: value || null }),
      });
      await onSaved();
      setMsg({ ok: true, text: t(lang, `Saved: ${name}`, `تم الحفظ: ${name}`) });
    } catch (ex) {
      setMsg({ ok: false, text: ex instanceof Error ? ex.message : t(lang, 'Save failed', 'فشل الحفظ') });
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="pt-3 border-t space-y-2" data-model-body-types>
      <div className="font-semibold">
        {t(lang, 'Body type of existing models (this make)', 'نوع الهيكل للموديلات الموجودة (لهذه الشركة)')}
      </div>
      {msg && (
        <div className={`p-2 rounded-lg font-medium ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>
          {msg.text}
        </div>
      )}
      {models.length === 0 ? (
        <div className="text-slate-500">{t(lang, 'No models for this make yet.', 'لا توجد موديلات لهذه الشركة بعد.')}</div>
      ) : (
        <ul className="max-h-56 overflow-y-auto divide-y rounded-lg border">
          {models.map((md) => {
            const name = lang === 'ar' ? md.name_ar : md.name_en;
            return (
              <li key={md.id} className="flex items-center justify-between gap-2 px-3 py-1.5">
                <span className="truncate">{name}</span>
                <select
                  aria-label={t(lang, `Body type of ${name}`, `نوع هيكل ${name}`)}
                  value={md.body_type ?? ''}
                  disabled={savingId === md.id}
                  onChange={(e) => save(md.id, name, e.target.value as BodyType | '')}
                  className="px-2 py-1 rounded-lg border disabled:opacity-50"
                >
                  <option value="">{t(lang, 'Not set (sedan)', 'غير محدد (سيدان)')}</option>
                  {BODY_TYPES.map((b) => (
                    <option key={b.key} value={b.key}>{lang === 'ar' ? b.ar : b.en}</option>
                  ))}
                </select>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
