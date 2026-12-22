import { AxiosError, AxiosHeaders } from "axios";

import type { AppEvent, EventResponse } from "@services/community-cares";
import { brazilDay, createEventQueue, MAX_PENDING, RETRY_DELAYS_MS } from "@services/event-queue";
import { SessionExpiredError } from "@services/session";

function httpError(status: number) {
  const error = new AxiosError(`Request failed with status code ${status}`);
  error.response = {
    status,
    statusText: "",
    data: {},
    headers: {},
    config: { headers: new AxiosHeaders() },
  };
  return error;
}

const networkError = () => new AxiosError("Network Error", "ERR_NETWORK");

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const ok = (unlocked: EventResponse["unlocked"] = []): EventResponse => ({ counted: true, unlocked });

function setup(day = new Date("2026-12-21T13:00:00Z")) {
  const send = jest.fn<Promise<EventResponse>, [AppEvent, number]>(async () => ok());
  const timers: Array<{ run: () => void; delay: number; cancelled: boolean }> = [];
  const clock = { now: day, epoch: 1 };
  const queue = createEventQueue(send, {
    schedule: (run, delay) => {
      const timer = { run, delay, cancelled: false };
      timers.push(timer);
      return timer;
    },
    cancel: (handle) => {
      (handle as { cancelled: boolean }).cancelled = true;
    },
    now: () => clock.now,
    epoch: () => clock.epoch,
  });
  async function fireNextTimer() {
    const timer = timers.shift();
    if (!timer || timer.cancelled) throw new Error("no timer waits");
    timer.run();
    await flush();
    return timer.delay;
  }
  return { send, queue, timers, clock, fireNextTimer };
}

async function flush() {
  for (let i = 0; i < 10; i++) await Promise.resolve();
}

