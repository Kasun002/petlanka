/** Whole rupees without the currency; millions are shortened as the design does (1.84M). */
export const formatAmount = (amount: number, language = 'en'): string =>
  amount.toLocaleString(language, amount >= 1_000_000 ? { notation: 'compact', maximumFractionDigits: 2 } : undefined);
