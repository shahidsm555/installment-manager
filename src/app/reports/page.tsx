'use client';

import { useState, useEffect } from 'react';
import { useLang } from '@/lib/LangContext';
import { t, getDir } from '@/lib/i18n';
import { getSales, getPayments, getProducts, getStockTransactions } from '@/lib/db';
import { formatCurrency, formatDate, daysOverdue, getLatePayments } from '@/lib/utils';
import type { Sale, Payment, Product, StockTransaction } from '@/lib/types';
import { seedSampleData } from '@/lib/seed';

export default function ReportsPage() {
  const { lang } = useLang();
  const dir = getDir(lang);
  const [sales, setSales] = useState<Sale[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [stockTx, setStockTx] = useState<StockTransaction[]>([]);
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'month'>('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getSales(), getPayments(), getProducts(), getStockTransactions()]).then(([s, p, pr, st]) => {
      setSales(s); setPayments(p); setProducts(pr); setStockTx(st); setLoading(false);
    });
  }, []);

  if (loading) return <div className="text-center py-20 text-gray-500">{t('loading', lang)}</div>;

  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];

  const filteredSales = sales.filter(s => {
    if (dateFilter === 'today') return s.saleDate.startsWith(todayStr);
    if (dateFilter === 'month') return s.saleDate >= monthStart;
    return true;
  });

  // Financial calculations
  const totalPurchaseCost = products.reduce((sum, p) => {
    const purchaseQty = stockTx.filter(tx => tx.productId === p.id && tx.type === 'purchase').reduce((s, tx) => s + tx.quantity, 0);
    return sum + purchaseQty * p.purchasePrice;
  }, 0);

  const totalSaleRevenue = filteredSales.reduce((sum, s) => sum + s.totalWithInterest, 0);
  const totalCollected = payments.filter(p => p.status === 'paid').reduce((sum, p) => sum + p.amount, 0);
  const totalPending = filteredSales.reduce((sum, s) => sum + s.totalWithInterest, 0) - payments.filter(p => p.status === 'paid' && filteredSales.some(s => s.id === p.saleId)).reduce((sum, p) => sum + p.amount, 0);

  // COGS: cost of products sold in filtered sales
  const cogs = filteredSales.reduce((sum, s) => {
    return sum + s.items.reduce((itemSum, item) => {
      const product = products.find(p => p.id === item.productId);
      return itemSum + (product ? product.purchasePrice * item.quantity : 0);
    }, 0);
  }, 0);

  const grossProfit = totalCollected - cogs;

  // Late payments
  const latePayments = getLatePayments(payments).filter(p => filteredSales.some(s => s.id === p.saleId));

  // Upcoming due payments
  const today = new Date().toISOString().split('T')[0];
  const upcomingPayments = payments.filter(p => p.status === 'pending' && p.dueDate >= today).sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  return (
    <div dir={dir}>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">{t('reports', lang)}</h1>
        <div className="flex gap-2">
          {sales.length === 0 && (
            <button onClick={async () => {
              await seedSampleData();
              const [s, p, pr, st] = await Promise.all([getSales(), getPayments(), getProducts(), getStockTransactions()]);
              setSales(s); setPayments(p); setProducts(pr); setStockTx(st);
            }} className="bg-blue-600 text-white px-4 py-1.5 rounded-lg hover:bg-blue-700 text-xs font-medium">
              + Insert Sample Data
            </button>
          )}
          {(['all', 'today', 'month'] as const).map(f => (
            <button key={f} onClick={() => setDateFilter(f)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${dateFilter === f ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-600 hover:bg-gray-300'}`}>
              {t(f, lang)}
            </button>
          ))}
        </div>
      </div>

      {/* P&L Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="bg-white rounded-xl shadow p-5">
          <p className="text-sm text-gray-500">{t('totalSaleRevenue', lang) || 'Sale Revenue'}</p>
          <p className="text-2xl font-bold text-green-600">{formatCurrency(totalCollected)}</p>
        </div>
        <div className="bg-white rounded-xl shadow p-5">
          <p className="text-sm text-gray-500">{t('costOfGoods', lang)}</p>
          <p className="text-2xl font-bold text-red-600">{formatCurrency(cogs)}</p>
        </div>
        <div className="bg-white rounded-xl shadow p-5">
          <p className="text-sm text-gray-500">{t('grossProfit', lang)}</p>
          <p className={`text-2xl font-bold ${grossProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>{formatCurrency(grossProfit)}</p>
        </div>
        <div className="bg-white rounded-xl shadow p-5">
          <p className="text-sm text-gray-500">{t('totalPending', lang) || 'Pending Collection'}</p>
          <p className="text-2xl font-bold text-orange-600">{formatCurrency(totalPending)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Late Payments */}
        <div className="bg-white rounded-xl shadow p-6">
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <span className="text-red-500">🔴</span> {t('latePayments', lang)} ({latePayments.length})
          </h2>
          {latePayments.length === 0 ? (
            <p className="text-gray-400 text-sm">{t('noData', lang)}</p>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {latePayments.map(pm => {
                const sale = sales.find(s => s.id === pm.saleId);
                return (
                  <div key={pm.id} className="flex items-center justify-between bg-red-50 rounded-lg p-3 border border-red-200">
                    <div>
                      <p className="font-medium text-sm">{sale?.customerName || 'N/A'}</p>
                      <p className="text-xs text-gray-500">{t('dueDate', lang)}: {formatDate(pm.dueDate)}</p>
                      <p className="text-xs text-red-500 font-medium">{daysOverdue(pm.dueDate)} {t('daysOverdue', lang)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-red-600">{formatCurrency(pm.amount)}</p>
                      <p className="text-xs text-gray-500">{t('installmentMonths', lang)} #{pm.monthNumber}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Upcoming Payments */}
        <div className="bg-white rounded-xl shadow p-6">
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <span className="text-blue-500">📅</span> {t('duePayments', lang)} ({upcomingPayments.length})
          </h2>
          {upcomingPayments.length === 0 ? (
            <p className="text-gray-400 text-sm">{t('noData', lang)}</p>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {upcomingPayments.map(pm => {
                const sale = sales.find(s => s.id === pm.saleId);
                const daysUntilDue = Math.max(0, Math.ceil((new Date(pm.dueDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)));
                return (
                  <div key={pm.id} className="flex items-center justify-between bg-blue-50 rounded-lg p-3 border border-blue-200">
                    <div>
                      <p className="font-medium text-sm">{sale?.customerName || 'N/A'}</p>
                      <p className="text-xs text-gray-500">{t('dueDate', lang)}: {formatDate(pm.dueDate)}</p>
                      <p className="text-xs text-blue-500">{daysUntilDue === 0 ? 'Due today' : `${daysUntilDue} days left`}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold">{formatCurrency(pm.amount)}</p>
                      <p className="text-xs text-gray-500">{t('installmentMonths', lang)} #{pm.monthNumber}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Active Installments Summary */}
        <div className="bg-white rounded-xl shadow p-6">
          <h2 className="text-lg font-semibold mb-4">{t('activeInstallments', lang)}</h2>
          {filteredSales.filter(s => s.type === 'installment').length === 0 ? (
            <p className="text-gray-400 text-sm">{t('noData', lang)}</p>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {filteredSales.filter(s => s.type === 'installment').map(sale => {
                const salePms = payments.filter(p => p.saleId === sale.id);
                const paidCount = salePms.filter(p => p.status === 'paid').length;
                const paidAmount = salePms.filter(p => p.status === 'paid').reduce((s, p) => s + p.amount, 0);
                return (
                  <div key={sale.id} className="flex items-center justify-between py-2 border-b border-gray-100">
                    <div>
                      <p className="font-medium text-sm">{sale.customerName}</p>
                      <div className="flex gap-2 text-xs text-gray-500">
                        <span>{paidCount}/{sale.installmentMonths} {t('paid', lang)}</span>
                        <span>|</span>
                        <span>{formatCurrency(paidAmount)}/{formatCurrency(sale.totalWithInterest)}</span>
                      </div>
                    </div>
                    <div className="w-24 bg-gray-200 rounded-full h-2">
                      <div className="bg-blue-600 h-2 rounded-full" style={{ width: `${(paidCount / sale.installmentMonths) * 100}%` }}></div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Sales by Type */}
        <div className="bg-white rounded-xl shadow p-6">
          <h2 className="text-lg font-semibold mb-4">{t('sales', lang)}</h2>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between py-2 border-b">
              <span>{t('cashSale', lang)}</span>
              <span className="font-semibold">{filteredSales.filter(s => s.type === 'cash').length}</span>
            </div>
            <div className="flex justify-between py-2 border-b">
              <span>{t('installmentSale', lang)}</span>
              <span className="font-semibold">{filteredSales.filter(s => s.type === 'installment').length}</span>
            </div>
            <div className="flex justify-between py-2 font-bold">
              <span>{t('total', lang) || 'Total'}</span>
              <span>{filteredSales.length}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
