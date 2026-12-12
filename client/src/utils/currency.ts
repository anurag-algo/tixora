export interface FormatInrOptions {
  freeLabel?: boolean;
}

const INR_WHOLE_FORMATTER = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

function parseNonNegativePaise(paiseInput: string | number | bigint): bigint | null {
  try {
    const value = typeof paiseInput === 'bigint' ? paiseInput : BigInt(String(paiseInput).trim());
    return value >= 0n ? value : null;
  } catch {
    return null;
  }
}

/**
 * Formats integer paise (typically serialized as a string from the backend API)
 * into Indian Rupee display formatting, using `en-IN` digit grouping.
 */
export function formatInrFromPaise(
  paiseInput: string | number | bigint,
  options: FormatInrOptions = {},
): string {
  const { freeLabel = true } = options;
  const paise = parseNonNegativePaise(paiseInput);

  if (paise === null) {
    return '₹0';
  }

  if (paise === 0n) {
    return freeLabel ? 'Free' : '₹0';
  }

  const wholeRupees = paise / 100n;
  const remainderPaise = Number(paise % 100n);
  const formattedWhole =
    wholeRupees <= BigInt(Number.MAX_SAFE_INTEGER)
      ? INR_WHOLE_FORMATTER.format(Number(wholeRupees))
      : wholeRupees.toString();

  if (remainderPaise === 0) {
    return `₹${formattedWhole}`;
  }

  return `₹${formattedWhole}.${String(remainderPaise).padStart(2, '0')}`;
}

/**
 * Formats an event's starting ticket price label for cards and spotlight banners.
 */
export function formatStartingPrice(paiseInput: string | number | bigint): string {
  const formatted = formatInrFromPaise(paiseInput, { freeLabel: true });
  return formatted === 'Free' ? 'Free Entry' : `From ${formatted}`;
}

/**
 * Multiplies an integer paise string by a positive integer ticket quantity using BigInt.
 */
export function multiplyPaise(paiseInput: string | number | bigint, quantity: number): string {
  const paise = parseNonNegativePaise(paiseInput);
  if (paise === null || !Number.isInteger(quantity) || quantity < 0) {
    return '0';
  }

  return (paise * BigInt(quantity)).toString();
}

/**
 * Converts a user-entered INR rupee string (e.g. "500" or "199.50") to an integer paise string.
 * Returns null when the input is blank, negative, or invalid.
 */
export function rupeesInputToPaiseString(rupeesInput: string): string | null {
  const trimmed = rupeesInput.trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(trimmed)) {
    return null;
  }

  const [wholePart = '0', fractionalPart = ''] = trimmed.split('.');
  const paddedFraction = fractionalPart.padEnd(2, '0');
  const totalPaise = BigInt(wholePart) * 100n + BigInt(paddedFraction);

  return totalPaise.toString();
}
