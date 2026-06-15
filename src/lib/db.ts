import type { Product, Customer, Sale, Payment, StockTransaction, Settings } from './types';

const DB_NAME = 'installment-manager';
const DB_VERSION = 1;

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('products')) {
        db.createObjectStore('products', { keyPath: 'id', autoIncrement: true });
      }
      if (!db.objectStoreNames.contains('customers')) {
        db.createObjectStore('customers', { keyPath: 'id', autoIncrement: true });
      }
      if (!db.objectStoreNames.contains('sales')) {
        db.createObjectStore('sales', { keyPath: 'id', autoIncrement: true });
      }
      if (!db.objectStoreNames.contains('payments')) {
        db.createObjectStore('payments', { keyPath: 'id', autoIncrement: true });
      }
      if (!db.objectStoreNames.contains('stockTransactions')) {
        db.createObjectStore('stockTransactions', { keyPath: 'id', autoIncrement: true });
      }
      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getAll<T>(storeName: string): Promise<T[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result as T[]);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}

async function getById<T>(storeName: string, id: number): Promise<T | undefined> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.get(id);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}

async function add<T>(storeName: string, item: T): Promise<number> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.add(item);
    req.onsuccess = () => resolve(req.result as number);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}

async function update<T>(storeName: string, item: T): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    store.put(item);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => reject(tx.error);
  });
}

async function remove(storeName: string, id: number): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    store.delete(id);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => reject(tx.error);
  });
}

async function clearStore(storeName: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    store.clear();
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => reject(tx.error);
  });
}

// Data access layer

export async function getProducts(): Promise<Product[]> {
  return getAll<Product>('products');
}

export async function getProduct(id: number): Promise<Product | undefined> {
  return getById<Product>('products', id);
}

export async function addProduct(product: Omit<Product, 'id'>): Promise<number> {
  return add('products', product);
}

export async function updateProduct(product: Product): Promise<void> {
  return update('products', product);
}

export async function deleteProduct(id: number): Promise<void> {
  return remove('products', id);
}

export async function getCustomers(): Promise<Customer[]> {
  return getAll<Customer>('customers');
}

export async function getCustomer(id: number): Promise<Customer | undefined> {
  return getById<Customer>('customers', id);
}

export async function addCustomer(customer: Omit<Customer, 'id'>): Promise<number> {
  return add('customers', customer);
}

export async function updateCustomer(customer: Customer): Promise<void> {
  return update('customers', customer);
}

export async function deleteCustomer(id: number): Promise<void> {
  return remove('customers', id);
}

export async function getSales(): Promise<Sale[]> {
  return getAll<Sale>('sales');
}

export async function getSale(id: number): Promise<Sale | undefined> {
  return getById<Sale>('sales', id);
}

export async function addSale(sale: Omit<Sale, 'id'>): Promise<number> {
  return add('sales', sale);
}

export async function updateSale(sale: Sale): Promise<void> {
  return update('sales', sale);
}

export async function deleteSale(id: number): Promise<void> {
  return remove('sales', id);
}

export async function getPayments(): Promise<Payment[]> {
  return getAll<Payment>('payments');
}

export async function addPayment(payment: Omit<Payment, 'id'>): Promise<number> {
  return add('payments', payment);
}

export async function updatePayment(payment: Payment): Promise<void> {
  return update('payments', payment);
}

export async function getStockTransactions(): Promise<StockTransaction[]> {
  return getAll<StockTransaction>('stockTransactions');
}

export async function addStockTransaction(tx: Omit<StockTransaction, 'id'>): Promise<number> {
  return add('stockTransactions', tx);
}

export async function getSettings(): Promise<Settings | null> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('settings', 'readonly');
    const store = tx.objectStore('settings');
    const req = store.get('app');
    req.onsuccess = () => resolve((req.result as Settings | undefined) ?? null);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}

export async function saveSettings(settings: Settings): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('settings', 'readwrite');
    const store = tx.objectStore('settings');
    store.put({ id: 'app', ...settings });
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => reject(tx.error);
  });
}

// Export/Import
export async function exportAllData(): Promise<string> {
  const [products, customers, sales, payments, stockTransactions, settings] = await Promise.all([
    getProducts(), getCustomers(), getSales(), getPayments(), getStockTransactions(), getSettings(),
  ]);
  return JSON.stringify({ products, customers, sales, payments, stockTransactions, settings, exportDate: new Date().toISOString() }, null, 2);
}

export async function importAllData(jsonStr: string): Promise<void> {
  const data = JSON.parse(jsonStr);
  const stores = ['products', 'customers', 'sales', 'payments', 'stockTransactions'] as const;
  for (const store of stores) {
    await clearStore(store);
    if (data[store] && Array.isArray(data[store])) {
      const db = await openDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(store, 'readwrite');
        const os = tx.objectStore(store);
        for (const item of data[store]) {
          os.add(item);
        }
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onerror = () => reject(tx.error);
      });
    }
  }
  if (data.settings) {
    await saveSettings(data.settings);
  }
}

export async function initializeSettings(): Promise<Settings> {
  const existing = await getSettings();
  if (existing) return existing;
  const defaults = { defaultInstallmentMonths: 12, interestRate: 40, language: 'en' as const, dueDay: 10 };
  await saveSettings(defaults);
  return defaults;
}
