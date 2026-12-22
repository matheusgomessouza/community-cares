import { useCallback, useEffect, useRef, useState } from "react";

import {
  ACHIEVEMENT_LOOK,
  CATALOG_VERSION,
  isAchievementId,
  type AchievementId,
  type AchievementLook,
} from "@constants/achievements";
import * as Services from "@services/index";
import type { AchievementsResponse } from "@services/community-cares";
import { appEvents } from "@services/events";
import { SessionExpiredError } from "@services/session";

export interface AchievementItem {
  id: AchievementId;
  look: AchievementLook;
  points: number;
  public: boolean;
  unlockedOn: string | null;
  progress?: { kind: "days" | "suggestions"; count: number; min: number };
}

export interface AchievementsView {
  unlocked: AchievementItem[];
  locked: AchievementItem[];
  total: number;
  points: number;
  maxPoints: number;
}

export type AchievementsState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "expired" }
  | { status: "ready"; view: AchievementsView };

export function toAchievementsView(response: AchievementsResponse): AchievementsView {
  const sameCatalog = response.catalogVersion === CATALOG_VERSION;
  const items: AchievementItem[] = [];
  // An id from a newer catalog has no words in this app version yet, so the
  // screen leaves it out instead of showing a raw id.
  for (const achievement of response.achievements) {
    if (!isAchievementId(achievement.id)) continue;
    const look = ACHIEVEMENT_LOOK[achievement.id];
    const item: AchievementItem = {
      id: achievement.id,
      look,
      points: achievement.points,
      public: achievement.public,
      unlockedOn: achievement.unlockedOn,
    };
    if (!achievement.unlockedOn && sameCatalog && look.progress) {
      const value =
        look.progress.kind === "days"
          ? response.progress.usageDays
          : response.progress.approvedSuggestions;
      item.progress = {
        kind: look.progress.kind,
        count: Math.min(value, look.progress.min),
        min: look.progress.min,
      };
    }
    items.push(item);
  }
  const unlocked = items
    .filter((item) => item.unlockedOn)
    .sort((a, b) => (b.unlockedOn ?? "").localeCompare(a.unlockedOn ?? ""));
  return {
    unlocked,
    locked: items.filter((item) => !item.unlockedOn),
    total: items.length,
    points: response.points,
    maxPoints: response.achievements
      .filter((achievement) => achievement.public)
      .reduce((sum, achievement) => sum + achievement.points, 0),
  };
}

export function useAchievements() {
  const [state, setState] = useState<AchievementsState>({ status: "loading" });
  const mounted = useRef(true);
  const request = useRef(0);

  const load = useCallback(async () => {
    // A reload after an unlock can overtake the first read; only the newest
    // answer may change the screen.
    const id = ++request.current;
    setState((current) => (current.status === "ready" ? current : { status: "loading" }));
    try {
      const response = await Services.CommunityCaresService.getAchievements();
      if (mounted.current && id === request.current) {
        setState({ status: "ready", view: toAchievementsView(response) });
      }
    } catch (error) {
      if (!mounted.current || id !== request.current) return;
      setState({ status: error instanceof SessionExpiredError ? "expired" : "error" });
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    void load();
    const stop = appEvents.onUnlock(() => void load());
    return () => {
      mounted.current = false;
      stop();
    };
  }, [load]);

  return { state, reload: load };
}
