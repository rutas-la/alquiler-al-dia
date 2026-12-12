import { formatDateHuman, ymLabel } from './dates';
import { formatMoney } from './money';
import { pctLabel } from './rent';
import { Contract, Period, Property, RentChange } from './types';

export const DEFAULT_TEMPLATES = {
  reminder:
    'Hola {nombre}, ¿cómo estás? Te recuerdo que el {vence} vence el alquiler de {mes} ({inmueble}): {total}.{detalle} ¡Gracias!',
  late: 'Hola {nombre}, el alquiler de {mes} ({inmueble}) venció el {vence} y quedó un saldo de {saldo}. ¿Me avisas cuándo puedes pagarlo? Gracias.',
  receipt: 'Hola {nombre}, recibí tu pago de {pago} por el alquiler de {mes} ({inmueble}). {recibo}{saldo_texto}¡Gracias!',
  adjustment:
    'Hola {nombre}, te aviso que desde {mes_ajuste} corresponde el ajuste del alquiler de {inmueble}{por_indice}{valores}: pasa de {anterior} a {nuevo} ({variacion}). Cualquier duda me consultas. Gracias.',
  ending: 'Hola {nombre}, te escribo porque el contrato de {inmueble} vence el {fin}. ¿Te parece que hablemos de la renovación? Gracias.',
} as const;

export type TemplateKey = keyof typeof DEFAULT_TEMPLATES;

export const TEMPLATE_LABELS: Record<TemplateKey, string> = {
  reminder: 'Recordar vencimiento',
  late: 'Avisar atraso',
  receipt: 'Pago recibido',
  adjustment: 'Aviso de ajuste',
  ending: 'Fin de contrato',
};

export interface MessageContext {
  contract: Contract;
  property: Property;
  period?: Period;
  /** What is owed for the period (rent + extras) and what is left. */
  due?: number;
  balance?: number;
  extrasDetail?: string;
  payment?: { amount: number; receipt_no: number };
  change?: RentChange;
  locale?: string;
}

export function renderMessage(template: string, ctx: MessageContext): string {
  const { contract, property, period, change } = ctx;
  const money = (c: number) => formatMoney(c, contract.currency);
  const balance = Math.max(0, ctx.balance ?? 0);
  const values: Record<string, string> = {
    nombre: contract.tenant_name.trim().split(/\s+/)[0] ?? '',
    nombre_completo: contract.tenant_name.trim(),
    inmueble: property.name.trim(),
    direccion: property.address?.trim() || property.name.trim(),
    mes: period ? ymLabel(period.ym) : '',
    vence: period ? formatDateHuman(period.due_date, ctx.locale) : '',
    total: money(ctx.due ?? period?.rent ?? 0),
    detalle: ctx.extrasDetail ? ` (${ctx.extrasDetail})` : '',
    saldo: money(balance),
    pago: ctx.payment ? money(ctx.payment.amount) : '',
    recibo: ctx.payment ? `Recibo N° ${ctx.payment.receipt_no}. ` : '',
    saldo_texto: balance > 0 ? `Queda un saldo de ${money(balance)}. ` : 'El mes queda pagado. ',
    mes_ajuste: change ? ymLabel(change.effective_ym) : '',
    anterior: change ? money(change.prev_rent) : '',
    nuevo: change ? money(change.rent) : '',
    variacion: change && change.prev_rent > 0 ? pctLabel(change.rent / change.prev_rent) : '',
    por_indice: contract.index_code ? ` por ${contract.index_code}` : '',
    valores: change?.detail && change.rent !== change.prev_rent && /\d/.test(change.detail) ? `, con los valores ${change.detail}` : '',
    fin: formatDateHuman(contract.end_date, ctx.locale),
  };
  return template
    .replace(/\{(\w+)\}/g, (all, key: string) => (key in values ? values[key] : all))
    .replace(/ {2,}/g, ' ')
    .replace(/ +([.,])/g, '$1')
    .trim();
}
