export class ConcurrencyQueue {
  private running = 0;
  private pending: Array<() => void> = [];

  constructor(private maxConcurrency: number) {}

  async enqueue<T>(fn: () => Promise<T>): Promise<T> {
    while (this.running >= this.maxConcurrency) {
      await new Promise<void>((resolve) => this.pending.push(resolve));
    }
    this.running++;
    try {
      return await fn();
    } finally {
      this.running--;
      this.pending.shift()?.();
    }
  }
}
