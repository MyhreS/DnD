/** Keep media time updates local to the relevant transport. */
export class Store<T> {
  private readonly listeners = new Set<() => void>();

  constructor(protected state: T) {}

  snapshot = () => this.state;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  protected update(change: Partial<T>) {
    this.state = { ...this.state, ...change };
    for (const listener of this.listeners) listener();
  }
}
