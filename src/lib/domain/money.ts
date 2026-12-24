export type ParseTomanOptions = {
  allowNegative?: boolean;
  allowZero?: boolean;
};

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

function normalizeDigits(value: string): string {
  return value.replace(/[۰-۹٠-٩]/g, (character) => {
    const persianIndex = PERSIAN_DIGITS.indexOf(character);
    if (persianIndex >= 0) {
      return String(persianIndex);
    }

    const arabicIndex = ARABIC_DIGITS.indexOf(character);
    return arabicIndex >= 0 ? String(arabicIndex) : character;
  });
}

/**
 * Parses a non-negative (by default) integer Toman amount into a BigInt.
 * Rejects floats, unsafe numbers, scientific notation, and invalid characters.
 */
export function parseTomanBigInt(
  value: unknown,
  options: ParseTomanOptions = {},
): bigint {
  const { allowNegative = false, allowZero = true } = options;

  let normalized: string;

  if (typeof value === "bigint") {
    normalized = value.toString();
  } else if (typeof value === "number") {
    if (!Number.isFinite(value) || !Number.isSafeInteger(value)) {
      throw new RangeError("مبلغ باید عدد صحیح و امن باشد.");
    }
    normalized = String(value);
  } else if (typeof value === "string") {
    normalized = normalizeDigits(value)
      .trim()
      .replace(/[,\s\u066c\u060c]/g, "");
  } else {
    throw new TypeError("مبلغ باید به صورت عدد یا رشته وارد شود.");
  }

  if (!/^-?\d+$/.test(normalized)) {
    throw new RangeError("مبلغ باید یک عدد صحیح معتبر به تومان باشد.");
  }

  const parsed = BigInt(normalized);

  if (!allowNegative && parsed < 0n) {
    throw new RangeError("مبلغ نمی‌تواند منفی باشد.");
  }

  if (!allowZero && parsed === 0n) {
    throw new RangeError("مبلغ باید بزرگ‌تر از صفر باشد.");
  }

  return parsed;
}

export function bigIntToString(value: bigint): string {
  return value.toString();
}

export function bigIntToStringOrNull(value: bigint | null): string | null {
  return value === null ? null : value.toString();
}

/**
 * Recursively converts BigInt values to strings so results can be safely
 * passed to Response.json / JSON.stringify. Dates are preserved for
 * Response.json to serialize as ISO strings.
 */
export function serializeBigInts(value: unknown): unknown {
  if (typeof value === "bigint") {
    return value.toString();
  }

  if (Array.isArray(value)) {
    return value.map((item) => serializeBigInts(item));
  }

  if (value instanceof Date) {
    return value;
  }

  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const result: Record<string, unknown> = {};

    for (const [key, entry] of Object.entries(record)) {
      result[key] = serializeBigInts(entry);
    }

    return result;
  }

  return value;
}

export function formatToman(value: bigint | string): string {
  let amount: bigint;

  try {
    amount = typeof value === "bigint" ? value : BigInt(value);
  } catch {
    amount = 0n;
  }

  return `${new Intl.NumberFormat("fa-IR").format(amount)} تومان`;
}
