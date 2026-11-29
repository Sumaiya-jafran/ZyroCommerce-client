/**
 * Formats an amount in paisa (the API's unit for all money) as Bangladeshi taka, e.g. 125000 -> "৳1,250".
 * Display only: prices are always calculated by the server.
 */
export function formatTaka(paisa: number): string {
  if (!Number.isSafeInteger(paisa))
    throw new RangeError('Amount must be an integer number of paisa');
  const taka = paisa / 100;
  const formatted = new Intl.NumberFormat('en-BD', {
    minimumFractionDigits: paisa % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(taka));
  return `${paisa < 0 ? '-' : ''}৳${formatted}`;
}
