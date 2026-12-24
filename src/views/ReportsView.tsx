import { useMemo, useState, type FC } from 'react';
import { PackagePlus } from 'lucide-react';
import type { PaymentMethod, Product, Transaction } from '../types/pos';
import {
  formatCompactRupiah,
  formatNumber,
  formatRupiah,
  formatShortDayID,
  getLocalDateKey,
} from '../lib/format';

interface ReportsViewProps {
  transactions: Transaction[];
  products: Product[];
  onQuickRestock: (product: Product, amount: number) => Promise<void>;
  onNavigateToProducts: () => void;
}

type ReportPeriod = 'today' | '7d' | '30d' | 'all';

export const ReportsView: FC<ReportsViewProps> = ({
  transactions,
  products,
  onQuickRestock,
  onNavigateToProducts,
}) => {
  const [period, setPeriod] = useState<ReportPeriod>('7d');
  const [activeBarIndex, setActiveBarIndex] = useState<number | null>(null);

  const filteredTx = useMemo(() => {
    const todayKey = getLocalDateKey();
    const now = new Date();
    const start7 = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6).getTime();
    const start30 = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29).getTime();

    return transactions.filter((tx) => {
      if (period === 'today') return tx.dateKey === todayKey;
      if (period === '7d') return tx.timestamp >= start7;
      if (period === '30d') return tx.timestamp >= start30;
      return true;
    });
  }, [transactions, period]);

  const summary = useMemo(() => {
    const revenue = filteredTx.reduce((s, t) => s + t.total, 0);
    const profit = filteredTx.reduce((s, t) => s + t.grossProfit, 0);
    const count = filteredTx.length;
    const average = count > 0 ? Math.round(revenue / count) : 0;
    const marginPct = revenue > 0 ? Math.round((profit / revenue) * 100) : 0;
    return { revenue, profit, count, average, marginPct };
  }, [filteredTx]);

  // Daily trend series (always 7 days for clarity in 'today'/'7d', 14 days for '30d'/'all')
  const trendData = useMemo(() => {
    const numDays = period === '30d' || period === 'all' ? 14 : 7;
    const bucket = new Map<string, { revenue: number; count: number }>();
    const now = new Date();
    const keys: string[] = [];

    for (let i = numDays - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = getLocalDateKey(d.getTime());
      keys.push(key);
      bucket.set(key, { revenue: 0, count: 0 });
    }

    transactions.forEach((tx) => {
      const slot = bucket.get(tx.dateKey);
      if (slot) {
        slot.revenue += tx.total;
        slot.count += 1;
      }
    });

    return keys.map((key) => ({
      dateKey: key,
      label: formatShortDayID(key),
      revenue: bucket.get(key)?.revenue || 0,
      count: bucket.get(key)?.count || 0,
    }));
  }, [transactions, period]);

  const maxRevenue = useMemo(
    () => Math.max(100000, ...trendData.map((d) => d.revenue)),
    [trendData]
  );

  const methodBreakdown = useMemo(() => {
    const methods: PaymentMethod[] = ['Tunai', 'QRIS', 'Transfer'];
    const total = summary.revenue || 1;
    return methods.map((m) => {
      const subset = filteredTx.filter((t) => t.paymentMethod === m);
      const amount = subset.reduce((s, t) => s + t.total, 0);
      return {
        method: m,
        count: subset.length,
        amount,
        pct: summary.revenue > 0 ? Math.round((amount / total) * 100) : 0,
      };
    });
  }, [filteredTx, summary.revenue]);

  const topProducts = useMemo(() => {
    const agg = new Map<
      string,
      { name: string; sku: string; qty: number; revenue: number; profit: number }
    >();
    filteredTx.forEach((tx) => {
      tx.items.forEach((item) => {
        const cur = agg.get(item.productId) || {
          name: item.name,
          sku: item.sku,
          qty: 0,
          revenue: 0,
          profit: 0,
        };
        cur.qty += item.qty;
        cur.revenue += item.lineTotal;
        cur.profit += (item.price - item.costPrice) * item.qty;
        agg.set(item.productId, cur);
      });
    });
    return Array.from(agg.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6);
  }, [filteredTx]);

  const lowStockProducts = useMemo(
    () =>
      products
        .filter((p) => p.stock <= p.minStock)
        .sort((a, b) => a.stock - b.stock),
    [products]
  );

  const chartW = 680;
  const chartH = 220;
  const padL = 62;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;
  const stepX = innerW / Math.max(1, trendData.length);
  const barW = Math.min(38, stepX * 0.62);

  const focusedDatum =
    activeBarIndex !== null ? trendData[activeBarIndex] : trendData[trendData.length - 1];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--neu-text)]">
            Laporan Penjualan
          </h1>
          <p className="text-sm text-[var(--neu-text-muted)] mt-0.5">
            Ringkasan omzet, estimasi laba kotor, tren harian, dan stok kritis.
          </p>
        </div>

        <div className="neu-inset-sm rounded-2xl p-1 flex items-center gap-1 self-start sm:self-auto overflow-x-auto neu-scroll">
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
              onClick={() => {
                setPeriod(opt.id);
                setActiveBarIndex(null);
              }}
              className={`h-9 px-3.5 rounded-xl text-xs font-medium whitespace-nowrap transition ${
                period === opt.id
                  ? 'neu-raised-sm text-[var(--neu-accent)] font-semibold'
                  : 'text-[var(--neu-text-secondary)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4-column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="neu-raised-sm rounded-2xl p-5 space-y-1">
          <div className="text-xs text-[var(--neu-text-muted)]">Omzet Bersih</div>
          <div className="text-xl sm:text-2xl font-bold font-mono-num text-[var(--neu-accent)]">
            {formatRupiah(summary.revenue)}
          </div>
          <div className="text-[11px] text-[var(--neu-text-muted)]">Total setelah diskon</div>
        </div>
        <div className="neu-raised-sm rounded-2xl p-5 space-y-1">
          <div className="text-xs text-[var(--neu-text-muted)]">Estimasi Laba Kotor</div>
          <div className="text-xl sm:text-2xl font-bold font-mono-num text-[var(--neu-success)]">
            {formatRupiah(summary.profit)}
          </div>
          <div className="text-[11px] text-[var(--neu-text-muted)] font-num">
            Margin rata-rata {summary.marginPct}%
          </div>
        </div>
        <div className="neu-raised-sm rounded-2xl p-5 space-y-1">
          <div className="text-xs text-[var(--neu-text-muted)]">Jumlah Transaksi</div>
          <div className="text-xl sm:text-2xl font-bold font-mono-num text-[var(--neu-text)]">
            {formatNumber(summary.count)}
          </div>
          <div className="text-[11px] text-[var(--neu-text-muted)]">Struk selesai</div>
        </div>
        <div className="neu-raised-sm rounded-2xl p-5 space-y-1">
          <div className="text-xs text-[var(--neu-text-muted)]">Rata-rata Transaksi</div>
          <div className="text-xl sm:text-2xl font-bold font-mono-num text-[var(--neu-text)]">
            {formatRupiah(summary.average)}
          </div>
          <div className="text-[11px] text-[var(--neu-text-muted)]">Nilai per keranjang</div>
        </div>
      </div>

      {/* Main Chart & Payment Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6 items-stretch">
        {/* Responsive Inline SVG Revenue Bar Chart */}
        <div className="neu-raised rounded-3xl p-5 flex flex-col justify-between gap-4 min-w-0">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[var(--neu-text)]">
                Tren Pendapatan Harian
              </h2>
              <p className="text-xs text-[var(--neu-text-muted)]">
                Sentuh atau arahkan kursor ke batang untuk detail.
              </p>
            </div>
            {focusedDatum && (
              <div className="text-right font-num">
                <div className="text-sm font-bold font-mono-num text-[var(--neu-accent)]">
                  {formatRupiah(focusedDatum.revenue)}
                </div>
                <div className="text-[11px] text-[var(--neu-text-muted)]">
                  {focusedDatum.label} · {focusedDatum.count} transaksi
                </div>
              </div>
            )}
          </div>

          <div className="w-full overflow-x-auto neu-scroll">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="w-full h-auto min-w-[420px] select-none"
              role="img"
              aria-label="Grafik batang tren pendapatan harian"
            >
              {/* Horizontal Gridlines & Y-axis Labels */}
              {[0, 0.5, 1].map((ratio) => {
                const y = padT + innerH * (1 - ratio);
                const val = maxRevenue * ratio;
                return (
                  <g key={ratio}>
                    <line
                      x1={padL}
                      x2={chartW - padR}
                      y1={y}
                      y2={y}
                      stroke="var(--neu-border)"
                      strokeDasharray={ratio === 0 ? undefined : '4 4'}
                      strokeWidth="1"
                    />
                    <text
                      x={padL - 8}
                      y={y + 4}
                      textAnchor="end"
                      fill="var(--neu-text-muted)"
                      fontSize="10"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {formatCompactRupiah(val)}
                    </text>
                  </g>
                );
              })}

              {/* Bars */}
              {trendData.map((d, idx) => {
                const h = Math.max(d.revenue > 0 ? 6 : 2, (d.revenue / maxRevenue) * innerH);
                const x = padL + idx * stepX + (stepX - barW) / 2;
                const y = padT + innerH - h;
                const isSelected = activeBarIndex === idx || (activeBarIndex === null && idx === trendData.length - 1);
                const showLabel = trendData.length <= 7 || idx % 2 === 0 || idx === trendData.length - 1;

                return (
                  <g
                    key={d.dateKey}
                    className="cursor-pointer"
                    onMouseEnter={() => setActiveBarIndex(idx)}
                    onClick={() => setActiveBarIndex(idx)}
                  >
                    {/* Wide hit target */}
                    <rect
                      x={padL + idx * stepX}
                      y={padT}
                      width={stepX}
                      height={innerH + padB}
                      fill="transparent"
                    />
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={h}
                      rx={Math.min(8, barW / 2)}
                      fill={
                        isSelected
                          ? 'var(--neu-accent)'
                          : d.revenue > 0
                          ? 'var(--neu-shadow-dark)'
                          : 'var(--neu-border)'
                      }
                      style={{ transition: 'fill 160ms ease, opacity 160ms ease' }}
                      opacity={isSelected ? 1 : 0.72}
                    />
                    {showLabel && (
                      <text
                        x={x + barW / 2}
                        y={chartH - 10}
                        textAnchor="middle"
                        fill={isSelected ? 'var(--neu-text)' : 'var(--neu-text-muted)'}
                        fontWeight={isSelected ? 600 : 400}
                        fontSize="10"
                      >
                        {d.label.replace(/\./g, '')}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Payment Method Breakdown */}
        <div className="neu-raised rounded-3xl p-5 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[var(--neu-text)]">
              Metode Pembayaran
            </h2>
            <p className="text-xs text-[var(--neu-text-muted)]">
              Distribusi nilai transaksi pada periode terpilih.
            </p>
          </div>

          <div className="space-y-4 flex-1 flex flex-col justify-center">
            {methodBreakdown.map((row) => (
              <div key={row.method} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="font-semibold text-[var(--neu-text)]">
                    {row.method}{' '}
                    <span className="font-normal text-[var(--neu-text-muted)] font-num">
                      · {row.count} trx
                    </span>
                  </span>
                  <span className="font-mono-num text-[var(--neu-text-secondary)]">
                    {formatRupiah(row.amount)} ({row.pct}%)
                  </span>
                </div>
                <div className="neu-inset-sm h-3 rounded-full overflow-hidden p-0.5">
                  <div
                    className="h-full rounded-full bg-[var(--neu-accent)] transition-all duration-300"
                    style={{ width: `${row.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Row: Top Products & Low Stock */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="neu-raised rounded-3xl p-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-[var(--neu-text)]">Produk Terlaris</h2>
            <p className="text-xs text-[var(--neu-text-muted)]">
              Urutan berdasarkan omzet tertinggi pada periode aktif.
            </p>
          </div>

          {topProducts.length === 0 ? (
            <p className="text-xs text-[var(--neu-text-muted)] py-6 text-center">
              Belum ada data penjualan produk pada periode ini.
            </p>
          ) : (
            <div className="divide-y neu-divider">
              {topProducts.map((item, idx) => (
                <div
                  key={item.sku + item.name}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-7 text-xs font-mono-num font-semibold text-[var(--neu-text-muted)]">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--neu-text)] truncate">
                        {item.name}
                      </div>
                      <div className="text-[11px] text-[var(--neu-text-muted)] font-num">
                        Terjual {item.qty} · Laba {formatRupiah(item.profit)}
                      </div>
                    </div>
                  </div>
                  <span className="text-sm font-bold font-mono-num text-[var(--neu-text)] shrink-0">
                    {formatRupiah(item.revenue)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="neu-raised rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[var(--neu-text)]">
                Peringatan Stok
              </h2>
              <p className="text-xs text-[var(--neu-text-muted)]">
                Produk dengan stok sama atau di bawah batas minimum.
              </p>
            </div>
            <button
              type="button"
              onClick={onNavigateToProducts}
              className="text-xs font-semibold text-[var(--neu-accent)] hover:underline whitespace-nowrap"
            >
              Kelola
            </button>
          </div>

          {lowStockProducts.length === 0 ? (
            <div className="neu-inset-sm rounded-2xl p-6 text-center">
              <p className="text-sm font-medium text-[var(--neu-success)]">
                Semua stok dalam kondisi aman
              </p>
            </div>
          ) : (
            <div className="divide-y neu-divider">
              {lowStockProducts.slice(0, 6).map((p) => {
                const isOut = p.stock <= 0;
                return (
                  <div
                    key={p.id}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--neu-text)] truncate">
                        {p.name}
                      </div>
                      <div
                        className={`text-xs font-num font-medium ${
                          isOut ? 'text-[var(--neu-danger)]' : 'text-[var(--neu-warning)]'
                        }`}
                      >
                        {isOut
                          ? 'Habis'
                          : `Tersisa ${p.stock} ${p.unit}`}{' '}
                        <span className="text-[var(--neu-text-muted)] font-normal">
                          · Min {p.minStock}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onQuickRestock(p, 10)}
                      className="neu-btn h-9 px-3 rounded-xl text-xs font-medium flex items-center gap-1.5 shrink-0"
                    >
                      <PackagePlus className="w-3.5 h-3.5" />
                      <span>+10</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
