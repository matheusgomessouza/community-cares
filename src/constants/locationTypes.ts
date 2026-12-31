import type { LucideIcon } from "lucide-react-native";
import Cross from "lucide-react-native/icons/cross";
import HandHeart from "lucide-react-native/icons/hand-heart";
import House from "lucide-react-native/icons/house";
import UtensilsCrossed from "lucide-react-native/icons/utensils-crossed";

import type { MessageKey } from "@i18n/index";

export const LOCATION_TYPES = [
  "community-kitchen",
  "solidarity-kitchen",
  "shelter",
  "hospital",
] as const;

export type LocationType = (typeof LOCATION_TYPES)[number];

export const LOCATION_TYPE_ICON: Record<LocationType, LucideIcon> = {
  "community-kitchen": UtensilsCrossed,
  "solidarity-kitchen": HandHeart,
  shelter: House,
  hospital: Cross,
};

export function isLocationType(value: string): value is LocationType {
  return (LOCATION_TYPES as readonly string[]).includes(value);
}

export function locationTypeLabelKey(type: LocationType): MessageKey {
  return `locationType.${type}`;
}
