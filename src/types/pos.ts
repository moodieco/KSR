export type PaymentMethod = 'Tunai' | 'QRIS' | 'Transfer';
export type DiscountType = 'nominal' | 'persen';
export type MotifPattern = 'kawung' | 'parang' | 'anyaman' | 'megamendung' | 'polos';
export type PaperWidth = '58' | '80';
export type TabId = 'kasir' | 'produk' | 'riwayat' | 'laporan' | 'pengaturan';

export type ProductIconKey =
  | 'coffee'
  | 'cup-soda'
  | 'utensils'
  | 'croissant'
  | 'cookie'
  | 'flame'
  | 'leaf'
  | 'package'
  | 'shopping-bag'
  | 'sparkles'
  | 'soup'
  | 'sandwich';

export interface Category {
  id: string;
  name: string;
  icon: ProductIconKey;
  createdAt: number;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  categoryId: string;
  costPrice: number; // harga modal
  price: number; // harga jual
  stock: number;
  minStock: number;
  unit: string;
  icon: ProductIconKey;
  active: boolean;
  updatedAt: number;
}

export interface CartItem {
  productId: string;
  name: string;
  sku: string;
  price: number;
  costPrice: number;
  unit: string;
  qty: number;
  icon: ProductIconKey;
}

export interface TransactionItem {
  productId: string;
  name: string;
  sku: string;
  price: number;
  costPrice: number;
  unit: string;
  qty: number;
  lineTotal: number;
}

export interface Transaction {
  id: string;
  invoiceNo: string;
  timestamp: number;
  dateKey: string; // YYYY-MM-DD local timezone
  items: TransactionItem[];
  subtotal: number;
  discountType: DiscountType;
  discountValue: number;
  discountAmount: number;
  taxEnabled: boolean;
  taxRate: number;
  taxAmount: number;
  total: number;
  totalCost: number;
  grossProfit: number;
  paymentMethod: PaymentMethod;
  amountPaid: number;
  changeAmount: number;
  note: string;
  cashierName: string;
}

export interface StoreSettings {
  id: 'default';
  storeName: string;
  address: string;
  phone: string;
  cashierName: string;
  receiptFooter: string;
  taxEnabled: boolean;
  taxRate: number;
  paperWidth: PaperWidth;
  theme: 'light' | 'dark';
  motif: MotifPattern;
  invoiceSeqDate: string;
  invoiceSeqNum: number;
}

export interface CartDraft {
  id: 'active';
  items: CartItem[];
  discountType: DiscountType;
  discountValue: number;
  paymentMethod: PaymentMethod;
  note: string;
  applyTax: boolean;
}

export interface BackupPayload {
  version: number;
  exportedAt: number;
  app: 'kasir-umkm-pos';
  categories: Category[];
  products: Product[];
  transactions: Transaction[];
  settings: StoreSettings;
}
