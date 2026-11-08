/**
 * Utilidades puras de calendario. La aritmética usa UTC para evitar saltos de horario de verano, y
 * la semana empieza en domingo por decisión de diseño (el locale es-BO reporta lunes, por eso no se consulta).
 */
export const DAYS_PER_WEEK = 7;
export const WEEKS_PER_GRID = 6;
export const MONTHS_PER_YEAR = 12;
export const MAX_AGE_YEARS = 120;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const KNOWN_SUNDAY = '2024-01-07';
const MILLIS_PER_DAY = 86_400_000;
const PAD_WIDTH = 2;

export interface PlainDate {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

export interface CalendarDay {
  readonly iso: string;
  readonly dayOfMonth: number;
  readonly inCurrentMonth: boolean;
}

export type CalendarWeek = readonly CalendarDay[];

function toUtcMillis(date: PlainDate): number {
  return Date.UTC(date.year, date.month - 1, date.day);
}

function fromUtcMillis(millis: number): PlainDate {
  const date = new Date(millis);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

/** Devuelve las partes de una fecha ISO `YYYY-MM-DD` real, o `undefined` si no existe en el calendario. */
export function parseIsoDate(iso: string): PlainDate | undefined {
  const match = ISO_DATE.exec(iso);
  if (match === null) {
    return undefined;
  }
  const candidate = { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
  const roundTrip = fromUtcMillis(toUtcMillis(candidate));
  const isReal =
    roundTrip.year === candidate.year &&
    roundTrip.month === candidate.month &&
    roundTrip.day === candidate.day;
  return isReal ? candidate : undefined;
}

export function formatIsoDate(date: PlainDate): string {
  const month = String(date.month).padStart(PAD_WIDTH, '0');
  const day = String(date.day).padStart(PAD_WIDTH, '0');
  return `${date.year}-${month}-${day}`;
}

export function addDays(iso: string, days: number): string {
  const parsed = parseIsoDate(iso);
  return parsed === undefined
    ? iso
    : formatIsoDate(fromUtcMillis(toUtcMillis(parsed) + days * MILLIS_PER_DAY));
}

/** Día de la semana de una fecha ISO válida: 0 = domingo. */
export function weekdayOf(iso: string): number {
  const parsed = parseIsoDate(iso);
  return parsed === undefined ? 0 : new Date(toUtcMillis(parsed)).getUTCDay();
}

function dayCell(iso: string, month: number): CalendarDay {
  const parsed = parseIsoDate(iso);
  return {
    iso,
    dayOfMonth: parsed?.day ?? 0,
    inCurrentMonth: parsed?.month === month,
  };
}

/** Cuadrícula de 6 semanas (domingo a sábado) que contiene el mes `monthIndex` (0 = enero). */
export function buildMonthGrid(year: number, monthIndex: number): readonly CalendarWeek[] {
  const firstOfMonth = formatIsoDate({ year, month: monthIndex + 1, day: 1 });
  const gridStart = addDays(firstOfMonth, -weekdayOf(firstOfMonth));
  return Array.from({ length: WEEKS_PER_GRID }, (_, week) =>
    Array.from({ length: DAYS_PER_WEEK }, (_, day) =>
      dayCell(addDays(gridStart, week * DAYS_PER_WEEK + day), monthIndex + 1),
    ),
  );
}

/** Abreviaturas de los días, de domingo a sábado, en el locale pedido. */
export function weekdayHeaders(locale: string): readonly string[] {
  const formatter = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' });
  return Array.from({ length: DAYS_PER_WEEK }, (_, offset) =>
    formatter.format(new Date(`${addDays(KNOWN_SUNDAY, offset)}T00:00:00Z`)),
  );
}

/** Fecha de hoy en la zona horaria local (no UTC, que adelantaría el día por la noche en Bolivia). */
export function currentIsoDate(): string {
  const now = new Date();
  return formatIsoDate({ year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() });
}
