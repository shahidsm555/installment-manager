import type { Sale, Payment } from './types';

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amount);
}

export function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function calcInterest(amount: number, rate: number): number {
  return Math.round(amount * rate / 100);
}

export function calcMonthlyPayment(amount: number, rate: number, months: number): number {
  const total = amount + calcInterest(amount, rate);
  return Math.ceil(total / months);
}

export function generatePayments(saleId: number, totalWithInterest: number, months: number, startDate: string, dueDay: number = 10): Omit<Payment, 'id'>[] {
  const payments: Omit<Payment, 'id'>[] = [];
  const baseMonthly = Math.floor(totalWithInterest / months);
  const remainder = totalWithInterest - baseMonthly * months;
  const start = new Date(startDate);

  for (let i = 0; i < months; i++) {
    const dueDate = new Date(start.getFullYear(), start.getMonth() + i + 1, dueDay);
    if (dueDate <= start) {
      dueDate.setMonth(dueDate.getMonth() + 1);
    }
    const amount = i === months - 1 ? baseMonthly + remainder : baseMonthly;
    payments.push({
      saleId,
      monthNumber: i + 1,
      dueDate: dueDate.toISOString().split('T')[0],
      amount,
      status: 'pending',
    });
  }
  return payments;
}

export function getLatePayments(payments: Payment[]): Payment[] {
  const today = new Date().toISOString().split('T')[0];
  return payments.filter(p => p.status === 'pending' && p.dueDate < today);
}

export function getDuePayments(payments: Payment[]): Payment[] {
  const today = new Date().toISOString().split('T')[0];
  return payments.filter(p => p.status === 'pending' && p.dueDate >= today);
}

export function daysOverdue(dueDate: string): number {
  const today = new Date();
  const due = new Date(dueDate);
  return Math.max(0, Math.floor((today.getTime() - due.getTime()) / (1000 * 60 * 60 * 24)));
}

export function getSaleStatus(sale: Sale, allPayments: Payment[]): 'active' | 'completed' | 'defaulted' {
  const salePayments = allPayments.filter(p => p.saleId === sale.id);
  const allPaid = salePayments.every(p => p.status === 'paid');
  const anyLate = salePayments.some(p => p.status === 'late');
  if (allPaid) return 'completed';
  if (anyLate) return 'defaulted';
  return 'active';
}

export function calcProfitLoss(sales: Sale[], payments: Payment[], purchaseCost: number) {
  const totalRevenue = sales.reduce((sum, s) => sum + s.totalWithInterest, 0);
  const totalCollected = payments.filter(p => p.status === 'paid').reduce((sum, p) => sum + p.amount, 0);
  const totalPending = sales.reduce((sum, s) => sum + s.totalWithInterest, 0) - totalCollected;
  return { totalRevenue, totalCollected, totalPending, totalExpenses: Math.abs(purchaseCost), grossProfit: totalCollected - Math.abs(purchaseCost) };
}
