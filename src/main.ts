import { App, Plugin, WorkspaceLeaf, moment } from "obsidian";

import {
  findDailyNote,
  findWeeklyNote,
  getLocale,
  hasDailyNotesConfig,
  openOrCreateWeeklyNote,
} from "./notes";
import { CalendarLocalSettingTab } from "./settings";
import { CalendarLocalSettings, DEFAULT_SETTINGS, normalizeCalendarSettings } from "./settings-model";
import CalendarLocalView, { VIEW_TYPE_CALENDAR_LOCAL } from "./view";
import type { CalendarMoment } from "./calendar-moment";

const createMoment = moment as unknown as (input?: unknown, format?: unknown, locale?: unknown, strict?: boolean) => CalendarMoment;

declare global {
  interface Window {
    app: App;
    moment: typeof moment;
  }
}

export default class CalendarLocalPlugin extends Plugin {
  settings: CalendarLocalSettings = { ...DEFAULT_SETTINGS };
  private view: CalendarLocalView | null = null;

  async onload(): Promise<void> {
    await this.loadSettings();

    this.registerView(VIEW_TYPE_CALENDAR_LOCAL, (leaf: WorkspaceLeaf) => {
      const view = new CalendarLocalView(leaf, this);
      this.view = view;
      return view;
    });

    this.addCommand({
      id: "open-view",
      name: "Open view",
      callback: () => {
        void this.ensureView();
      },
    });

    this.addCommand({
      id: "reveal-active-note",
      name: "Reveal active note",
      callback: () => {
        void this.view?.revealActiveNote();
      },
    });

    this.addCommand({
      id: "open-current-weekly-note",
      name: "Open current weekly note",
      callback: () => {
        void openOrCreateWeeklyNote(this.app, this.createMomentNow(), this.settings, false);
      },
    });

    this.addSettingTab(new CalendarLocalSettingTab(this.app, this));

    if (this.app.workspace.layoutReady) {
      await this.ensureView();
    } else {
      this.registerEvent((this.app.workspace as App["workspace"] & {
        on: (name: string, callback: () => void) => unknown;
      }).on("layout-ready", () => {
        void this.ensureView();
      }) as never);
    }
  }

  onunload(): void {
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_CALENDAR_LOCAL)) {
      leaf.detach();
    }
  }

  async loadSettings(): Promise<void> {
    const saved = await this.loadData();
    this.settings = normalizeCalendarSettings(saved);
  }

  async updateSettings(partial: Partial<CalendarLocalSettings>): Promise<void> {
    this.settings = { ...this.settings, ...partial };
    await this.saveData(this.settings);
    await this.view?.renderCalendar();
  }

  hasDailyNotesConfig(): boolean {
    return hasDailyNotesConfig(this.app);
  }

  findDailyNote(date: CalendarMoment) {
    const localized = date.clone().locale(getLocale(this.settings));
    return findDailyNote(this.app, localized, this.settings);
  }

  findWeeklyNote(date: CalendarMoment) {
    const localized = date.clone().locale(getLocale(this.settings));
    return findWeeklyNote(this.app, localized, this.settings);
  }

  private async ensureView(): Promise<void> {
    if (this.app.workspace.getLeavesOfType(VIEW_TYPE_CALENDAR_LOCAL).length > 0) {
      return;
    }

    const leaf = this.app.workspace.getRightLeaf(false);
    if (leaf === null) {
      return;
    }

    await leaf.setViewState({ type: VIEW_TYPE_CALENDAR_LOCAL, active: true });
    this.app.workspace.revealLeaf(leaf);
  }

  private createMomentNow(): CalendarMoment {
    return createMoment().locale(getLocale(this.settings));
  }
}
