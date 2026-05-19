import type { CalendarMoment } from "./calendar-moment";
import type { CalendarLocalSettings, WeekStartSetting } from "./settings-model";

export const DEFAULT_WEEKLY_FORMAT = "gggg-[W]ww";
export const DEFAULT_DAILY_NOTE_FORMAT = "YYYY-MM-DD";

export interface DailyNoteConfig {
  format: string;
  folder: string;
  template: string;
}

export interface WeeklyNoteConfig {
  format: string;
  folder: string;
  template: string;
}

type InternalPluginsHost = {
  internalPlugins?: {
    plugins?: Record<string, { instance?: { options?: Partial<DailyNoteConfig> } }>;
  };
};

type PeriodicNotesHost = {
  plugins?: {
    getPlugin?: (id: string) => unknown;
    plugins?: Record<string, unknown>;
  };
};

const FOLDER_FORMAT_TOKENS = [
  "GGGG",
  "gggg",
  "YYYY",
  "MMMM",
  "MMM",
  "MM",
  "DD",
  "WW",
  "ww",
  "YY",
  "W",
  "w",
  "D",
] as const;
const FOLDER_FORMAT_PATTERN = new RegExp(FOLDER_FORMAT_TOKENS.join("|"), "g");

export function resolveWeekStartIndex(setting: WeekStartSetting, localeDefaultStart: number): number {
  if (setting === "locale") {
    return localeDefaultStart;
  }

  const lookup: Record<Exclude<WeekStartSetting, "locale">, number> = {
    sunday: 0,
    monday: 1,
    tuesday: 2,
    wednesday: 3,
    thursday: 4,
    friday: 5,
    saturday: 6,
  };

  return lookup[setting];
}

export function rotateWeekdayLabels(labels: string[], startIndex: number): string[] {
  if (labels.length === 0) {
    return [];
  }

  const normalizedStart = ((startIndex % labels.length) + labels.length) % labels.length;
  return labels.slice(normalizedStart).concat(labels.slice(0, normalizedStart));
}

export function buildNormalizedNotePath(folder: string, filename: string): string {
  const normalizedFolder = folder.trim().replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
  return normalizedFolder === "" ? `${filename}.md` : `${normalizedFolder}/${filename}.md`;
}

export function resolveFolderPattern(date: CalendarMoment, folder: string, locale: string): string {
  const normalizedFolder = folder.trim().replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
  if (normalizedFolder === "") {
    return "";
  }

  return normalizedFolder
    .split("/")
    .filter((segment) => segment.trim() !== "")
    .map((segment) => formatFolderSegment(date, segment, locale))
    .join("/");
}

export function buildFormattedNotePath(date: CalendarMoment, format: string, folder: string, locale: string): string {
  const filename = date.clone().locale(locale).format(format);
  const resolvedFolder = resolveFolderPattern(date, folder, locale);
  return buildNormalizedNotePath(resolvedFolder, filename);
}

export function extractDailyNoteConfig(host: unknown): DailyNoteConfig | null {
  const typedHost = host as InternalPluginsHost;
  const options = typedHost.internalPlugins?.plugins?.["daily-notes"]?.instance?.options;
  const dailyNotesPlugin = typedHost.internalPlugins?.plugins?.["daily-notes"];
  if (!dailyNotesPlugin) {
    return null;
  }
  const safeOptions = options ?? {};

  return {
    format:
      typeof safeOptions.format === "string" && safeOptions.format.trim() !== ""
        ? safeOptions.format
        : DEFAULT_DAILY_NOTE_FORMAT,
    folder: typeof safeOptions.folder === "string" ? safeOptions.folder : "",
    template: typeof safeOptions.template === "string" ? safeOptions.template : "",
  };
}

export function extractWeeklyNoteConfig(
  host: unknown,
  settings: CalendarLocalSettings,
): WeeklyNoteConfig | null {
  const typedHost = host as PeriodicNotesHost;
  const pluginHost = typedHost.plugins;
  const periodicNotes = (pluginHost?.getPlugin?.("periodic-notes") ?? pluginHost?.plugins?.["periodic-notes"]) as
    | { settings?: { weekly?: { enabled?: boolean; format?: string; folder?: string; template?: string } } }
    | undefined;

  const weekly = periodicNotes?.settings?.weekly;
  if (weekly?.enabled && typeof weekly.format === "string" && weekly.format.trim() !== "") {
    return {
      format: weekly.format,
      folder: typeof weekly.folder === "string" ? weekly.folder : "",
      template: typeof weekly.template === "string" ? weekly.template : "",
    };
  }

  if (!settings.showWeeklyNotes) {
    return null;
  }

  return {
    format: settings.weeklyNoteFormat.trim() || DEFAULT_WEEKLY_FORMAT,
    folder: settings.weeklyNoteFolder.trim(),
    template: settings.weeklyNoteTemplate.trim(),
  };
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function formatFolderSegment(date: CalendarMoment, segment: string, locale: string): string {
  return segment.replace(FOLDER_FORMAT_PATTERN, (token) => date.clone().locale(locale).format(token));
}
