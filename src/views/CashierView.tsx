import { useMemo, useState, type FC } from 'react';
import {
  Banknote,
  Building2,
  Minus,
  Plus,
  QrCode,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import type {
  CartDraft,
  Category,
  DiscountType,
  PaymentMethod,
  Product,
  StoreSettings,
} from '../types/pos';
import { formatRupiah } from '../lib/format';
import { ProductIcon } from '../lib/icons';

interface CashierViewProps {
  products: Product[];
  categories: Category[];
  settings: StoreSettings;
  cart: CartDraft;
  onUpdateCart: (next: CartDraft) => void;
  onCheckout: (amountPaid: number) => Promise<void>;
  onNotify: (text: string, tone: 'success' | 'error' | 'info') => void;
}

const QUICK_CASH_VALUES = [10000, 20000, 50000, 100000, 200000];

export const CashierView: FC<CashierViewProps> = ({
  products,
  categories,
  settings,
  cart,
  onUpdateCart,
  onCheckout,
  onNotify,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [cashInput, setCashInput] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories]
  );

  const productMap = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products]
  );

  const cartQtyMap = useMemo(() => {
    const map = new Map<string, number>();
    cart.items.forEach((item) => map.set(item.productId, item.qty));
    return map;
  }, [cart.items]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (!p.active) return false;
      if (selectedCategory !== 'all' && p.categoryId !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (categoryMap.get(p.categoryId) || '').toLowerCase().includes(q)
      );
    });
  }, [products, selectedCategory, searchQuery, categoryMap]);

  const totals = useMemo(() => {
    const itemCount = cart.items.reduce((sum, i) => sum + i.qty, 0);
    const subtotal = cart.items.reduce((sum, i) => sum + i.price * i.qty, 0);
    const rawDiscount =
      cart.discountType === 'persen'
        ? Math.round((subtotal * Math.min(100, Math.max(0, cart.discountValue))) / 100)
        : Math.max(0, cart.discountValue);
    const discountAmount = Math.min(subtotal, rawDiscount);
    const afterDiscount = Math.max(0, subtotal - discountAmount);
    const taxActive = settings.taxEnabled && cart.applyTax;
    const taxAmount = taxActive ? Math.round((afterDiscount * settings.taxRate) / 100) : 0;
    const total = afterDiscount + taxAmount;
    return { itemCount, subtotal, discountAmount, taxActive, taxAmount, total };
  }, [cart, settings.taxEnabled, settings.taxRate]);

  const parsedCash = useMemo(() => {
    const digits = cashInput.replace(/[^0-9]/g, '');
    return digits ? Number(digits) : 0;
  }, [cashInput]);

  const effectiveAmountPaid = cart.paymentMethod === 'Tunai' ? parsedCash : totals.total;
  const changeAmount =
    cart.paymentMethod === 'Tunai' ? Math.max(0, parsedCash - totals.total) : 0;
  const isPaymentSufficient =
    cart.items.length > 0 &&
    (cart.paymentMethod !== 'Tunai' || parsedCash >= totals.total);

  const handleAddToCart = (product: Product) => {
    const currentQty = cartQtyMap.get(product.id) || 0;
    if (product.stock <= 0) {
      onNotify(`Stok "${product.name}" sedang habis.`, 'error');
      return;
    }
    if (currentQty >= product.stock) {
      onNotify(`Stok "${product.name}" tersisa ${product.stock} ${product.unit}.`, 'error');
      return;
    }

    const exists = cart.items.find((i) => i.productId === product.id);
    const items = exists
      ? cart.items.map((i) =>
          i.productId === product.id ? { ...i, qty: i.qty + 1, price: product.price, costPrice: product.costPrice } : i
        )
      : [
          ...cart.items,
          {
            productId: product.id,
            name: product.name,
            sku: product.sku,
            price: product.price,
            costPrice: product.costPrice,
            unit: product.unit,
            qty: 1,
            icon: product.icon,
          },
        ];

    onUpdateCart({ ...cart, items });
  };

  const handleStepQty = (productId: string, delta: number) => {
    const target = cart.items.find((i) => i.productId === productId);
    if (!target) return;
    const product = productMap.get(productId);
    const nextQty = target.qty + delta;

    if (nextQty <= 0) {
      onUpdateCart({
        ...cart,
        items: cart.items.filter((i) => i.productId !== productId),
      });
      return;
    }

    if (product && nextQty > product.stock) {
      onNotify(`Maksimal stok ${product.stock} ${product.unit}.`, 'error');
      return;
    }

    onUpdateCart({
      ...cart,
      items: cart.items.map((i) =>
        i.productId === productId ? { ...i, qty: nextQty } : i
      ),
    });
  };

  const handleClearCart = () => {
    onUpdateCart({
      ...cart,
      items: [],
      discountValue: 0,
      note: '',
    });
    setCashInput('');
  };

  const handleSetDiscountType = (discountType: DiscountType) => {
    onUpdateCart({ ...cart, discountType, discountValue: 0 });
  };

  const handleDiscountChange = (raw: string) => {
    const digits = raw.replace(/[^0-9]/g, '');
    let num = digits ? Number(digits) : 0;
    if (cart.discountType === 'persen') num = Math.min(100, num);
    onUpdateCart({ ...cart, discountValue: num });
  };

  const handleSelectMethod = (paymentMethod: PaymentMethod) => {
    onUpdateCart({ ...cart, paymentMethod });
    if (paymentMethod !== 'Tunai') {
      setCashInput('');
    }
  };

  const handleCompletePayment = async () => {
    if (!isPaymentSufficient || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onCheckout(effectiveAmountPaid);
      setCashInput('');
      setMobileSheetOpen(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderCartContent = (isSheet = false) => (
    <div className={`flex flex-col ${isSheet ? 'h-full max-h-[82dvh]' : 'h-full'}`}>
      {/* Cart Header */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b neu-divider shrink-0">
        <div>
          <h2 className="text-base font-semibold text-[var(--neu-text)]">Keranjang</h2>
          <p className="text-xs text-[var(--neu-text-muted)] font-num">
            {totals.itemCount} item · {cart.items.length} jenis produk
          </p>
        </div>
        <div className="flex items-center gap-2">
          {cart.items.length > 0 && (
            <button
              type="button"
              onClick={handleClearCart}
              className="neu-btn h-9 px-3 rounded-xl text-xs font-medium text-[var(--neu-danger)] flex items-center gap-1.5 whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Kosongkan</span>
            </button>
          )}
          {isSheet && (
            <button
              type="button"
              onClick={() => setMobileSheetOpen(false)}
              aria-label="Tutup keranjang"
              className="neu-btn w-9 h-9 rounded-xl flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Cart Items */}
      <div className="flex-1 overflow-y-auto neu-scroll py-3 space-y-2.5 min-h-[120px]">
        {cart.items.length === 0 ? (
          <div className="h-full min-h-[160px] flex flex-col items-center justify-center text-center px-4 py-8">
            <div className="neu-inset w-14 h-14 rounded-2xl flex items-center justify-center text-[var(--neu-text-muted)] mb-3">
              <ShoppingBag className="w-6 h-6" strokeWidth={1.6} />
            </div>
            <p className="text-sm font-medium text-[var(--neu-text-secondary)]">
              Belum ada produk dipilih
            </p>
            <p className="text-xs text-[var(--neu-text-muted)] mt-1">
              Ketuk kartu produk di katalog untuk mulai mencatat transaksi.
            </p>
          </div>
        ) : (
          cart.items.map((item) => {
            const stockInfo = productMap.get(item.productId);
            const atLimit = stockInfo ? item.qty >= stockInfo.stock : false;
            return (
              <div
                key={item.productId}
                className="flex items-center justify-between gap-3 py-2 border-b neu-divider last:border-b-0"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-[var(--neu-text)] truncate">
                    {item.name}
                  </div>
                  <div className="text-xs text-[var(--neu-text-muted)] font-num mt-0.5">
                    {formatRupiah(item.price)} / {item.unit}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <div className="neu-inset-sm rounded-xl p-1 flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleStepQty(item.productId, -1)}
                      aria-label={`Kurangi ${item.name}`}
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--neu-text-secondary)] hover:text-[var(--neu-accent)] active:scale-95 transition"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-7 text-center text-sm font-semibold font-num text-[var(--neu-text)]">
                      {item.qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleStepQty(item.productId, 1)}
                      disabled={atLimit}
                      aria-label={`Tambah ${item.name}`}
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--neu-text-secondary)] hover:text-[var(--neu-accent)] active:scale-95 transition disabled:opacity-35"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Totals & Payment Controls */}
      <div className="pt-3 border-t neu-divider space-y-3 shrink-0">
        {/* Discount + Note row */}
        <div className="grid grid-cols-1 gap-2.5">
          <div className="flex items-center gap-2">
            <div className="neu-inset-sm rounded-xl p-1 flex items-center shrink-0">
              <button
                type="button"
                onClick={() => handleSetDiscountType('nominal')}
                className={`h-8 px-2.5 rounded-lg text-xs font-medium transition ${
                  cart.discountType === 'nominal'
                    ? 'bg-[var(--neu-accent)] text-[var(--neu-accent-text)]'
                    : 'text-[var(--neu-text-secondary)]'
                }`}
              >
                Rp
              </button>
              <button
                type="button"
                onClick={() => handleSetDiscountType('persen')}
                className={`h-8 px-2.5 rounded-lg text-xs font-medium transition ${
                  cart.discountType === 'persen'
                    ? 'bg-[var(--neu-accent)] text-[var(--neu-accent-text)]'
                    : 'text-[var(--neu-text-secondary)]'
                }`}
              >
                %
              </button>
            </div>
            <input
              type="text"
              inputMode="numeric"
              value={cart.discountValue > 0 ? String(cart.discountValue) : ''}
              onChange={(e) => handleDiscountChange(e.target.value)}
              placeholder={cart.discountType === 'persen' ? 'Diskon (%)' : 'Diskon (Rp)'}
              aria-label="Diskon pesanan"
              className="neu-input flex-1 h-10 px-3 rounded-xl text-sm font-num"
            />
          </div>

          <input
            type="text"
            value={cart.note}
            onChange={(e) => onUpdateCart({ ...cart, note: e.target.value })}
            placeholder="Catatan pesanan / nomor meja (opsional)"
            aria-label="Catatan pesanan"
            className="neu-input w-full h-10 px-3 rounded-xl text-xs"
          />
        </div>

        {/* Payment Method Segmented Control */}
        <div className="neu-inset-sm rounded-2xl p-1 grid grid-cols-3 gap-1">
          {(
            [
              { id: 'Tunai', label: 'Tunai', Icon: Banknote },
              { id: 'QRIS', label: 'QRIS', Icon: QrCode },
              { id: 'Transfer', label: 'Transfer', Icon: Building2 },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = cart.paymentMethod === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectMethod(id)}
                className={`h-10 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition whitespace-nowrap ${
                  active
                    ? 'neu-raised-sm text-[var(--neu-accent)] font-semibold'
                    : 'text-[var(--neu-text-secondary)] hover:text-[var(--neu-text)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Quick Cash Input */}
        {cart.paymentMethod === 'Tunai' && cart.items.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <input
                type="text"
                inputMode="numeric"
                value={cashInput}
                onChange={(e) => {
                  const clean = e.target.value.replace(/[^0-9]/g, '');
                  setCashInput(clean ? new Intl.NumberFormat('id-ID').format(Number(clean)) : '');
                }}
                placeholder="Uang diterima (Rp)"
                aria-label="Uang diterima"
                className="neu-input flex-1 h-10 px-3 rounded-xl text-sm font-mono-num"
              />
              <button
                type="button"
                onClick={() =>
                  setCashInput(new Intl.NumberFormat('id-ID').format(totals.total))
                }
                className="neu-btn h-10 px-3 rounded-xl text-xs font-medium whitespace-nowrap"
              >
                Uang Pas
              </button>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {QUICK_CASH_VALUES.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() =>
                    setCashInput(new Intl.NumberFormat('id-ID').format(val))
                  }
                  className="neu-btn h-8 rounded-lg text-[11px] font-medium font-num whitespace-nowrap"
                >
                  {val / 1000}rb
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Summary Lines */}
        <div className="space-y-1 text-xs pt-1">
          <div className="flex justify-between text-[var(--neu-text-secondary)]">
            <span>Subtotal</span>
            <span className="font-mono-num">{formatRupiah(totals.subtotal)}</span>
          </div>
          {totals.discountAmount > 0 && (
            <div className="flex justify-between text-[var(--neu-success)]">
              <span>Diskon</span>
              <span className="font-mono-num">-{formatRupiah(totals.discountAmount)}</span>
            </div>
          )}
          {settings.taxEnabled && (
            <div className="flex items-center justify-between text-[var(--neu-text-secondary)]">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cart.applyTax}
                  onChange={(e) =>
                    onUpdateCart({ ...cart, applyTax: e.target.checked })
                  }
                  className="accent-[var(--neu-accent)] w-3.5 h-3.5 rounded"
                />
                <span>PPN {settings.taxRate}%</span>
              </label>
              <span className="font-mono-num">{formatRupiah(totals.taxAmount)}</span>
            </div>
          )}
          <div className="flex items-baseline justify-between pt-2 border-t neu-divider">
            <span className="text-sm font-semibold text-[var(--neu-text)]">Total</span>
            <span className="text-xl font-bold font-mono-num text-[var(--neu-accent)]">
              {formatRupiah(totals.total)}
            </span>
          </div>
          {cart.paymentMethod === 'Tunai' && parsedCash > 0 && (
            <div className="flex justify-between text-xs pt-0.5">
              <span className="text-[var(--neu-text-muted)]">
                {parsedCash >= totals.total ? 'Kembalian' : 'Kurang'}
              </span>
              <span
                className={`font-mono-num font-semibold ${
                  parsedCash >= totals.total
                    ? 'text-[var(--neu-success)]'
                    : 'text-[var(--neu-danger)]'
                }`}
              >
                {formatRupiah(Math.abs(parsedCash - totals.total))}
              </span>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handleCompletePayment}
          disabled={!isPaymentSufficient || isSubmitting}
          className="neu-btn-accent w-full h-12 rounded-2xl text-sm font-semibold flex items-center justify-center gap-2"
        >
          <span>
            {isSubmitting
              ? 'Memproses...'
              : cart.items.length === 0
              ? 'Pilih Produk Terlebih Dahulu'
              : `Bayar ${formatRupiah(totals.total)}`}
          </span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_390px] gap-6 items-start">
      {/* Left: Catalog & Filters */}
      <section className="space-y-5 min-w-0">
        {/* Search & Filter Toolbar */}
        <div className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[var(--neu-text-muted)] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama produk atau kode SKU..."
              aria-label="Cari produk"
              className="neu-input w-full h-12 pl-11 pr-10 rounded-2xl text-sm"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Hapus pencarian"
                className="w-8 h-8 rounded-lg absolute right-2 top-1/2 -translate-y-1/2 flex items-center justify-center text-[var(--neu-text-muted)] hover:text-[var(--neu-text)]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div
            className="flex items-center gap-2 overflow-x-auto neu-scroll py-1.5 px-1"
            role="tablist"
            aria-label="Filter kategori produk"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategory === 'all'}
              onClick={() => setSelectedCategory('all')}
              className={`h-10 px-4 rounded-xl text-xs whitespace-nowrap shrink-0 transition ${
                selectedCategory === 'all'
                  ? 'neu-tab-active'
                  : 'neu-btn font-medium text-[var(--neu-text-secondary)]'
              }`}
            >
              Semua Produk
            </button>
            {categories.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`h-10 px-4 rounded-xl text-xs whitespace-nowrap shrink-0 transition ${
                    active
                      ? 'neu-tab-active'
                      : 'neu-btn font-medium text-[var(--neu-text-secondary)]'
                  }`}
                >
                  {cat.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Product Grid */}
        {filteredProducts.length === 0 ? (
          <div className="neu-inset rounded-3xl p-10 text-center space-y-2">
            <p className="text-sm font-medium text-[var(--neu-text)]">
              Produk tidak ditemukan
            </p>
            <p className="text-xs text-[var(--neu-text-muted)]">
              Ubah kata kunci pencarian atau pilih kategori lain.
            </p>
            {(searchQuery || selectedCategory !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('all');
                }}
                className="neu-btn h-10 px-4 rounded-xl text-xs font-medium mt-2"
              >
                Tampilkan Semua
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredProducts.map((product) => {
              const inCart = cartQtyMap.get(product.id) || 0;
              const isOut = product.stock <= 0;
              const isLow = !isOut && product.stock <= product.minStock;
              const catName = categoryMap.get(product.categoryId) || 'Umum';

              return (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => handleAddToCart(product)}
                  disabled={isOut}
                  className={`text-left rounded-2xl p-4 flex flex-col justify-between gap-3 min-h-[144px] transition-all duration-150 relative ${
                    inCart > 0
                      ? 'neu-inset ring-1 ring-[var(--neu-accent)]/40'
                      : isOut
                      ? 'neu-flat opacity-55 cursor-not-allowed'
                      : 'neu-btn'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 w-full">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        inCart > 0
                          ? 'bg-[var(--neu-accent)] text-[var(--neu-accent-text)]'
                          : 'bg-[var(--neu-accent-soft)] text-[var(--neu-accent)]'
                      }`}
                    >
                      <ProductIcon icon={product.icon} className="w-5 h-5" />
                    </div>
                    {inCart > 0 && (
                      <span className="text-xs font-bold font-num text-[var(--neu-accent)]">
                        {inCart} di keranjang
                      </span>
                    )}
                  </div>

                  <div className="w-full space-y-1">
                    <div className="text-[11px] text-[var(--neu-text-muted)] truncate">
                      {catName} · {product.sku}
                    </div>
                    <h3 className="text-sm font-semibold text-[var(--neu-text)] leading-snug line-clamp-2">
                      {product.name}
                    </h3>
                  </div>

                  <div className="flex items-baseline justify-between gap-2 w-full pt-1 border-t neu-divider">
                    <span className="text-sm font-bold font-mono-num text-[var(--neu-text)]">
                      {formatRupiah(product.price)}
                    </span>
                    <span
                      className={`text-[11px] font-medium font-num whitespace-nowrap ${
                        isOut
                          ? 'text-[var(--neu-danger)]'
                          : isLow
                          ? 'text-[var(--neu-warning)]'
                          : 'text-[var(--neu-text-muted)]'
                      }`}
                    >
                      {isOut ? 'Habis' : `Stok ${product.stock}`}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Right: Desktop Sticky Cart Panel */}
      <aside className="hidden lg:block sticky top-24">
        <div className="neu-raised rounded-3xl p-5 max-h-[calc(100dvh-7.5rem)] flex flex-col">
          {renderCartContent(false)}
        </div>
      </aside>

      {/* Mobile Floating Cart Trigger (only when cart has items) */}
      {cart.items.length > 0 && (
        <div className="lg:hidden fixed bottom-[72px] left-4 right-4 z-30">
          <button
            type="button"
            onClick={() => setMobileSheetOpen(true)}
            className="neu-btn-accent w-full h-12 px-4 rounded-2xl flex items-center justify-between text-sm font-semibold"
          >
            <span className="flex items-center gap-2 font-num">
              <ShoppingBag className="w-4 h-4" />
              {totals.itemCount} item dipilih
            </span>
            <span className="font-mono-num">{formatRupiah(totals.total)}</span>
          </button>
        </div>
      )}

      {/* Mobile Slide-Up Bottom Sheet */}
      {mobileSheetOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex items-end bg-black/45 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Keranjang Belanja"
          onClick={() => setMobileSheetOpen(false)}
        >
          <div
            className="neu-raised w-full rounded-t-3xl p-5 pb-safe max-h-[88dvh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 rounded-full bg-[var(--neu-shadow-dark)] mx-auto mb-3 shrink-0" />
            {renderCartContent(true)}
          </div>
        </div>
      )}
    </div>
  );
};
