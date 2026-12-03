/**
 * Read a money amount the way people type it (Postel's law):
 * "95", "95.5", "95,50", "€ 95", "95 €", "1.234,50", "1,234.50".
 * Returns null when it isn't a number.
 */
export function parseAmount(raw: string): number | null {
  const text = raw.replace(/€|eur|\s/gi, "");
  if (!/^\d[\d.,]*$/.test(text)) return null;

  const lastComma = text.lastIndexOf(",");
  const lastDot = text.lastIndexOf(".");
  let normalised: string;

  if (lastComma !== -1 && lastDot !== -1) {
    // Both appear: the later one is the decimal mark.
    normalised = lastComma > lastDot
      ? text.replace(/\./g, "").replace(",", ".")
      : text.replace(/,/g, "");
  } else if (lastComma !== -1) {
    normalised = /^\d{1,3}(,\d{3})+$/.test(text) ? text.replace(/,/g, "") : text.replace(",", ".");
  } else if (lastDot !== -1) {
    normalised = /^\d{1,3}(\.\d{3})+$/.test(text) ? text.replace(/\./g, "") : text;
  } else {
    normalised = text;
  }

  if ((normalised.match(/\./g) ?? []).length > 1) return null;
  const value = Number(normalised);
  return Number.isFinite(value) ? value : null;
}
