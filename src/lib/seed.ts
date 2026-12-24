import type {
  Category,
  PaymentMethod,
  Product,
  StoreSettings,
  Transaction,
  TransactionItem,
} from '../types/pos';
import { generateInvoiceNo, getLocalDateKey } from './format';

export const DEFAULT_SETTINGS: StoreSettings = {
  id: 'default',
  storeName: 'Kedai Nusantara',
  address: 'Jl. Kaliurang KM 5, Yogyakarta',
  phone: '0812-3456-7890',
  cashierName: 'Kasir Utama',
  receiptFooter: 'Terima kasih telah berbelanja di Kedai Nusantara.',
  taxEnabled: false,
  taxRate: 11,
  paperWidth: '58',
  theme: 'light',
  motif: 'kawung',
  invoiceSeqDate: getLocalDateKey(),
  invoiceSeqNum: 4,
};

export function createSeedCategories(): Category[] {
  const now = Date.now();
  return [
    { id: 'cat_kopi', name: 'Kopi & Teh', icon: 'coffee', createdAt: now - 100000 },
    { id: 'cat_makanan', name: 'Makanan Berat', icon: 'utensils', createdAt: now - 90000 },
    { id: 'cat_camilan', name: 'Camilan', icon: 'cookie', createdAt: now - 80000 },
    { id: 'cat_roti', name: 'Roti & Kue', icon: 'croissant', createdAt: now - 70000 },
    { id: 'cat_kemasan', name: 'Kemasan', icon: 'package', createdAt: now - 60000 },
  ];
}

export function createSeedProducts(): Product[] {
  const now = Date.now();
  return [
    {
      id: 'prd_01',
      sku: 'KOP-001',
      name: 'Kopi Susu Gula Aren',
      categoryId: 'cat_kopi',
      costPrice: 8000,
      price: 18000,
      stock: 42,
      minStock: 10,
      unit: 'cup',
      icon: 'coffee',
      active: true,
      updatedAt: now,
    },
    {
      id: 'prd_02',
      sku: 'KOP-002',
      name: 'Americano Dingin',
      categoryId: 'cat_kopi',
      costPrice: 6000,
      price: 15000,
      stock: 36,
      minStock: 8,
      unit: 'cup',
      icon: 'coffee',
      active: true,
      updatedAt: now,
    },
    {
      id: 'prd_03',
      sku: 'TEH-001',
      name: 'Matcha Latte',
      categoryId: 'cat_kopi',
      costPrice: 11000,
      price: 22000,
      stock: 18,
      minStock: 8,
      unit: 'cup',
      icon: 'leaf',
      active: true,
      updatedAt: now,
    },
    {
      id: 'prd_04',
      sku: 'TEH-002',
      name: 'Es Teh Tarik',
      categoryId: 'cat_kopi',
      costPrice: 4500,
      price: 12000,
      stock: 50,
      minStock: 10,
      unit: 'cup',
      icon: 'cup-soda',
      active: true,
      updatedAt: now,
    },
    {
      id: 'prd_05',
      sku: 'MNM-001',
      name: 'Es Jeruk Peras',
      categoryId: 'cat_kopi',
      costPrice: 4000,
      price: 10000,
      stock: 28,
      minStock: 8,
      unit: 'cup',
      icon: 'cup-soda',
      active: true,
      updatedAt: now,
    },
    {
      id: 'prd_06',
      sku: 'MKN-001',
      name: 'Nasi Goreng Kampung',
      categoryId: 'cat_makanan',
      costPrice: 13000,
      price: 25000,
      stock: 22,
      minStock: 6,
      unit: 'porsi',
      icon: 'utensils',
      active: true,
      updatedAt: now,
    },
    {
      id: 'prd_07',
      sku: 'MKN-002',
      name: 'Mie Tek-Tek Spesial',
      categoryId: 'cat_makanan',
      costPrice: 11000,
      price: 22000,
      stock: 6,
      minStock: 8,
      unit: 'porsi',
      icon: 'soup',
      active: true,
      updatedAt: now,
    },
    {
      id: 'prd_08',
      sku: 'MKN-003',
      name: 'Ayam Geprek Sambal Bawang',
      categoryId: 'cat_makanan',
      costPrice: 12500,
      price: 24000,
      stock: 16,
      minStock: 6,
      unit: 'porsi',
      icon: 'flame',
      active: true,
      updatedAt: now,
    },
    {
      id: 'prd_09',
      sku: 'CML-001',
      name: 'Pisang Goreng Keju',
      categoryId: 'cat_camilan',
      costPrice: 6500,
      price: 15000,
      stock: 19,
      minStock: 6,
      unit: 'porsi',
      icon: 'cookie',
      active: true,
      updatedAt: now,
    },
    {
      id: 'prd_10',
      sku: 'CML-002',
      name: 'Tahu Walik Crispy',
      categoryId: 'cat_camilan',
      costPrice: 6000,
      price: 14000,
      stock: 4,
      minStock: 8,
      unit: 'porsi',
      icon: 'flame',
      active: true,
      updatedAt: now,
    },
    {
      id: 'prd_11',
      sku: 'RTI-001',
      name: 'Roti Bakar Cokelat',
      categoryId: 'cat_roti',
      costPrice: 7000,
      price: 16000,
      stock: 25,
      minStock: 6,
      unit: 'porsi',
      icon: 'sandwich',
      active: true,
      updatedAt: now,
    },
    {
      id: 'prd_12',
      sku: 'RTI-002',
      name: 'Croissant Butter',
      categoryId: 'cat_roti',
      costPrice: 9500,
      price: 20000,
      stock: 12,
      minStock: 5,
      unit: 'pcs',
      icon: 'croissant',
      active: true,
      updatedAt: now,
    },
    {
      id: 'prd_13',
      sku: 'KMS-001',
      name: 'Keripik Singkong Balado',
      categoryId: 'cat_kemasan',
      costPrice: 8000,
      price: 15000,
      stock: 30,
      minStock: 8,
      unit: 'bks',
      icon: 'package',
      active: true,
      updatedAt: now,
    },
    {
      id: 'prd_14',
      sku: 'KMS-002',
      name: 'Kopi Bubuk Robusta 250g',
      categoryId: 'cat_kemasan',
      costPrice: 28000,
      price: 45000,
      stock: 0,
      minStock: 5,
      unit: 'bks',
      icon: 'shopping-bag',
      active: true,
      updatedAt: now,
    },
  ];
}

