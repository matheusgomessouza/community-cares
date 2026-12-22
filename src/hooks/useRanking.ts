import { useCallback, useEffect, useRef, useState } from "react";

import type { MessageKey } from "@i18n/index";
import * as Services from "@services/index";
import type { RankingResponse } from "@services/community-cares";
import { appEvents } from "@services/events";
import { SessionExpiredError } from "@services/session";

export type RankingState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "expired" }
  | { status: "ready"; ranking: RankingResponse };

// The server dates are calendar days in Brazil. The device day is close
// enough to hide a button; the server still refuses a join that comes early.
export function localIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

// null: the person can join now. A string: the day from which the person can
// join. "" means that GitHub sent no creation date, so no day is known.
export function joinBlockedUntil(eligibleOn: string | null, today: string): string | null {
  if (eligibleOn === null) return "";
  return eligibleOn > today ? eligibleOn : null;
}

const MONTH_KEYS = [
  "month.1",
  "month.2",
  "month.3",
  "month.4",
  "month.5",
  "month.6",
  "month.7",
  "month.8",
  "month.9",
  "month.10",
  "month.11",
  "month.12",
] as const satisfies readonly MessageKey[];

type Translate = (key: MessageKey, params?: Record<string, string | number>) => string;

// The server names a month as "2026-12".
export function monthName(t: Translate, month: string): string {
  const key = MONTH_KEYS[Number(month.slice(5, 7)) - 1];
  return key ? t(key) : month;
}

export function monthTitle(t: Translate, month: string): string {
  const name = monthName(t, month);
  return t("ranking.monthTitle", {
    month: name.charAt(0).toUpperCase() + name.slice(1),
    year: month.slice(0, 4),
  });
}

export function useRanking() {
  const [state, setState] = useState<RankingState>({ status: "loading" });
  const mounted = useRef(true);
  const request = useRef(0);

  const load = useCallback(async () => {
    // A reload after a join can overtake the first read; only the newest
    // answer may change the screen.
    const id = ++request.current;
    setState((current) => (current.status === "ready" ? current : { status: "loading" }));
    try {
      const ranking = await Services.CommunityCaresService.getRanking();
      if (mounted.current && id === request.current) setState({ status: "ready", ranking });
    } catch (error) {
      if (!mounted.current || id !== request.current) return;
      setState({ status: error instanceof SessionExpiredError ? "expired" : "error" });
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    void load();
    // A public achievement adds points to the current month.
    const stop = appEvents.onUnlock(() => void load());
    return () => {
      mounted.current = false;
      stop();
    };
  }, [load]);

  return { state, reload: load };
}
