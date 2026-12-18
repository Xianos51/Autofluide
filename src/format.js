const SUFFIXES = ['', 'k', 'M', 'Md', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];

export function formatNumber(value, notation = 'standard') {
  const number = Number.isFinite(Number(value)) ? Math.max(0, Number(value)) : 0;
  if (number >= 1e36 || (notation === 'scientific' && number >= 1000)) return number.toExponential(2).replace('.', ',').replace('e+', 'e');
  if (number < 1000) {
    const digits = number > 0 && number < 10 && !Number.isInteger(number) ? 1 : 0;
    return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: digits }).format(number);
  }
  const tier = Math.min(SUFFIXES.length - 1, Math.floor(Math.log10(number) / 3));
  const scaled = number / Math.pow(1000, tier);
  const digits = scaled >= 100 ? 0 : scaled >= 10 ? 1 : 2;
  return `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: digits }).format(scaled)} ${SUFFIXES[tier]}`.trim();
}

export function formatRate(value, notation = 'standard') {
  const number = Number.isFinite(Number(value)) ? Math.max(0, Number(value)) : 0;
  if (number > 0 && number < 10) return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(number);
  return formatNumber(number, notation);
}

export function formatDuration(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  if (total < 60) return `${total} s`;
  if (total < 3600) return `${Math.floor(total / 60)} min`;
  if (total < 86400) {
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    return minutes ? `${hours} h ${minutes} min` : `${hours} h`;
  }
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  return hours ? `${days} j ${hours} h` : `${days} j`;
}

export function formatRelativeTime(timestamp, now = Date.now()) {
  const seconds = Math.max(0, Math.floor((now - Number(timestamp)) / 1000));
  if (seconds < 60) return 'à l’instant';
  if (seconds < 3600) return `il y a ${Math.floor(seconds / 60)} min`;
  if (seconds < 86400) return `il y a ${Math.floor(seconds / 3600)} h`;
  return `il y a ${Math.floor(seconds / 86400)} j`;
}