export function createSeedTransactions(products: Product[]): Transaction[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  const buildTx = (
    id: string,
    daysAgo: number,
    hour: number,
    minute: number,
    seq: number,
    method: PaymentMethod,
    picks: Array<[string, number]>,
    discountAmount = 0,
    note = ''
  ): Transaction => {
    const dt = new Date();
    dt.setDate(dt.getDate() - daysAgo);
    dt.setHours(hour, minute, 0, 0);
    const ts = dt.getTime();
    const dateKey = getLocalDateKey(ts);
    const items: TransactionItem[] = picks
      .map(([pid, qty]) => {
        const p = byId.get(pid);
        if (!p) return null;
        return {
          productId: p.id,
          name: p.name,
          sku: p.sku,
          price: p.price,
          costPrice: p.costPrice,
          unit: p.unit,
          qty,
          lineTotal: p.price * qty,
        };
      })
      .filter((x): x is TransactionItem => x !== null);

    const subtotal = items.reduce((sum, i) => sum + i.lineTotal, 0);
    const totalCost = items.reduce((sum, i) => sum + i.costPrice * i.qty, 0);
    const total = Math.max(0, subtotal - discountAmount);
    const amountPaid = method === 'Tunai' ? Math.ceil(total / 50000) * 50000 : total;

    return {
      id,
      invoiceNo: generateInvoiceNo(dateKey, seq),
      timestamp: ts,
      dateKey,
      items,
      subtotal,
      discountType: 'nominal',
      discountValue: discountAmount,
      discountAmount,
      taxEnabled: false,
      taxRate: 11,
      taxAmount: 0,
      total,
      totalCost,
      grossProfit: total - totalCost,
      paymentMethod: method,
      amountPaid,
      changeAmount: Math.max(0, amountPaid - total),
      note,
      cashierName: 'Kasir Utama',
    };
  };

  return [
    buildTx('tx_seed_01', 6, 9, 15, 1, 'Tunai', [['prd_01', 2], ['prd_12', 1]]),
    buildTx('tx_seed_02', 6, 13, 42, 2, 'QRIS', [['prd_06', 2], ['prd_04', 2], ['prd_09', 1]]),
    buildTx('tx_seed_03', 5, 10, 20, 1, 'QRIS', [['prd_01', 3], ['prd_11', 2]]),
    buildTx('tx_seed_04', 5, 16, 10, 2, 'Transfer', [['prd_13', 3], ['prd_03', 2]]),
    buildTx('tx_seed_05', 4, 12, 5, 1, 'Tunai', [['prd_08', 2], ['prd_05', 2], ['prd_10', 1]]),
    buildTx('tx_seed_06', 4, 19, 30, 2, 'QRIS', [['prd_07', 2], ['prd_01', 2]]),
    buildTx('tx_seed_07', 3, 11, 18, 1, 'Tunai', [['prd_02', 2], ['prd_11', 1], ['prd_12', 2]]),
    buildTx('tx_seed_08', 3, 15, 45, 2, 'QRIS', [['prd_01', 4], ['prd_09', 2]], 5000, 'Promo sore'),
    buildTx('tx_seed_09', 2, 9, 50, 1, 'Transfer', [['prd_06', 3], ['prd_04', 3]]),
    buildTx('tx_seed_10', 2, 17, 22, 2, 'QRIS', [['prd_03', 2], ['prd_10', 2], ['prd_13', 1]]),
    buildTx('tx_seed_11', 1, 10, 12, 1, 'Tunai', [['prd_01', 2], ['prd_02', 1], ['prd_12', 1]]),
    buildTx('tx_seed_12', 1, 14, 35, 2, 'QRIS', [['prd_08', 2], ['prd_06', 1], ['prd_05', 3]]),
    buildTx('tx_seed_13', 0, 8, 45, 1, 'QRIS', [['prd_01', 2], ['prd_11', 1]]),
    buildTx('tx_seed_14', 0, 10, 28, 2, 'Tunai', [['prd_06', 1], ['prd_04', 1], ['prd_09', 1]]),
    buildTx('tx_seed_15', 0, 11, 52, 3, 'Transfer', [['prd_03', 2], ['prd_13', 2]], 0, 'Meja 3'),
  ];
}
