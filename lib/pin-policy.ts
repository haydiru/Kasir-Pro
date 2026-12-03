export const WEAK_PINS = new Set([
  "123456",
  "654321",
  "012345",
  "543210",
  "123123",
  "112233",
  "121212",
  "102030",
  "000000",
]);

export interface PinPolicyCheck {
  hasMinLength: boolean;
  isNumericOnly: boolean;
  notSameAsOld: boolean;
  notWeakOrRepeating: boolean;
  matchesConfirm: boolean;
  isValid: boolean;
}

/**
 * Evaluates a candidate new PIN against ISO 27001 / KasirPro PIN policy.
 * Shared between client UI and server action so rules never drift.
 */
export function evaluatePinPolicy(
  newPin: string,
  confirmPin: string,
  oldPin?: string
): PinPolicyCheck {
  const cleanNew = newPin.trim();
  const cleanConfirm = confirmPin.trim();
  const cleanOld = (oldPin ?? "").trim();

  const hasMinLength = cleanNew.length >= 6;
  const isNumericOnly = /^\d+$/.test(cleanNew);
  const notSameAsOld = !cleanOld || cleanNew !== cleanOld;
  const notWeakOrRepeating =
    cleanNew.length > 0 && !WEAK_PINS.has(cleanNew) && !/^(\d)\1+$/.test(cleanNew);
  const matchesConfirm = cleanNew.length > 0 && cleanNew === cleanConfirm;

  return {
    hasMinLength,
    isNumericOnly,
    notSameAsOld,
    notWeakOrRepeating,
    matchesConfirm,
    isValid:
      hasMinLength &&
      isNumericOnly &&
      notSameAsOld &&
      notWeakOrRepeating &&
      matchesConfirm,
  };
}
