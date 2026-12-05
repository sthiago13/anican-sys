const ES_VE_LOCALE = "es-VE";

export function formatAmountNumber(
  value: number,
  fractionDigits = 2,
): string {
  return value.toLocaleString(ES_VE_LOCALE, {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
}

export function formatUsd(
  value: number,
  options?: { withCode?: boolean },
): string {
  const formatted = formatAmountNumber(value, 2);
  return options?.withCode ? `$ ${formatted} USD` : `$ ${formatted}`;
}

export function formatMoney(value: number, currency: string): string {
  const normalized = currency.toUpperCase();
  if (normalized === "USD") {
    return formatUsd(value);
  }
  return `${formatAmountNumber(value, 2)} ${normalized}`;
}
