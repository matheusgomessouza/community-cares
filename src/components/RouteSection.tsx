import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import Bus from "lucide-react-native/icons/bus";
import Car from "lucide-react-native/icons/car";
import Footprints from "lucide-react-native/icons/footprints";
import KeyRound from "lucide-react-native/icons/key-round";
import MapPinOff from "lucide-react-native/icons/map-pin-off";
import RouteIcon from "lucide-react-native/icons/route";
import Ship from "lucide-react-native/icons/ship";
import TrainFront from "lucide-react-native/icons/train-front";
import TramFront from "lucide-react-native/icons/tram-front";

import { Button } from "@components/ui/Button";
import { InlineAlert } from "@components/ui/InlineAlert";
import { SegmentedControl } from "@components/ui/SegmentedControl";
import { useSignInAgain } from "@hooks/useSignInAgain";
import { useI18n, type AppLocale, type MessageKey } from "@i18n/index";
import { openLegalDocument } from "@services/legal";
import {
  requestRoute,
  type LatLng,
  type Route,
  type RouteFailure,
  type RouteMode,
  type RouteStep,
  type TransitStep,
} from "@services/routes";
import { font, fontSize, radius, space, type ColorPalette } from "@theme/tokens";
import { useTheme, useThemedStyles } from "@theme/useTheme";

type Translate = (key: MessageKey, params?: Record<string, string | number>) => string;

type Status =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "traced"; route: Route }
  | { kind: "failed"; reason: RouteFailure | "need_location" };

type VehicleKind = "bus" | "subway" | "train" | "tram" | "ferry" | "other";

const VEHICLE_KIND: Record<string, VehicleKind> = {
  BUS: "bus",
  INTERCITY_BUS: "bus",
  TROLLEYBUS: "bus",
  SHARE_TAXI: "bus",
  SUBWAY: "subway",
  METRO_RAIL: "subway",
  RAIL: "train",
  HEAVY_RAIL: "train",
  COMMUTER_TRAIN: "train",
  HIGH_SPEED_TRAIN: "train",
  LONG_DISTANCE_TRAIN: "train",
  TRAM: "tram",
  MONORAIL: "tram",
  FERRY: "ferry",
};

const VEHICLE_ICON: Record<VehicleKind, LucideIcon> = {
  bus: Bus,
  subway: TrainFront,
  train: TrainFront,
  tram: TramFront,
  ferry: Ship,
  other: Bus,
};

const FAILURE_TEXT: Record<RouteFailure | "need_location", [MessageKey, MessageKey]> = {
  limit: ["route.limitTitle", "route.limitBody"],
  unavailable: ["route.unavailableTitle", "route.unavailableBody"],
  no_route: ["route.noRouteTitle", "route.noRouteBody"],
  no_location: ["route.noLocationTitle", "route.noLocationBody"],
  session: ["route.sessionTitle", "route.sessionBody"],
  need_location: ["route.needLocationTitle", "route.needLocationBody"],
};

function vehicleKind(step: TransitStep): VehicleKind {
  return (step.vehicle && VEHICLE_KIND[step.vehicle]) || "other";
}

export function formatDuration(t: Translate, seconds: number) {
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return t("route.minutes", { minutes });
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? t("route.hoursOnly", { hours }) : t("route.hours", { hours, minutes: rest });
}

export function formatDistance(t: Translate, locale: AppLocale, meters: number) {
  if (meters < 1000) return t("route.meters", { meters: Math.round(meters / 10) * 10 });
  const kilometers = (meters / 1000).toLocaleString(locale, { maximumFractionDigits: 1 });
  return t("route.kilometers", { kilometers });
}

function summaryDetail(t: Translate, locale: AppLocale, route: Route) {
  const rides = route.steps.filter((step): step is TransitStep => step.kind === "transit");
  if (route.mode !== "transit" || rides.length === 0) {
    return formatDistance(t, locale, route.distanceMeters);
  }
  const count = rides.length;
  if (rides.every((step) => vehicleKind(step) === "bus")) {
    return count === 1 ? t("route.busOne") : t("route.busOther", { count });
  }
  return count === 1 ? t("route.rideOne") : t("route.rideOther", { count });
}

