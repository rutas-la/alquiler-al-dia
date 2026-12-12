/** Normalizes a phone to international digits for wa.me. Returns null when it cannot. */
export function normalizePhone(raw: string | null | undefined, defaultCountryCode: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  let digits = trimmed.replace(/\D/g, '');
  if (!digits) return null;
  if (trimmed.startsWith('+')) {
    // already international
  } else if (digits.startsWith('00')) {
    digits = digits.slice(2);
  } else {
    const cc = defaultCountryCode.replace(/\D/g, '');
    // without a country code a local number could open a chat with someone in another country (+1...)
    if (!cc) return null;
    digits = digits.replace(/^0+/, '');
    if (cc && !digits.startsWith(cc)) digits = cc + digits;
    else if (cc && digits.startsWith(cc) && digits.length <= 10) digits = cc + digits; // local number that happens to start with cc digits
  }
  if (digits.startsWith('54')) digits = argentinaMobile(digits);
  if (digits.length < 8 || digits.length > 15) return null;
  return digits;
}

/**
 * Argentine mobiles on WhatsApp are 54 9 + area code + number (10 digits, no "15").
 * Locally people write "011 15 1234-5678" or "11 1234-5678".
 */
function argentinaMobile(digits: string): string {
  let national = digits.slice(2);
  if (national.startsWith('9') && national.length === 11) return digits;
  national = national.replace(/^0/, '');
  if (national.length === 12) {
    // remove the "15" mobile prefix that follows a 2-4 digit area code
    for (const areaLen of [2, 3, 4]) {
      if (national.slice(areaLen, areaLen + 2) === '15') {
        national = national.slice(0, areaLen) + national.slice(areaLen + 2);
        break;
      }
    }
  }
  return national.length === 10 ? `549${national}` : digits;
}

export function whatsappUrl(phoneDigits: string | null, text: string): string {
  const encoded = encodeURIComponent(text);
  return phoneDigits ? `https://wa.me/${phoneDigits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function smsUrl(phone: string | null, text: string): string {
  return `sms:${phone ?? ''}?body=${encodeURIComponent(text)}`;
}
