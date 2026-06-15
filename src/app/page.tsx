'use client';

import { useState, useEffect } from 'react';
import { useLang } from '@/lib/LangContext';
import { t, getDir } from '@/lib/i18n';
import { getProducts, getSales, getPayments, getStockTransactions } from '@/lib/db';
import { formatCurrency, formatDate, getLatePayments, daysOverdue, calcInterest } from '@/lib/utils';
import type { Product, Sale, Payment } from '@/lib/types';

export default function DashboardPage() {
  const { lang } = useLang();
  const dir = getDir(lang);
  const [products, setProducts] = useState<Product[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getProducts(), getSales(), getPayments(), getStockTransactions()]).then(([p, s, pm]) => {
      setProducts(p);
      setSales(s);
      setPayments(pm);
      setLoading(false);
    });
  }, []);

  if (loading) return <div className="text-center py-20 text-gray-500">{t('loading', lang)}</div>;

  const totalRevenue = sales.reduce((sum, s) => sum + s.totalWithInterest, 0);
  const totalCollected = payments.filter(p => p.status === 'paid').reduce((sum, p) => sum + p.amount, 0);
  const totalPending = totalRevenue - totalCollected;
  const activeInstallments = sales.filter(s => s.type === 'installment').length;
  const latePayments = getLatePayments(payments);
  const lowStockItems = products.filter(p => p.stock <= 2);
  const todayStr = new Date().toISOString().split('T')[0];

  const getSalesForCustomer = (saleId: number) => sales.find(s => s.id === saleId);

  return (
    <div dir={dir}>
      <h1 className="text-2xl font-bold mb-6">{t('dashboard', lang)}</h1>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard title={t('totalRevenue', lang)} value={formatCurrency(totalCollected)} color="bg-green-500" />
        <StatCard title={t('activeInstallments', lang)} value={String(activeInstallments)} color="bg-blue-500" />
        <StatCard title={t('overduePayments', lang)} value={String(latePayments.length)} color="bg-red-500" />
        <StatCard title={t('lowStock', lang)} value={String(lowStockItems.length)} color="bg-yellow-500" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Late Payments Alert */}
        <div className="bg-white rounded-xl shadow p-6">
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <span className="text-red-500">🔴</span> {t('latePayments', lang)}
          </h2>
          {latePayments.length === 0 ? (
            <p className="text-gray-400 text-sm">{t('noData', lang)}</p>
          ) : (
            <div className="space-y-3">
              {latePayments.slice(0, 10).map(pm => {
                const sale = getSalesForCustomer(pm.saleId);
                return (
                  <div key={pm.id} className="flex items-center justify-between bg-red-50 rounded-lg p-3 border border-red-200">
                    <div>
                      <p className="font-medium text-sm">{sale?.customerName || 'N/A'}</p>
                      <p className="text-xs text-gray-500">{t('dueDate', lang)}: {formatDate(pm.dueDate)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-red-600">{formatCurrency(pm.amount)}</p>
                      <p className="text-xs text-red-500">{daysOverdue(pm.dueDate)} {t('daysOverdue', lang)}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Low Stock Alert */}
        <div className="bg-white rounded-xl shadow p-6">
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <span className="text-yellow-500">⚠️</span> {t('lowStock', lang)}
          </h2>
          {lowStockItems.length === 0 ? (
            <p className="text-gray-400 text-sm">{t('noData', lang)}</p>
          ) : (
            <div className="space-y-2">
              {lowStockItems.map(p => (
                <div key={p.id} className="flex items-center justify-between bg-yellow-50 rounded-lg p-3 border border-yellow-200">
                  <span className="font-medium text-sm">{p.name}</span>
                  <span className="text-sm font-semibold text-yellow-700">{t('stock', lang)}: {p.stock}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Sales */}
        <div className="bg-white rounded-xl shadow p-6">
          <h2 className="text-lg font-semibold mb-4">{t('reports', lang)}</h2>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between py-2 border-b">
              <span className="text-gray-600">{t('totalSales', lang)}</span>
              <span className="font-semibold">{sales.length}</span>
            </div>
            <div className="flex justify-between py-2 border-b">
              <span className="text-gray-600">{t('totalRevenue', lang)}</span>
              <span className="font-semibold text-green-600">{formatCurrency(totalCollected)}</span>
            </div>
            <div className="flex justify-between py-2 border-b">
              <span className="text-gray-600">{t('totalPending', lang)}</span>
              <span className="font-semibold text-orange-600">{formatCurrency(totalPending)}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-gray-600">{t('totalWithInterest', lang)}</span>
              <span className="font-semibold">{formatCurrency(totalRevenue)}</span>
            </div>
          </div>
        </div>

        {/* Upcoming Due Payments */}
        <div className="bg-white rounded-xl shadow p-6">
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <span className="text-blue-500">📅</span> {t('duePayments', lang)}
          </h2>
          {payments.filter(p => p.status === 'pending').length === 0 ? (
            <p className="text-gray-400 text-sm">{t('noData', lang)}</p>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {payments.filter(p => p.status === 'pending').sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 10).map(pm => {
                const sale = getSalesForCustomer(pm.saleId);
                return (
                  <div key={pm.id} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
                    <div>
                      <p className="font-medium text-sm">{sale?.customerName || 'N/A'}</p>
                      <p className="text-xs text-gray-500">{t('dueDate', lang)}: {formatDate(pm.dueDate)}</p>
                    </div>
                    <span className="text-sm font-semibold">{formatCurrency(pm.amount)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, color }: { title: string; value: string; color: string }) {
  return (
    <div className={`rounded-xl shadow p-5 text-white ${color}`}>
      <p className="text-sm opacity-90">{title}</p>
      <p className="text-2xl font-bold mt-1">{value}</p>
    </div>
  );
}
