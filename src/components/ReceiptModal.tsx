import type { FC } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, Printer, X } from 'lucide-react';
import { useState } from 'react';
import type { StoreSettings, Transaction } from '../types/pos';
import { buildReceiptText, formatDateTimeID, formatRupiah } from '../lib/format';

interface ReceiptModalProps {
  transaction: Transaction | null;
  settings: StoreSettings;
  onClose: () => void;
  title?: string;
}

const ReceiptPaper: FC<{ transaction: Transaction; settings: StoreSettings; forPrint?: boolean }> = ({
  transaction,
  settings,
  forPrint = false,
}) => {
  const widthClass = settings.paperWidth === '80' ? 'receipt-80' : 'receipt-58';
  return (
    <div
      className={`${forPrint ? widthClass : 'w-full'} bg-white text-neutral-900 font-mono-num text-[12px] leading-relaxed ${
        forPrint ? 'p-1' : 'p-5 rounded-xl border border-neutral-200'
      }`}
    >
      <div className="text-center pb-3 border-b border-dashed border-neutral-400">
        <div className="font-bold text-[14px] tracking-wide">{settings.storeName.toUpperCase()}</div>
        {settings.address && <div className="text-[11px] text-neutral-600 mt-0.5">{settings.address}</div>}
        {settings.phone && <div className="text-[11px] text-neutral-600">Telp: {settings.phone}</div>}
      </div>

      <div className="py-2.5 border-b border-dashed border-neutral-400 space-y-0.5 text-[11px]">
        <div className="flex justify-between gap-2">
          <span className="text-neutral-600">No</span>
          <span className="font-medium text-right">{transaction.invoiceNo}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-neutral-600">Tanggal</span>
          <span className="text-right">{formatDateTimeID(transaction.timestamp)}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-neutral-600">Kasir</span>
          <span className="text-right">{transaction.cashierName}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-neutral-600">Pembayaran</span>
          <span className="font-medium text-right">{transaction.paymentMethod}</span>
        </div>
      </div>

      <div className="py-2.5 border-b border-dashed border-neutral-400 space-y-2">
        {transaction.items.map((item) => (
          <div key={`${item.productId}_${item.sku}`} className="text-[11px]">
            <div className="font-medium">{item.name}</div>
            <div className="flex justify-between gap-2 text-neutral-700">
              <span>
                {item.qty} {item.unit} x {formatRupiah(item.price)}
              </span>
              <span className="font-medium text-neutral-900">{formatRupiah(item.lineTotal)}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="py-2.5 border-b border-dashed border-neutral-400 space-y-1 text-[11px]">
        <div className="flex justify-between">
          <span className="text-neutral-600">Subtotal</span>
          <span>{formatRupiah(transaction.subtotal)}</span>
        </div>
        {transaction.discountAmount > 0 && (
          <div className="flex justify-between">
            <span className="text-neutral-600">
              Diskon{transaction.discountType === 'persen' ? ` (${transaction.discountValue}%)` : ''}
            </span>
            <span>-{formatRupiah(transaction.discountAmount)}</span>
          </div>
        )}
        {transaction.taxEnabled && transaction.taxAmount > 0 && (
          <div className="flex justify-between">
            <span className="text-neutral-600">PPN ({transaction.taxRate}%)</span>
            <span>{formatRupiah(transaction.taxAmount)}</span>
          </div>
        )}
        <div className="flex justify-between pt-1.5 mt-1 border-t border-neutral-300 text-[13px] font-bold">
          <span>TOTAL</span>
          <span>{formatRupiah(transaction.total)}</span>
        </div>
        <div className="flex justify-between pt-1">
          <span className="text-neutral-600">Bayar ({transaction.paymentMethod})</span>
          <span>{formatRupiah(transaction.amountPaid)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-neutral-600">Kembalian</span>
          <span>{formatRupiah(transaction.changeAmount)}</span>
        </div>
      </div>

      {transaction.note && (
        <div className="py-2 border-b border-dashed border-neutral-400 text-[11px] text-neutral-700">
          Catatan: {transaction.note}
        </div>
      )}

      <div className="text-center pt-3 text-[11px] text-neutral-600">
        {settings.receiptFooter || 'Terima kasih atas kunjungan Anda.'}
      </div>
    </div>
  );
};

export const ReceiptModal: FC<ReceiptModalProps> = ({
  transaction,
  settings,
  onClose,
  title = 'Struk Transaksi',
}) => {
  const [copied, setCopied] = useState(false);

  if (!transaction) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleCopy = async () => {
    const text = buildReceiptText(transaction, settings);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const printPortalTarget =
    typeof document !== 'undefined' ? document.getElementById('thermal-print-root') : null;

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px]"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={onClose}
      >
        <div
          className="neu-raised w-full max-w-sm rounded-3xl p-5 max-h-[90dvh] flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between gap-3 pb-3 border-b neu-divider">
            <div>
              <h2 className="text-base font-semibold text-[var(--neu-text)]">{title}</h2>
              <p className="text-xs text-[var(--neu-text-muted)]">
                Format thermal {settings.paperWidth} mm
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup struk"
              className="neu-btn w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="overflow-y-auto neu-scroll py-4 flex-1">
            <ReceiptPaper transaction={transaction} settings={settings} />
          </div>

          <div className="grid grid-cols-2 gap-3 pt-3 border-t neu-divider">
            <button
              type="button"
              onClick={handleCopy}
              className="neu-btn h-11 rounded-xl flex items-center justify-center gap-2 text-sm font-medium whitespace-nowrap"
            >
              {copied ? <Check className="w-4 h-4 text-[var(--neu-success)]" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Tersalin' : 'Salin Teks'}
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="neu-btn-accent h-11 rounded-xl flex items-center justify-center gap-2 text-sm font-medium whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              Cetak Struk
            </button>
          </div>
        </div>
      </div>

      {printPortalTarget &&
        createPortal(
          <ReceiptPaper transaction={transaction} settings={settings} forPrint />,
          printPortalTarget
        )}
    </>
  );
};
