import { App, FileView, Menu, Modal, Notice, TAbstractFile, TFile, moment, normalizePath } from "obsidian";

import {
  DEFAULT_DAILY_NOTE_FORMAT,
  DEFAULT_WEEKLY_FORMAT,
  buildFormattedNotePath,
  type DailyNoteConfig,
  extractDailyNoteConfig,
  extractWeeklyNoteConfig,
  resolveWeekStartIndex,
  type WeeklyNoteConfig,
} from "./calendar-logic";
import type { CalendarMoment } from "./calendar-moment";
import type { CalendarLocalSettings, WeekStartSetting } from "./settings-model";

const createMoment = moment as unknown as (input?: unknown, format?: unknown, locale?: unknown, strict?: boolean) => CalendarMoment;
const DEFAULT_DAILY_NOTES_FOLDER_NAME = "calendar";

export function getLocale(settings: CalendarLocalSettings): string {
  return settings.localeOverride === "system-default" ? moment.locale() : settings.localeOverride;
}

export function getDailyNoteConfig(app: App): DailyNoteConfig | null {
  void app;
  return {
    format: DEFAULT_DAILY_NOTE_FORMAT,
    folder: buildDailyNotesFolderPattern(),
    template: "",
  };
}

export function getWeeklyNoteConfig(app: App, settings: CalendarLocalSettings): WeeklyNoteConfig | null {
  return extractWeeklyNoteConfig(app, settings);
}

export function hasDailyNotesConfig(app: App): boolean {
  void app;
  return true;
}

export function hasWeeklyNotesConfig(app: App, settings: CalendarLocalSettings): boolean {
  return getWeeklyNoteConfig(app, settings) !== null;
}

export function buildDailyNotePath(date: CalendarMoment, app: App, settings?: CalendarLocalSettings): string | null {
  const config = getResolvedDailyNoteConfig(app, settings);
  if (!config) {
    return null;
  }

  return buildNotePath(date, config.format, config.folder, getLocaleFromMoment(date));
}

export function buildWeeklyNotePath(date: CalendarMoment, app: App, settings: CalendarLocalSettings): string | null {
  const config = getResolvedWeeklyNoteConfig(app, settings);
  if (!config) {
    return null;
  }

  return buildNotePath(date, config.format, config.folder, getLocaleFromMoment(date));
}

function buildNotePath(date: CalendarMoment, format: string, folder: string, locale: string): string {
  return normalizePath(buildFormattedNotePath(date, format, folder, locale));
}

function getLocaleFromMoment(date: CalendarMoment): string {
  return date.locale();
}

export function findDailyNote(app: App, date: CalendarMoment, settings?: CalendarLocalSettings): TFile | null {
  const path = buildDailyNotePath(date, app, settings);
  if (path === null) {
    return null;
  }

  const file = app.vault.getAbstractFileByPath(path);
  return file instanceof TFile ? file : null;
}

export function findWeeklyNote(app: App, date: CalendarMoment, settings: CalendarLocalSettings): TFile | null {
  const path = buildWeeklyNotePath(date, app, settings);
  if (path === null) {
    return null;
  }

  const file = app.vault.getAbstractFileByPath(path);
  return file instanceof TFile ? file : null;
}

export function getWeekStartIndex(setting: WeekStartSetting, locale: string): number {
  return resolveWeekStartIndex(setting, moment.localeData(locale).firstDayOfWeek());
}

export function startOfCalendarWeek(date: CalendarMoment, setting: WeekStartSetting, locale: string): CalendarMoment {
  const start = date.clone().locale(locale).startOf("day");
  const weekStart = getWeekStartIndex(setting, locale);
  const delta = (start.day() - weekStart + 7) % 7;
  return start.subtract(delta, "days");
}

export function getWeekNumber(date: CalendarMoment, locale: string): number {
  return date.clone().locale(locale).week();
}

