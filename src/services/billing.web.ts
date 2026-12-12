// Web build = public demo: no purchases. Adding ?pro=1 to the demo URL previews the Pro features.
export const billingEnabled = false;

export interface Offer {
  id: string;
  title: string;
  price: string;
  period: 'monthly' | 'yearly' | 'other';
  amount: number;
  trialDays: number | null;
  pkg: unknown;
}

const demoPro = (): boolean => typeof window !== 'undefined' && (window as unknown as { __DEMO_PRO__?: boolean }).__DEMO_PRO__ === true;

export function initBilling(): void {}
export const isProActive = async (_fallback = false): Promise<boolean> => demoPro();
export const loadOffers = async (): Promise<Offer[]> => [];
export const buy = async (_o: Offer): Promise<boolean> => false;
export const restore = async (): Promise<boolean> => demoPro();
export const onProChange = (_cb: (pro: boolean) => void): (() => void) => () => {};
