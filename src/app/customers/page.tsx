'use client';

import { useState, useEffect } from 'react';
import { useLang } from '@/lib/LangContext';
import { t, getDir } from '@/lib/i18n';
import { getCustomers, addCustomer, updateCustomer, deleteCustomer } from '@/lib/db';
import type { Customer } from '@/lib/types';

export default function CustomersPage() {
  const { lang } = useLang();
  const dir = getDir(lang);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [form, setForm] = useState({ name: '', phone: '', address: '', guarantors: ['', ''] });

  useEffect(() => { getCustomers().then(setCustomers); }, []);

  function resetForm() {
    setForm({ name: '', phone: '', address: '', guarantors: ['', ''] });
    setEditing(null);
    setShowForm(false);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const data = { name: form.name, phone: form.phone, address: form.address, guarantors: form.guarantors.filter(g => g.trim()), createdAt: new Date().toISOString() };
    if (editing) {
      await updateCustomer({ ...editing, ...data });
    } else {
      await addCustomer(data);
    }
    resetForm();
    getCustomers().then(setCustomers);
  }

  async function handleDelete(id: number) {
    if (!confirm(t('areYouSure', lang) + ' ' + t('confirmDelete', lang))) return;
    await deleteCustomer(id);
    getCustomers().then(setCustomers);
  }

  function handleEdit(c: Customer) {
    const gs = c.guarantors.length >= 2 ? [...c.guarantors] : [...c.guarantors, ...Array(2 - c.guarantors.length).fill('')];
    setForm({ name: c.name, phone: c.phone, address: c.address, guarantors: gs });
    setEditing(c);
    setShowForm(true);
  }

  function updateGuarantor(idx: number, value: string) {
    const gs = [...form.guarantors];
    gs[idx] = value;
    setForm({ ...form, guarantors: gs });
  }

  function addGuarantorField() {
    setForm({ ...form, guarantors: [...form.guarantors, ''] });
  }

  function removeGuarantorField(idx: number) {
    if (form.guarantors.length <= 1) return;
    setForm({ ...form, guarantors: form.guarantors.filter((_, i) => i !== idx) });
  }

  return (
    <div dir={dir}>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">{t('customers', lang)}</h1>
        <button onClick={() => { resetForm(); setShowForm(true); }} className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium">
          + {t('addCustomer', lang)}
        </button>
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-md mx-4 max-h-[85vh] overflow-y-auto">
            <h2 className="text-lg font-semibold mb-4">{editing ? t('editCustomer', lang) : t('addCustomer', lang)}</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('customerName', lang)} *</label>
                <input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('phone', lang)} *</label>
                <input required value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('address', lang)}</label>
                <textarea value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500" rows={2} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('guarantors', lang)}</label>
                <div className="space-y-2">
                  {form.guarantors.map((g, idx) => (
                    <div key={idx} className="flex gap-2 items-center">
                      <input
                        value={g}
                        onChange={e => updateGuarantor(idx, e.target.value)}
                        placeholder={`${t('guarantor', lang)} ${idx + 1}`}
                        className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500"
                      />
                      {form.guarantors.length > 1 && (
                        <button type="button" onClick={() => removeGuarantorField(idx)} className="text-red-500 hover:text-red-700 text-lg">×</button>
                      )}
                    </div>
                  ))}
                </div>
                <button type="button" onClick={addGuarantorField} className="mt-2 text-blue-600 hover:text-blue-800 text-sm">{t('addGuarantor', lang)}</button>
              </div>
              <div className="flex gap-3 pt-2">
                <button type="submit" className="flex-1 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 text-sm font-medium">{t('save', lang)}</button>
                <button type="button" onClick={resetForm} className="flex-1 bg-gray-200 text-gray-700 py-2 rounded-lg hover:bg-gray-300 text-sm font-medium">{t('cancel', lang)}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl shadow overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-600">
              <tr>
                <th className="text-left px-4 py-3 font-medium">{t('customerName', lang)}</th>
                <th className="text-left px-4 py-3 font-medium">{t('phone', lang)}</th>
                <th className="text-left px-4 py-3 font-medium">{t('address', lang)}</th>
                <th className="text-left px-4 py-3 font-medium">{t('guarantors', lang)}</th>
                <th className="text-left px-4 py-3 font-medium">{t('actions', lang)}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {customers.map(c => (
                <tr key={c.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium">{c.name}</td>
                  <td className="px-4 py-3">{c.phone}</td>
                  <td className="px-4 py-3">{c.address}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {c.guarantors.map((g, idx) => (
                        <span key={idx} className="inline-flex items-center px-2 py-0.5 rounded bg-gray-100 text-gray-700 text-xs">{g}</span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <button onClick={() => handleEdit(c)} className="text-blue-600 hover:text-blue-800 text-xs font-medium">{t('edit', lang)}</button>
                      <button onClick={() => printCustomer(c, lang)} className="text-green-600 hover:text-green-800 text-xs font-medium">🖨️ {t('print', lang) || 'Print'}</button>
                      <button onClick={() => handleDelete(c.id)} className="text-red-600 hover:text-red-800 text-xs font-medium">{t('delete', lang)}</button>
                    </div>
                  </td>
                </tr>
              ))}
              {customers.length === 0 && (
                <tr><td colSpan={5} className="text-center py-8 text-gray-400">{t('noCustomers', lang)}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function printCustomer(customer: Customer, lang: 'en' | 'ur') {
  const isUrdu = lang === 'ur';
  const w = window.open('', '_blank');
  if (!w) return;

  const guarantorHtml = customer.guarantors.map((g, i) => `
    <div class="info-row"><span class="label">${isUrdu ? `ضامن ${i + 1}` : `Guarantor ${i + 1}`}:</span><span class="value">${g}</span></div>
  `).join('');

  w.document.write(`
<!DOCTYPE html>
<html dir="${isUrdu ? 'rtl' : 'ltr'}">
<head>
  <meta charset="utf-8">
  <title>${isUrdu ? 'گاہک کی معلومات' : 'Customer Info'} - ${customer.name}</title>
  <style>
    @page { margin: 15mm; }
    body { font-family: ${isUrdu ? '"Noto Nastaliq Urdu","Jameel Noori Nastaleeq",serif' : 'Arial,sans-serif'}; margin:0; padding:30px; color:#222; direction:${isUrdu ? 'rtl' : 'ltr'}; }
    .header { text-align:center; margin-bottom:25px; border-bottom:3px double #333; padding-bottom:15px; }
    .header h1 { margin:0; font-size:20px; }
    .header p { margin:3px 0; font-size:13px; color:#555; }
    .section { margin-bottom:15px; }
    .section h2 { font-size:16px; border-bottom:2px solid #333; padding-bottom:4px; margin-bottom:10px; }
    .info-row { display:flex; justify-content:space-between; padding:4px 0; font-size:14px; border-bottom:1px dotted #ddd; }
    .info-row .label { color:#666; }
    .info-row .value { font-weight:bold; }
    .footer { margin-top:40px; padding-top:15px; border-top:1px solid #ccc; font-size:11px; color:#666; text-align:center; }
    .no-print { text-align:center; margin-top:20px; }
    .no-print button { padding:10px 30px; font-size:16px; border:none; border-radius:6px; cursor:pointer; margin:0 5px; }
  </style>
</head>
<body>
  <div class="header">
    <h1>${isUrdu ? 'گاہک کی معلومات' : 'Customer Information'}</h1>
    <p>${isUrdu ? 'انسٹالمنٹ مینیجر' : 'Installment Manager'}</p>
  </div>

  <div class="section">
    <h2>${isUrdu ? 'ذاتی معلومات' : 'Personal Details'}</h2>
    <div class="info-row"><span class="label">${isUrdu ? 'نام' : 'Name'}:</span><span class="value">${customer.name}</span></div>
    <div class="info-row"><span class="label">${isUrdu ? 'فون نمبر' : 'Phone'}:</span><span class="value">${customer.phone}</span></div>
    <div class="info-row"><span class="label">${isUrdu ? 'پتہ' : 'Address'}:</span><span class="value">${customer.address}</span></div>
  </div>

  <div class="section">
    <h2>${isUrdu ? 'ضامن' : 'Guarantors'}</h2>
    ${guarantorHtml || `<p style="color:#999;">${isUrdu ? 'کوئی ضامن نہیں' : 'No guarantors'}</p>`}
  </div>

  <div class="footer">
    <p>${isUrdu ? 'یہ معلومات کمپیوٹرائزڈ نظام سے حاصل کی گئی ہے' : 'This information is generated by the computerized system'}</p>
    <p>${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
  </div>

  <div class="no-print">
    <button onclick="window.print()" style="background:#2563eb;color:white;">🖨️ ${isUrdu ? 'پرنٹ کریں' : 'Print'}</button>
    <button onclick="window.close()" style="background:#6b7280;color:white;">${isUrdu ? 'بند کریں' : 'Close'}</button>
  </div>

  <script>window.onload=function(){setTimeout(function(){window.print()},500)};</script>
</body>
</html>
  `);
  w.document.close();
}
