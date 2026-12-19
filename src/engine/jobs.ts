// One ordered queue per worker. No synchronous waits on the render thread.
export class WorkerQueue<Input, Output> {
  private worker?: Worker;
  private pending = new Map<number, (output?: Output) => void>();
  private nextId = 0;
  private timeout?: ReturnType<typeof setTimeout>;

  constructor(start: () => Worker) {
    if (typeof Worker === 'undefined') return;
    try {
      this.worker = start();
      this.worker.onmessage = ({ data: { id, output } }) => {
        const done = this.pending.get(id);
        this.pending.delete(id);
        if (!this.pending.size) clearTimeout(this.timeout);
        done?.(output);
      };
      this.worker.onerror = this.worker.onmessageerror = () => this.stop();
    } catch { this.stop(); }
  }

  get active() { return !!this.worker; }

  send(input: Input, done: (output?: Output) => void) {
    if (!this.worker) return done();
    const id = this.nextId++;
    this.pending.set(id, done);
    if (this.pending.size === 1) this.timeout = setTimeout(() => this.stop(), 3000);
    try { this.worker.postMessage({ id, input }); }
    catch { this.stop(); }
  }

  private stop() {
    this.worker?.terminate();
    this.worker = undefined;
    clearTimeout(this.timeout);
    const jobs = Array.from(this.pending.values());
    this.pending.clear();
    for (const done of jobs) done();
  }
}
