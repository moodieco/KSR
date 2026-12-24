import type {
  BackupPayload,
  CartDraft,
  Category,
  Product,
  StoreSettings,
  Transaction,
} from '../types/pos';
import {
  DEFAULT_SETTINGS,
  createSeedCategories,
  createSeedProducts,
  createSeedTransactions,
} from './seed';
import { getLocalDateKey } from './format';

const DB_NAME = 'kasir-umkm-pos-db';
const DB_VERSION = 1;

const STORES = {
  categories: 'categories',
  products: 'products',
  transactions: 'transactions',
  settings: 'settings',
  cart: 'cart',
} as const;

let dbPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak didukung di peramban ini.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORES.categories)) {
        db.createObjectStore(STORES.categories, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.products)) {
        const store = db.createObjectStore(STORES.products, { keyPath: 'id' });
        store.createIndex('categoryId', 'categoryId', { unique: false });
        store.createIndex('sku', 'sku', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.transactions)) {
        const store = db.createObjectStore(STORES.transactions, { keyPath: 'id' });
        store.createIndex('dateKey', 'dateKey', { unique: false });
        store.createIndex('timestamp', 'timestamp', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.settings)) {
        db.createObjectStore(STORES.settings, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.cart)) {
        db.createObjectStore(STORES.cart, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error || new Error('Gagal membuka database lokal.'));
    };
  });

  return dbPromise;
}

function getAll<T>(db: IDBDatabase, storeName: string): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve((req.result as T[]) || []);
    req.onerror = () => reject(req.error);
  });
}

function getOne<T>(db: IDBDatabase, storeName: string, key: string): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

function putOne<T>(db: IDBDatabase, storeName: string, value: T): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function deleteOne(db: IDBDatabase, storeName: string, key: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export interface LoadedPosData {
  categories: Category[];
  products: Product[];
  transactions: Transaction[];
  settings: StoreSettings;
  cart: CartDraft;
}

const DEFAULT_CART: CartDraft = {
  id: 'active',
  items: [],
  discountType: 'nominal',
  discountValue: 0,
  paymentMethod: 'Tunai',
  note: '',
  applyTax: false,
};

export async function initializeDatabase(): Promise<LoadedPosData> {
  const db = await openDatabase();
  const [existingSettings, existingCategories, existingProducts, existingTransactions, existingCart] =
    await Promise.all([
      getOne<StoreSettings>(db, STORES.settings, 'default'),
      getAll<Category>(db, STORES.categories),
      getAll<Product>(db, STORES.products),
      getAll<Transaction>(db, STORES.transactions),
      getOne<CartDraft>(db, STORES.cart, 'active'),
    ]);

  // First-time bootstrap: seed authentic Indonesian UMKM sample dataset
  if (!existingSettings) {
    const categories = createSeedCategories();
    const products = createSeedProducts();
    const transactions = createSeedTransactions(products);
    const settings: StoreSettings = {
      ...DEFAULT_SETTINGS,
      invoiceSeqDate: getLocalDateKey(),
      invoiceSeqNum: 4,
    };

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(
        [STORES.categories, STORES.products, STORES.transactions, STORES.settings, STORES.cart],
        'readwrite'
      );
      categories.forEach((c) => tx.objectStore(STORES.categories).put(c));
      products.forEach((p) => tx.objectStore(STORES.products).put(p));
      transactions.forEach((t) => tx.objectStore(STORES.transactions).put(t));
      tx.objectStore(STORES.settings).put(settings);
      tx.objectStore(STORES.cart).put(DEFAULT_CART);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

    return {
      categories,
      products,
      transactions: [...transactions].sort((a, b) => b.timestamp - a.timestamp),
      settings,
      cart: DEFAULT_CART,
    };
  }

  return {
    categories: existingCategories.sort((a, b) => a.createdAt - b.createdAt),
    products: existingProducts.sort((a, b) => a.name.localeCompare(b.name, 'id')),
    transactions: existingTransactions.sort((a, b) => b.timestamp - a.timestamp),
    settings: { ...DEFAULT_SETTINGS, ...existingSettings },
    cart: existingCart || { ...DEFAULT_CART, applyTax: existingSettings.taxEnabled },
  };
}

export async function saveSettings(settings: StoreSettings): Promise<void> {
  const db = await openDatabase();
  await putOne(db, STORES.settings, settings);
}

export async function saveCartDraft(cart: CartDraft): Promise<void> {
  const db = await openDatabase();
  await putOne(db, STORES.cart, cart);
  try {
    localStorage.setItem('kasir-umkm-cart-backup', JSON.stringify(cart));
  } catch {
    // ignore storage quota issues
  }
}

export async function saveCategory(category: Category): Promise<void> {
  const db = await openDatabase();
  await putOne(db, STORES.categories, category);
}

export async function removeCategory(id: string): Promise<void> {
  const db = await openDatabase();
  await deleteOne(db, STORES.categories, id);
}

export async function saveProduct(product: Product): Promise<void> {
  const db = await openDatabase();
  await putOne(db, STORES.products, product);
}

export async function removeProduct(id: string): Promise<void> {
  const db = await openDatabase();
  await deleteOne(db, STORES.products, id);
}

/**
 * Atomic checkout transaction: saves transaction, decrements product stock,
 * updates daily invoice sequence, and clears active cart inside a single IDB transaction.
 */
export async function commitCheckoutTransaction(
  transaction: Transaction,
  updatedProducts: Product[],
  updatedSettings: StoreSettings,
  clearedCart: CartDraft
): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(
      [STORES.transactions, STORES.products, STORES.settings, STORES.cart],
      'readwrite'
    );
    tx.objectStore(STORES.transactions).put(transaction);
    const productStore = tx.objectStore(STORES.products);
    updatedProducts.forEach((p) => productStore.put(p));
    tx.objectStore(STORES.settings).put(updatedSettings);
    tx.objectStore(STORES.cart).put(clearedCart);

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Transaksi gagal disimpan.'));
  });
}

