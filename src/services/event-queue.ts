import axios from "axios";

import type { AppEvent, EventResponse, UnlockedAchievement } from "./community-cares";
import { sessionEpoch, SessionExpiredError } from "./session";

// The waits cover a server that sleeps: Render takes about 1 minute to wake,
// and a 502 or a timeout during the wake is not a refused event.
export const RETRY_DELAYS_MS = [5_000, 15_000, 30_000, 60_000, 120_000];

// The app sends at most 1 event per place and 1 app_opened per Brazil day, so a long
// queue means that the server is down. The queue is in memory only: a place
// id on the disk would tell who looks for aid.
export const MAX_PENDING = 20;

type Send = (event: AppEvent, epoch: number) => Promise<EventResponse>;
type Listener<T extends unknown[]> = (...args: T) => void;

interface QueueOptions {
  schedule?: (run: () => void, delay: number) => unknown;
  cancel?: (handle: unknown) => void;
  now?: () => Date;
  epoch?: () => number;
}

interface PendingEvent {
  event: AppEvent;
  epoch: number;
}

function isRetryable(error: unknown) {
  if (!axios.isAxiosError(error)) return false;
  const status = error.response?.status;
  return status === undefined || status === 429 || status >= 500;
}

// The server counts a day of use in America/Sao_Paulo. The app must split
// the days at the same hour: a phone in another zone that keyed by its own
// day would skip the Brazil day that starts while the app stays open. Brazil
// has no daylight saving time since 2019, so UTC-3 is the Brazil day, and
// Hermes needs no time zone data for it.
const BRAZIL_OFFSET_MS = 3 * 60 * 60 * 1000;

export function brazilDay(now: Date) {
  return new Date(now.getTime() - BRAZIL_OFFSET_MS).toISOString().slice(0, 10);
}

export function createEventQueue(send: Send, options: QueueOptions = {}) {
  const schedule = options.schedule ?? ((run, delay) => setTimeout(run, delay));
  const cancel =
    options.cancel ?? ((handle) => clearTimeout(handle as ReturnType<typeof setTimeout>));
  const now = options.now ?? (() => new Date());
  const currentEpoch = options.epoch ?? sessionEpoch;

  let pending: PendingEvent[] = [];
  // The server ignores a repeat, so the app does not send it. A key goes in
  // only after the server answered, so a dropped event can come back.
  let sent = new Set<string>();
  let running = false;
  let retryHandle: unknown = null;
  let attempt = 0;
  // A sign-out raises the generation. An answer that arrives later belongs to
  // the previous account and must not show its toast.
  let generation = 0;
  const unlockListeners = new Set<Listener<[UnlockedAchievement[]]>>();
  const resetListeners = new Set<Listener<[]>>();

  function onceKey(event: AppEvent) {
    if (event.type === "app_opened") return `app_opened:${brazilDay(now())}`;
    if (event.type === "place_opened") return `place_opened:${event.placeId}`;
    return null;
  }

  function sameEvent(a: AppEvent, b: AppEvent) {
    return a.type === b.type && (a.type !== "place_opened" || a.placeId === (b as typeof a).placeId);
  }

  function track(event: AppEvent) {
    const key = onceKey(event);
    if (key && sent.has(key)) return;
    if (pending.some((item) => sameEvent(item.event, event))) return;
    if (pending.length >= MAX_PENDING) {
      console.warn(`The event queue is full: ${MAX_PENDING} events wait for the server`);
      return;
    }
    // The event keeps the session of the user action. If another account
    // signs in before the send, the request stops instead of using its token.
    pending.push({ event, epoch: currentEpoch() });
    void run();
  }

  async function run() {
    if (running || retryHandle !== null) return;
    running = true;
    const current = generation;
    try {
      while (pending.length > 0 && current === generation) {
        const { event, epoch } = pending[0];
        let response: EventResponse;
        try {
          response = await send(event, epoch);
        } catch (error) {
          if (current !== generation) return;
          if (error instanceof SessionExpiredError) {
            // The events belong to a session that is gone. The next sign-in
            // starts with an empty queue.
            pending = [];
            attempt = 0;
            return;
          }
          if (isRetryable(error) && attempt < RETRY_DELAYS_MS.length) {
            const delay = RETRY_DELAYS_MS[attempt];
            attempt += 1;
            retryHandle = schedule(() => {
              retryHandle = null;
              void run();
            }, delay);
            return;
          }
          // A refused event (400) gets the same answer on a repeat, so it is
          // not sent again. An event that waited out every retry can come
          // back on the next track.
          if (!isRetryable(error)) {
            const key = onceKey(event);
            if (key) sent.add(key);
          }
          pending.shift();
          attempt = 0;
          continue;
        }
        if (current !== generation) return;
        pending.shift();
        attempt = 0;
        const key = onceKey(event);
        if (key) sent.add(key);
        if (response.unlocked?.length) {
          for (const listener of unlockListeners) listener(response.unlocked);
        }
      }
    } finally {
      if (current === generation) running = false;
    }
  }

  function clear() {
    generation += 1;
    pending = [];
    sent = new Set();
    attempt = 0;
    running = false;
    if (retryHandle !== null) cancel(retryHandle);
    retryHandle = null;
    for (const listener of resetListeners) listener();
  }

  function onUnlock(listener: Listener<[UnlockedAchievement[]]>) {
    unlockListeners.add(listener);
    return () => {
      unlockListeners.delete(listener);
    };
  }

  // The toast listens here: an unlock of the previous account must not stay
  // on the screen after a sign-out.
  function onReset(listener: Listener<[]>) {
    resetListeners.add(listener);
    return () => {
      resetListeners.delete(listener);
    };
  }

  return { track, clear, onUnlock, onReset, pendingCount: () => pending.length };
}
