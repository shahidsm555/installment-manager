'use client';

import { useState, useEffect } from 'react';
import { useLang } from '@/lib/LangContext';
import { t, getDir } from '@/lib/i18n';
import { getProducts, getCustomers, getSales, addSale, addCustomer, addPayment, addStockTransaction, getPayments, updatePayment, updateProduct, getSettings } from '@/lib/db';
import { formatCurrency, formatDate, calcInterest, calcMonthlyPayment, generatePayments } from '@/lib/utils';
import type { Product, Customer, Sale, Payment } from '@/lib/types';
import { seedSampleData } from '@/lib/seed';

export default function SalesPage() {
  const { lang } = useLang();
  const dir = getDir(lang);
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [showSaleForm, setShowSaleForm] = useState(false);
  const [saleType, setSaleType] = useState<'cash' | 'installment'>('cash');
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(null);
  const [showNewCustomer, setShowNewCustomer] = useState(false);
  const [newCustForm, setNewCustForm] = useState({ name: '', phone: '', address: '', guarantors: ['', ''] });
  const [saleItems, setSaleItems] = useState<{ productId: number; productName: string; quantity: number; price: number }[]>([]);
  const [installmentMonths, setInstallmentMonths] = useState(12);
  const [interestRate, setInterestRate] = useState(40);
  const [dueDay, setDueDay] = useState(10);
  const [showPayments, setShowPayments] = useState<number | null>(null);
  const [showSaleDetail, setShowSaleDetail] = useState<number | null>(null);

  useEffect(() => {
    Promise.all([getProducts(), getCustomers(), getSales(), getPayments(), getSettings()]).then(([p, c, s, pm, st]) => {
      setProducts(p); setCustomers(c); setSales(s); setPayments(pm);
      if (st) { setInstallmentMonths(st.defaultInstallmentMonths); setInterestRate(st.interestRate); setDueDay(st.dueDay); }
    });
  }, []);

  function addSaleItem(productId: number) {
    const p = products.find(x => x.id === productId);
    if (!p) return;
    if (saleItems.find(i => i.productId === productId)) return;
    setSaleItems([...saleItems, { productId: p.id, productName: p.name, quantity: 1, price: p.salePrice }]);
  }

  function updateSaleItem(productId: number, field: 'quantity' | 'price', value: number) {
    setSaleItems(saleItems.map(i => i.productId === productId ? { ...i, [field]: value } : i));
  }

  function removeSaleItem(productId: number) {
    setSaleItems(saleItems.filter(i => i.productId !== productId));
  }

  const subtotal = saleItems.reduce((sum, i) => sum + i.quantity * i.price, 0);
  const interestAmt = saleType === 'installment' ? calcInterest(subtotal, interestRate) : 0;
  const totalWithInterest = subtotal + interestAmt;
  const monthly = saleType === 'installment' ? calcMonthlyPayment(subtotal, interestRate, installmentMonths) : 0;

  async function handleCompleteSale() {
    const customerId = selectedCustomerId;
    const customer = customerId ? customers.find(c => c.id === customerId) : null;

    const saleData = {
      type: saleType,
      customerId: customerId || undefined,
      customerName: customer?.name || 'Walk-in Customer',
      customerPhone: customer?.phone || '',
      items: saleItems,
      totalAmount: subtotal,
      interestAmount: interestAmt,
      totalWithInterest,
      installmentMonths: saleType === 'installment' ? installmentMonths : 0,
      monthlyPayment: monthly,
      dueDay: saleType === 'installment' ? dueDay : 0,
      saleDate: new Date().toISOString(),
      status: saleType === 'installment' ? 'active' as const : 'completed' as const,
    };

    const saleId = await addSale(saleData);

    // Deduct stock
    for (const item of saleItems) {
      const product = products.find(p => p.id === item.productId);
      if (product) {
        await updateProduct({ ...product, stock: product.stock - item.quantity });
        await addStockTransaction({ productId: item.productId, type: 'sale', quantity: -item.quantity, referenceId: saleId, date: new Date().toISOString(), note: `Sale #${saleId}` });
      }
    }

    // Generate installment payments
    if (saleType === 'installment') {
      const generatedPayments = generatePayments(saleId, totalWithInterest, installmentMonths, new Date().toISOString(), dueDay);
      for (const pm of generatedPayments) {
        await addPayment(pm);
      }
    }

    setSaleItems([]);
    setSelectedCustomerId(null);
    setShowSaleForm(false);
    const [upSales, upPayments] = await Promise.all([getSales(), getPayments()]);
    setSales(upSales); setPayments(upPayments);
    const upProducts = await getProducts();
    setProducts(upProducts);
  }

  async function markPaymentPaid(paymentId: number) {
    const pm = payments.find(p => p.id === paymentId);
    if (!pm) return;
    await updatePayment({ ...pm, status: 'paid', paidDate: new Date().toISOString().split('T')[0] });
    const upPayments = await getPayments();
    setPayments(upPayments);
  }

  async function handleNewCustomerSubmit(e: React.FormEvent) {
    e.preventDefault();
    const data = { name: newCustForm.name, phone: newCustForm.phone, address: newCustForm.address, guarantors: newCustForm.guarantors.filter(g => g.trim()), createdAt: new Date().toISOString() };
    const id = await addCustomer(data);
    const upCustomers = await getCustomers();
    setCustomers(upCustomers);
    setSelectedCustomerId(id);
    setShowNewCustomer(false);
    setNewCustForm({ name: '', phone: '', address: '', guarantors: ['', ''] });
  }

  const salePayments = (saleId: number) => payments.filter(p => p.saleId === saleId).sort((a, b) => a.monthNumber - b.monthNumber);

  function getProductName(id: number) {
    return products.find(p => p.id === id)?.name || 'Unknown';
  }

  return (
    <div dir={dir}>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">{t('sales', lang)}</h1>
        <div className="flex gap-2">
          <button onClick={() => { setSaleType('cash'); setShowSaleForm(true); }} className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 text-sm font-medium">
            + {t('cashSale', lang)}
          </button>
          <button onClick={() => { setSaleType('installment'); setShowSaleForm(true); }} className="bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 text-sm font-medium">
            + {t('installmentSale', lang)}
          </button>
        </div>
      </div>

      {/* Sale Form Modal */}
      {showSaleForm && (
        <div className="fixed inset-0 bg-black/40 flex items-start justify-center z-50 pt-10">
          <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-lg mx-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">{saleType === 'cash' ? t('cashSale', lang) : t('installmentSale', lang)}</h2>
              <button onClick={() => setShowSaleForm(false)} className="text-gray-400 hover:text-gray-600 text-xl">×</button>
            </div>

            {/* Customer Selection */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">{t('customer', lang)}</label>
              <div className="flex gap-2">
                <select
                  value={selectedCustomerId || ''}
                  onChange={e => setSelectedCustomerId(e.target.value ? Number(e.target.value) : null)}
                  className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm"
                >
                  <option value="">{t('selectCustomer', lang)}</option>
                  {customers.map(c => <option key={c.id} value={c.id}>{c.name} - {c.phone}</option>)}
                </select>
                <button onClick={() => setShowNewCustomer(true)} className="bg-blue-600 text-white px-3 py-2 rounded-lg text-sm hover:bg-blue-700 whitespace-nowrap">+ {t('newCustomer', lang)}</button>
              </div>
            </div>

            {/* New Customer Sub-form */}
            {showNewCustomer && (
              <div className="mb-4 p-3 border border-blue-200 bg-blue-50 rounded-lg">
                <form onSubmit={handleNewCustomerSubmit} className="space-y-2">
                  <input required placeholder={t('customerName', lang)} value={newCustForm.name} onChange={e => setNewCustForm({ ...newCustForm, name: e.target.value })} className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm" />
                  <input required placeholder={t('phone', lang)} value={newCustForm.phone} onChange={e => setNewCustForm({ ...newCustForm, phone: e.target.value })} className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm" />
                  <input placeholder={t('address', lang)} value={newCustForm.address} onChange={e => setNewCustForm({ ...newCustForm, address: e.target.value })} className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm" />
                  <div className="flex gap-2">
                    <button type="submit" className="bg-blue-600 text-white px-3 py-1.5 rounded text-xs">{t('save', lang)}</button>
                    <button type="button" onClick={() => setShowNewCustomer(false)} className="bg-gray-300 text-gray-700 px-3 py-1.5 rounded text-xs">{t('cancel', lang)}</button>
                  </div>
                </form>
              </div>
            )}

            {/* Product Selection */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">{t('product', lang)}</label>
              <select
                onChange={e => { if (e.target.value) addSaleItem(Number(e.target.value)); e.target.value = ''; }}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                value=""
              >
                <option value="">{t('selectProduct', lang)}</option>
                {products.filter(p => p.stock > 0).map(p => (
                  <option key={p.id} value={p.id}>{p.name} - {formatCurrency(p.salePrice)} ({t('stock', lang)}: {p.stock})</option>
                ))}
              </select>
            </div>

            {/* Sale Items */}
            {saleItems.length > 0 && (
              <div className="mb-4 space-y-2">
                {saleItems.map(item => (
                  <div key={item.productId} className="flex items-center gap-2 bg-gray-50 p-2 rounded-lg">
                    <span className="flex-1 text-sm font-medium">{item.productName}</span>
                    <input type="number" min="1" max={products.find(p => p.id === item.productId)?.stock || 99} value={item.quantity}
                      onChange={e => updateSaleItem(item.productId, 'quantity', Math.max(1, Number(e.target.value)))}
                      className="w-16 border border-gray-300 rounded px-2 py-1 text-sm text-center" />
                    <input type="number" min="0" value={item.price}
                      onChange={e => updateSaleItem(item.productId, 'price', Number(e.target.value))}
                      className="w-24 border border-gray-300 rounded px-2 py-1 text-sm text-right" />
                    <span className="text-sm font-medium w-20 text-right">{formatCurrency(item.quantity * item.price)}</span>
                    <button onClick={() => removeSaleItem(item.productId)} className="text-red-500 hover:text-red-700">×</button>
                  </div>
                ))}
              </div>
            )}

            {/* Totals */}
            <div className="border-t pt-3 space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span>{t('totalAmount', lang)}</span>
                <span className="font-medium">{formatCurrency(subtotal)}</span>
              </div>
              {saleType === 'installment' && (
                <>
                  <div className="flex justify-between text-orange-600">
                    <span>{t('interestAmount', lang)} ({interestRate}%)</span>
                    <span className="font-medium">{formatCurrency(interestAmt)}</span>
                  </div>
                  <div className="flex justify-between text-lg font-bold">
                    <span>{t('totalWithInterest', lang)}</span>
                    <span>{formatCurrency(totalWithInterest)}</span>
                  </div>
                  <div className="flex items-center justify-between pt-2">
                    <span className="text-gray-600">{t('installmentMonths', lang)}</span>
                    <input type="number" min="1" max="36" value={installmentMonths}
                      onChange={e => setInstallmentMonths(Math.max(1, Number(e.target.value)))}
                      className="w-20 border border-gray-300 rounded px-2 py-1 text-sm text-center" />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-gray-600">{t('dueDay', lang) || 'Due Day'}</span>
                    <input type="number" min="1" max="28" value={dueDay}
                      onChange={e => setDueDay(Math.min(28, Math.max(1, Number(e.target.value))))}
                      className="w-20 border border-gray-300 rounded px-2 py-1 text-sm text-center" />
                  </div>
                  <div className="flex justify-between text-blue-600 font-semibold">
                    <span>{t('monthlyPayment', lang)}</span>
                    <span>{formatCurrency(monthly)} {t('perMonth', lang)}</span>
                  </div>
                  {/* Schedule Preview */}
                  <div className="border-t pt-2 mt-2">
                    <p className="text-xs font-medium text-gray-500 mb-1">{lang === 'ur' ? 'قسطوں کا شیڈول' : 'Installment Schedule'}:</p>
                    <div className="max-h-28 overflow-y-auto space-y-0.5 text-xs text-gray-600">
                      {Array.from({ length: installmentMonths }, (_, i) => {
                        const d = new Date();
                        d.setMonth(d.getMonth() + i + 1);
                        d.setDate(dueDay);
                        const label = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
                        return (
                          <div key={i} className="flex justify-between px-1">
                            <span>{t('installmentMonths', lang)} #{i + 1}</span>
                            <span>{label}</span>
                            <span className="font-medium">{formatCurrency(monthly)}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>

            <button onClick={handleCompleteSale} disabled={saleItems.length === 0}
              className="w-full mt-4 bg-blue-600 text-white py-2.5 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium">
              {t('completeSale', lang)}
            </button>
          </div>
        </div>
      )}

      {/* Sales List */}
      <div className="bg-white rounded-xl shadow overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-600">
              <tr>
                <th className="text-left px-4 py-3 font-medium">#</th>
                <th className="text-left px-4 py-3 font-medium">{t('customer', lang)}</th>
                <th className="text-left px-4 py-3 font-medium">{t('type', lang)}</th>
                <th className="text-left px-4 py-3 font-medium">{t('totalWithInterest', lang)}</th>
                <th className="text-left px-4 py-3 font-medium">{t('status', lang)}</th>
                <th className="text-left px-4 py-3 font-medium">{t('saleDate', lang)}</th>
                <th className="text-left px-4 py-3 font-medium">{t('actions', lang)}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {[...sales].reverse().slice(0, 50).map(sale => {
                const salePms = salePayments(sale.id);
                const paidCount = salePms.filter(p => p.status === 'paid').length;
                const lateCount = salePms.filter(p => p.status === 'late' || (p.status === 'pending' && new Date(p.dueDate) < new Date())).length;
                return (
                  <tr key={sale.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-gray-500">#{sale.id}</td>
                    <td className="px-4 py-3 font-medium">{sale.customerName}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${sale.type === 'cash' ? 'bg-green-100 text-green-700' : 'bg-purple-100 text-purple-700'}`}>
                        {sale.type === 'cash' ? t('cashSale', lang) : t('installmentSale', lang)}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium">{formatCurrency(sale.totalWithInterest)}</td>
                    <td className="px-4 py-3">
                      {sale.type === 'cash' ? (
                        <span className="inline-flex px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-700">{t('paid', lang)}</span>
                      ) : (
                        <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${lateCount > 0 ? 'bg-red-100 text-red-700' : paidCount === salePms.length ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                          {paidCount}/{salePms.length}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-gray-500">{formatDate(sale.saleDate)}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button onClick={() => setShowSaleDetail(sale.id)} className="text-blue-600 hover:text-blue-800 text-xs font-medium">{t('saleDetails', lang)}</button>
                        {sale.type === 'installment' && (
                          <button onClick={() => setShowPayments(sale.id)} className="text-purple-600 hover:text-purple-800 text-xs font-medium">{t('paymentHistory', lang)}</button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {sales.length === 0 && (
                <tr><td colSpan={7} className="text-center py-8">
                  <p className="text-gray-400 mb-3">{t('noSales', lang)}</p>
                  <button onClick={async () => {
                    await seedSampleData();
                    const [upSales, upPayments, upProds, upCusts] = await Promise.all([getSales(), getPayments(), getProducts(), getCustomers()]);
                    setSales(upSales); setPayments(upPayments); setProducts(upProds); setCustomers(upCusts);
                  }} className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 text-sm font-medium">
                    + Insert Sample Data
                  </button>
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Sale Detail Modal */}
      {showSaleDetail !== null && (
        <SaleDetailModal saleId={showSaleDetail} sales={sales} products={products} onClose={() => setShowSaleDetail(null)} lang={lang} t={t} formatCurrency={formatCurrency} formatDate={formatDate} />
      )}

      {/* Payment History Modal */}
      {showPayments !== null && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-lg mx-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">{t('paymentHistory', lang)}</h2>
              <button onClick={() => setShowPayments(null)} className="text-gray-400 hover:text-gray-600 text-xl">×</button>
            </div>
            {salePayments(showPayments).length === 0 ? (
              <p className="text-gray-400 text-sm">{t('noData', lang)}</p>
            ) : (
              <div className="space-y-2">
                {salePayments(showPayments).map(pm => {
                  const isLate = pm.status === 'pending' && new Date(pm.dueDate) < new Date();
                  return (
                    <div key={pm.id} className={`flex items-center justify-between p-3 rounded-lg border ${pm.status === 'paid' ? 'bg-green-50 border-green-200' : isLate ? 'bg-red-50 border-red-200' : 'bg-yellow-50 border-yellow-200'}`}>
                      <div>
                        <p className="font-medium text-sm">{t('installmentMonths', lang)} {pm.monthNumber}</p>
                        <p className="text-xs text-gray-500">{t('dueDate', lang)}: {formatDate(pm.dueDate)}</p>
                        {pm.paidDate && <p className="text-xs text-gray-500">{t('paidDate', lang)}: {formatDate(pm.paidDate)}</p>}
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold">{formatCurrency(pm.amount)}</p>
                        {pm.status === 'paid' ? (
                          <span className="text-xs text-green-600 font-medium">{t('paid', lang)}</span>
                        ) : pm.status === 'late' || isLate ? (
                          <span className="text-xs text-red-600 font-medium">{t('late', lang)}</span>
                        ) : (
                          <span className="text-xs text-yellow-600 font-medium">{t('pending', lang)}</span>
                        )}
                        {pm.status !== 'paid' && (
                          <button onClick={() => markPaymentPaid(pm.id)} className="block mt-1 text-xs bg-green-600 text-white px-2 py-0.5 rounded hover:bg-green-700">{t('markPaid', lang)}</button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function SaleDetailModal({ saleId, sales, products, onClose, lang, t, formatCurrency, formatDate }: {
  saleId: number; sales: Sale[]; products: Product[]; onClose: () => void; lang: 'en' | 'ur';
  t: (key: any, lang: 'en' | 'ur') => string; formatCurrency: (n: number) => string; formatDate: (s: string) => string;
}) {
  const sale = sales.find(s => s.id === saleId);
  if (!sale) return null;
  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-md mx-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">{t('saleDetails', lang)} #{sale.id}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl">×</button>
        </div>
        <div className="space-y-3 text-sm">
          <div className="flex justify-between"><span className="text-gray-600">{t('customer', lang)}</span><span className="font-medium">{sale.customerName}</span></div>
          {sale.customerPhone && <div className="flex justify-between"><span className="text-gray-600">{t('phone', lang)}</span><span className="font-medium">{sale.customerPhone}</span></div>}
          <div className="flex justify-between"><span className="text-gray-600">{t('type', lang)}</span><span>{sale.type === 'cash' ? t('cashSale', lang) : t('installmentSale', lang)}</span></div>
          <div className="border-t pt-2">
            <p className="font-medium mb-1">{t('items', lang) || 'Items'}:</p>
            {sale.items.map((item, idx) => (
              <div key={idx} className="flex justify-between text-xs text-gray-600 py-1">
                <span>{item.productName} × {item.quantity}</span>
                <span>{formatCurrency(item.quantity * item.price)}</span>
              </div>
            ))}
          </div>
          <div className="border-t pt-2 space-y-1">
            <div className="flex justify-between"><span>{t('totalAmount', lang)}</span><span>{formatCurrency(sale.totalAmount)}</span></div>
            {sale.type === 'installment' && (
              <>
                <div className="flex justify-between text-orange-600"><span>{t('interestAmount', lang)}</span><span>{formatCurrency(sale.interestAmount)}</span></div>
                <div className="flex justify-between font-bold"><span>{t('totalWithInterest', lang)}</span><span>{formatCurrency(sale.totalWithInterest)}</span></div>
                <div className="flex justify-between"><span>{t('monthlyPayment', lang)}</span><span>{formatCurrency(sale.monthlyPayment)} {t('perMonth', lang)}</span></div>
                <div className="flex justify-between"><span>{t('installmentMonths', lang)}</span><span>{sale.installmentMonths} {t('months', lang)}</span></div>
                {sale.dueDay ? <div className="flex justify-between"><span>{t('dueDate', lang)}</span><span>{t('dueDay', lang)}: {sale.dueDay} {t('perMonth', lang)}</span></div> : null}
              </>
            )}
          </div>
          <div className="flex justify-between text-xs text-gray-500"><span>{t('saleDate', lang)}</span><span>{formatDate(sale.saleDate)}</span></div>
        </div>
        <button
          onClick={() => printUrduReceipt(sale, lang, t, formatCurrency, formatDate)}
          className="w-full mt-4 bg-green-600 text-white py-2 rounded-lg hover:bg-green-700 text-sm font-medium"
        >
          🖨️ {lang === 'ur' ? 'رسید پرنٹ کریں' : 'Print Receipt'}
        </button>
      </div>
    </div>
  );
}

function printUrduReceipt(
  sale: Sale, lang: 'en' | 'ur', t: (key: any, lang: 'en' | 'ur') => string,
  formatCurrency: (n: number) => string, formatDate: (s: string) => string
) {
  const isUrdu = lang === 'ur';
  const w = window.open('', '_blank');
  if (!w) return;

  const itemsHtml = sale.items.map((item, idx) => `
    <tr${idx === sale.items.length - 1 ? '' : ''}>
      <td style="padding:6px 10px;border-bottom:1px solid #ddd;text-align:${isUrdu ? 'right' : 'left'}">${item.productName}</td>
      <td style="padding:6px 10px;border-bottom:1px solid #ddd;text-align:center">${item.quantity}</td>
      <td style="padding:6px 10px;border-bottom:1px solid #ddd;text-align:right">${formatCurrency(item.price)}</td>
      <td style="padding:6px 10px;border-bottom:1px solid #ddd;text-align:right">${formatCurrency(item.quantity * item.price)}</td>
    </tr>
  `).join('');

  const paymentsHtml = sale.type === 'installment'
    ? `<h3 style="margin-top:20px;font-size:14px;border-bottom:2px solid #333;padding-bottom:5px;">${isUrdu ? 'قسطوں کی تفصیل' : 'Payment Schedule'}</h3>
       <table style="width:100%;border-collapse:collapse;font-size:12px;margin-top:8px;">
         <thead><tr style="background:#f5f5f5">
           <th style="padding:6px 10px;border:1px solid #ddd;text-align:center">${isUrdu ? 'قسط #' : '#'}</th>
           <th style="padding:6px 10px;border:1px solid #ddd;text-align:${isUrdu ? 'right' : 'left'}">${isUrdu ? 'واجب الادا تاریخ' : 'Due Date'}</th>
           <th style="padding:6px 10px;border:1px solid #ddd;text-align:right">${isUrdu ? 'رقم' : 'Amount'}</th>
           <th style="padding:6px 10px;border:1px solid #ddd;text-align:center">${isUrdu ? 'حالت' : 'Status'}</th>
         </tr></thead>
         <tbody>
           ${Array.from({ length: sale.installmentMonths }, (_, i) => {
             const d = new Date(sale.saleDate);
             const day = sale.dueDay || 10;
             const dueDate = new Date(d.getFullYear(), d.getMonth() + i + 1, day);
             const dueStr = dueDate.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
             return `<tr>
               <td style="padding:6px 10px;border:1px solid #ddd;text-align:center">${i + 1}</td>
               <td style="padding:6px 10px;border:1px solid #ddd;text-align:${isUrdu ? 'right' : 'left'}">${dueStr}</td>
               <td style="padding:6px 10px;border:1px solid #ddd;text-align:right">${formatCurrency(sale.monthlyPayment)}</td>
               <td style="padding:6px 10px;border:1px solid #ddd;text-align:center">${isUrdu ? 'زیر التواء' : 'Pending'}</td>
             </tr>`;
           }).join('')}
         </tbody>
       </table>`
    : '';

  const termsUrdu = `
    1. گاہک ہر ماہ مقررہ تاریخ پر قسط ادا کرنے کا پابند ہے۔
    2. اگر قسط بروقت ادا نہ کی گئی تو اضافی چارجز لاگو ہوں گے۔
    3. تمام ادائیگیاں بینک کے ذریعے یا کیش کی جا سکتی ہیں۔
    4. یہ معاہدہ دونوں فریقین کی رضامندی سے کیا گیا ہے۔
  `;

  const termsEn = `
    1. Customer is obligated to pay the monthly installment on the due date.
    2. Late payment will incur additional charges.
    3. All payments can be made via bank transfer or cash.
    4. This agreement is made with mutual consent of both parties.
  `;

  w.document.write(`
<!DOCTYPE html>
<html dir="${isUrdu ? 'rtl' : 'ltr'}">
<head>
  <meta charset="utf-8">
  <title>${isUrdu ? 'سیل رسید' : 'Sale Receipt'} #${sale.id}</title>
  <style>
    @page { margin: 15mm; }
    body { font-family: ${isUrdu ? '"Noto Nastaliq Urdu", "Jameel Noori Nastaleeq", serif' : 'Arial, sans-serif'}; margin:0; padding:20px; color:#222; direction:${isUrdu ? 'rtl' : 'ltr'}; }
    .header { text-align:center; margin-bottom:25px; border-bottom:3px double #333; padding-bottom:15px; }
    .header h1 { margin:0; font-size:22px; }
    .header p { margin:3px 0; font-size:13px; color:#555; }
    .section { margin-bottom:15px; }
    .section h2 { font-size:15px; border-bottom:2px solid #333; padding-bottom:4px; margin-bottom:8px; }
    .info-row { display:flex; justify-content:space-between; padding:3px 0; font-size:13px; }
    .info-row .label { color:#666; }
    .info-row .value { font-weight:bold; }
    table { width:100%; border-collapse:collapse; font-size:13px; }
    th, td { padding:6px 10px; border:1px solid #ddd; }
    th { background:#f0f0f0; font-weight:600; }
    .totals { margin-top:15px; border-top:2px solid #333; padding-top:8px; }
    .totals .row { display:flex; justify-content:space-between; padding:3px 0; font-size:14px; }
    .totals .grand { font-size:17px; font-weight:bold; border-top:1px solid #999; padding-top:5px; margin-top:5px; }
    .footer { margin-top:30px; padding-top:15px; border-top:1px solid #ccc; font-size:11px; color:#666; text-align:center; }
    .signatures { display:flex; justify-content:space-between; margin-top:30px; }
    .signatures div { text-align:center; width:45%; }
    .signatures .line { border-top:1px solid #333; margin-top:40px; padding-top:5px; font-size:12px; }
    .terms { margin-top:20px; padding:10px; background:#f9f9f9; border:1px solid #eee; font-size:11px; line-height:1.6; }
    @media print { body { padding:0; } .no-print { display:none; } }
  </style>
</head>
<body>
  <div class="header">
    <h1>${isUrdu ? 'انسٹالمنٹ مینیجر' : 'Installment Manager'}</h1>
    <p>${isUrdu ? 'سیل رسید' : 'Sale Receipt'} #${sale.id}</p>
    <p>${formatDate(sale.saleDate)}</p>
  </div>

  <div class="section">
    <h2>${isUrdu ? 'گاہک کی معلومات' : 'Customer Information'}</h2>
    <div class="info-row"><span class="label">${isUrdu ? 'نام' : 'Name'}:</span><span class="value">${sale.customerName}</span></div>
    ${sale.customerPhone ? `<div class="info-row"><span class="label">${isUrdu ? 'فون' : 'Phone'}:</span><span class="value">${sale.customerPhone}</span></div>` : ''}
  </div>

  <div class="section">
    <h2>${isUrdu ? 'پروڈکٹ کی تفصیل' : 'Product Details'}</h2>
    <table>
      <thead>
        <tr>
          <th style="text-align:${isUrdu ? 'right' : 'left'}">${isUrdu ? 'پروڈکٹ' : 'Product'}</th>
          <th style="text-align:center">${isUrdu ? 'مقدار' : 'Qty'}</th>
          <th style="text-align:right">${isUrdu ? 'قیمت' : 'Price'}</th>
          <th style="text-align:right">${isUrdu ? 'کل' : 'Total'}</th>
        </tr>
      </thead>
      <tbody>
        ${itemsHtml}
      </tbody>
    </table>
  </div>

  <div class="totals">
    <div class="row"><span>${isUrdu ? 'کل رقم' : 'Total Amount'}:</span><span>${formatCurrency(sale.totalAmount)}</span></div>
    ${sale.type === 'installment' ? `
    <div class="row" style="color:#d97706;"><span>${isUrdu ? 'سود (40%)' : 'Interest (40%)'}:</span><span>${formatCurrency(sale.interestAmount)}</span></div>
    <div class="row grand"><span>${isUrdu ? 'سود سمیت کل' : 'Total with Interest'}:</span><span>${formatCurrency(sale.totalWithInterest)}</span></div>
    <div class="row"><span>${isUrdu ? 'ماہانہ قسط' : 'Monthly Payment'}:</span><span>${formatCurrency(sale.monthlyPayment)}</span></div>
    <div class="row"><span>${isUrdu ? 'قسطوں کی تعداد' : 'Installments'}:</span><span>${sale.installmentMonths} ${isUrdu ? 'ماہ' : 'months'}</span></div>
    <div class="row"><span>${isUrdu ? 'ماہانہ واجب الادا دن' : 'Monthly Due Day'}:</span><span>${sale.dueDay || 10} ${isUrdu ? 'تاریخ' : ''}</span></div>
    ` : `
    <div class="row grand" style="color:#16a34a;"><span>${isUrdu ? 'کل رقم' : 'Total Paid'}:</span><span>${formatCurrency(sale.totalAmount)}</span></div>
    `}
  </div>

  ${sale.type === 'installment' ? paymentsHtml : ''}

  <div class="terms">
    <strong>${isUrdu ? 'شرائط و ضوابط' : 'Terms & Conditions'}:</strong>
    <p style="margin:5px 0 0 0;white-space:pre-line">${isUrdu ? termsUrdu : termsEn}</p>
  </div>

  <div class="signatures">
    <div>
      <p>${isUrdu ? 'گاہک کے دستخط' : 'Customer Signature'}</p>
      <div class="line">${sale.customerName}</div>
    </div>
    <div>
      <p>${isUrdu ? 'دکاندار کے دستخط' : 'Seller Signature'}</p>
      <div class="line">${isUrdu ? 'دکاندار' : 'Seller'}</div>
    </div>
  </div>

  <div class="footer">
    <p>${isUrdu ? 'یہ رسید کمپیوٹرائزڈ نظام سے تیار کی گئی ہے' : 'This receipt is generated by the computerized system'}</p>
    <p>${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
  </div>

  <div class="no-print" style="text-align:center;margin-top:20px;">
    <button onclick="window.print()" style="padding:10px 30px;font-size:16px;background:#2563eb;color:white;border:none;border-radius:6px;cursor:pointer;">
      🖨️ ${isUrdu ? 'پرنٹ کریں' : 'Print'}
    </button>
    <button onclick="window.close()" style="padding:10px 30px;font-size:16px;background:#6b7280;color:white;border:none;border-radius:6px;cursor:pointer;margin-left:10px;">
      ${isUrdu ? 'بند کریں' : 'Close'}
    </button>
  </div>

  <script>
    window.onload = function() { setTimeout(function() { window.print(); }, 500); };
  </script>
</body>
</html>
  `);
  w.document.close();
}