/**
 * Atomic void/delete transaction with optional stock restoration.
 */
export async function deleteTransactionAtomic(
  txId: string,
  restockedProducts: Product[]
): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORES.transactions, STORES.products], 'readwrite');
    tx.objectStore(STORES.transactions).delete(txId);
    const productStore = tx.objectStore(STORES.products);
    restockedProducts.forEach((p) => productStore.put(p));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function exportFullBackup(): Promise<BackupPayload> {
  const db = await openDatabase();
  const [categories, products, transactions, settings] = await Promise.all([
    getAll<Category>(db, STORES.categories),
    getAll<Product>(db, STORES.products),
    getAll<Transaction>(db, STORES.transactions),
    getOne<StoreSettings>(db, STORES.settings, 'default'),
  ]);
  return {
    version: 1,
    exportedAt: Date.now(),
    app: 'kasir-umkm-pos',
    categories,
    products,
    transactions,
    settings: settings || DEFAULT_SETTINGS,
  };
}

export async function restoreFullBackup(payload: BackupPayload): Promise<LoadedPosData> {
  if (
    !payload ||
    payload.app !== 'kasir-umkm-pos' ||
    !Array.isArray(payload.categories) ||
    !Array.isArray(payload.products) ||
    !Array.isArray(payload.transactions)
  ) {
    throw new Error('Format berkas cadangan tidak valid.');
  }

  const db = await openDatabase();
  const mergedSettings: StoreSettings = { ...DEFAULT_SETTINGS, ...(payload.settings || {}) };
  const cleanCart: CartDraft = { ...DEFAULT_CART, applyTax: mergedSettings.taxEnabled };

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(
      [STORES.categories, STORES.products, STORES.transactions, STORES.settings, STORES.cart],
      'readwrite'
    );
    Object.values(STORES).forEach((s) => tx.objectStore(s).clear());
    payload.categories.forEach((c) => tx.objectStore(STORES.categories).put(c));
    payload.products.forEach((p) => tx.objectStore(STORES.products).put(p));
    payload.transactions.forEach((t) => tx.objectStore(STORES.transactions).put(t));
    tx.objectStore(STORES.settings).put(mergedSettings);
    tx.objectStore(STORES.cart).put(cleanCart);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  return {
    categories: [...payload.categories].sort((a, b) => a.createdAt - b.createdAt),
    products: [...payload.products].sort((a, b) => a.name.localeCompare(b.name, 'id')),
    transactions: [...payload.transactions].sort((a, b) => b.timestamp - a.timestamp),
    settings: mergedSettings,
    cart: cleanCart,
  };
}

export async function resetToSeedData(currentTheme?: 'light' | 'dark'): Promise<LoadedPosData> {
  const db = await openDatabase();
  const categories = createSeedCategories();
  const products = createSeedProducts();
  const transactions = createSeedTransactions(products);
  const settings: StoreSettings = {
    ...DEFAULT_SETTINGS,
    theme: currentTheme || DEFAULT_SETTINGS.theme,
    invoiceSeqDate: getLocalDateKey(),
    invoiceSeqNum: 4,
  };
  const cart: CartDraft = { ...DEFAULT_CART, applyTax: settings.taxEnabled };

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(
      [STORES.categories, STORES.products, STORES.transactions, STORES.settings, STORES.cart],
      'readwrite'
    );
    Object.values(STORES).forEach((s) => tx.objectStore(s).clear());
    categories.forEach((c) => tx.objectStore(STORES.categories).put(c));
    products.forEach((p) => tx.objectStore(STORES.products).put(p));
    transactions.forEach((t) => tx.objectStore(STORES.transactions).put(t));
    tx.objectStore(STORES.settings).put(settings);
    tx.objectStore(STORES.cart).put(cart);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  return {
    categories,
    products,
    transactions: [...transactions].sort((a, b) => b.timestamp - a.timestamp),
    settings,
    cart,
  };
}
