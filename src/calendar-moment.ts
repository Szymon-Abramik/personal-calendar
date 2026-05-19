export interface CalendarMoment {
  clone(): CalendarMoment;
  locale(): string;
  locale(value: string): CalendarMoment;
  startOf(unit: string): CalendarMoment;
  day(): number;
  subtract(amount: number, unit: string): CalendarMoment;
  add(amount: number, unit: string): CalendarMoment;
  week(): number;
  format(pattern: string): string;
  isSame(other: CalendarMoment, unit: string): boolean;
  date(): number;
  isValid(): boolean;
}
