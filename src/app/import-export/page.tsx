'use client';

import { useState } from 'react';
import { useLang } from '@/lib/LangContext';
import { t, getDir } from '@/lib/i18n';
import { exportAllData, importAllData } from '@/lib/db';

export default function ImportExportPage() {
  const { lang } = useLang();
  const dir = getDir(lang);
  const [importing, setImporting] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  async function handleExport() {
    try {
      const json = await exportAllData();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `installment-manager-backup-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setMessage({ type: 'success', text: 'Data exported successfully!' });
    } catch (err) {
      setMessage({ type: 'error', text: 'Failed to export data.' });
    }
  }

  async function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!confirm(t('importConfirm', lang))) {
      e.target.value = '';
      return;
    }
    setImporting(true);
    try {
      const text = await file.text();
      await importAllData(text);
      setMessage({ type: 'success', text: 'Data imported successfully! Reloading page...' });
      setTimeout(() => window.location.reload(), 1500);
    } catch (err) {
      setMessage({ type: 'error', text: 'Failed to import data. Check file format.' });
      setImporting(false);
    }
    e.target.value = '';
  }

  return (
    <div dir={dir}>
      <h1 className="text-2xl font-bold mb-6">{t('importExport', lang)}</h1>

      {message && (
        <div className={`mb-4 p-4 rounded-lg text-sm font-medium ${message.type === 'success' ? 'bg-green-100 text-green-700 border border-green-200' : 'bg-red-100 text-red-700 border border-red-200'}`}>
          {message.text}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Export Card */}
        <div className="bg-white rounded-xl shadow p-8 text-center">
          <div className="text-5xl mb-4">📤</div>
          <h2 className="text-xl font-semibold mb-2">{t('exportData', lang)}</h2>
          <p className="text-sm text-gray-500 mb-6">
            Download all your data as a JSON file. You can use this file to transfer data to another system.
          </p>
          <button
            onClick={handleExport}
            className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors font-medium"
          >
            {t('downloadJson', lang)}
          </button>
        </div>

        {/* Import Card */}
        <div className="bg-white rounded-xl shadow p-8 text-center">
          <div className="text-5xl mb-4">📥</div>
          <h2 className="text-xl font-semibold mb-2">{t('importData', lang)}</h2>
          <p className="text-sm text-gray-500 mb-6">
            Import data from a previously exported JSON file. This will replace all existing data.
          </p>
          <label className={`inline-block bg-green-600 text-white px-6 py-3 rounded-lg hover:bg-green-700 transition-colors font-medium cursor-pointer ${importing ? 'opacity-50 pointer-events-none' : ''}`}>
            {importing ? t('loading', lang) : t('chooseFile', lang)}
            <input type="file" accept=".json" onChange={handleImport} className="hidden" disabled={importing} />
          </label>
        </div>
      </div>

      <div className="mt-8 bg-yellow-50 border border-yellow-200 rounded-xl p-4 text-sm text-yellow-800">
        <strong>⚠️ {t('warning', lang)}:</strong> Importing data will completely replace all existing data in the application. Make sure to export your current data before importing.
      </div>
    </div>
  );
}