export async function openOrCreateDailyNote(
  app: App,
  date: CalendarMoment,
  settings: CalendarLocalSettings,
  openInSplit: boolean,
): Promise<void> {
  const locale = getLocale(settings);
  const normalizedDate = date.clone().locale(locale).startOf("day");
  const file = findDailyNote(app, normalizedDate, settings);
  if (file !== null) {
    await openFileInLeaf(app, file, openInSplit);
    return;
  }

  const path = buildDailyNotePath(normalizedDate, app, settings);
  if (path === null) {
    new Notice("Daily Notes is not configured.");
    return;
  }

  const config = getResolvedDailyNoteConfig(app, settings);
  if (config === null) {
    new Notice("Daily Notes is not configured.");
    return;
  }

  const shouldCreate = await confirmCreateIfNeeded(app, settings, "daily", normalizedDate.format(config.format));
  if (!shouldCreate) {
    return;
  }

  const created = await createNoteAtPath(app, path, config.template);
  await openFileInLeaf(app, created, openInSplit);
}

export async function openOrCreateWeeklyNote(
  app: App,
  date: CalendarMoment,
  settings: CalendarLocalSettings,
  openInSplit: boolean,
): Promise<void> {
  const locale = getLocale(settings);
  const weekStart = startOfCalendarWeek(date, settings.weekStart, locale);
  const config = getResolvedWeeklyNoteConfig(app, settings);
  if (config === null) {
    new Notice("Weekly notes are not enabled.");
    return;
  }

  const file = findWeeklyNote(app, weekStart, settings);
  if (file !== null) {
    await openFileInLeaf(app, file, openInSplit);
    return;
  }

  const path = buildWeeklyNotePath(weekStart, app, settings);
  if (path === null) {
    new Notice("Weekly notes are not enabled.");
    return;
  }

  const shouldCreate = await confirmCreateIfNeeded(app, settings, "weekly", weekStart.format(config.format));
  if (!shouldCreate) {
    return;
  }

  const created = await createNoteAtPath(app, path, config.template);
  await openFileInLeaf(app, created, openInSplit);
}

export function revealDateForFile(file: TFile | null | undefined, app: App, settings: CalendarLocalSettings): CalendarMoment | null {
  if (!(file instanceof TFile)) {
    return null;
  }

  const locale = getLocale(settings);
  const dailyConfig = getDailyNoteConfig(app);
  if (dailyConfig !== null) {
    const parsed = tryParseByFormat(file.basename, dailyConfig.format, locale);
    if (parsed !== null) {
      return parsed;
    }
  }

  const weeklyConfig = getWeeklyNoteConfig(app, settings);
  if (weeklyConfig !== null) {
    const parsed = tryParseByFormat(file.basename, weeklyConfig.format, locale);
    if (parsed !== null) {
      return parsed;
    }
  }

  return null;
}

function tryParseByFormat(name: string, format: string, locale: string): CalendarMoment | null {
  const parsed = createMoment(name, format, locale, true);
  return parsed.isValid() ? parsed : null;
}

function getResolvedDailyNoteConfig(app: App, settings?: CalendarLocalSettings): DailyNoteConfig | null {
  const config = getDailyNoteConfig(app);
  if (config === null) {
    return null;
  }

  return {
    ...config,
    folder: buildDailyNotesFolderPattern(settings?.dailyNoteFolderName),
    template: settings?.dailyNoteTemplate?.trim() ? settings.dailyNoteTemplate.trim() : config.template,
  };
}

function buildDailyNotesFolderPattern(folderName?: string): string {
  const normalizedName = folderName?.trim() || DEFAULT_DAILY_NOTES_FOLDER_NAME;
  return `${normalizedName}/YYYY/MM`;
}

function getResolvedWeeklyNoteConfig(app: App, settings: CalendarLocalSettings): WeeklyNoteConfig | null {
  const config = getWeeklyNoteConfig(app, settings);
  if (config === null) {
    return null;
  }

  return {
    ...config,
    folder: settings.weeklyNoteFolder.trim() ? settings.weeklyNoteFolder.trim() : config.folder,
  };
}

async function createNoteAtPath(app: App, path: string, templatePath: string): Promise<TFile> {
  await ensureFolder(app, path);
  const templateText = await readTemplate(app, templatePath);
  return app.vault.create(path, templateText);
}

