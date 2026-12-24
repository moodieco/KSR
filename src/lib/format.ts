import type { StoreSettings, Transaction } from '../types/pos';

const rupiahFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const numberFormatter = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function formatRupiah(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  return rupiahFormatter.format(safe).replace(/\s/g, ' ');
}

export function formatCompactRupiah(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}Rp${(abs / 1_000_000_000).toFixed(1).replace('.', ',')}M`;
  }
  if (abs >= 1_000_000) {
    return `${sign}Rp${(abs / 1_000_000).toFixed(1).replace('.', ',')}jt`;
  }
  if (abs >= 1_000) {
    return `${sign}Rp${Math.round(abs / 1_000)}rb`;
  }
  return `${sign}Rp${Math.round(abs)}`;
}

export function formatNumber(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  return numberFormatter.format(safe);
}

/** Local timezone YYYY-MM-DD key so financial reports stay accurate in WIB/WITA/WIT */
export function getLocalDateKey(timestamp: number = Date.now()): string {
  const d = new Date(timestamp);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatDateID(timestamp: number): string {
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(timestamp));
}

export function formatShortDayID(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: 'numeric',
  }).format(dt);
}

export function formatDateTimeID(timestamp: number): string {
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
    .format(new Date(timestamp))
    .replace(/\./g, ':');
}

export function formatTimeID(timestamp: number): string {
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
    .format(new Date(timestamp))
    .replace(/\./g, ':');
}

export function generateInvoiceNo(dateKey: string, seq: number): string {
  const compact = dateKey.replace(/-/g, '');
  return `INV-${compact}-${String(seq).padStart(4, '0')}`;
}

export function createId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

/**
 * Mitigate spreadsheet formula injection when exporting CSV files.
 * Any value starting with =, +, -, @, tab, or carriage return is prefixed with a single quote.
 */
export function sanitizeCsvCell(raw: string | number | boolean | null | undefined): string {
  const str = String(raw ?? '');
  const trimmed = str.replace(/\r?\n/g, ' ');
  const safe = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  if (/[",;]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>): void {
  const lines = [
    headers.map(sanitizeCsvCell).join(','),
    ...rows.map((row) => row.map(sanitizeCsvCell).join(',')),
  ];
  // UTF-8 BOM ensures Excel opens Indonesian characters cleanly
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadJson(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildReceiptText(tx: Transaction, settings: StoreSettings): string {
  const line = '-'.repeat(32);
  const rows: string[] = [
    settings.storeName.toUpperCase(),
    settings.address,
    settings.phone ? `Telp: ${settings.phone}` : '',
    line,
    `No     : ${tx.invoiceNo}`,
    `Tanggal: ${formatDateTimeID(tx.timestamp)}`,
    `Kasir  : ${tx.cashierName}`,
    `Metode : ${tx.paymentMethod}`,
    line,
  ];

  for (const item of tx.items) {
    rows.push(`${item.name}`);
    rows.push(`  ${item.qty} ${item.unit} x ${formatRupiah(item.price)} = ${formatRupiah(item.lineTotal)}`);
  }

  rows.push(line);
  rows.push(`Subtotal : ${formatRupiah(tx.subtotal)}`);
  if (tx.discountAmount > 0) {
    rows.push(`Diskon   : -${formatRupiah(tx.discountAmount)}`);
  }
  if (tx.taxEnabled && tx.taxAmount > 0) {
    rows.push(`PPN ${tx.taxRate}% : ${formatRupiah(tx.taxAmount)}`);
  }
  rows.push(`TOTAL    : ${formatRupiah(tx.total)}`);
  rows.push(`Bayar    : ${formatRupiah(tx.amountPaid)}`);
  rows.push(`Kembali  : ${formatRupiah(tx.changeAmount)}`);
  if (tx.note) {
    rows.push(line);
    rows.push(`Catatan  : ${tx.note}`);
  }
  rows.push(line);
  rows.push(settings.receiptFooter || 'Terima kasih atas kunjungan Anda.');

  return rows.filter(Boolean).join('\n');
}
