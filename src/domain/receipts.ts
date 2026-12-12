import { formatDateHuman, formatDateShort, ymLabel } from './dates';
import { formatMoney } from './money';
import { PeriodTotals } from './rent';
import { Charge, Contract, Payment, Period, Property } from './types';
import { amountInWords } from './words';

export const PAY_METHOD_LABELS: Record<Payment['method'], string> = { cash: 'Efectivo', transfer: 'Transferencia', other: 'Otro' };

export interface ReceiptData {
  owner: { name: string; doc: string };
  contract: Contract;
  property: Property;
  period: Period;
  charges: Charge[];
  payment: Payment;
  totals: PeriodTotals;
}

/** "alquiler" or "alquiler y cargos" when the month also has expensas, services or late fees. */
function concept(d: ReceiptData): string {
  return d.charges.length ? `alquiler y cargos (${d.charges.map((c) => c.description.toLowerCase()).join(', ')})` : 'alquiler';
}

export const RECEIPT_NOTE = 'Comprobante de pago entre particulares. No válido como factura.';

/**
 * The receipt as it was when the payment was made: only payments up to this receipt number and charges
 * added before it, so reprinting receipt N° 7 later never shows a different balance.
 */
export function receiptSnapshot<T extends { period_id: string; receipt_no: number }, C extends { period_id: string; created_at: string }>(
  payment: T & { created_at: string },
  payments: T[],
  charges: C[],
): { payments: T[]; charges: C[] } {
  return {
    payments: payments.filter((p) => p.period_id === payment.period_id && p.receipt_no <= payment.receipt_no),
    charges: charges.filter((c) => c.period_id === payment.period_id && c.created_at <= payment.created_at),
  };
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function receiptNumber(n: number): string {
  return String(n).padStart(6, '0');
}

/** Plain-text receipt, to send by WhatsApp. */
export function receiptText(d: ReceiptData): string {
  const m = (c: number) => formatMoney(c, d.contract.currency);
  const lines = [
    `RECIBO N° ${receiptNumber(d.payment.receipt_no)}`,
    `Fecha: ${formatDateShort(d.payment.paid_on)}`,
    `Recibí de ${d.contract.tenant_name} la suma de ${m(d.payment.amount)} (${amountInWords(d.payment.amount, d.contract.currency)})`,
    `en concepto de ${concept(d)} de ${ymLabel(d.period.ym)} de ${d.property.name}${d.property.address ? `, ${d.property.address}` : ''}.`,
    `Forma de pago: ${PAY_METHOD_LABELS[d.payment.method]}.`,
    d.totals.balance > 0 ? `Saldo pendiente del mes: ${m(d.totals.balance)}.` : 'El mes queda totalmente pagado.',
    d.owner.name ? `${d.owner.name}${d.owner.doc ? ` · ${d.owner.doc}` : ''}` : '',
    RECEIPT_NOTE,
  ];
  return lines.filter(Boolean).join('\n');
}

/** Printable receipt (A5-ish) with original and a copy for the owner. */
export function receiptHtml(d: ReceiptData): string {
  const m = (c: number) => esc(formatMoney(c, d.contract.currency));
  const rows = [
    `<tr><td>Alquiler ${esc(ymLabel(d.period.ym))}</td><td class="r">${m(d.period.rent)}</td></tr>`,
    ...d.charges.map((c) => `<tr><td>${esc(c.description)}</td><td class="r">${m(c.amount)}</td></tr>`),
    `<tr class="t"><td>Total del mes</td><td class="r">${m(d.totals.due)}</td></tr>`,
    `<tr><td>Pagado con este recibo y los anteriores</td><td class="r">${m(d.totals.paid)}</td></tr>`,
    `<tr class="t"><td>Saldo pendiente</td><td class="r">${m(Math.max(0, d.totals.balance))}</td></tr>`,
  ].join('');
  const copy = (label: string) => `
  <section>
    <div class="head"><div><div class="title">RECIBO</div><div class="muted">${label}</div></div>
      <div class="num">N° ${receiptNumber(d.payment.receipt_no)}<br><span class="muted">${esc(formatDateHuman(d.payment.paid_on))}</span></div></div>
    <p>Recibí de <b>${esc(d.contract.tenant_name)}</b>${d.contract.tenant_doc ? ` (${esc(d.contract.tenant_doc)})` : ''} la suma de
      <b>${m(d.payment.amount)}</b> (${esc(amountInWords(d.payment.amount, d.contract.currency))}) en concepto de ${esc(concept(d))} del mes de
      <b>${esc(ymLabel(d.period.ym))}</b> del inmueble <b>${esc(d.property.name)}</b>${d.property.address ? `, ${esc(d.property.address)}` : ''}.</p>
    <p class="muted">Forma de pago: ${esc(PAY_METHOD_LABELS[d.payment.method])}${d.payment.notes ? ` · ${esc(d.payment.notes)}` : ''}</p>
    <table>${rows}</table>
    <div class="sign"><div class="line"></div>${esc(d.owner.name || 'Firma')}${d.owner.doc ? `<br><span class="muted">${esc(d.owner.doc)}</span>` : ''}</div>
    <p class="muted" style="margin-top:14px">${RECEIPT_NOTE}</p>
  </section>`;
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Recibo ${receiptNumber(d.payment.receipt_no)}</title><style>
  body{font-family:-apple-system,Roboto,Arial,sans-serif;color:#1d2a33;margin:24px;font-size:13px}
  section{border:1.5px solid #1d2a33;border-radius:8px;padding:18px 20px;margin-bottom:28px;page-break-inside:avoid}
  .head{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px}
  .title{font-size:22px;font-weight:800;letter-spacing:2px}.num{text-align:right;font-weight:700;font-size:15px}
  .muted{color:#5b6b75;font-weight:400;font-size:12px}
  table{width:100%;border-collapse:collapse;margin-top:8px}td{padding:4px 0;border-bottom:1px solid #e3e8eb}
  .r{text-align:right}.t td{font-weight:700}
  .sign{margin-top:34px;text-align:center;width:220px;margin-left:auto}.line{border-top:1px solid #1d2a33;margin-bottom:4px}
  </style></head><body>${copy('Original para el inquilino')}${copy('Duplicado para el propietario')}</body></html>`;
}