describe("createEventQueue", () => {
  it("sends the events in order, 1 at a time", async () => {
    const { send, queue } = setup();
    const first = deferred<EventResponse>();
    send.mockReturnValueOnce(first.promise);

    queue.track({ type: "app_opened" });
    queue.track({ type: "filter_used" });
    await flush();
    expect(send).toHaveBeenCalledTimes(1);

    first.resolve(ok());
    await flush();
    expect(send.mock.calls.map(([event]) => event)).toEqual([
      { type: "app_opened" },
      { type: "filter_used" },
    ]);
  });

  it("sends 1 app_opened per Brazil day", async () => {
    const { send, queue, clock } = setup();

    queue.track({ type: "app_opened" });
    await flush();
    queue.track({ type: "app_opened" });
    await flush();
    expect(send).toHaveBeenCalledTimes(1);

    clock.now = new Date("2026-12-22T03:05:00Z");
    queue.track({ type: "app_opened" });
    await flush();
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("splits the days at midnight in Brazil, as the server does, in any phone zone", async () => {
    const { send, queue, clock } = setup(new Date("2026-12-21T23:00:00Z"));

    queue.track({ type: "app_opened" });
    await flush();
    clock.now = new Date("2026-12-22T02:59:00Z");
    queue.track({ type: "app_opened" });
    await flush();
    expect(send).toHaveBeenCalledTimes(1);

    clock.now = new Date("2026-12-22T03:00:00Z");
    queue.track({ type: "app_opened" });
    await flush();
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("matches the server Brazil date at the day boundary", () => {
    expect(brazilDay(new Date("2026-12-22T02:59:59Z"))).toBe("2026-12-21");
    expect(brazilDay(new Date("2026-12-22T03:00:00Z"))).toBe("2026-12-22");
  });

  it("sends 1 place_opened per place", async () => {
    const { send, queue } = setup();

    queue.track({ type: "place_opened", placeId: 1 });
    queue.track({ type: "place_opened", placeId: 1 });
    queue.track({ type: "place_opened", placeId: 2 });
    await flush();
    queue.track({ type: "place_opened", placeId: 1 });
    await flush();

    expect(send.mock.calls.map(([event]) => event)).toEqual([
      { type: "place_opened", placeId: 1 },
      { type: "place_opened", placeId: 2 },
    ]);
  });

  it("keeps 1 pending filter_used but sends a new one after the answer", async () => {
    const { send, queue } = setup();
    const first = deferred<EventResponse>();
    send.mockReturnValueOnce(first.promise);

    queue.track({ type: "filter_used" });
    queue.track({ type: "filter_used" });
    expect(queue.pendingCount()).toBe(1);
    first.resolve(ok());
    await flush();
    queue.track({ type: "filter_used" });
    await flush();

    expect(send).toHaveBeenCalledTimes(2);
  });

  it("waits and retries while the server wakes, then sends the next event", async () => {
    const { send, queue, fireNextTimer } = setup();
    send.mockRejectedValueOnce(networkError()).mockRejectedValueOnce(httpError(502));

    queue.track({ type: "app_opened" });
    queue.track({ type: "filter_used" });
    await flush();
    expect(send).toHaveBeenCalledTimes(1);

    expect(await fireNextTimer()).toBe(RETRY_DELAYS_MS[0]);
    expect(await fireNextTimer()).toBe(RETRY_DELAYS_MS[1]);

    expect(send.mock.calls.map(([event]) => event)).toEqual([
      { type: "app_opened" },
      { type: "app_opened" },
      { type: "app_opened" },
      { type: "filter_used" },
    ]);
    expect(queue.pendingCount()).toBe(0);
  });

  it("retries a 429 answer", async () => {
    const { send, queue, fireNextTimer } = setup();
    send.mockRejectedValueOnce(httpError(429));

    queue.track({ type: "filter_used" });
    await flush();
    await fireNextTimer();

    expect(send).toHaveBeenCalledTimes(2);
  });

  it("drops a refused event at once and does not send it again", async () => {
    const { send, queue, timers } = setup();
    send.mockRejectedValueOnce(httpError(400));

    queue.track({ type: "place_opened", placeId: 9 });
    queue.track({ type: "filter_used" });
    await flush();
    queue.track({ type: "place_opened", placeId: 9 });
    await flush();

    expect(timers).toHaveLength(0);
    expect(send.mock.calls.map(([event]) => event)).toEqual([
      { type: "place_opened", placeId: 9 },
      { type: "filter_used" },
    ]);
  });

  it("gives up after the last wait and accepts the event again later", async () => {
    const { send, queue, fireNextTimer } = setup();
    send.mockRejectedValue(networkError());

    queue.track({ type: "app_opened" });
    await flush();
    const delays = [];
    for (let i = 0; i < RETRY_DELAYS_MS.length; i++) delays.push(await fireNextTimer());

    expect(delays).toEqual(RETRY_DELAYS_MS);
    expect(send).toHaveBeenCalledTimes(RETRY_DELAYS_MS.length + 1);
    expect(queue.pendingCount()).toBe(0);

    send.mockResolvedValue(ok());
    queue.track({ type: "app_opened" });
    await flush();
    expect(send).toHaveBeenCalledTimes(RETRY_DELAYS_MS.length + 2);
  });

  it("empties the queue when the session ended", async () => {
    const { send, queue, timers } = setup();
    send.mockRejectedValueOnce(new SessionExpiredError());

    queue.track({ type: "app_opened" });
    queue.track({ type: "place_opened", placeId: 1 });
    await flush();

    expect(send).toHaveBeenCalledTimes(1);
    expect(queue.pendingCount()).toBe(0);
    expect(timers).toHaveLength(0);

    queue.track({ type: "app_opened" });
    await flush();
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("tells the listeners about each unlock", async () => {
    const { send, queue } = setup();
    const listener = jest.fn();
    const stop = queue.onUnlock(listener);
    send
      .mockResolvedValueOnce(ok([{ id: "welcome", points: 10, public: true }]))
      .mockResolvedValueOnce(ok())
      .mockResolvedValueOnce(ok([{ id: "guide", points: 10, public: true }]));

    queue.track({ type: "app_opened" });
    queue.track({ type: "place_opened", placeId: 2 });
    await flush();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith([{ id: "welcome", points: 10, public: true }]);

    stop();
    queue.track({ type: "filter_used" });
    await flush();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("drops the answer of the previous account after clear", async () => {
    const { send, queue } = setup();
    const listener = jest.fn();
    queue.onUnlock(listener);
    const late = deferred<EventResponse>();
    send.mockReturnValueOnce(late.promise);

    queue.track({ type: "app_opened" });
    queue.track({ type: "place_opened", placeId: 1 });
    await flush();
    queue.clear();
    late.resolve(ok([{ id: "welcome", points: 10, public: true }]));
    await flush();

    expect(listener).not.toHaveBeenCalled();
    expect(send).toHaveBeenCalledTimes(1);

    queue.track({ type: "app_opened" });
    await flush();
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("cancels a waiting retry on clear", async () => {
    const { send, queue, timers } = setup();
    send.mockRejectedValueOnce(networkError());

    queue.track({ type: "filter_used" });
    await flush();
    queue.clear();

    expect(timers[0].cancelled).toBe(true);
    queue.track({ type: "filter_used" });
    await flush();
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("stops at the pending limit while the server is down, with a log and no place id", async () => {
    const { send, queue } = setup();
    send.mockReturnValue(new Promise(() => undefined));
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);

    for (let id = 1; id <= MAX_PENDING + 5; id++) {
      queue.track({ type: "place_opened", placeId: id });
    }

    expect(queue.pendingCount()).toBe(MAX_PENDING);
    expect(warn).toHaveBeenCalledTimes(5);
    expect(JSON.stringify(warn.mock.calls)).not.toContain("placeId");
    expect(JSON.stringify(warn.mock.calls)).not.toContain("21");
    warn.mockRestore();
  });
});

describe("createEventQueue and the session", () => {
  it("sends each event with the session of the user action", async () => {
    const { send, queue, clock } = setup();
    const first = deferred<EventResponse>();
    send.mockReturnValueOnce(first.promise);

    queue.track({ type: "app_opened" });
    clock.epoch = 2;
    queue.track({ type: "filter_used" });
    first.resolve(ok());
    await flush();

    expect(send.mock.calls.map(([event, epoch]) => [event.type, epoch])).toEqual([
      ["app_opened", 1],
      ["filter_used", 2],
    ]);
  });

  it("keeps the session of a retried event", async () => {
    const { send, queue, clock, fireNextTimer } = setup();
    send.mockRejectedValueOnce(networkError());

    queue.track({ type: "place_opened", placeId: 3 });
    await flush();
    clock.epoch = 2;
    await fireNextTimer();

    expect(send.mock.calls.map(([, epoch]) => epoch)).toEqual([1, 1]);
  });

  it("tells the reset listeners on clear", () => {
    const { queue } = setup();
    const listener = jest.fn();
    const stop = queue.onReset(listener);

    queue.clear();
    expect(listener).toHaveBeenCalledTimes(1);
    stop();
    queue.clear();
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