function summarySub(t: Translate, route: Route) {
  if (route.mode === "walk") return t("route.subWalk");
  if (route.mode === "drive") return t("route.subDrive");
  const first = route.steps.find((step): step is TransitStep => step.kind === "transit");
  return first?.departureTime
    ? t("route.subTransit", { time: first.departureTime })
    : t("route.subTransitNoTime");
}

function stepLines(t: Translate, steps: RouteStep[], index: number): [string, string] {
  const step = steps[index];
  if (step.kind === "walk") {
    const next = steps[index + 1];
    let where = t("route.toPlace");
    if (next?.kind === "transit") {
      where = next.departureStop
        ? t("route.toStop", { stop: next.departureStop })
        : t("route.toNextStop");
    }
    return [t("route.walkStep", { duration: formatDuration(t, step.durationSeconds) }), where];
  }
  const vehicle = t(`route.vehicle.${vehicleKind(step)}` as MessageKey);
  const title = [step.line ? `${vehicle} ${step.line}` : vehicle, step.headsign]
    .filter(Boolean)
    .join(" · ");
  const stops =
    step.stopCount === undefined
      ? null
      : step.stopCount === 1
        ? t("route.stopOne")
        : t("route.stopOther", { count: step.stopCount });
  const sub = [
    stops,
    formatDuration(t, step.durationSeconds),
    step.arrivalStop ? t("route.getOff", { stop: step.arrivalStop }) : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return [title, sub];
}

interface RouteSectionProps {
  locationId: number;
  origin: LatLng | null;
  onAllowLocation: () => void;
  onRouteChange: (route: Route | null) => void;
}

export function RouteSection({ locationId, origin, onAllowLocation, onRouteChange }: RouteSectionProps) {
  const { color } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { t, locale } = useI18n();
  const signInAgain = useSignInAgain();
  const [mode, setMode] = useState<RouteMode>("walk");
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const request = useRef(0);
  const mounted = useRef(true);
  const report = useRef(onRouteChange);
  report.current = onRouteChange;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      report.current(null);
    };
  }, []);

  async function trace(nextMode: RouteMode) {
    // A newer request, a clear or a closed sheet makes an older answer stale.
    const id = ++request.current;
    report.current(null);
    if (!origin) {
      setStatus({ kind: "failed", reason: "need_location" });
      return;
    }
    setStatus({ kind: "loading" });
    const result = await requestRoute(origin, locationId, nextMode, locale);
    if (!mounted.current || id !== request.current) return;
    if (result.ok) {
      setStatus({ kind: "traced", route: result.route });
      report.current(result.route);
    } else {
      setStatus({ kind: "failed", reason: result.reason });
    }
  }

  // The approved design draws the route as soon as the person picks a mode.
  function pickMode(next: RouteMode) {
    if (next === mode && (status.kind === "traced" || status.kind === "loading")) return;
    setMode(next);
    trace(next);
  }

  function clear() {
    request.current++;
    setStatus({ kind: "idle" });
    report.current(null);
  }

  const failure = status.kind === "failed" ? status.reason : null;
  const failureAction =
    failure === "need_location"
      ? { label: t("map.allowLocation"), onPress: onAllowLocation }
      : failure === "session"
        ? { label: t("route.signIn"), onPress: signInAgain }
        : undefined;

  return (
    <View style={styles.section} testID="route-section">
      <View style={styles.divider} />
      <Text style={styles.title} accessibilityRole="header">
        {t("route.title")}
      </Text>
      <SegmentedControl
        kind="choice"
        accessibilityLabel={t("route.modes")}
        value={mode}
        onChange={pickMode}
        options={[
          { value: "walk", label: t("route.walk"), Icon: Footprints },
          { value: "drive", label: t("route.drive"), Icon: Car },
          { value: "transit", label: t("route.transit"), Icon: Bus },
        ]}
      />
      <View style={styles.notice}>
        <Text style={styles.noticeText}>{t("route.notice")}</Text>
        <Pressable
          onPress={() => openLegalDocument(locale, "privacy", color.action.default)}
          accessibilityRole="link"
          hitSlop={{ top: space[3], bottom: space[3] }}
        >
          <Text style={styles.link}>{t("legal.privacy")}</Text>
        </Pressable>
      </View>

      {status.kind === "loading" && (
        <Text style={styles.loading} accessibilityLiveRegion="polite">
          {t("route.loading")}
        </Text>
      )}

      {status.kind === "traced" && (
        <View style={styles.result}>
          <View accessible accessibilityLiveRegion="polite">
            <Text style={styles.summary}>
              {formatDuration(t, status.route.durationSeconds)}
              <Text style={styles.summaryDetail}>
                {` · ${summaryDetail(t, locale, status.route)}`}
              </Text>
            </Text>
            <Text style={styles.summarySub}>{summarySub(t, status.route)}</Text>
          </View>
          {status.route.mode === "transit" && status.route.steps.length > 0 && (
            <View style={styles.steps} testID="route-steps">
              {status.route.steps.map((step, index) => {
                const [title, sub] = stepLines(t, status.route.steps, index);
                const Icon = step.kind === "walk" ? Footprints : VEHICLE_ICON[vehicleKind(step)];
                return (
                  <View
                    key={index}
                    style={styles.step}
                    accessible
                    accessibilityLabel={`${title}, ${sub}`}
                  >
                    <View style={styles.stepIcon}>
                      <Icon size={16} color={color.text.secondary} />
                    </View>
                    <View style={styles.stepText}>
                      <Text style={styles.stepTitle}>{title}</Text>
                      <Text style={styles.stepSub}>{sub}</Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
          <Button variant="ghost" label={t("route.clear")} onPress={clear} />
        </View>
      )}

      {failure && (
        <InlineAlert
          tone="warning"
          Icon={failure === "need_location" ? MapPinOff : failure === "session" ? KeyRound : RouteIcon}
          title={t(FAILURE_TEXT[failure][0])}
          body={t(FAILURE_TEXT[failure][1])}
          action={failureAction}
          testID="route-failure"
        />
      )}

      {(status.kind === "idle" || status.kind === "failed") && (
        <Button label={t("route.trace")} onPress={() => trace(mode)} />
      )}
    </View>
  );
}

const makeStyles = (color: ColorPalette) => StyleSheet.create({
  section: {
    gap: space[3],
  },
  divider: {
    height: 1,
    backgroundColor: color.border.default,
  },
  title: {
    fontFamily: font.bold,
    fontSize: fontSize.small,
    color: color.text.primary,
  },
  notice: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: space[1],
  },
  noticeText: {
    fontFamily: font.regular,
    fontSize: fontSize.caption,
    lineHeight: 18,
    color: color.text.secondary,
  },
  link: {
    fontFamily: font.bold,
    fontSize: fontSize.caption,
    lineHeight: 18,
    color: color.action.default,
    textDecorationLine: "underline",
  },
  loading: {
    fontFamily: font.medium,
    fontSize: fontSize.small,
    color: color.text.secondary,
  },
  result: {
    gap: space[3],
  },
  summary: {
    fontFamily: font.bold,
    fontSize: fontSize.h3,
    lineHeight: 28,
    color: color.text.primary,
  },
  summaryDetail: {
    fontFamily: font.medium,
    fontSize: fontSize.body,
    color: color.text.secondary,
  },
  summarySub: {
    fontFamily: font.regular,
    fontSize: fontSize.caption,
    lineHeight: 18,
    color: color.text.secondary,
  },
  steps: {
    gap: space[2],
  },
  step: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[3],
  },
  stepIcon: {
    width: 32,
    height: 32,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: color.surface.sunken,
  },
  stepText: {
    flex: 1,
  },
  stepTitle: {
    fontFamily: font.semibold,
    fontSize: fontSize.small,
    lineHeight: 20,
    color: color.text.primary,
  },
  stepSub: {
    fontFamily: font.regular,
    fontSize: fontSize.caption,
    lineHeight: 16,
    color: color.text.secondary,
  },
});
