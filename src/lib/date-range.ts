export type ResolvedPeriod = {
  from: Date | null;
  to: Date | null;
  days: "7" | "30" | "90" | "all";
};

export type DateBoundary = "start" | "end";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Parses a user supplied date query parameter. A date-only value (`YYYY-MM-DD`)
 * is expanded to the start or end of that UTC day. Invalid values throw a
 * Persian RangeError so API error handling can map them to HTTP 400.
 */
export function parseDateBoundary(
  value: string | null | undefined,
  boundary: DateBoundary,
): Date | null {
  if (!value || !value.trim()) {
    return null;
  }

  const trimmed = value.trim();

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const date = new Date(`${trimmed}T00:00:00.000Z`);

    if (Number.isNaN(date.getTime())) {
      throw new RangeError("بازه تاریخ وارد شده نامعتبر است.");
    }

    if (boundary === "end") {
      date.setUTCHours(23, 59, 59, 999);
    }

    return date;
  }

  const date = new Date(trimmed);

  if (Number.isNaN(date.getTime())) {
    throw new RangeError("بازه تاریخ وارد شده نامعتبر است.");
  }

  return date;
}

export function parseOptionalDateRange(
  fromValue: string | null | undefined,
  toValue: string | null | undefined,
): { from: Date | null; to: Date | null } {
  const from = parseDateBoundary(fromValue, "start");
  const to = parseDateBoundary(toValue, "end");

  if (from && to && from.getTime() > to.getTime()) {
    throw new RangeError("تاریخ شروع نمی‌تواند بعد از تاریخ پایان باشد.");
  }

  return { from, to };
}

/**
 * Resolves the finance period query. Explicit `from`/`to` parameters take
 * precedence over `days`; otherwise `days` defaults to 30.
 */
export function resolveFinancePeriod(
  params: {
    days?: string | null;
    from?: string | null;
    to?: string | null;
  },
  now = new Date(),
): ResolvedPeriod {
  const hasExplicitRange = Boolean(params.from?.trim() || params.to?.trim());

  if (hasExplicitRange) {
    const { from, to } = parseOptionalDateRange(params.from, params.to);

    return {
      from,
      to,
      days: normalizeDays(params.days),
    };
  }

  const days = normalizeDays(params.days);

  if (days === "all") {
    return { from: null, to: null, days };
  }

  const from = new Date(now.getTime() - Number(days) * DAY_MS);

  return { from, to: null, days };
}

function normalizeDays(value: string | null | undefined): ResolvedPeriod["days"] {
  if (value === null || value === undefined || value.trim() === "") {
    return "30";
  }

  const trimmed = value.trim();

  if (trimmed === "7" || trimmed === "30" || trimmed === "90" || trimmed === "all") {
    return trimmed;
  }

  throw new RangeError("بازه زمانی معتبر نیست؛ مقدار days باید 7، 30، 90 یا all باشد.");
}

export function getMonthRange(now = new Date()): { start: Date; end: Date } {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();

  return {
    start: new Date(Date.UTC(year, month, 1, 0, 0, 0, 0)),
    end: new Date(Date.UTC(year, month + 1, 1, 0, 0, 0, 0)),
  };
}
