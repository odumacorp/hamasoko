import { EventEmitter } from "node:events";

export type LiveEvent =
  | { type: "message"; conversationId: string }
  | { type: "typing"; conversationId: string }
  | { type: "read"; conversationId: string }
  | { type: "notification" };

const g = globalThis as unknown as { bus?: EventEmitter };
const bus = (g.bus ??= new EventEmitter().setMaxListeners(0));

export const publish = (userId: string, event: LiveEvent) => void bus.emit(userId, event);

export function subscribe(userId: string, fn: (e: LiveEvent) => void) {
  bus.on(userId, fn);
  return () => void bus.off(userId, fn);
}
