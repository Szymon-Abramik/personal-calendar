import { App, PluginSettingTab, Setting, moment } from "obsidian";

import type CalendarLocalPlugin from "./main";
import { DEFAULT_WEEKLY_FORMAT } from "./calendar-logic";
import type { WeekStartSetting } from "./settings-model";
export {
  isWeekStart,
  normalizeCalendarSettings,
} from "./settings-model";
export type {
  CalendarLocalSettings,
  LocaleOverride,
  WeekStartSetting,
} from "./settings-model";

const WEEKDAY_OPTIONS: Array<{ value: WeekStartSetting; label: string }> = [
  { value: "sunday", label: "Sunday" },
  { value: "monday", label: "Monday" },
  { value: "tuesday", label: "Tuesday" },
  { value: "wednesday", label: "Wednesday" },
  { value: "thursday", label: "Thursday" },
  { value: "friday", label: "Friday" },
  { value: "saturday", label: "Saturday" },
];

export class CalendarLocalSettingTab extends PluginSettingTab {
  private readonly plugin: CalendarLocalPlugin;

  constructor(app: App, plugin: CalendarLocalPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    containerEl.createEl("h2", { text: "Calendar" });

    new Setting(containerEl)
      .setName("Calendar label")
      .setDesc("Text shown in the small header above the month name.")
      .addText((text) => {
        text.setValue(this.plugin.settings.calendarLabel);
        text.setPlaceholder("Calendar");
        text.onChange(async (value) => {
          await this.plugin.updateSettings({ calendarLabel: value.trim() || "Calendar" });
        });
      });

    new Setting(containerEl)
      .setName("Daily note folder name")
      .setDesc("Base folder name for daily notes. Year and month are added automatically.")
      .addText((text) => {
        text.setValue(this.plugin.settings.dailyNoteFolderName);
        text.setPlaceholder("calendar");
        text.onChange(async (value) => {
          await this.plugin.updateSettings({ dailyNoteFolderName: value.trim() || "calendar" });
        });
      });

    new Setting(containerEl)
      .setName("Start week on")
      .setDesc("Choose an explicit start day or keep the current locale default.")
      .addDropdown((dropdown) => {
        dropdown.addOption("locale", `Locale default (${moment.weekdays()[moment.localeData().firstDayOfWeek()] ?? "system"})`);
        for (const option of WEEKDAY_OPTIONS) {
          dropdown.addOption(option.value, option.label);
        }
        dropdown.setValue(this.plugin.settings.weekStart);
        dropdown.onChange(async (value) => {
          await this.plugin.updateSettings({ weekStart: value as WeekStartSetting });
        });
      });

    new Setting(containerEl)
      .setName("Confirm before creating note")
      .setDesc("Ask before creating a missing daily or weekly note.")
      .addToggle((toggle) => {
        toggle.setValue(this.plugin.settings.shouldConfirmBeforeCreate);
        toggle.onChange(async (value) => {
          await this.plugin.updateSettings({ shouldConfirmBeforeCreate: value });
        });
      });

    new Setting(containerEl)
      .setName("Daily note template")
      .setDesc("Template file copied into new daily notes when available.")
      .addText((text) => {
        text.setValue(this.plugin.settings.dailyNoteTemplate);
        text.setPlaceholder("Templates/Daily.md");
        text.onChange(async (value) => {
          await this.plugin.updateSettings({ dailyNoteTemplate: value.trim() });
        });
      });

    new Setting(containerEl)
      .setName("Show week numbers")
      .setDesc("Display a weekly-note column and enable weekly note navigation.")
      .addToggle((toggle) => {
        toggle.setValue(this.plugin.settings.showWeeklyNotes);
        toggle.onChange(async (value) => {
          await this.plugin.updateSettings({ showWeeklyNotes: value });
          this.display();
        });
      });

    if (this.plugin.settings.showWeeklyNotes) {
      containerEl.createEl("h3", { text: "Weekly Notes" });

      new Setting(containerEl)
        .setName("Weekly note format")
        .setDesc(`Filename format for weekly notes. Default: ${DEFAULT_WEEKLY_FORMAT}`)
        .addText((text) => {
          text.setValue(this.plugin.settings.weeklyNoteFormat);
          text.setPlaceholder(DEFAULT_WEEKLY_FORMAT);
          text.onChange(async (value) => {
            await this.plugin.updateSettings({ weeklyNoteFormat: value.trim() });
          });
        });

      new Setting(containerEl)
        .setName("Weekly note folder")
        .setDesc("Optional folder pattern for weekly notes. Example: Dziennik/YYYY/Tygodnie")
        .addText((text) => {
          text.setValue(this.plugin.settings.weeklyNoteFolder);
          text.setPlaceholder("Dziennik/YYYY/Tygodnie");
          text.onChange(async (value) => {
            await this.plugin.updateSettings({ weeklyNoteFolder: value.trim() });
          });
        });

      new Setting(containerEl)
        .setName("Weekly note template")
        .setDesc("Template file copied into new weekly notes when available.")
        .addText((text) => {
          text.setValue(this.plugin.settings.weeklyNoteTemplate);
          text.onChange(async (value) => {
            await this.plugin.updateSettings({ weeklyNoteTemplate: value.trim() });
          });
        });
    }

    containerEl.createEl("h3", { text: "Advanced" });

    new Setting(containerEl)
      .setName("Locale override")
      .setDesc("Use a specific locale for month names and weekday labels.")
      .addDropdown((dropdown) => {
        dropdown.addOption("system-default", `System default (${navigator.language?.toLowerCase() ?? "unknown"})`);
        for (const locale of moment.locales()) {
          dropdown.addOption(locale, locale);
        }
        dropdown.setValue(this.plugin.settings.localeOverride);
        dropdown.onChange(async (value) => {
          await this.plugin.updateSettings({ localeOverride: value });
        });
      });
  }
}
