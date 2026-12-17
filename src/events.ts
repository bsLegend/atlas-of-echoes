type Listener<T = any> = (payload: T) => void;

const listeners = new Map<string, Set<Listener>>();

export function on<T = any>(event: string, fn: Listener<T>): () => void {
  let set = listeners.get(event);
  if (!set) {
    set = new Set();
    listeners.set(event, set);
  }
  set.add(fn as Listener);
  return () => off(event, fn);
}

export function off<T = any>(event: string, fn: Listener<T>): void {
  listeners.get(event)?.delete(fn as Listener);
}

export function emit<T = any>(event: string, payload?: T): void {
  const set = listeners.get(event);
  if (!set) return;
  for (const fn of set) {
    fn(payload);
  }
}