async function ensureFolder(app: App, filePath: string): Promise<void> {
  const segments = normalizePath(filePath).split("/");
  segments.pop();

  let current = "";
  for (const segment of segments) {
    current = current === "" ? segment : `${current}/${segment}`;
    const existing = app.vault.getAbstractFileByPath(current);
    if (existing === null) {
      try {
        await app.vault.createFolder(current);
      } catch (error) {
        if (isFolderAlreadyExistsError(error)) {
          continue;
        }
        const createdInParallel = app.vault.getAbstractFileByPath(current);
        if (createdInParallel !== null) {
          continue;
        }
        throw error;
      }
    }
  }
}

function isFolderAlreadyExistsError(error: unknown): boolean {
  if (error instanceof Error) {
    return error.message.includes("Folder already exists");
  }

  return typeof error === "string" && error.includes("Folder already exists");
}

async function readTemplate(app: App, templatePath: string): Promise<string> {
  if (templatePath.trim() === "") {
    return "";
  }

  const file = app.vault.getAbstractFileByPath(normalizePath(templatePath));
  if (!(file instanceof TFile)) {
    return "";
  }

  return app.vault.cachedRead(file);
}

async function confirmCreateIfNeeded(
  app: App,
  settings: CalendarLocalSettings,
  noteType: "daily" | "weekly",
  label: string,
): Promise<boolean> {
  if (!settings.shouldConfirmBeforeCreate) {
    return true;
  }

  return new Promise<boolean>((resolve) => {
    const modal = new ConfirmCreateModal(app, noteType, label, resolve);
    modal.open();
  });
}

async function openFileInLeaf(app: App, file: TFile, openInSplit: boolean): Promise<void> {
  const leaf = openInSplit ? app.workspace.splitActiveLeaf() : app.workspace.getUnpinnedLeaf();
  const defaultMode = ((app.vault as App["vault"] & { getConfig?: (key: string) => string | undefined }).getConfig?.("defaultViewMode"));
  void defaultMode;
  await leaf.openFile(file, { active: true });
  app.workspace.setActiveLeaf(leaf, true, true);
}

export function showFileMenu(app: App, file: TFile, event: MouseEvent): void {
  const menu = new Menu();
  menu.addItem((item) => {
    item
      .setTitle("Open")
      .setIcon("file-text")
      .onClick(() => {
        void openFileInLeaf(app, file, false);
      });
  });
  menu.addItem((item) => {
    item
      .setTitle("Delete")
      .setIcon("trash")
      .setWarning(true)
      .onClick(() => {
        const fileManager = app.fileManager as typeof app.fileManager & { promptForFileDeletion?: (target: TAbstractFile) => void };
        fileManager.promptForFileDeletion?.(file);
      });
  });
  app.workspace.trigger("file-menu", menu, file, "calendar-local-context-menu", null);
  menu.showAtMouseEvent(event);
}

export function getActiveMarkdownFile(app: App): TFile | null {
  const leaf = app.workspace.activeLeaf;
  if (leaf === null) {
    return null;
  }

  const view = leaf.view;
  if (!(view instanceof FileView) || view.file === null) {
    return null;
  }

  return view.file;
}

class ConfirmCreateModal extends Modal {
  private readonly noteType: "daily" | "weekly";
  private readonly label: string;
  private readonly done: (value: boolean) => void;

  constructor(app: App, noteType: "daily" | "weekly", label: string, done: (value: boolean) => void) {
    super(app);
    this.noteType = noteType;
    this.label = label;
    this.done = done;
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h3", { text: `Create ${this.noteType} note?` });
    contentEl.createEl("p", { text: `The note "${this.label}" does not exist yet.` });

    const actions = contentEl.createDiv({ cls: "modal-button-container" });
    const cancelButton = actions.createEl("button", { text: "Cancel" });
    const createButton = actions.createEl("button", { text: "Create", cls: "mod-cta" });

    cancelButton.addEventListener("click", () => {
      this.done(false);
      this.close();
    });
    createButton.addEventListener("click", () => {
      this.done(true);
      this.close();
    });
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
