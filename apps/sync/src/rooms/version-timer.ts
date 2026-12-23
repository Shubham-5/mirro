const VERSION_INTERVAL_MS = 5 * 60_000;

/** Decides when to save an automatic version: at most every few minutes, and only after edits. */
export class VersionTimer {
  private timer: NodeJS.Timeout | undefined;

  constructor(private readonly saveVersion: () => Promise<void>) {}

  /** Call after every edit. */
  noteChange(): void {
    this.timer ??= setTimeout(() => void this.saveIfChanged(), VERSION_INTERVAL_MS);
  }

  /** Saves right away when there are edits since the last version. */
  async saveIfChanged(): Promise<void> {
    if (!this.timer) return;
    this.cancel();
    await this.saveVersion();
  }

  cancel(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
  }
}
