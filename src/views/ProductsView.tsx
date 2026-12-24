import { useMemo, useState, type FC } from 'react';
import {
  Download,
  Pencil,
  Plus,
  PackagePlus,
  Search,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import type { Category, Product, ProductIconKey } from '../types/pos';
import { createId, downloadCsv, formatNumber, formatRupiah, getLocalDateKey } from '../lib/format';
import { PRODUCT_ICON_OPTIONS, ProductIcon } from '../lib/icons';
import { ConfirmModal } from '../components/ConfirmModal';

interface ProductsViewProps {
  products: Product[];
  categories: Category[];
  onSaveProduct: (product: Product) => Promise<void>;
  onDeleteProduct: (id: string) => Promise<void>;
  onSaveCategory: (category: Category) => Promise<void>;
  onDeleteCategory: (id: string) => Promise<void>;
  onNotify: (text: string, tone: 'success' | 'error' | 'info') => void;
}

type StockFilter = 'all' | 'low' | 'out';

interface ProductFormState {
  id: string | null;
  sku: string;
  name: string;
  categoryId: string;
  costPrice: string;
  price: string;
  stock: string;
  minStock: string;
  unit: string;
  icon: ProductIconKey;
  active: boolean;
}

const emptyForm = (defaultCatId: string): ProductFormState => ({
  id: null,
  sku: '',
  name: '',
  categoryId: defaultCatId,
  costPrice: '',
  price: '',
  stock: '10',
  minStock: '5',
  unit: 'pcs',
  icon: 'package',
  active: true,
});

export const ProductsView: FC<ProductsViewProps> = ({
  products,
  categories,
  onSaveProduct,
  onDeleteProduct,
  onSaveCategory,
  onDeleteCategory,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');
  const [showCategories, setShowCategories] = useState(false);
  const [newCatName, setNewCatName] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<ProductFormState>(() =>
    emptyForm(categories[0]?.id || 'cat_kopi')
  );
  const [formError, setFormError] = useState('');

  const [restockTarget, setRestockTarget] = useState<Product | null>(null);
  const [restockQty, setRestockQty] = useState('10');

  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories]
  );

  const stats = useMemo(() => {
    const totalSku = products.length;
    const totalUnits = products.reduce((s, p) => s + p.stock, 0);
    const lowCount = products.filter((p) => p.stock > 0 && p.stock <= p.minStock).length;
    const outCount = products.filter((p) => p.stock <= 0).length;
    const inventoryValue = products.reduce((s, p) => s + p.costPrice * p.stock, 0);
    return { totalSku, totalUnits, lowCount, outCount, inventoryValue };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (catFilter !== 'all' && p.categoryId !== catFilter) return false;
      if (stockFilter === 'low' && !(p.stock > 0 && p.stock <= p.minStock)) return false;
      if (stockFilter === 'out' && p.stock > 0) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (categoryMap.get(p.categoryId) || '').toLowerCase().includes(q)
      );
    });
  }, [products, search, catFilter, stockFilter, categoryMap]);

  const openCreateModal = () => {
    setForm(emptyForm(categories[0]?.id || ''));
    setFormError('');
    setFormOpen(true);
  };

  const openEditModal = (product: Product) => {
    setForm({
      id: product.id,
      sku: product.sku,
      name: product.name,
      categoryId: product.categoryId,
      costPrice: String(product.costPrice),
      price: String(product.price),
      stock: String(product.stock),
      minStock: String(product.minStock),
      unit: product.unit,
      icon: product.icon,
      active: product.active,
    });
    setFormError('');
    setFormOpen(true);
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = form.name.trim();
    const sku = form.sku.trim().toUpperCase() || `PRD-${Date.now().toString().slice(-4)}`;
    const price = Number(form.price.replace(/[^0-9]/g, '')) || 0;
    const costPrice = Number(form.costPrice.replace(/[^0-9]/g, '')) || 0;
    const stock = Math.max(0, Number(form.stock.replace(/[^0-9]/g, '')) || 0);
    const minStock = Math.max(0, Number(form.minStock.replace(/[^0-9]/g, '')) || 0);
    const unit = form.unit.trim() || 'pcs';

    if (!name) {
      setFormError('Nama produk wajib diisi.');
      return;
    }
    if (price <= 0) {
      setFormError('Harga jual harus lebih besar dari Rp 0.');
      return;
    }
    if (!form.categoryId) {
      setFormError('Pilih kategori terlebih dahulu.');
      return;
    }

    const payload: Product = {
      id: form.id || createId('prd'),
      sku,
      name,
      categoryId: form.categoryId,
      costPrice,
      price,
      stock,
      minStock,
      unit,
      icon: form.icon,
      active: form.active,
      updatedAt: Date.now(),
    };

    await onSaveProduct(payload);
    setFormOpen(false);
    onNotify(form.id ? 'Produk berhasil diperbarui.' : 'Produk baru ditambahkan.', 'success');
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newCatName.trim();
    if (!clean) return;
    if (categories.some((c) => c.name.toLowerCase() === clean.toLowerCase())) {
      onNotify('Nama kategori sudah ada.', 'error');
      return;
    }
    await onSaveCategory({
      id: createId('cat'),
      name: clean,
      icon: 'package',
      createdAt: Date.now(),
    });
    setNewCatName('');
    onNotify(`Kategori "${clean}" ditambahkan.`, 'success');
  };

  const handleDeleteCat = async (cat: Category) => {
    const used = products.some((p) => p.categoryId === cat.id);
    if (used) {
      onNotify('Kategori masih dipakai oleh produk aktif.', 'error');
      return;
    }
    await onDeleteCategory(cat.id);
    if (catFilter === cat.id) setCatFilter('all');
    onNotify(`Kategori "${cat.name}" dihapus.`, 'info');
  };

  const handleConfirmRestock = async () => {
    if (!restockTarget) return;
    const add = Math.max(0, Number(restockQty.replace(/[^0-9]/g, '')) || 0);
    if (add <= 0) {
      onNotify('Masukkan jumlah tambah stok yang valid.', 'error');
      return;
    }
    await onSaveProduct({
      ...restockTarget,
      stock: restockTarget.stock + add,
      updatedAt: Date.now(),
    });
    onNotify(`Stok "${restockTarget.name}" ditambah ${add} ${restockTarget.unit}.`, 'success');
    setRestockTarget(null);
  };

  const handleExportCsv = () => {
    const headers = [
      'SKU',
      'Nama Produk',
      'Kategori',
      'Harga Modal (Rp)',
      'Harga Jual (Rp)',
      'Stok',
      'Stok Minimum',
      'Satuan',
      'Status',
    ];
    const rows = filteredProducts.map((p) => [
      p.sku,
      p.name,
      categoryMap.get(p.categoryId) || 'Umum',
      p.costPrice,
      p.price,
      p.stock,
      p.minStock,
      p.unit,
      p.stock <= 0 ? 'Habis' : p.stock <= p.minStock ? 'Menipis' : 'Aman',
    ]);
    downloadCsv(`produk-kasir-umkm-${getLocalDateKey()}.csv`, headers, rows);
    onNotify('Data produk diekspor ke CSV.', 'success');
  };

  return (
    <div className="space-y-6">
      {/* Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--neu-text)]">
            Manajemen Produk
          </h1>
          <p className="text-sm text-[var(--neu-text-muted)] mt-0.5">
            Atur katalog, harga modal, harga jual, kategori, dan batas stok minimum.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowCategories((v) => !v)}
            className="neu-btn h-11 px-4 rounded-xl text-xs font-medium flex items-center gap-2 whitespace-nowrap"
          >
            <Tag className="w-4 h-4" />
            <span>Kategori ({categories.length})</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="neu-btn h-11 px-4 rounded-xl text-xs font-medium flex items-center gap-2 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Ekspor CSV</span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="neu-btn-accent h-11 px-5 rounded-xl text-xs font-semibold flex items-center gap-2 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Produk</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total SKU', value: formatNumber(stats.totalSku), sub: `${formatNumber(stats.totalUnits)} total unit` },
          { label: 'Nilai Persediaan', value: formatRupiah(stats.inventoryValue), sub: 'Berdasarkan harga modal' },
          {
            label: 'Stok Menipis',
            value: formatNumber(stats.lowCount),
            sub: 'Perlu segera restok',
            tone: stats.lowCount > 0 ? 'text-[var(--neu-warning)]' : '',
          },
          {
            label: 'Stok Habis',
            value: formatNumber(stats.outCount),
            sub: 'Tidak bisa dijual di kasir',
            tone: stats.outCount > 0 ? 'text-[var(--neu-danger)]' : '',
          },
        ].map((kpi) => (
          <div key={kpi.label} className="neu-raised-sm rounded-2xl p-4 space-y-1">
            <div className="text-xs text-[var(--neu-text-muted)]">{kpi.label}</div>
            <div className={`text-xl font-bold font-mono-num text-[var(--neu-text)] ${kpi.tone || ''}`}>
              {kpi.value}
            </div>
            <div className="text-[11px] text-[var(--neu-text-muted)]">{kpi.sub}</div>
          </div>
        ))}
      </div>

      {/* Inline Category Manager */}
      {showCategories && (
        <div className="neu-raised rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--neu-text)]">Kelola Kategori</h2>
            <button
              type="button"
              onClick={() => setShowCategories(false)}
              aria-label="Tutup panel kategori"
              className="neu-btn w-8 h-8 rounded-lg flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleAddCategory} className="flex items-center gap-2.5">
            <input
              type="text"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="Nama kategori baru (mis. Minuman Hangat)"
              className="neu-input flex-1 h-11 px-4 rounded-xl text-sm"
            />
            <button
              type="submit"
              className="neu-btn-accent h-11 px-5 rounded-xl text-xs font-semibold whitespace-nowrap"
            >
              Tambah
            </button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
            {categories.map((cat) => {
              const count = products.filter((p) => p.categoryId === cat.id).length;
              return (
                <div
                  key={cat.id}
                  className="neu-inset-sm rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[var(--neu-text)] truncate">
                      {cat.name}
                    </div>
                    <div className="text-[11px] text-[var(--neu-text-muted)] font-num">
                      {count} produk
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteCat(cat)}
                    disabled={count > 0}
                    title={count > 0 ? 'Masih digunakan oleh produk' : 'Hapus kategori'}
                    aria-label={`Hapus kategori ${cat.name}`}
                    className="neu-btn w-8 h-8 rounded-lg flex items-center justify-center text-[var(--neu-danger)] disabled:opacity-30 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Search & Filter Row */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[var(--neu-text-muted)] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama produk, SKU, atau kategori..."
            className="neu-input w-full h-11 pl-11 pr-4 rounded-2xl text-sm"
          />
        </div>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          aria-label="Filter kategori"
          className="neu-input h-11 px-4 rounded-2xl text-sm min-w-[160px]"
        >
          <option value="all">Semua Kategori</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <div className="neu-inset-sm rounded-2xl p-1 flex items-center gap-1 shrink-0">
          {(
            [
              { id: 'all', label: 'Semua' },
              { id: 'low', label: 'Menipis' },
              { id: 'out', label: 'Habis' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStockFilter(f.id)}
              className={`h-9 px-3.5 rounded-xl text-xs font-medium whitespace-nowrap transition ${
                stockFilter === f.id
                  ? 'neu-raised-sm text-[var(--neu-accent)] font-semibold'
                  : 'text-[var(--neu-text-secondary)]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Product Table (Desktop) / Cards (Mobile) */}
      <div className="neu-raised rounded-3xl overflow-hidden">
        {filteredProducts.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <p className="text-sm font-medium text-[var(--neu-text)]">Tidak ada produk yang cocok</p>
            <p className="text-xs text-[var(--neu-text-muted)]">
              Tambahkan produk baru atau sesuaikan filter pencarian.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b neu-divider text-left text-xs text-[var(--neu-text-muted)]">
                    <th className="py-3.5 px-5 font-medium">Produk</th>
                    <th className="py-3.5 px-4 font-medium">Kategori</th>
                    <th className="py-3.5 px-4 font-medium text-right">Harga Modal</th>
                    <th className="py-3.5 px-4 font-medium text-right">Harga Jual</th>
                    <th className="py-3.5 px-4 font-medium text-right">Stok</th>
                    <th className="py-3.5 px-5 font-medium text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProducts.map((p) => {
                    const isOut = p.stock <= 0;
                    const isLow = !isOut && p.stock <= p.minStock;
                    const margin = p.price - p.costPrice;
                    return (
                      <tr
                        key={p.id}
                        className="border-b neu-divider last:border-b-0 hover:bg-[var(--neu-accent-soft)]/40 transition-colors"
                      >
                        <td className="py-3 px-5">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-[var(--neu-accent-soft)] text-[var(--neu-accent)] flex items-center justify-center shrink-0">
                              <ProductIcon icon={p.icon} className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold text-[var(--neu-text)] truncate">
                                {p.name}
                              </div>
                              <div className="text-[11px] text-[var(--neu-text-muted)] font-mono-num">
                                {p.sku} · Margin {formatRupiah(margin)}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-[var(--neu-text-secondary)]">
                          {categoryMap.get(p.categoryId) || 'Umum'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-num text-xs text-[var(--neu-text-secondary)]">
                          {formatRupiah(p.costPrice)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-num font-semibold text-[var(--neu-text)]">
                          {formatRupiah(p.price)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-num">
                          <span
                            className={`text-xs font-semibold ${
                              isOut
                                ? 'text-[var(--neu-danger)]'
                                : isLow
                                ? 'text-[var(--neu-warning)]'
                                : 'text-[var(--neu-text)]'
                            }`}
                          >
                            {p.stock} {p.unit}
                          </span>
                          <div className="text-[11px] text-[var(--neu-text-muted)]">
                            {isOut ? 'Habis' : isLow ? 'Menipis' : `Min ${p.minStock}`}
                          </div>
                        </td>
                        <td className="py-3 px-5">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setRestockTarget(p);
                                setRestockQty('10');
                              }}
                              title="Tambah Stok"
                              className="neu-btn h-9 px-3 rounded-xl text-xs font-medium flex items-center gap-1.5"
                            >
                              <PackagePlus className="w-3.5 h-3.5" />
                              <span>Restok</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(p)}
                              aria-label={`Ubah ${p.name}`}
                              className="neu-btn w-9 h-9 rounded-xl flex items-center justify-center"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(p)}
                              aria-label={`Hapus ${p.name}`}
                              className="neu-btn w-9 h-9 rounded-xl flex items-center justify-center text-[var(--neu-danger)]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile List */}
            <div className="md:hidden divide-y neu-divider">
              {filteredProducts.map((p) => {
                const isOut = p.stock <= 0;
                const isLow = !isOut && p.stock <= p.minStock;
                return (
                  <div key={p.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[var(--neu-accent-soft)] text-[var(--neu-accent)] flex items-center justify-center shrink-0">
                          <ProductIcon icon={p.icon} className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[var(--neu-text)] truncate">
                            {p.name}
                          </div>
                          <div className="text-xs text-[var(--neu-text-muted)]">
                            {categoryMap.get(p.categoryId) || 'Umum'} · {p.sku}
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-sm font-bold font-mono-num text-[var(--neu-text)]">
                          {formatRupiah(p.price)}
                        </div>
                        <div
                          className={`text-xs font-medium font-num ${
                            isOut
                              ? 'text-[var(--neu-danger)]'
                              : isLow
                              ? 'text-[var(--neu-warning)]'
                              : 'text-[var(--neu-text-muted)]'
                          }`}
                        >
                          {isOut ? 'Habis' : `${p.stock} ${p.unit}`}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setRestockTarget(p);
                          setRestockQty('10');
                        }}
                        className="neu-btn flex-1 h-10 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5"
                      >
                        <PackagePlus className="w-3.5 h-3.5" />
                        <span>Restok</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(p)}
                        className="neu-btn flex-1 h-10 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Ubah</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(p)}
                        aria-label={`Hapus ${p.name}`}
                        className="neu-btn w-10 h-10 rounded-xl flex items-center justify-center text-[var(--neu-danger)]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Add / Edit Product Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label={form.id ? 'Ubah Produk' : 'Tambah Produk'}
          onClick={() => setFormOpen(false)}
        >
          <form
            onSubmit={handleSubmitForm}
            onClick={(e) => e.stopPropagation()}
            className="neu-raised w-full max-w-lg rounded-3xl p-6 max-h-[90dvh] flex flex-col gap-4"
          >
            <div className="flex items-center justify-between border-b neu-divider pb-3">
              <h2 className="text-base font-semibold text-[var(--neu-text)]">
                {form.id ? 'Ubah Produk' : 'Tambah Produk Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Tutup form"
                className="neu-btn w-9 h-9 rounded-xl flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto neu-scroll space-y-4 pr-1">
              {formError && (
                <div className="rounded-xl px-3.5 py-2.5 text-xs font-medium bg-[var(--neu-danger-soft)] text-[var(--neu-danger)]">
                  {formError}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--neu-text-secondary)]">
                  Nama Produk
                </label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Contoh: Kopi Susu Gula Aren"
                  className="neu-input w-full h-11 px-3.5 rounded-xl text-sm"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--neu-text-secondary)]">
                    Kode SKU
                  </label>
                  <input
                    type="text"
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    placeholder="KOP-001"
                    className="neu-input w-full h-11 px-3.5 rounded-xl text-sm font-mono-num uppercase"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--neu-text-secondary)]">
                    Kategori
                  </label>
                  <select
                    value={form.categoryId}
                    onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                    className="neu-input w-full h-11 px-3.5 rounded-xl text-sm"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--neu-text-secondary)]">
                    Harga Modal (Rp)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={form.costPrice}
                    onChange={(e) =>
                      setForm({ ...form, costPrice: e.target.value.replace(/[^0-9]/g, '') })
                    }
                    placeholder="8000"
                    className="neu-input w-full h-11 px-3.5 rounded-xl text-sm font-mono-num"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--neu-text-secondary)]">
                    Harga Jual (Rp)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={form.price}
                    onChange={(e) =>
                      setForm({ ...form, price: e.target.value.replace(/[^0-9]/g, '') })
                    }
                    placeholder="18000"
                    className="neu-input w-full h-11 px-3.5 rounded-xl text-sm font-mono-num"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--neu-text-secondary)]">
                    Stok
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={form.stock}
                    onChange={(e) =>
                      setForm({ ...form, stock: e.target.value.replace(/[^0-9]/g, '') })
                    }
                    className="neu-input w-full h-11 px-3.5 rounded-xl text-sm font-mono-num"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--neu-text-secondary)]">
                    Stok Min.
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={form.minStock}
                    onChange={(e) =>
                      setForm({ ...form, minStock: e.target.value.replace(/[^0-9]/g, '') })
                    }
                    className="neu-input w-full h-11 px-3.5 rounded-xl text-sm font-mono-num"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--neu-text-secondary)]">
                    Satuan
                  </label>
                  <input
                    type="text"
                    value={form.unit}
                    onChange={(e) => setForm({ ...form, unit: e.target.value })}
                    placeholder="cup / pcs"
                    className="neu-input w-full h-11 px-3.5 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-[var(--neu-text-secondary)]">
                  Ikon Produk
                </label>
                <div className="grid grid-cols-6 gap-2">
                  {PRODUCT_ICON_OPTIONS.map((opt) => {
                    const selected = form.icon === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        title={opt.label}
                        onClick={() => setForm({ ...form, icon: opt.key })}
                        className={`h-11 rounded-xl flex items-center justify-center transition ${
                          selected
                            ? 'neu-inset text-[var(--neu-accent)] ring-1 ring-[var(--neu-accent)]/50'
                            : 'neu-btn text-[var(--neu-text-secondary)]'
                        }`}
                      >
                        <ProductIcon icon={opt.key} className="w-4 h-4" />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t neu-divider">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="neu-btn h-11 px-5 rounded-xl text-sm font-medium"
              >
                Batal
              </button>
              <button
                type="submit"
                className="neu-btn-accent h-11 px-6 rounded-xl text-sm font-semibold"
              >
                {form.id ? 'Simpan Perubahan' : 'Simpan Produk'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Quick Restock Modal */}
      {restockTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Tambah Stok Produk"
          onClick={() => setRestockTarget(null)}
        >
          <div
            className="neu-raised w-full max-w-sm rounded-3xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-[var(--neu-text)]">Restok Produk</h3>
                <p className="text-xs text-[var(--neu-text-muted)] mt-0.5">
                  {restockTarget.name} · Saat ini {restockTarget.stock} {restockTarget.unit}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRestockTarget(null)}
                aria-label="Tutup restok"
                className="neu-btn w-9 h-9 rounded-xl flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-[var(--neu-text-secondary)]">
                Jumlah Tambahan ({restockTarget.unit})
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={restockQty}
                onChange={(e) => setRestockQty(e.target.value.replace(/[^0-9]/g, ''))}
                className="neu-input w-full h-11 px-4 rounded-xl text-base font-mono-num"
              />
              <div className="grid grid-cols-4 gap-2 pt-1">
                {[5, 10, 25, 50].map((qty) => (
                  <button
                    key={qty}
                    type="button"
                    onClick={() => setRestockQty(String(qty))}
                    className="neu-btn h-9 rounded-xl text-xs font-medium font-num"
                  >
                    +{qty}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setRestockTarget(null)}
                className="neu-btn h-11 px-4 rounded-xl text-sm font-medium"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmRestock}
                className="neu-btn-accent h-11 px-5 rounded-xl text-sm font-semibold"
              >
                Tambahkan Stok
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        open={!!deleteTarget}
        title="Hapus Produk"
        description={
          deleteTarget
            ? `Apakah Anda yakin ingin menghapus "${deleteTarget.name}" dari katalog? Riwayat transaksi lama tetap aman tersimpan.`
            : ''
        }
        confirmLabel="Hapus Produk"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await onDeleteProduct(deleteTarget.id);
          onNotify(`Produk "${deleteTarget.name}" dihapus.`, 'info');
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};
