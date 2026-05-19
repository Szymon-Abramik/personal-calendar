import test from "node:test";
import assert from "node:assert/strict";

import {
  DEFAULT_DAILY_NOTE_FORMAT,
  DEFAULT_WEEKLY_FORMAT,
  buildFormattedNotePath,
  buildNormalizedNotePath,
  extractDailyNoteConfig,
  extractWeeklyNoteConfig,
  rotateWeekdayLabels,
  resolveWeekStartIndex,
} from "../src/calendar-logic";
import { DEFAULT_SETTINGS, normalizeCalendarSettings } from "../src/settings-model";
import type { CalendarMoment } from "../src/calendar-moment";

function createFakeMoment(responses: Record<string, string>, currentLocale = "pl"): CalendarMoment {
  let locale = currentLocale;
  const fakeMoment = {
    clone() {
      return createFakeMoment(responses, locale);
    },
    locale(value?: string) {
      if (typeof value === "string") {
        locale = value;
        return this;
      }
      return locale;
    },
    format(pattern: string) {
      return responses[pattern] ?? pattern;
    },
    startOf() {
      return this;
    },
    day() {
      return 1;
    },
    subtract() {
      return this;
    },
    add() {
      return this;
    },
    week() {
      return 21;
    },
    isSame() {
      return false;
    },
    date() {
      return 18;
    },
    isValid() {
      return true;
    },
  };

  return fakeMoment as unknown as CalendarMoment;
}

test("resolveWeekStartIndex respects locale and explicit overrides", () => {
  assert.equal(resolveWeekStartIndex("locale", 1), 1);
  assert.equal(resolveWeekStartIndex("sunday", 1), 0);
  assert.equal(resolveWeekStartIndex("friday", 1), 5);
});

test("rotateWeekdayLabels rotates labels without losing order", () => {
  const labels = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
  assert.deepEqual(rotateWeekdayLabels(labels, 1), ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"]);
});

test("buildNormalizedNotePath joins folders and normalizes slashes", () => {
  assert.equal(buildNormalizedNotePath("", "2026-05-18"), "2026-05-18.md");
  assert.equal(buildNormalizedNotePath("daily/notes/", "2026-05-18"), "daily/notes/2026-05-18.md");
  assert.equal(buildNormalizedNotePath("\\daily\\notes\\", "2026-05-18"), "daily/notes/2026-05-18.md");
});

test("extractDailyNoteConfig reads core Daily Notes config", () => {
  const host = {
    internalPlugins: {
      plugins: {
        "daily-notes": {
          instance: {
            options: {
              format: "YYYY-MM-DD",
              folder: "daily",
              template: "templates/daily.md",
            },
          },
        },
      },
    },
  };

  assert.deepEqual(extractDailyNoteConfig(host), {
    format: "YYYY-MM-DD",
    folder: "daily",
    template: "templates/daily.md",
  });
});

test("extractDailyNoteConfig falls back to defaults when options are missing", () => {
  const host = {
    internalPlugins: {
      plugins: {
        "daily-notes": {
          instance: {
            options: {},
          },
        },
      },
    },
  };

  assert.deepEqual(extractDailyNoteConfig(host), {
    format: DEFAULT_DAILY_NOTE_FORMAT,
    folder: "",
    template: "",
  });
});

test("extractDailyNoteConfig returns null when Daily Notes plugin is absent", () => {
  assert.equal(extractDailyNoteConfig({}), null);
});

test("extractWeeklyNoteConfig prefers Periodic Notes settings", () => {
  const host = {
    plugins: {
      getPlugin: () => ({
        settings: {
          weekly: {
            enabled: true,
            format: "[Week] ww",
            folder: "weekly",
            template: "templates/weekly.md",
          },
        },
      }),
    },
  };

  const settings = {
    ...DEFAULT_SETTINGS,
    showWeeklyNotes: true,
    weeklyNoteFormat: "ignored",
    weeklyNoteFolder: "ignored",
    weeklyNoteTemplate: "ignored",
  };

  assert.deepEqual(extractWeeklyNoteConfig(host, settings), {
    format: "[Week] ww",
    folder: "weekly",
    template: "templates/weekly.md",
  });
});

test("extractWeeklyNoteConfig falls back to local settings", () => {
  const settings = {
    ...DEFAULT_SETTINGS,
    showWeeklyNotes: true,
    weeklyNoteFormat: "",
    weeklyNoteFolder: "weekly-local",
    weeklyNoteTemplate: "templates/local.md",
  };

  assert.deepEqual(extractWeeklyNoteConfig({}, settings), {
    format: DEFAULT_WEEKLY_FORMAT,
    folder: "weekly-local",
    template: "templates/local.md",
  });
});

test("extractWeeklyNoteConfig returns null when weekly notes are disabled", () => {
  assert.equal(extractWeeklyNoteConfig({}, DEFAULT_SETTINGS), null);
});

test("buildFormattedNotePath resolves folder patterns with year and month segments", () => {
  const date = createFakeMoment({
    "YYYY-MM-DD": "2026-05-18",
    YYYY: "2026",
    MM: "05",
  });

  assert.equal(buildFormattedNotePath(date, "YYYY-MM-DD", "calendar/YYYY/MM", "pl"), "calendar/2026/05/2026-05-18.md");
});

test("buildFormattedNotePath supports static folder segments for weekly notes", () => {
  const date = createFakeMoment({
    "[Week]-WW": "Week-21",
    YYYY: "2026",
  });

  assert.equal(buildFormattedNotePath(date, "[Week]-WW", "Dziennik/YYYY/Tygodnie", "pl"), "Dziennik/2026/Tygodnie/Week-21.md");
});

test("normalizeCalendarSettings falls back to defaults for invalid data", () => {
  assert.deepEqual(normalizeCalendarSettings(null), DEFAULT_SETTINGS);
  assert.equal(normalizeCalendarSettings({ weekStart: "bad-value" }).weekStart, DEFAULT_SETTINGS.weekStart);
});

test("normalizeCalendarSettings preserves valid partial values", () => {
  const normalized = normalizeCalendarSettings({
    weekStart: "monday",
    shouldConfirmBeforeCreate: false,
    showWeeklyNotes: true,
    weeklyNoteFormat: "[Week] ww",
    weeklyNoteFolder: "weekly",
    weeklyNoteTemplate: "templates/weekly.md",
    localeOverride: "pl",
  });

  assert.equal(normalized.weekStart, "monday");
  assert.equal(normalized.shouldConfirmBeforeCreate, false);
  assert.equal(normalized.showWeeklyNotes, true);
  assert.equal(normalized.weeklyNoteFormat, "[Week] ww");
  assert.equal(normalized.weeklyNoteFolder, "weekly");
  assert.equal(normalized.weeklyNoteTemplate, "templates/weekly.md");
  assert.equal(normalized.localeOverride, "pl");
});
