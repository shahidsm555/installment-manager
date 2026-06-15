import { addProduct, addCustomer, addSale, addPayment, addStockTransaction } from './db';
import { calcInterest, calcMonthlyPayment } from './utils';

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString();
}

function daysLater(dateStr: string, n: number): string {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + n);
  return d.toISOString().split('T')[0];
}

function monthsLater(dateStr: string, n: number, day: number = 10): string {
  const d = new Date(dateStr);
  d.setMonth(d.getMonth() + n);
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return d.toISOString().split('T')[0];
}

function dueOnDay(baseDate: string, monthOffset: number, day: number): string {
  const d = new Date(baseDate);
  d.setMonth(d.getMonth() + monthOffset);
  d.setDate(day);
  return d.toISOString().split('T')[0];
}

export async function seedSampleData() {
  // ── Products ──
  const phone1 = await addProduct({
    name: 'Samsung Galaxy S24', purchasePrice: 85000, salePrice: 105000, stock: 10,
    createdAt: daysAgo(45),
  });
  const phone2 = await addProduct({
    name: 'iPhone 15 Pro Max', purchasePrice: 220000, salePrice: 275000, stock: 5,
    createdAt: daysAgo(45),
  });
  const phone3 = await addProduct({
    name: 'Xiaomi Redmi Note 13', purchasePrice: 35000, salePrice: 45000, stock: 15,
    createdAt: daysAgo(45),
  });
  const phone4 = await addProduct({
    name: 'OPPO Reno 11', purchasePrice: 55000, salePrice: 70000, stock: 8,
    createdAt: daysAgo(30),
  });
  const phone5 = await addProduct({
    name: 'Vivo Y100', purchasePrice: 40000, salePrice: 52000, stock: 12,
    createdAt: daysAgo(30),
  });

  // ── Stock Purchase Transactions ──
  for (const p of [phone1, phone2, phone3, phone4, phone5]) {
    await addStockTransaction({
      productId: p, type: 'purchase', quantity: 20, referenceId: p,
      date: daysAgo(45), note: 'Initial stock purchase',
    });
  }

  // ── Customers ──
  const cust1 = await addCustomer({
    name: 'Shahid Manzoor', phone: '0300-1234567',
    address: 'House #12, Street 5, Gulshan-e-Maymar, Karachi',
    guarantors: ['Ahmed Khan', 'Saeed Ahmed'], createdAt: daysAgo(40),
  });
  const cust2 = await addCustomer({
    name: 'Muhammad Ali', phone: '0312-7654321',
    address: 'Flat #3, Building 7, Clifton, Karachi',
    guarantors: ['Usman Ghani', 'Bilal Hussain'], createdAt: daysAgo(35),
  });
  const cust3 = await addCustomer({
    name: 'Fatima Bibi', phone: '0333-9876543',
    address: 'House #45, Block B, North Nazimabad, Karachi',
    guarantors: ['Zainab Ahmed', 'Hina Shahid'], createdAt: daysAgo(30),
  });
  const cust4 = await addCustomer({
    name: 'Ahmed Raza', phone: '0345-1112233',
    address: 'Shop #8, Market Road, Saddar, Karachi',
    guarantors: ['Tariq Mehmood'], createdAt: daysAgo(25),
  });

  // ── Sale 1: Shahid buys Samsung S24 on installment (30 days ago, 12 months, 40%, due day 10) ──
  const s1day = 10;
  const s1total = 105000;
  const s1interest = calcInterest(s1total, 40);
  const s1grand = s1total + s1interest;
  const s1monthly = calcMonthlyPayment(s1total, 40, 12);
  const s1Date = daysAgo(30);
  const s1Id = await addSale({
    type: 'installment', customerId: cust1, customerName: 'Shahid Manzoor', customerPhone: '0300-1234567',
    items: [{ productId: phone1, productName: 'Samsung Galaxy S24', quantity: 1, price: 105000 }],
    totalAmount: s1total, interestAmount: s1interest, totalWithInterest: s1grand,
    installmentMonths: 12, monthlyPayment: s1monthly, dueDay: s1day, saleDate: s1Date, status: 'active',
  });
  await addStockTransaction({ productId: phone1, type: 'sale', quantity: -1, referenceId: s1Id, date: s1Date, note: `Installment sale #${s1Id}` });
  for (let i = 0; i < 12; i++) {
    const due = dueOnDay(s1Date, i + 1, s1day);
    await addPayment({
      saleId: s1Id, monthNumber: i + 1, dueDate: due, amount: s1monthly,
      status: i < 3 ? 'paid' : 'pending',
      paidDate: i < 3 ? daysLater(due, -2) : undefined,
    });
  }

  // ── Sale 2: Ali buys iPhone on cash (20 days ago) ──
  const s2Id = await addSale({
    type: 'cash', customerId: cust2, customerName: 'Muhammad Ali', customerPhone: '0312-7654321',
    items: [{ productId: phone2, productName: 'iPhone 15 Pro Max', quantity: 1, price: 275000 }],
    totalAmount: 275000, interestAmount: 0, totalWithInterest: 275000,
    installmentMonths: 0, monthlyPayment: 0, dueDay: 0, saleDate: daysAgo(20), status: 'completed',
  });
  await addStockTransaction({ productId: phone2, type: 'sale', quantity: -1, referenceId: s2Id, date: daysAgo(20), note: `Cash sale #${s2Id}` });

  // ── Sale 3: Fatima buys Xiaomi Redmi Note 13 on installment (45 days ago, 10 months, 40%, due day 15) ──
  const s3day = 15;
  const s3total = 45000;
  const s3interest = calcInterest(s3total, 40);
  const s3grand = s3total + s3interest;
  const s3monthly = calcMonthlyPayment(s3total, 40, 10);
  const s3Date = daysAgo(45);
  const s3Id = await addSale({
    type: 'installment', customerId: cust3, customerName: 'Fatima Bibi', customerPhone: '0333-9876543',
    items: [{ productId: phone3, productName: 'Xiaomi Redmi Note 13', quantity: 1, price: 45000 }],
    totalAmount: s3total, interestAmount: s3interest, totalWithInterest: s3grand,
    installmentMonths: 10, monthlyPayment: s3monthly, dueDay: s3day, saleDate: s3Date, status: 'active',
  });
  await addStockTransaction({ productId: phone3, type: 'sale', quantity: -1, referenceId: s3Id, date: s3Date, note: `Installment sale #${s3Id}` });
  for (let i = 0; i < 10; i++) {
    const due = dueOnDay(s3Date, i + 1, s3day);
    const isLate = i === 4;
    const isPaid = i < 4;
    await addPayment({
      saleId: s3Id, monthNumber: i + 1, dueDate: due, amount: s3monthly,
      status: isPaid ? 'paid' : isLate ? 'late' : 'pending',
      paidDate: isPaid ? daysLater(due, -1) : undefined,
    });
  }

  // ── Sale 4: Ahmed buys OPPO Reno 11 on installment (15 days ago, 11 months, due day 20) ──
  const s4day = 20;
  const s4total = 70000;
  const s4interest = calcInterest(s4total, 40);
  const s4grand = s4total + s4interest;
  const s4monthly = calcMonthlyPayment(s4total, 40, 11);
  const s4Date = daysAgo(15);
  const s4Id = await addSale({
    type: 'installment', customerId: cust4, customerName: 'Ahmed Raza', customerPhone: '0345-1112233',
    items: [{ productId: phone4, productName: 'OPPO Reno 11', quantity: 1, price: 70000 }],
    totalAmount: s4total, interestAmount: s4interest, totalWithInterest: s4grand,
    installmentMonths: 11, monthlyPayment: s4monthly, dueDay: s4day, saleDate: s4Date, status: 'active',
  });
  await addStockTransaction({ productId: phone4, type: 'sale', quantity: -1, referenceId: s4Id, date: daysAgo(15), note: `Installment sale #${s4Id}` });
  // First payment just paid (due on 20th)
  await addPayment({ saleId: s4Id, monthNumber: 1, dueDate: dueOnDay(s4Date, 1, s4day), amount: s4monthly, status: 'paid', paidDate: daysAgo(1) });
  for (let i = 1; i < 11; i++) {
    await addPayment({ saleId: s4Id, monthNumber: i + 1, dueDate: dueOnDay(s4Date, i + 1, s4day), amount: s4monthly, status: 'pending' });
  }

  // ── Sale 5: Shahid also buys Vivo Y100 cash for second phone (10 days ago) ──
  const s5Id = await addSale({
    type: 'cash', customerId: cust1, customerName: 'Shahid Manzoor', customerPhone: '0300-1234567',
    items: [{ productId: phone5, productName: 'Vivo Y100', quantity: 1, price: 52000 }],
    totalAmount: 52000, interestAmount: 0, totalWithInterest: 52000,
    installmentMonths: 0, monthlyPayment: 0, dueDay: 0, saleDate: daysAgo(10), status: 'completed',
  });
  await addStockTransaction({ productId: phone5, type: 'sale', quantity: -1, referenceId: s5Id, date: daysAgo(10), note: `Cash sale #${s5Id}` });

  return {
    products: [phone1, phone2, phone3, phone4, phone5],
    customers: [cust1, cust2, cust3, cust4],
    sales: [s1Id, s2Id, s3Id, s4Id, s5Id],
  };
}
