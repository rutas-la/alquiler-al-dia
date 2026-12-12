export const FREE_PROPERTY_LIMIT = 1;

export const PRICING = {
  monthlyUSD: 3.99,
  yearlyUSD: 24.99,
  entitlement: 'pro',
  productIds: { monthly: 'alquiler_pro_mensual', yearly: 'alquiler_pro_anual' },
} as const;

export type Feature = 'unlimited_properties' | 'pdf_receipt' | 'annual_report' | 'csv_export';

export const PRO_FEATURES: Record<Feature, string> = {
  unlimited_properties: 'Inmuebles ilimitados',
  pdf_receipt: 'Recibos en PDF numerados, listos para firmar',
  annual_report: 'Resumen anual de cobros por inmueble (para tus impuestos)',
  csv_export: 'Exportar cobros a Excel (CSV)',
};

export function canAddProperty(currentCount: number, isPro: boolean): boolean {
  return isPro || currentCount < FREE_PROPERTY_LIMIT;
}

export function hasFeature(feature: Feature, isPro: boolean): boolean {
  return isPro || !(feature in PRO_FEATURES);
}
