export interface FormatInrOptions {
  freeLabel?: boolean;
}

const INR_WHOLE_FORMATTER = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function formatInrFromPaise(
  paiseInput: string | number | bigint,
  options: FormatInrOptions = {},
): string {
  const { freeLabel = true } = options;

  let paise: bigint;
  try {
    paise = typeof paiseInput === 'bigint' ? paiseInput : BigInt(String(paiseInput).trim());
  } catch {
    return '₹0';
  }

  if (paise < 0n) {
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

export function formatStartingPrice(paiseInput: string | number | bigint): string {
  const formatted = formatInrFromPaise(paiseInput, { freeLabel: true });
  return formatted === 'Free' ? 'Free Entry' : `From ${formatted}`;
}
