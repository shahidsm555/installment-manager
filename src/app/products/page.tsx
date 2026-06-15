'use client';

import { useState, useEffect } from 'react';
import { useLang } from '@/lib/LangContext';
import { t, getDir } from '@/lib/i18n';
import { getProducts, addProduct, updateProduct, deleteProduct, getStockTransactions, addStockTransaction } from '@/lib/db';
import { formatCurrency } from '@/lib/utils';
import type { Product, StockTransaction } from '@/lib/types';
import { seedSampleData } from '@/lib/seed';

export default function ProductsPage() {
  const { lang } = useLang();
  const dir = getDir(lang);
  const [products, setProducts] = useState<Product[]>([]);
  const [transactions, setTransactions] = useState<StockTransaction[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState({ name: '', purchasePrice: '', salePrice: '', stock: '' });
  const [showStockHistory, setShowStockHistory] = useState<number | null>(null);

  useEffect(() => {
    getProducts().then(setProducts);
    getStockTransactions().then(setTransactions);
  }, []);

  function resetForm() {
    setForm({ name: '', purchasePrice: '', salePrice: '', stock: '' });
    setEditing(null);
    setShowForm(false);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const data = { name: form.name, purchasePrice: Number(form.purchasePrice), salePrice: Number(form.salePrice), stock: Number(form.stock), createdAt: new Date().toISOString() };
    if (editing) {
      await updateProduct({ ...editing, ...data });
    } else {
      const id = await addProduct(data);
      await addStockTransaction({ productId: id, type: 'purchase', quantity: Number(form.stock), referenceId: id, date: new Date().toISOString(), note: 'Initial stock' });
    }
    resetForm();
    getProducts().then(setProducts);
    getStockTransactions().then(setTransactions);
  }

  async function handleDelete(id: number) {
    if (!confirm(t('areYouSure', lang) + ' ' + t('confirmDelete', lang))) return;
    await deleteProduct(id);
    getProducts().then(setProducts);
  }

  function handleEdit(product: Product) {
    setForm({ name: product.name, purchasePrice: String(product.purchasePrice), salePrice: String(product.salePrice), stock: String(product.stock) });
    setEditing(product);
    setShowForm(true);
  }

  const prodTx = (productId: number) => transactions.filter(tx => tx.productId === productId).sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div dir={dir}>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">{t('products', lang)}</h1>
        <button onClick={() => { resetForm(); setShowForm(true); }} className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium">
          + {t('addProduct', lang)}
        </button>
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-md mx-4">
            <h2 className="text-lg font-semibold mb-4">{editing ? t('editProduct', lang) : t('addProduct', lang)}</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('productName', lang)}</label>
                <input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t('purchasePrice', lang)}</label>
                  <input required type="number" min="0" value={form.purchasePrice} onChange={e => setForm({ ...form, purchasePrice: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t('salePrice', lang)}</label>
                  <input required type="number" min="0" value={form.salePrice} onChange={e => setForm({ ...form, salePrice: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('stock', lang)}</label>
                <input required type="number" min="0" value={form.stock} onChange={e => setForm({ ...form, stock: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500" />
              </div>
              <div className="flex gap-3 pt-2">
                <button type="submit" className="flex-1 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 text-sm font-medium">{t('save', lang)}</button>
                <button type="button" onClick={resetForm} className="flex-1 bg-gray-200 text-gray-700 py-2 rounded-lg hover:bg-gray-300 text-sm font-medium">{t('cancel', lang)}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Products Table */}
      <div className="bg-white rounded-xl shadow overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-600">
              <tr>
                <th className="text-left px-4 py-3 font-medium">{t('productName', lang)}</th>
                <th className="text-left px-4 py-3 font-medium">{t('purchasePrice', lang)}</th>
                <th className="text-left px-4 py-3 font-medium">{t('salePrice', lang)}</th>
                <th className="text-left px-4 py-3 font-medium">{t('stock', lang)}</th>
                <th className="text-left px-4 py-3 font-medium">{t('actions', lang)}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {products.map(p => (
                <tr key={p.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium">{p.name}</td>
                  <td className="px-4 py-3">{formatCurrency(p.purchasePrice)}</td>
                  <td className="px-4 py-3">{formatCurrency(p.salePrice)}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${p.stock <= 2 ? 'bg-red-100 text-red-800' : p.stock <= 5 ? 'bg-yellow-100 text-yellow-800' : 'bg-green-100 text-green-800'}`}>
                      {p.stock}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <button onClick={() => handleEdit(p)} className="text-blue-600 hover:text-blue-800 text-xs font-medium">{t('edit', lang)}</button>
                      <button onClick={() => setShowStockHistory(p.id)} className="text-gray-600 hover:text-gray-800 text-xs font-medium">{t('stockHistory', lang)}</button>
                      <button onClick={() => handleDelete(p.id)} className="text-red-600 hover:text-red-800 text-xs font-medium">{t('delete', lang)}</button>
                    </div>
                  </td>
                </tr>
              ))}
              {products.length === 0 && (
                <tr>
                  <td colSpan={5} className="text-center py-8">
                    <p className="text-gray-400 mb-3">{t('noProducts', lang)}</p>
                    <button onClick={async () => { await seedSampleData(); getProducts().then(setProducts); getStockTransactions().then(setTransactions); }} className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 text-sm font-medium">
                      + Insert Sample Data
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Stock History Modal */}
      {showStockHistory !== null && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-lg mx-4 max-h-[70vh] overflow-y-auto">
            <h2 className="text-lg font-semibold mb-4">{t('stockHistory', lang)} - {products.find(p => p.id === showStockHistory)?.name}</h2>
            {prodTx(showStockHistory).length === 0 ? (
              <p className="text-gray-400 text-sm">{t('noData', lang)}</p>
            ) : (
              <div className="space-y-2">
                {prodTx(showStockHistory).map(tx => (
                  <div key={tx.id} className="flex items-center justify-between py-2 border-b border-gray-100 text-sm">
                    <div>
                      <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium mr-2 ${tx.type === 'purchase' ? 'bg-green-100 text-green-700' : tx.type === 'sale' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'}`}>
                        {t(tx.type as any, lang)}
                      </span>
                      <span className="text-gray-600">{tx.note}</span>
                    </div>
                    <span className="font-medium">{tx.quantity > 0 ? '+' : ''}{tx.quantity}</span>
                  </div>
                ))}
              </div>
            )}
            <button onClick={() => setShowStockHistory(null)} className="mt-4 w-full bg-gray-200 text-gray-700 py-2 rounded-lg hover:bg-gray-300 text-sm font-medium">{t('close', lang) || 'Close'}</button>
          </div>
        </div>
      )}
    </div>
  );
}
