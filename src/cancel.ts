export class CancelManager {
  private controllers = new Map<string, AbortController>();
  private _nextId = 1;

  createCancelKey(): string {
    return `req-${this._nextId++}`;
  }

  register(key: string, ctrl: AbortController): void {
    this.controllers.set(key, ctrl);
  }

  remove(key: string): void {
    this.controllers.delete(key);
  }

  cancel(key: string): void {
    const ctrl = this.controllers.get(key);
    if (ctrl) {
      ctrl.abort();
      this.controllers.delete(key);
    }
  }

  cancelAll(): void {
    this.controllers.forEach((ctrl) => ctrl.abort());
    this.controllers.clear();
  }
}
