import { useMemo, useState, type FC } from 'react';
import { Download, Printer, Search, Trash2 } from 'lucide-react';
import type { PaymentMethod, StoreSettings, Transaction } from '../types/pos';
import {
  downloadCsv,
  formatDateTimeID,
  formatNumber,
  formatRupiah,
  getLocalDateKey,
} from '../lib/format';
import { ConfirmModal } from '../components/ConfirmModal';

interface HistoryViewProps {
  transactions: Transaction[];
  settings: StoreSettings;
  onInspectReceipt: (tx: Transaction) => void;
  onDeleteTransaction: (tx: Transaction, restock: boolean) => Promise<void>;
  onNotify: (text: string, tone: 'success' | 'error' | 'info') => void;
}

type DateRange = 'today' | '7d' | '30d' | 'all';

export const HistoryView: FC<HistoryViewProps> = ({
  transactions,
  onInspectReceipt,
  onDeleteTransaction,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [range, setRange] = useState<DateRange>('7d');
  const [methodFilter, setMethodFilter] = useState<'all' | PaymentMethod>('all');
  const [voidTarget, setVoidTarget] = useState<Transaction | null>(null);
  const [restockOnVoid, setRestockOnVoid] = useState(true);

  const filtered = useMemo(() => {
    const todayKey = getLocalDateKey();
    const now = new Date();
    const start7 = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6).getTime();
    const start30 = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29).getTime();
    const q = search.trim().toLowerCase();

    return transactions.filter((tx) => {
      if (range === 'today' && tx.dateKey !== todayKey) return false;
      if (range === '7d' && tx.timestamp < start7) return false;
      if (range === '30d' && tx.timestamp < start30) return false;
      if (methodFilter !== 'all' && tx.paymentMethod !== methodFilter) return false;
      if (!q) return true;
      return (
        tx.invoiceNo.toLowerCase().includes(q) ||
        tx.note.toLowerCase().includes(q) ||
        tx.items.some((item) => item.name.toLowerCase().includes(q))
      );
    });
  }, [transactions, range, methodFilter, search]);

  const totalAmount = useMemo(
    () => filtered.reduce((sum, tx) => sum + tx.total, 0),
    [filtered]
  );

  const handleExportCsv = () => {
    const headers = [
      'No Struk',
      'Tanggal',
      'Metode Pembayaran',
      'Item Terjual',
      'Subtotal (Rp)',
      'Diskon (Rp)',
      'PPN (Rp)',
      'Total (Rp)',
      'Laba Kotor (Rp)',
      'Kasir',
      'Catatan',
    ];
    const rows = filtered.map((tx) => [
      tx.invoiceNo,
      formatDateTimeID(tx.timestamp),
      tx.paymentMethod,
      tx.items.map((i) => `${i.name} (${i.qty})`).join('; '),
      tx.subtotal,
      tx.discountAmount,
      tx.taxAmount,
      tx.total,
      tx.grossProfit,
      tx.cashierName,
      tx.note,
    ]);
    downloadCsv(`riwayat-transaksi-${getLocalDateKey()}.csv`, headers, rows);
    onNotify('Riwayat transaksi diekspor ke CSV.', 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--neu-text)]">
            Riwayat Transaksi
          </h1>
          <p className="text-sm text-[var(--neu-text-muted)] mt-0.5 font-num">
            {formatNumber(filtered.length)} transaksi · Total{' '}
            <span className="font-semibold text-[var(--neu-text)]">
              {formatRupiah(totalAmount)}
            </span>
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filtered.length === 0}
          className="neu-btn h-11 px-4 rounded-xl text-xs font-medium flex items-center gap-2 self-start sm:self-auto whitespace-nowrap"
        >
          <Download className="w-4 h-4" />
          <span>Ekspor CSV</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[var(--neu-text-muted)] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari no. struk, nama produk, atau catatan..."
            className="neu-input w-full h-11 pl-11 pr-4 rounded-2xl text-sm"
          />
        </div>

        <div className="neu-inset-sm rounded-2xl p-1 flex items-center gap-1 overflow-x-auto neu-scroll shrink-0">
          {(
            [
              { id: 'today', label: 'Hari Ini' },
              { id: '7d', label: '7 Hari' },
              { id: '30d', label: '30 Hari' },
              { id: 'all', label: 'Semua' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setRange(opt.id)}
              className={`h-9 px-3.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition ${
                range === opt.id
                  ? 'neu-raised-sm text-[var(--neu-accent)] font-semibold'
                  : 'text-[var(--neu-text-secondary)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <select
          value={methodFilter}
          onChange={(e) => setMethodFilter(e.target.value as 'all' | PaymentMethod)}
          aria-label="Filter metode pembayaran"
          className="neu-input h-11 px-4 rounded-2xl text-sm min-w-[150px]"
        >
          <option value="all">Semua Metode</option>
          <option value="Tunai">Tunai</option>
          <option value="QRIS">QRIS</option>
          <option value="Transfer">Transfer</option>
        </select>
      </div>

      {/* Transactions List */}
      <div className="neu-raised rounded-3xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <p className="text-sm font-medium text-[var(--neu-text)]">
              Belum ada transaksi pada rentang ini
            </p>
            <p className="text-xs text-[var(--neu-text-muted)]">
              Ubah filter tanggal atau catat penjualan baru di menu Kasir.
            </p>
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b neu-divider text-left text-xs text-[var(--neu-text-muted)]">
                    <th className="py-3.5 px-5 font-medium">No. Struk</th>
                    <th className="py-3.5 px-4 font-medium">Waktu</th>
                    <th className="py-3.5 px-4 font-medium">Ringkasan Item</th>
                    <th className="py-3.5 px-4 font-medium">Metode</th>
                    <th className="py-3.5 px-4 font-medium text-right">Total</th>
                    <th className="py-3.5 px-5 font-medium text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((tx) => {
                    const totalQty = tx.items.reduce((s, i) => s + i.qty, 0);
                    return (
                      <tr
                        key={tx.id}
                        className="border-b neu-divider last:border-b-0 hover:bg-[var(--neu-accent-soft)]/40 transition-colors cursor-pointer"
                        onClick={() => onInspectReceipt(tx)}
                      >
                        <td className="py-3.5 px-5 font-mono-num text-xs font-semibold text-[var(--neu-accent)] whitespace-nowrap">
                          {tx.invoiceNo}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[var(--neu-text-secondary)] font-num whitespace-nowrap">
                          {formatDateTimeID(tx.timestamp)}
                        </td>
                        <td className="py-3.5 px-4 max-w-[260px]">
                          <div className="text-xs text-[var(--neu-text)] truncate">
                            {tx.items.map((i) => `${i.name} ×${i.qty}`).join(', ')}
                          </div>
                          <div className="text-[11px] text-[var(--neu-text-muted)] font-num">
                            {totalQty} unit{tx.note ? ` · ${tx.note}` : ''}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[var(--neu-text-secondary)] whitespace-nowrap">
                          {tx.paymentMethod}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono-num font-bold text-[var(--neu-text)] whitespace-nowrap">
                          {formatRupiah(tx.total)}
                        </td>
                        <td
                          className="py-3.5 px-5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => onInspectReceipt(tx)}
                              title="Cetak ulang struk"
                              className="neu-btn h-9 px-3 rounded-xl text-xs font-medium flex items-center gap-1.5"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              <span>Struk</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRestockOnVoid(true);
                                setVoidTarget(tx);
                              }}
                              aria-label={`Hapus transaksi ${tx.invoiceNo}`}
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

            <div className="md:hidden divide-y neu-divider">
              {filtered.map((tx) => {
                const totalQty = tx.items.reduce((s, i) => s + i.qty, 0);
                return (
                  <div key={tx.id} className="p-4 space-y-2.5">
                    <div
                      className="flex items-start justify-between gap-3"
                      onClick={() => onInspectReceipt(tx)}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-mono-num font-semibold text-[var(--neu-accent)]">
                          {tx.invoiceNo}
                        </div>
                        <div className="text-xs text-[var(--neu-text-muted)] font-num mt-0.5">
                          {formatDateTimeID(tx.timestamp)} · {tx.paymentMethod}
                        </div>
                        <div className="text-xs text-[var(--neu-text)] truncate mt-1">
                          {tx.items.map((i) => `${i.name} ×${i.qty}`).join(', ')}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-sm font-bold font-mono-num text-[var(--neu-text)]">
                          {formatRupiah(tx.total)}
                        </div>
                        <div className="text-[11px] text-[var(--neu-text-muted)] font-num">
                          {totalQty} unit
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onInspectReceipt(tx)}
                        className="neu-btn flex-1 h-9 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Lihat / Cetak Struk</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRestockOnVoid(true);
                          setVoidTarget(tx);
                        }}
                        aria-label={`Hapus transaksi ${tx.invoiceNo}`}
                        className="neu-btn w-9 h-9 rounded-xl flex items-center justify-center text-[var(--neu-danger)]"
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

      <ConfirmModal
        open={!!voidTarget}
        title="Batalkan / Hapus Transaksi"
        description={
          voidTarget
            ? `Transaksi ${voidTarget.invoiceNo} senilai ${formatRupiah(
                voidTarget.total
              )} akan dihapus permanen dari riwayat dan laporan.`
            : ''
        }
        confirmLabel="Hapus Transaksi"
        danger
        extraContent={
          <label className="neu-inset-sm rounded-xl p-3 flex items-center gap-3 text-xs text-[var(--neu-text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={restockOnVoid}
              onChange={(e) => setRestockOnVoid(e.target.checked)}
              className="accent-[var(--neu-accent)] w-4 h-4 rounded"
            />
            <span>Kembalikan jumlah stok produk ke inventaris</span>
          </label>
        }
        onCancel={() => setVoidTarget(null)}
        onConfirm={async () => {
          if (!voidTarget) return;
          await onDeleteTransaction(voidTarget, restockOnVoid);
          onNotify(
            restockOnVoid
              ? `Transaksi ${voidTarget.invoiceNo} dihapus & stok dikembalikan.`
              : `Transaksi ${voidTarget.invoiceNo} dihapus.`,
            'info'
          );
          setVoidTarget(null);
        }}
      />
    </div>
  );
};
