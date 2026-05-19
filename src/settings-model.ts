export type WeekStartSetting = "locale" | "sunday" | "monday" | "tuesday" | "wednesday" | "thursday" | "friday" | "saturday";
export type LocaleOverride = "system-default" | string;

export interface CalendarLocalSettings {
  calendarLabel: string;
  dailyNoteFolderName: string;
  weekStart: WeekStartSetting;
  shouldConfirmBeforeCreate: boolean;
  dailyNoteTemplate: string;
  showWeeklyNotes: boolean;
  weeklyNoteFormat: string;
  weeklyNoteTemplate: string;
  weeklyNoteFolder: string;
  localeOverride: LocaleOverride;
}

export const DEFAULT_SETTINGS: CalendarLocalSettings = {
  calendarLabel: "Calendar",
  dailyNoteFolderName: "calendar",
  weekStart: "locale",
  shouldConfirmBeforeCreate: true,
  dailyNoteTemplate: "",
  showWeeklyNotes: false,
  weeklyNoteFormat: "",
  weeklyNoteTemplate: "",
  weeklyNoteFolder: "",
  localeOverride: "system-default",
};

export function normalizeCalendarSettings(data: unknown): CalendarLocalSettings {
  if (!isRecord(data)) {
    return { ...DEFAULT_SETTINGS };
  }

  return {
    calendarLabel: typeof data.calendarLabel === "string" && data.calendarLabel.trim() !== ""
      ? data.calendarLabel
      : DEFAULT_SETTINGS.calendarLabel,
    dailyNoteFolderName: typeof data.dailyNoteFolderName === "string" && data.dailyNoteFolderName.trim() !== ""
      ? data.dailyNoteFolderName.trim()
      : DEFAULT_SETTINGS.dailyNoteFolderName,
    weekStart: isWeekStart(data.weekStart) ? data.weekStart : DEFAULT_SETTINGS.weekStart,
    shouldConfirmBeforeCreate:
      typeof data.shouldConfirmBeforeCreate === "boolean"
        ? data.shouldConfirmBeforeCreate
        : DEFAULT_SETTINGS.shouldConfirmBeforeCreate,
    dailyNoteTemplate:
      typeof data.dailyNoteTemplate === "string" ? data.dailyNoteTemplate : DEFAULT_SETTINGS.dailyNoteTemplate,
    showWeeklyNotes: typeof data.showWeeklyNotes === "boolean" ? data.showWeeklyNotes : DEFAULT_SETTINGS.showWeeklyNotes,
    weeklyNoteFormat: typeof data.weeklyNoteFormat === "string" ? data.weeklyNoteFormat : DEFAULT_SETTINGS.weeklyNoteFormat,
    weeklyNoteTemplate:
      typeof data.weeklyNoteTemplate === "string" ? data.weeklyNoteTemplate : DEFAULT_SETTINGS.weeklyNoteTemplate,
    weeklyNoteFolder: typeof data.weeklyNoteFolder === "string" ? data.weeklyNoteFolder : DEFAULT_SETTINGS.weeklyNoteFolder,
    localeOverride: typeof data.localeOverride === "string" ? data.localeOverride : DEFAULT_SETTINGS.localeOverride,
  };
}

export function isWeekStart(value: unknown): value is WeekStartSetting {
  return value === "locale"
    || value === "sunday"
    || value === "monday"
    || value === "tuesday"
    || value === "wednesday"
    || value === "thursday"
    || value === "friday"
    || value === "saturday";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
