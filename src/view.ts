import { ItemView, Menu, WorkspaceLeaf, moment, setIcon } from "obsidian";

import type CalendarLocalPlugin from "./main";
import {
  getActiveMarkdownFile,
  getDailyNoteConfig,
  getLocale,
  getWeekNumber,
  getWeeklyNoteConfig,
  openOrCreateDailyNote,
  openOrCreateWeeklyNote,
  revealDateForFile,
  showFileMenu,
  startOfCalendarWeek,
} from "./notes";
import type { CalendarMoment } from "./calendar-moment";
import { rotateWeekdayLabels } from "./calendar-logic";

export const VIEW_TYPE_CALENDAR_LOCAL = "calendar-local";
const createMoment = moment as unknown as (input?: unknown, format?: unknown, locale?: unknown, strict?: boolean) => CalendarMoment;

export default class CalendarLocalView extends ItemView {
  private readonly plugin: CalendarLocalPlugin;
  private month: CalendarMoment;
  private renderVersion: number;

  constructor(leaf: WorkspaceLeaf, plugin: CalendarLocalPlugin) {
    super(leaf);
    this.plugin = plugin;
    this.month = createMoment().startOf("month");
    this.renderVersion = 0;
  }

  getViewType(): string {
    return VIEW_TYPE_CALENDAR_LOCAL;
  }

  getDisplayText(): string {
    return "Personal Calendar";
  }

  getIcon(): string {
    return "calendar-days";
  }

  async onOpen(): Promise<void> {
    this.registerEvent(this.app.vault.on("create", () => void this.renderCalendar()));
    this.registerEvent(this.app.vault.on("modify", () => void this.renderCalendar()));
    this.registerEvent(this.app.vault.on("delete", () => void this.renderCalendar()));
    this.registerEvent(this.app.workspace.on("file-open", () => void this.renderCalendar()));
    await this.renderCalendar();
  }

  async onClose(): Promise<void> {
    this.contentEl.empty();
  }

  async revealActiveNote(): Promise<void> {
    const file = getActiveMarkdownFile(this.app);
    if (file === null) {
      return;
    }

    const date = revealDateForFile(file, this.app, this.plugin.settings);
    if (date !== null) {
      this.month = date.clone().startOf("month");
      await this.renderCalendar();
    }
  }

  async renderCalendar(): Promise<void> {
    const renderVersion = ++this.renderVersion;
    const locale = getLocale(this.plugin.settings);
    const displayedMonth = this.month.clone().locale(locale).startOf("month");
    const today = createMoment().locale(locale).startOf("day");
    const activeFile = getActiveMarkdownFile(this.app);
    const activeDate = revealDateForFile(activeFile, this.app, this.plugin.settings);
    const weekStart = startOfCalendarWeek(displayedMonth, this.plugin.settings.weekStart, locale);
    const firstGridDate = weekStart;
    const gridEndDate = firstGridDate.clone().add(41, "days");
    const hasWeekly = getWeeklyNoteConfig(this.app, this.plugin.settings) !== null;

    this.contentEl.empty();
    const root = this.contentEl.createDiv({ cls: "calendar-local" });
    this.renderHeader(root, displayedMonth);

    if (getDailyNoteConfig(this.app) === null) {
      root.createDiv({
        cls: "calendar-local-empty",
        text: "Daily Notes is not configured. Configure it to enable note creation.",
      });
    }

    const grid = root.createDiv({ cls: hasWeekly ? "calendar-local-grid has-weekly" : "calendar-local-grid" });

    if (hasWeekly) {
      grid.createDiv({ cls: "calendar-local-weeknum-label", text: "Wk" });
    }

    for (const weekday of getWeekdayLabels(locale)) {
      grid.createDiv({ cls: "calendar-local-weekday", text: weekday });
    }

    let cursor = firstGridDate.clone();
    for (let week = 0; week < 6; week++) {
      if (hasWeekly) {
        this.renderWeekNumberCell(grid, cursor.clone(), locale);
      }

      for (let day = 0; day < 7; day++) {
        const current = cursor.clone();
        const cell = grid.createDiv({ cls: "calendar-local-day" });
        this.decorateDayCell(cell, current, displayedMonth, today, activeDate);
        this.fillDayCell(cell, current, displayedMonth, activeDate, renderVersion);
        cursor.add(1, "day");
      }
    }

    if (this.renderVersion !== renderVersion) {
      return;
    }

    root.createDiv({
      cls: "calendar-local-footer",
      text: `Showing ${displayedMonth.format("MMMM YYYY")} through ${gridEndDate.format("D MMM YYYY")}.`,
    });
  }

