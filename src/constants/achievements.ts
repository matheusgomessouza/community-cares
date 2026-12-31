import type { LucideIcon } from "lucide-react-native";
import BriefcaseMedical from "lucide-react-native/icons/briefcase-medical";
import CalendarCheck from "lucide-react-native/icons/calendar-check";
import CalendarHeart from "lucide-react-native/icons/calendar-heart";
import DoorOpen from "lucide-react-native/icons/door-open";
import Footprints from "lucide-react-native/icons/footprints";
import Handshake from "lucide-react-native/icons/handshake";
import HousePlus from "lucide-react-native/icons/house-plus";
import MapPinned from "lucide-react-native/icons/map-pinned";
import Signpost from "lucide-react-native/icons/signpost";
import Utensils from "lucide-react-native/icons/utensils";

import type { MessageKey } from "@i18n/index";

// The server decides the unlocks and sends the ids (ADR-002). This table only
// gives each id its words and icon. The thresholds repeat the server catalog
// so the screen can show progress; they apply only to the same version.
export const CATALOG_VERSION = 1;

export type AchievementId =
  | "welcome"
  | "guide"
  | "regular"
  | "committed"
  | "partner"
  | "street_angel"
  | "mapper"
  | "meal_donor"
  | "shelter_builder"
  | "first_aid";

export interface AchievementLook {
  name: MessageKey;
  criterion: MessageKey;
  done: MessageKey;
  Icon: LucideIcon;
  progress?: { kind: "days" | "suggestions"; min: number };
}

export const ACHIEVEMENT_LOOK: Record<AchievementId, AchievementLook> = {
  welcome: {
    name: "achievement.welcome",
    criterion: "achievementCriterion.welcome",
    done: "achievementDone.welcome",
    Icon: DoorOpen,
  },
  guide: {
    name: "achievement.guide",
    criterion: "achievementCriterion.guide",
    done: "achievementDone.guide",
    Icon: Signpost,
  },
  regular: {
    name: "achievement.regular",
    criterion: "achievementCriterion.regular",
    done: "achievementDone.regular",
    Icon: CalendarCheck,
    progress: { kind: "days", min: 3 },
  },
  committed: {
    name: "achievement.committed",
    criterion: "achievementCriterion.committed",
    done: "achievementDone.committed",
    Icon: CalendarHeart,
    progress: { kind: "days", min: 7 },
  },
  partner: {
    name: "achievement.partner",
    criterion: "achievementCriterion.partner",
    done: "achievementDone.partner",
    Icon: Handshake,
    progress: { kind: "days", min: 30 },
  },
  street_angel: {
    name: "achievement.streetAngel",
    criterion: "achievementCriterion.streetAngel",
    done: "achievementDone.streetAngel",
    Icon: Footprints,
    progress: { kind: "suggestions", min: 1 },
  },
  mapper: {
    name: "achievement.mapper",
    criterion: "achievementCriterion.mapper",
    done: "achievementDone.mapper",
    Icon: MapPinned,
    progress: { kind: "suggestions", min: 3 },
  },
  meal_donor: {
    name: "achievement.mealDonor",
    criterion: "achievementCriterion.mealDonor",
    done: "achievementDone.mealDonor",
    Icon: Utensils,
  },
  shelter_builder: {
    name: "achievement.shelterBuilder",
    criterion: "achievementCriterion.shelterBuilder",
    done: "achievementDone.shelterBuilder",
    Icon: HousePlus,
  },
  first_aid: {
    name: "achievement.firstAid",
    criterion: "achievementCriterion.firstAid",
    done: "achievementDone.firstAid",
    Icon: BriefcaseMedical,
  },
};

export function isAchievementId(id: string): id is AchievementId {
  return Object.prototype.hasOwnProperty.call(ACHIEVEMENT_LOOK, id);
}
