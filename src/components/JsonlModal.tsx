import React, { useState } from 'react';
import { Upload, X, Download } from 'lucide-react';
import { parseJSONL, serializeJSONL } from '../engine/adapters';
import type { TelemetryRecord } from '../engine/types';
import type { Lang } from '../i18n/labels';

interface JsonlModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentRecords: TelemetryRecord[];
  onLoadRecords: (records: TelemetryRecord[], name: string) => void;
  lang: Lang;
}

export const JsonlModal: React.FC<JsonlModalProps> = ({
  isOpen,
  onClose,
  currentRecords,
  onLoadRecords,
  lang,
}) => {
  const [rawText, setRawText] = useState('');
  const [sessionName, setSessionName] = useState('custom_build_v1');
  const [saveToDisk, setSaveToDisk] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSessionName(file.name.replace(/\.jsonl$/i, ''));
    const reader = new FileReader();
    reader.onload = () => {
      setRawText(String(reader.result ?? ''));
      setErrorMsg(null);
    };
    reader.readAsText(file);
  };

  const handleLoadActiveIntoEditor = () => {
    setRawText(serializeJSONL(currentRecords));
    setSessionName('active_session_v1');
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawText.trim()) {
      setErrorMsg(
        lang === 'ar'
          ? 'يرجى لصق بيانات JSONL أو رفع ملف قبل التشغيل.'
          : 'Please paste JSONL telemetry records or upload a .jsonl file first.'
      );
      return;
    }
    const parsed = parseJSONL(rawText);
    if (parsed.records.length === 0) {
      setErrorMsg(parsed.errors[0] ?? 'No valid FunSim sample/event records found.');
      return;
    }

    const cleanId = (sessionName.trim() || 'custom_build_v1')
      .replace(/\.jsonl$/i, '')
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .slice(0, 64);

    if (saveToDisk) {
      setSaving(true);
      try {
        const res = await fetch('/api/sessions/ingest', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: cleanId, records: parsed.records }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          setErrorMsg(data.error ?? 'Failed to save session to disk.');
          setSaving(false);
          return;
        }
      } catch {
        // Fallback to local load if offline
      } finally {
        setSaving(false);
      }
    }

    onLoadRecords(parsed.records, cleanId);
    onClose();
  };

  const handleDownloadCurrent = () => {
    const blob = new Blob([serializeJSONL(currentRecords)], { type: 'application/x-ndjson' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'funsim_telemetry.jsonl';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="jsonl-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-lg w-full max-w-2xl overflow-hidden shadow-lg">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
          <h2 id="jsonl-modal-title" className="text-base font-semibold text-slate-900">
            {lang === 'ar' ? 'استيراد وتصدير بيانات JSONL' : 'Load or Ingest Telemetry JSONL'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close JSONL loader"
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-300 rounded-md hover:bg-slate-100 cursor-pointer whitespace-nowrap">
                <Upload className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'رفع ملف .jsonl' : 'Upload .jsonl File'}</span>
                <input
                  type="file"
                  accept=".jsonl,.ndjson,.json,.txt"
                  onChange={handleFileUpload}
                  className="sr-only"
                />
              </label>
              <button
                type="button"
                onClick={handleLoadActiveIntoEditor}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-md bg-white whitespace-nowrap"
              >
                {lang === 'ar' ? 'نسخ الجلسة الحالية للمحرر' : 'Inspect Current JSONL'}
              </button>
            </div>
            <button
              type="button"
              onClick={handleDownloadCurrent}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'تنزيل الجلسة الحالية' : 'Download Current .jsonl'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <div>
              <label htmlFor="session-name-input" className="block text-xs font-medium text-slate-600 mb-1">
                {lang === 'ar' ? 'معرّف الإصدار (Build ID)' : 'Build / Session ID'}
              </label>
              <input
                id="session-name-input"
                type="text"
                value={sessionName}
                onChange={(e) => setSessionName(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <label className="inline-flex items-center gap-2 py-2 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={saveToDisk}
                onChange={(e) => setSaveToDisk(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              <span>
                {lang === 'ar'
                  ? 'حفظ في sessions/<id>.jsonl على القرص'
                  : 'Persist to sessions/<id>.jsonl on disk'}
              </span>
            </label>
          </div>

          <div>
            <label htmlFor="jsonl-textarea" className="block text-xs font-medium text-slate-600 mb-1">
              {lang === 'ar'
                ? 'سجلات Universal JSONL Contract (سطر لكل عينة أو حدث)'
                : 'Universal JSONL Contract (one sample or event JSON object per line)'}
            </label>
            <textarea
              id="jsonl-textarea"
              rows={9}
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                setErrorMsg(null);
              }}
              placeholder='{"kind":"sample","t":0.0,"zone":"zone_0","tempo":0.4,"threat":0.2,"input_rate":0.5}\n{"kind":"event","t":1.0,"zone":"zone_0","type":"challenge_win","mechanic":"gap_jump","intensity":0.8,"outcome":0.9,"difficulty":0.7,"agency_coherence":0.95}'
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          {errorMsg && (
            <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded px-3 py-2" role="alert">
              ✖ {errorMsg}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-md"
            >
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-md transition-colors"
            >
              {saving
                ? lang === 'ar'
                  ? 'جارٍ الحفظ...'
                  : 'Saving...'
                : lang === 'ar'
                  ? 'تحليل البيانات الآن'
                  : 'Analyze Telemetry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