  private renderHeader(root: HTMLElement, displayedMonth: CalendarMoment): void {
    const header = root.createDiv({ cls: "calendar-local-header" });

    const monthBar = header.createDiv({ cls: "calendar-local-monthbar" });
    monthBar.appendChild(this.createIconButton("chevron-left", "Previous month", async () => {
      this.month = this.month.clone().subtract(1, "month");
      await this.renderCalendar();
    }));
    monthBar.createDiv({ cls: "calendar-local-title", text: displayedMonth.format("MMMM YYYY") });
    monthBar.appendChild(this.createIconButton("chevron-right", "Next month", async () => {
      this.month = this.month.clone().add(1, "month");
      await this.renderCalendar();
    }));
  }

  private createIconButton(icon: Parameters<typeof setIcon>[1], label: string, onClick: () => void | Promise<void>): HTMLButtonElement {
    const button = document.createElement("button");
    button.className = "calendar-local-button calendar-local-button-icon";
    button.ariaLabel = label;
    button.title = label;
    setIcon(button, icon);
    button.addEventListener("click", () => {
      void onClick();
    });
    return button;
  }

  private renderWeekNumberCell(grid: HTMLElement, weekStart: CalendarMoment, locale: string): void {
    const cell = grid.createDiv({
      cls: "calendar-local-weeknum",
      text: String(getWeekNumber(weekStart, locale)),
    });

    cell.title = `Open weekly note for ${weekStart.format("D MMM YYYY")}`;
    cell.addEventListener("click", () => {
      void openOrCreateWeeklyNote(this.app, weekStart, this.plugin.settings, false);
    });
    cell.addEventListener("auxclick", (event) => {
      if (event.button === 1) {
        event.preventDefault();
        void openOrCreateWeeklyNote(this.app, weekStart, this.plugin.settings, true);
      }
    });
    cell.addEventListener("contextmenu", (event) => {
      event.preventDefault();
      const file = this.plugin.findWeeklyNote(weekStart);
      if (file !== null) {
        showFileMenu(this.app, file, event);
      } else {
        const menu = new Menu();
        menu.addItem((item) =>
          item.setTitle("Create weekly note").setIcon("plus").onClick(() => {
            void openOrCreateWeeklyNote(this.app, weekStart, this.plugin.settings, false);
          }),
        );
        menu.showAtMouseEvent(event);
      }
    });
  }

  private decorateDayCell(
    cell: HTMLElement,
    date: CalendarMoment,
    displayedMonth: CalendarMoment,
    today: CalendarMoment,
    activeDate: CalendarMoment | null,
  ): void {
    if (!date.isSame(displayedMonth, "month")) {
      cell.addClass("is-outside-month");
    }
    if (date.isSame(today, "day")) {
      cell.addClass("is-today");
    }

    if (activeDate !== null && activeDate.isSame(date, "day")) {
      cell.addClass("is-active");
    }

    const top = cell.createDiv({ cls: "calendar-local-day-top" });
    top.createDiv({ cls: "calendar-local-day-number", text: String(date.date()) });
  }

  private fillDayCell(
    cell: HTMLElement,
    date: CalendarMoment,
    displayedMonth: CalendarMoment,
    activeDate: CalendarMoment | null,
    renderVersion: number,
  ): void {
    const file = this.plugin.findDailyNote(date);
    if (this.renderVersion !== renderVersion) {
      return;
    }

    if (file !== null) {
      cell.addClass("is-has-note");
      cell.title = file.path;
    } else {
      cell.title = `Create daily note for ${date.format("D MMM YYYY")}`;
    }

    cell.addEventListener("click", () => {
      void openOrCreateDailyNote(this.app, date, this.plugin.settings, false);
    });
    cell.addEventListener("auxclick", (event) => {
      if (event.button === 1) {
        event.preventDefault();
        void openOrCreateDailyNote(this.app, date, this.plugin.settings, true);
      }
    });
    cell.addEventListener("contextmenu", (event) => {
      event.preventDefault();
      if (file !== null) {
        showFileMenu(this.app, file, event);
        return;
      }

      const menu = new Menu();
      menu.addItem((item) =>
        item.setTitle("Create daily note").setIcon("plus").onClick(() => {
          void openOrCreateDailyNote(this.app, date, this.plugin.settings, false);
        }),
      );
      menu.showAtMouseEvent(event);
    });

    if (activeDate !== null && activeDate.isSame(date, "day")) {
      cell.addClass("is-active");
    }

    if (!date.isSame(displayedMonth, "month") && file === null) {
      return;
    }
  }
}

function getWeekdayLabels(locale: string): string[] {
  const labels = moment.localeData(locale).weekdaysMin();
  const firstDay = moment.localeData(locale).firstDayOfWeek();

  return rotateWeekdayLabels(labels, firstDay);
}
