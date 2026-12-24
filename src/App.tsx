import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Clock,
  Moon,
  Package,
  ReceiptText,
  Settings,
  Sun,
  WifiOff,
} from 'lucide-react';
import { registerSW } from 'virtual:pwa-register';
import type {
  BackupPayload,
  CartDraft,
  Category,
  Product,
  StoreSettings,
  TabId,
  Transaction,
  TransactionItem,
} from './types/pos';
import {
  commitCheckoutTransaction,
  deleteTransactionAtomic,
  initializeDatabase,
  removeCategory,
  removeProduct,
  resetToSeedData,
  restoreFullBackup,
  saveCartDraft,
  saveCategory,
  saveProduct,
  saveSettings,
} from './lib/db';
import { generateInvoiceNo, getLocalDateKey } from './lib/format';
import { DEFAULT_SETTINGS } from './lib/seed';
import { CashierView } from './views/CashierView';
import { ProductsView } from './views/ProductsView';
import { HistoryView } from './views/HistoryView';
import { ReportsView } from './views/ReportsView';
import { SettingsView } from './views/SettingsView';
import { ReceiptModal } from './components/ReceiptModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ToastStack, type ToastMessage } from './components/Toast';
import { useOnlineStatus } from './hooks/useOnlineStatus';

const NAV_ITEMS: Array<{ id: TabId; label: string; Icon: typeof ReceiptText }> = [
  { id: 'kasir', label: 'Kasir', Icon: ReceiptText },
  { id: 'produk', label: 'Produk', Icon: Package },
  { id: 'riwayat', label: 'Riwayat', Icon: Clock },
  { id: 'laporan', label: 'Laporan', Icon: BarChart3 },
  { id: 'pengaturan', label: 'Pengaturan', Icon: Settings },
];

