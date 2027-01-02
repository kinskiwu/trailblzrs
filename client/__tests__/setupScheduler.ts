// React schedules on MessageChannel, which fake timers cannot drive; this one posts through setTimeout.
class TimerMessageChannel {
  port1: { onmessage: (() => void) | null } = { onmessage: null };
  port2 = { postMessage: () => setTimeout(() => this.port1.onmessage?.(), 0) };
}
Object.assign(globalThis, { MessageChannel: TimerMessageChannel });
