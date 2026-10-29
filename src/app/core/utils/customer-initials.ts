const IGNORED_WORDS = new Set([
  'PVT',
  'LTD',
  'LLP',
  'LLC',
  'INC',
  'CO',
  'COMPANY',
  'PRIVATE',
  'LIMITED',
  'THE',
  'AND',
  'OF',
  'MS',
  'M/S',
  'MESSRS',
]);

const UNCHANGED = new Set(['', 'N/A', '—', '-', 'Unknown', 'Client', 'Unregistered', 'Unknown Customer']);

export function toCustomerInitials(value: string | null | undefined): string {
  const raw = String(value ?? '').trim();
  if (!raw || UNCHANGED.has(raw)) {
    return raw;
  }

  const words = raw
    .replace(/[&/.,]+/g, ' ')
    .split(/\s+/)
    .map((word) => word.replace(/[^A-Za-z0-9]/g, ''))
    .filter((word) => word.length > 0);

  if (!words.length) {
    return raw;
  }

  const significant = words.filter((word) => !IGNORED_WORDS.has(word.toUpperCase()));
  const source = significant.length ? significant : words;
  return source.map((word) => word.charAt(0).toUpperCase()).join('');
}