export default function App() {
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>('kasir');

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [cart, setCart] = useState<CartDraft>({
    id: 'active',
    items: [],
    discountType: 'nominal',
    discountValue: 0,
    paymentMethod: 'Tunai',
    note: '',
    applyTax: false,
  });

  const [receiptTx, setReceiptTx] = useState<Transaction | null>(null);
  const [receiptTitle, setReceiptTitle] = useState<string>('Struk Transaksi');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastSeq = useRef(0);
  const isOnline = useOnlineStatus();

  const notify = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = ++toastSeq.current;
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2800);
  }, []);

  // Register PWA Service Worker
  useEffect(() => {
    try {
      registerSW({ immediate: true });
    } catch {
      // safe no-op if SW unsupported in restricted context
    }
  }, []);

  // Load IndexedDB dataset on mount
  useEffect(() => {
    let active = true;
    initializeDatabase()
      .then((data) => {
        if (!active) return;
        setCategories(data.categories);
        setProducts(data.products);
        setTransactions(data.transactions);
        setSettings(data.settings);
        setCart(data.cart);
        setReady(true);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'Gagal memuat penyimpanan lokal.');
        setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Sync dark mode class and browser theme-color meta tag
  useEffect(() => {
    const rootEl = document.documentElement;
    if (settings.theme === 'dark') {
      rootEl.classList.add('dark');
    } else {
      rootEl.classList.remove('dark');
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', settings.theme === 'dark' ? '#1E2530' : '#E6EBF1');
    }
  }, [settings.theme]);

  const handleUpdateCart = useCallback((next: CartDraft) => {
    setCart(next);
    saveCartDraft(next).catch(() => {});
  }, []);

  const handleSaveSettings = useCallback(async (next: StoreSettings) => {
    setSettings(next);
    await saveSettings(next);
    // Keep cart tax toggle synced when store tax preference turns on/off
    setCart((prev) => {
      const updated = { ...prev, applyTax: next.taxEnabled };
      saveCartDraft(updated).catch(() => {});
      return updated;
    });
  }, []);

  const handleToggleTheme = useCallback(async () => {
    const nextTheme = settings.theme === 'dark' ? 'light' : 'dark';
    const next = { ...settings, theme: nextTheme } as StoreSettings;
    setSettings(next);
    await saveSettings(next);
  }, [settings]);

  const handleCheckout = useCallback(
    async (amountPaid: number) => {
      if (cart.items.length === 0) return;

      const productMap = new Map(products.map((p) => [p.id, p]));
      const items: TransactionItem[] = [];
      const updatedProducts: Product[] = [];

      // Validate stock atomically before saving
      for (const item of cart.items) {
        const prod = productMap.get(item.productId);
        if (!prod || prod.stock < item.qty) {
          notify(
            `Stok "${item.name}" tidak mencukupi.`,
            'error'
          );
          return;
        }
        items.push({
          productId: item.productId,
          name: item.name,
          sku: item.sku,
          price: item.price,
          costPrice: item.costPrice,
          unit: item.unit,
          qty: item.qty,
          lineTotal: item.price * item.qty,
        });
        updatedProducts.push({
          ...prod,
          stock: prod.stock - item.qty,
          updatedAt: Date.now(),
        });
      }

      const now = Date.now();
      const dateKey = getLocalDateKey(now);
      const seqNum = settings.invoiceSeqDate === dateKey ? settings.invoiceSeqNum : 1;
      const invoiceNo = generateInvoiceNo(dateKey, seqNum);

      const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
      const totalCost = items.reduce((s, i) => s + i.costPrice * i.qty, 0);
      const rawDiscount =
        cart.discountType === 'persen'
          ? Math.round((subtotal * Math.min(100, Math.max(0, cart.discountValue))) / 100)
          : Math.max(0, cart.discountValue);
      const discountAmount = Math.min(subtotal, rawDiscount);
      const afterDiscount = Math.max(0, subtotal - discountAmount);
      const taxEnabled = settings.taxEnabled && cart.applyTax;
      const taxAmount = taxEnabled ? Math.round((afterDiscount * settings.taxRate) / 100) : 0;
      const total = afterDiscount + taxAmount;
      const paid = cart.paymentMethod === 'Tunai' ? amountPaid : total;
      const changeAmount = Math.max(0, paid - total);

      const tx: Transaction = {
        id: `tx_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        invoiceNo,
        timestamp: now,
        dateKey,
        items,
        subtotal,
        discountType: cart.discountType,
        discountValue: cart.discountValue,
        discountAmount,
        taxEnabled,
        taxRate: settings.taxRate,
        taxAmount,
        total,
        totalCost,
        grossProfit: Math.max(0, afterDiscount) - totalCost,
        paymentMethod: cart.paymentMethod,
        amountPaid: paid,
        changeAmount,
        note: cart.note.trim(),
        cashierName: settings.cashierName,
      };

      const nextSettings: StoreSettings = {
        ...settings,
        invoiceSeqDate: dateKey,
        invoiceSeqNum: seqNum + 1,
      };

      const clearedCart: CartDraft = {
        id: 'active',
        items: [],
        discountType: 'nominal',
        discountValue: 0,
        paymentMethod: 'Tunai',
        note: '',
        applyTax: settings.taxEnabled,
      };

      await commitCheckoutTransaction(tx, updatedProducts, nextSettings, clearedCart);

      const updatedMap = new Map(updatedProducts.map((p) => [p.id, p]));
      setProducts((prev) => prev.map((p) => updatedMap.get(p.id) || p));
      setTransactions((prev) => [tx, ...prev]);
      setSettings(nextSettings);
      setCart(clearedCart);

      setReceiptTitle('Transaksi Berhasil');
      setReceiptTx(tx);
      notify(`Transaksi ${invoiceNo} tersimpan.`, 'success');
    },
    [cart, products, settings, notify]
  );

  const handleSaveProduct = useCallback(async (product: Product) => {
    await saveProduct(product);
    setProducts((prev) => {
      const exists = prev.some((p) => p.id === product.id);
      const next = exists ? prev.map((p) => (p.id === product.id ? product : p)) : [...prev, product];
      return next.sort((a, b) => a.name.localeCompare(b.name, 'id'));
    });
  }, []);

  const handleDeleteProduct = useCallback(async (id: string) => {
    await removeProduct(id);
    setProducts((prev) => prev.filter((p) => p.id !== id));
    setCart((prev) => {
      if (!prev.items.some((i) => i.productId === id)) return prev;
      const updated = { ...prev, items: prev.items.filter((i) => i.productId !== id) };
      saveCartDraft(updated).catch(() => {});
      return updated;
    });
  }, []);

  const handleSaveCategory = useCallback(async (category: Category) => {
    await saveCategory(category);
    setCategories((prev) => [...prev, category]);
  }, []);

  const handleDeleteCategory = useCallback(async (id: string) => {
    await removeCategory(id);
    setCategories((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const handleDeleteTransaction = useCallback(
    async (tx: Transaction, restock: boolean) => {
      const restockedProducts: Product[] = [];
      if (restock) {
        const prodMap = new Map(products.map((p) => [p.id, p]));
        tx.items.forEach((item) => {
          const prod = prodMap.get(item.productId);
          if (prod) {
            restockedProducts.push({
              ...prod,
              stock: prod.stock + item.qty,
              updatedAt: Date.now(),
            });
          }
        });
      }

      await deleteTransactionAtomic(tx.id, restockedProducts);
      setTransactions((prev) => prev.filter((t) => t.id !== tx.id));
      if (restockedProducts.length > 0) {
        const map = new Map(restockedProducts.map((p) => [p.id, p]));
        setProducts((prev) => prev.map((p) => map.get(p.id) || p));
      }
    },
    [products]
  );

  const handleQuickRestock = useCallback(
    async (product: Product, amount: number) => {
      const updated = { ...product, stock: product.stock + amount, updatedAt: Date.now() };
      await handleSaveProduct(updated);
      notify(`Stok "${product.name}" ditambah ${amount} ${product.unit}.`, 'success');
    },
    [handleSaveProduct, notify]
  );

  const handleRestoreBackup = useCallback(
    async (payload: BackupPayload) => {
      const data = await restoreFullBackup(payload);
      setCategories(data.categories);
      setProducts(data.products);
      setTransactions(data.transactions);
      setSettings(data.settings);
      setCart(data.cart);
      notify('Data cadangan berhasil dipulihkan.', 'success');
    },
    [notify]
  );

  const handleResetSeed = useCallback(async () => {
    const data = await resetToSeedData(settings.theme);
    setCategories(data.categories);
    setProducts(data.products);
    setTransactions(data.transactions);
    setSettings(data.settings);
    setCart(data.cart);
    notify('Data dikembalikan ke contoh awal UMKM.', 'info');
  }, [settings.theme, notify]);

  if (!ready) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-[var(--neu-bg)] p-6">
        <div className="neu-raised rounded-3xl px-8 py-6 text-center space-y-2">
          <div className="text-base font-semibold text-[var(--neu-text)]">Memuat Kasir UMKM</div>
          <p className="text-xs text-[var(--neu-text-muted)]">Menyiapkan basis data lokal...</p>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-[var(--neu-bg)] p-6">
        <div className="neu-raised rounded-3xl p-8 max-w-md text-center space-y-3">
          <h1 className="text-lg font-bold text-[var(--neu-danger)]">Penyimpanan Lokal Tidak Tersedia</h1>
          <p className="text-sm text-[var(--neu-text-secondary)]">{loadError}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`motif-canvas motif-${settings.motif}`}>
      <div className="relative z-10 min-h-dvh flex flex-col">
        {/* Top Bar Contract: [Single-line Brand] — [5 Nav Links] — [Compact Action] */}
        <header className="sticky top-0 z-30 h-14 lg:h-16 bg-[var(--neu-bg)]/90 backdrop-blur-md border-b neu-divider">
          <div className="max-w-[1440px] mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-6">
            {/* Zone 1: Single-line Brand Title */}
            <button
              type="button"
              onClick={() => setActiveTab('kasir')}
              className="text-base sm:text-lg font-bold tracking-tight text-[var(--neu-text)] whitespace-nowrap shrink-0 hover:text-[var(--neu-accent)] transition-colors truncate max-w-[200px]"
            >
              {settings.storeName}
            </button>

            {/* Zone 2: 5 Desktop Nav Links */}
            <nav
              className="hidden lg:flex items-center gap-6"
              aria-label="Navigasi utama"
            >
              {NAV_ITEMS.map(({ id, label }) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    className={`relative py-1 text-sm whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'font-semibold text-[var(--neu-accent)]'
                        : 'font-medium text-[var(--neu-text-secondary)] hover:text-[var(--neu-text)]'
                    }`}
                  >
                    {label}
                    {active && (
                      <span
                        className="absolute left-0 right-0 -bottom-[21px] h-[2px] bg-[var(--neu-accent)] rounded-full"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Zone 3: Theme Toggle + Install PWA */}
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleToggleTheme}
                aria-label={settings.theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
                className="neu-btn w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              >
                {settings.theme === 'dark' ? (
                  <Sun className="w-4 h-4" />
                ) : (
                  <Moon className="w-4 h-4" />
                )}
              </button>
              <PWAInstallButton variant="header" onNotify={notify} />
            </div>
          </div>
        </header>

        {/* Subtle Offline Notice */}
        {!isOnline && (
          <div className="bg-[var(--neu-warning-soft)] border-b border-[var(--neu-warning)]/25 px-4 py-2 text-center text-xs font-medium text-[var(--neu-warning)] flex items-center justify-center gap-2">
            <WifiOff className="w-3.5 h-3.5" />
            <span>Mode offline aktif — seluruh transaksi tetap tersimpan aman di perangkat ini.</span>
          </div>
        )}

        {/* Main Content Viewport */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 pt-5 pb-32 lg:pb-10">
          {activeTab === 'kasir' && (
            <CashierView
              products={products}
              categories={categories}
              settings={settings}
              cart={cart}
              onUpdateCart={handleUpdateCart}
              onCheckout={handleCheckout}
              onNotify={notify}
            />
          )}

          {activeTab === 'produk' && (
            <ProductsView
              products={products}
              categories={categories}
              onSaveProduct={handleSaveProduct}
              onDeleteProduct={handleDeleteProduct}
              onSaveCategory={handleSaveCategory}
              onDeleteCategory={handleDeleteCategory}
              onNotify={notify}
            />
          )}

          {activeTab === 'riwayat' && (
            <HistoryView
              transactions={transactions}
              settings={settings}
              onInspectReceipt={(tx) => {
                setReceiptTitle('Cetak Ulang Struk');
                setReceiptTx(tx);
              }}
              onDeleteTransaction={handleDeleteTransaction}
              onNotify={notify}
            />
          )}

          {activeTab === 'laporan' && (
            <ReportsView
              transactions={transactions}
              products={products}
              onQuickRestock={handleQuickRestock}
              onNavigateToProducts={() => setActiveTab('produk')}
            />
          )}

          {activeTab === 'pengaturan' && (
            <SettingsView
              settings={settings}
              onSaveSettings={handleSaveSettings}
              onRestoreBackup={handleRestoreBackup}
              onResetSeed={handleResetSeed}
              onNotify={notify}
            />
          )}
        </main>

        {/* Mobile Bottom Navigation Bar */}
        <nav
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--neu-bg)]/95 backdrop-blur-md border-t neu-divider pb-safe"
          aria-label="Navigasi seluler"
        >
          <div className="grid grid-cols-5 h-16">
            {NAV_ITEMS.map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors ${
                    active ? 'text-[var(--neu-accent)]' : 'text-[var(--neu-text-muted)]'
                  }`}
                >
                  <Icon className="w-5 h-5" strokeWidth={active ? 2.2 : 1.75} />
                  <span className={`text-[10px] leading-none ${active ? 'font-semibold' : 'font-medium'}`}>
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Thermal Receipt Modal */}
        <ReceiptModal
          transaction={receiptTx}
          settings={settings}
          title={receiptTitle}
          onClose={() => setReceiptTx(null)}
        />

        {/* Non-blocking Toasts */}
        <ToastStack messages={toasts} />
      </div>
    </div>
  );
}
