/** Utilidades de formato en español. Sin dependencias de locale del servidor. */

const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

/** Convierte 'YYYY-MM-DD' a Date sin que la zona horaria corra el día. */
export function parseIsoDate(iso: string): Date {
  return new Date(`${iso}T12:00:00`);
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = parseIsoDate(iso.slice(0, 10));
  return `${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`;
}

export function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = parseIsoDate(iso.slice(0, 10));
  return `${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`;
}

/** Fecha de hoy en 'YYYY-MM-DD' según la hora local del navegador o servidor. */
export function todayIso(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * Edad en lenguaje natural. Los padres primerizos cuentan en semanas los
 * primeros meses, en meses hasta los dos años, y en años después.
 */
export function describeAge(birthDate: string, at: Date = new Date()): string {
  const birth = parseIsoDate(birthDate.slice(0, 10));
  const days = Math.floor((at.getTime() - birth.getTime()) / 86_400_000);

  if (days < 0) {
    const left = Math.abs(days);
    if (left < 7) return `Nace en ${left} ${left === 1 ? 'día' : 'días'}`;
    const weeks = Math.round(left / 7);
    return `Nace en ${weeks} ${weeks === 1 ? 'semana' : 'semanas'}`;
  }
  if (days === 0) return 'Nació hoy';
  if (days < 14) return `${days} ${days === 1 ? 'día' : 'días'}`;
  if (days < 90) {
    const weeks = Math.floor(days / 7);
    return `${weeks} semanas`;
  }

  let months = (at.getFullYear() - birth.getFullYear()) * 12 + (at.getMonth() - birth.getMonth());
  if (at.getDate() < birth.getDate()) months--;

  if (months < 24) return `${months} ${months === 1 ? 'mes' : 'meses'}`;

  const years = Math.floor(months / 12);
  const rest = months % 12;
  if (rest === 0) return `${years} años`;
  return `${years} ${years === 1 ? 'año' : 'años'} y ${rest} ${rest === 1 ? 'mes' : 'meses'}`;
}

/** Etiqueta del mes del álbum: 0 = recién nacido, 1-12 = meses. */
export function monthLabel(month: number): string {
  if (month === 0) return 'Recién nacido';
  return `${month} ${month === 1 ? 'mes' : 'meses'}`;
}

export function pluralize(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}
