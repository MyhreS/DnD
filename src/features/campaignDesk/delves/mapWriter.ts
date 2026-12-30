type Remote = { id: string; revision: number; payload: string };
type Job = { id: string; payload: string; prior: number };
type Store = {
  read: () => Promise<Remote[]>;
  write: (job: Job) => Promise<void>;
  report: (message: string, retry: boolean) => void;
};

// One snapshot per dirty dungeon, plus the in-flight version if its
// acknowledgement was lost. Never replace a newer, divergent server map.
export class MapWriter {
  readonly rev = new Map<string, number>();
  private pending = new Map<string, string>();
  private uncertain = new Map<string, Job>();
  conflict?: Remote;
  fork(target: string, payload: string) {
    const source = this.conflict;
    if (
      !source ||
      this.disposed ||
      this.active ||
      !this.stopped ||
      this.rev.has(target) ||
      this.pending.has(target)
    )
      return false;
    this.rev.set(source.id, source.revision);
    this.pending.delete(source.id);
    this.uncertain.delete(source.id);
    this.pending.set(target, payload);
    this.conflict = undefined;
    void this.retry();
    return true;
  }
  private reconnectPending = false;
  watchConnection(target: EventTarget) {
    const resume = (event: Event) => {
      if (this.disposed || !this.dirty || this.conflict) return;
      // The network can return before the old request reports its failure.
      if (this.active) {
        if (event.type === "online") this.reconnectPending = true;
        return;
      }
      void this.retry();
    };
    const events = ["online", "pageshow", "focus"];
    for (const name of events) target.addEventListener(name, resume);
    return () => {
      for (const name of events) target.removeEventListener(name, resume);
      this.reconnectPending = false;
    };
  }
  private active = false;
  private stopped = false;
  private disposed = false;
  constructor(private store: Store) {}
  get dirty() {
    return this.pending.size > 0;
  }
  dispose() {
    this.disposed = true;
    this.pending.clear();
    this.uncertain.clear();
  }
  enqueue(id: string, payload: string) {
    if (this.disposed) return;
    this.pending.set(id, payload);
    if (!this.stopped) return this.flush();
  }
  retry() {
    if (!this.stopped) return;
    this.conflict = undefined;
    this.stopped = false;
    return this.flush();
  }
  private async flush() {
    if (this.active || this.disposed) return;
    this.active = true;
    this.store.report("Saving…", false);
    try {
      if (this.uncertain.size) {
        const remote = await this.store.read();
        if (this.disposed) return;
        for (const [id, job] of this.uncertain) {
          const found = remote.find((m) => m.id === id);
          if (
            found?.payload === job.payload &&
            found.revision === job.prior + 1
          ) {
            this.rev.set(id, found.revision);
            if (this.pending.get(id) === job.payload) this.pending.delete(id);
          } else if ((found?.revision ?? 0) !== job.prior) {
            this.conflict = found;
            this.stopped = true;
            this.store.report(
              "Map changed elsewhere. Unsaved edits remain in this tab. A newer version will not be overwritten.",
              true,
            );
            return;
          }
          this.uncertain.delete(id);
        }
      }
      while (this.pending.size && !this.disposed) {
        const [id, payload] = this.pending.entries().next().value!;
        const job = { id, payload, prior: this.rev.get(id) ?? 0 };
        this.uncertain.set(id, job);
        await this.store.write(job);
        if (this.disposed) return;
        this.uncertain.delete(id);
        this.rev.set(id, job.prior + 1);
        if (this.pending.get(id) === payload) this.pending.delete(id);
      }
      if (!this.disposed) this.store.report("Saved", false);
    } catch {
      this.stopped = true;
      if (!this.disposed)
        this.store.report(
          "Not saved. Keep this tab open and retry when connected.",
          true,
        );
    } finally {
      this.active = false;
      if (this.reconnectPending) {
        this.reconnectPending = false;
        if (!this.disposed && !this.conflict && this.stopped) void this.retry();
      }
    }
  }
}
