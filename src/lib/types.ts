export interface Product {
  id: number;
  name: string;
  purchasePrice: number;
  salePrice: number;
  stock: number;
  createdAt: string;
}

export interface Customer {
  id: number;
  name: string;
  phone: string;
  address: string;
  guarantors: string[];
  createdAt: string;
}

export interface SaleItem {
  productId: number;
  productName: string;
  quantity: number;
  price: number;
}

export interface Sale {
  id: number;
  type: 'cash' | 'installment';
  customerId?: number;
  customerName: string;
  customerPhone?: string;
  items: SaleItem[];
  totalAmount: number;
  interestAmount: number;
  totalWithInterest: number;
  installmentMonths: number;
  monthlyPayment: number;
  saleDate: string;
  dueDay: number;
  status: 'active' | 'completed' | 'defaulted';
}

export interface Payment {
  id: number;
  saleId: number;
  monthNumber: number;
  dueDate: string;
  paidDate?: string;
  amount: number;
  status: 'pending' | 'paid' | 'late';
}

export interface StockTransaction {
  id: number;
  productId: number;
  type: 'purchase' | 'sale' | 'adjustment';
  quantity: number;
  referenceId: number;
  date: string;
  note: string;
}

export interface AppData {
  products: Product[];
  customers: Customer[];
  sales: Sale[];
  payments: Payment[];
  stockTransactions: StockTransaction[];
  settings: Settings;
}

export interface Settings {
  defaultInstallmentMonths: number;
  interestRate: number;
  language: 'en' | 'ur';
  dueDay: number;
}

export const DEFAULT_SETTINGS: Settings = {
  defaultInstallmentMonths: 12,
  interestRate: 40,
  language: 'en',
  dueDay: 10,
};
