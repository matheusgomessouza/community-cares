import { useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import { router, useFocusEffect } from "expo-router";
import { useImage } from "expo-image";
import * as Location from "expo-location";
import { AppleMaps, GoogleMaps } from "expo-maps";
import {
  AppState,
  Linking,
  PixelRatio,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useReducedMotion } from "react-native-reanimated";
import LocateFixed from "lucide-react-native/icons/locate-fixed";
import MapPinIcon from "lucide-react-native/icons/map-pin";
import MapPinOff from "lucide-react-native/icons/map-pin-off";
import Phone from "lucide-react-native/icons/phone";
import SlidersHorizontal from "lucide-react-native/icons/sliders-horizontal";

import UsabilityContext from "@contexts/usability";
import AuthenticationContext from "@contexts/authentication";
import * as interfaces from "@interfaces/index";
import * as Services from "@services/index";
import { appEvents } from "@services/events";
import { sessionEpoch } from "@services/session";
import { setToastOffset } from "@services/toast-offset";
import type { Route } from "@services/routes";
import { fitRoute } from "@services/route-camera";
import { RouteSection } from "@components/RouteSection";
import { Avatar } from "@components/ui/Avatar";
import { BottomSheet } from "@components/ui/BottomSheet";
import { Button } from "@components/ui/Button";
import { CheckboxRow } from "@components/ui/CheckboxRow";
import { IconButton, iconSize } from "@components/ui/IconButton";
import { InlineAlert } from "@components/ui/InlineAlert";
import { TypeBadge } from "@components/ui/TypeBadge";
import {
  LOCATION_TYPES,
  LOCATION_TYPE_ICON,
  isLocationType,
  locationTypeLabelKey,
  type LocationType,
} from "@constants/locationTypes";
import { errorName } from "@services/error-name";
import { useI18n } from "@i18n/index";
import { font, fontSize, motion, radius, shadow, space, type ColorPalette } from "@theme/tokens";
import { useTheme, useThemedStyles } from "@theme/useTheme";

import communityKitchenPin from "../../assets/pins/community-kitchen.png";
import communityKitchenPinSelected from "../../assets/pins/community-kitchen-selected.png";
import hospitalPin from "../../assets/pins/hospital.png";
import hospitalPinSelected from "../../assets/pins/hospital-selected.png";
import shelterPin from "../../assets/pins/shelter.png";
import shelterPinSelected from "../../assets/pins/shelter-selected.png";
import solidarityKitchenPin from "../../assets/pins/solidarity-kitchen.png";
import solidarityKitchenPinSelected from "../../assets/pins/solidarity-kitchen-selected.png";

// Blumenau city center: the area the app serves, shown until the first GPS fix.
const INITIAL_CAMERA = {
  zoom: 12,
  coordinates: { latitude: -26.9194, longitude: -49.0661 },
};
const FOCUS_ZOOM = 15;

// SF Symbols for the native iOS markers, which cannot draw a custom image.
const APPLE_SYMBOL: Record<LocationType, string> = {
  "community-kitchen": "fork.knife",
  "solidarity-kitchen": "heart.fill",
  shelter: "house.fill",
  hospital: "cross.fill",
};

type PermissionState = "unknown" | "granted" | "denied";

function usePinImages() {
  const images = {
    "community-kitchen": useImage(communityKitchenPin),
    "solidarity-kitchen": useImage(solidarityKitchenPin),
    shelter: useImage(shelterPin),
    hospital: useImage(hospitalPin),
  };
  const selectedImages = {
    "community-kitchen": useImage(communityKitchenPinSelected),
    "solidarity-kitchen": useImage(solidarityKitchenPinSelected),
    shelter: useImage(shelterPinSelected),
    hospital: useImage(hospitalPinSelected),
  };
  return { images, selectedImages };
}

export default function MapScreen() {
  const { color, scheme } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { showFilter, setShowFilter, selectedFilters, setSelectedFilters } =
    useContext(UsabilityContext);
  const { profileData, setProfileInfo } = useContext(AuthenticationContext);
  const { t, locale } = useI18n();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const { images, selectedImages } = usePinImages();

  const [permission, setPermission] = useState<PermissionState>("unknown");
  const [userLocation, setUserLocation] = useState<Location.LocationObject | null>(null);
  const [locations, setLocations] = useState<interfaces.LocationsProps[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draftFilters, setDraftFilters] = useState<string[]>(selectedFilters);
  const [sheetHeight, setSheetHeight] = useState(0);
  const [route, setRoute] = useState<Route | null>(null);
  const { width, height } = useWindowDimensions();
  const googleMapRef = useRef<ComponentRef<typeof GoogleMaps.View>>(null);
  const appleMapRef = useRef<ComponentRef<typeof AppleMaps.View>>(null);
  const hasCenteredOnUser = useRef(false);
  const watcher = useRef<Location.LocationSubscription | null>(null);
  const mounted = useRef(true);
  const startRequest = useRef<Promise<boolean> | null>(null);
  const mapLoaded = useRef(Platform.OS !== "android");
  const pendingCamera = useRef<[number, number, number] | null>(null);

  function moveCamera(latitude: number, longitude: number, zoom = FOCUS_ZOOM) {
    // The Google map has no camera until it loads, and expo-maps drops the
    // promise of its camera call. A move before the load ends as an uncaught
    // "cameraState has not been initialized", so the last move waits for it.
    if (!mapLoaded.current) {
      pendingCamera.current = [latitude, longitude, zoom];
      return;
    }
    const camera = { coordinates: { latitude, longitude }, zoom };
    const move: unknown =
      Platform.OS === "android"
        ? googleMapRef.current?.setCameraPosition({
            ...camera,
            duration: reduceMotion ? 0 : motion.slow,
          })
        : appleMapRef.current?.setCameraPosition(camera);
    // The types say void, but the native call returns a promise. A newer move
    // or a map gesture cancels the running animation, and that promise then
    // rejects with "Animation cancelled". The newer move wins; nothing to undo.
    Promise.resolve(move).catch(() => undefined);
  }

  function onMapLoaded() {
    mapLoaded.current = true;
    const pending = pendingCamera.current;
    pendingCamera.current = null;
    if (pending) moveCamera(...pending);
  }

  // Mount and the locate button can both ask before the first GPS fix. One
  // shared request keeps a single watcher; a second one would leak.
  function startWatchingLocation(): Promise<boolean> {
    if (watcher.current) return Promise.resolve(true);
    startRequest.current ??= requestAndWatch().finally(() => {
      startRequest.current = null;
    });
    return startRequest.current;
  }

  async function requestAndWatch() {
    try {
      const { status, canAskAgain } = await Location.requestForegroundPermissionsAsync();
      if (!mounted.current) return true;
      if (status !== "granted") {
        setPermission("denied");
        return canAskAgain;
      }
      setPermission("granted");
      const subscription = await Location.watchPositionAsync(
        {
          accuracy: Location.LocationAccuracy.High,
          timeInterval: 5000,
          distanceInterval: 10,
        },
        (position) => {
          setUserLocation(position);
          if (!hasCenteredOnUser.current) {
            hasCenteredOnUser.current = true;
            moveCamera(position.coords.latitude, position.coords.longitude, 13);
          }
        }
      );
      // The permission prompt can outlive the screen; a late subscription
      // would keep the GPS on with nobody to remove it.
      if (mounted.current) {
        watcher.current = subscription;
      } else {
        subscription.remove();
      }
    } catch (error) {
      console.error("Unable to start location updates", errorName(error));
      setPermission("denied");
    }
    return true;
  }

  async function allowLocation() {
    const canAskAgain = await startWatchingLocation();
    if (!canAskAgain) Linking.openSettings();
  }

  async function getAllLocations() {
    try {
      const response = await Services.CommunityCaresService.getLocations();
      if (mounted.current) setLocations(response?.data.payload ?? []);
    } catch (error) {
      console.error("Unable to retrieve Locations /getAllLocations", errorName(error));
    }
  }

  async function getGitHubUserData() {
    // A late answer for the previous account must not write its profile
    // after a sign-out or a new sign-in cleared it.
    const epoch = sessionEpoch();
    try {
      const res = await Services.GitHubService.getUserData();
      if (res && mounted.current && sessionEpoch() === epoch) {
        setProfileInfo({
          name: res.name,
          avatar_url: res.avatar_url,
          bio: res.bio,
          login: res.login,
          location: res.location,
        });
      }
    } catch (err) {
      console.error("Failed to retrieve profile data", errorName(err));
    }
  }

  useEffect(() => {
    getAllLocations();
    getGitHubUserData();
    startWatchingLocation();
    // The queue sends 1 app_opened per day, so a return to the app on a new
    // day counts that day of use too.
    appEvents.track({ type: "app_opened" });
    const appState = AppState.addEventListener("change", (next) => {
      if (next === "active") appEvents.track({ type: "app_opened" });
    });
    return () => {
      mounted.current = false;
      watcher.current?.remove();
      appState.remove();
    };
  }, []);

  useEffect(() => {
    if (showFilter) setDraftFilters(selectedFilters);
  }, [showFilter]);

  const visibleLocations = useMemo(
    () =>
      locations.filter(
        (loc) =>
          isLocationType(loc.type) &&
          Number.isFinite(parseFloat(loc.coords?.latitude)) &&
          Number.isFinite(parseFloat(loc.coords?.longitude)) &&
          (selectedFilters.length === 0 || selectedFilters.includes(loc.type))
      ),
    [locations, selectedFilters]
  );

  const selected = visibleLocations.find((loc) => String(loc.id) === selectedId);

  useEffect(() => {
    if (selected) appEvents.track({ type: "place_opened", placeId: selected.id });
  }, [selected?.id]);

  const sheetOpen = !!selected && isLocationType(selected.type);

  // The map stays mounted under the profile, so the toast must drop back to
  // the bottom when the map loses focus, not only when it unmounts.
  useFocusEffect(
    useCallback(() => {
      setToastOffset(sheetOpen ? sheetHeight : 0);
      return () => setToastOffset(0);
    }, [sheetOpen, sheetHeight])
  );

  const googleMarkers = visibleLocations.map((loc) => ({
    id: String(loc.id),
    title: loc.name,
    coordinates: {
      latitude: parseFloat(loc.coords.latitude),
      longitude: parseFloat(loc.coords.longitude),
    },
    icon:
      (String(loc.id) === selectedId
        ? selectedImages[loc.type as LocationType]
        : images[loc.type as LocationType]) ?? undefined,
  }));

  const appleMarkers = visibleLocations.map((loc) => ({
    id: String(loc.id),
    title: loc.name,
    coordinates: {
      latitude: parseFloat(loc.coords.latitude),
      longitude: parseFloat(loc.coords.longitude),
    },
    systemImage: APPLE_SYMBOL[loc.type as LocationType],
    tintColor: String(loc.id) === selectedId ? color.action.pressed : color.action.default,
  }));

  // The route starts on the street, so the pin of the place can sit outside
  // the line. The camera fits both, and the margins leave room for the pin,
  // which stands above its point. The sheet grows when the route arrives, so
  // the camera fits again when the sheet height changes.
  const placeLatitude = selected ? parseFloat(selected.coords.latitude) : NaN;
  const placeLongitude = selected ? parseFloat(selected.coords.longitude) : NaN;
  useEffect(() => {
    if (!route) return;
    const points = Number.isFinite(placeLatitude + placeLongitude)
      ? [...route.path, { latitude: placeLatitude, longitude: placeLongitude }]
      : route.path;
    const camera = fitRoute(points, {
      width,
      height,
      top: insets.top + space[2] + TOP_BAR_HEIGHT + PIN_HEIGHT,
      bottom: sheetHeight,
      padding: space[10],
    });
    moveCamera(camera.latitude, camera.longitude, camera.zoom);
  }, [route, sheetHeight, width, height, placeLatitude, placeLongitude]);

  const routeLines = route
    ? [{ id: "route", coordinates: route.path, color: color.action.default, width: routeWidth() }]
    : [];

  function onMarkerClick(marker: { id?: string }) {
    if (marker.id) setSelectedId(marker.id);
  }

  function recenter() {
    if (userLocation) {
      moveCamera(userLocation.coords.latitude, userLocation.coords.longitude);
    } else {
      allowLocation();
    }
  }

  function toggleDraft(type: LocationType) {
    setDraftFilters((current) =>
      current.includes(type) ? current.filter((item) => item !== type) : [...current, type]
    );
  }

  function applyFilters() {
    if (draftFilters.length > 0) appEvents.track({ type: "filter_used" });
    setSelectedFilters(draftFilters);
    setSelectedId(null);
    setShowFilter(false);
  }

  if (Platform.OS !== "android" && Platform.OS !== "ios") {
    return (
      <View style={styles.unsupported}>
        <Text style={styles.unsupportedText}>{t("map.unsupported")}</Text>
      </View>
    );
  }

  const mapProperties = { isMyLocationEnabled: permission === "granted" };
  const mapUiSettings = { myLocationButtonEnabled: false };

  return (
    <View style={styles.container}>
      {Platform.OS === "android" ? (
        <GoogleMaps.View
          ref={googleMapRef}
          style={StyleSheet.absoluteFill}
          cameraPosition={INITIAL_CAMERA}
          markers={googleMarkers}
          polylines={routeLines}
          properties={mapProperties}
          colorScheme={
            scheme === "dark" ? GoogleMaps.MapColorScheme.DARK : GoogleMaps.MapColorScheme.LIGHT
          }
          uiSettings={{ ...mapUiSettings, zoomControlsEnabled: false, mapToolbarEnabled: false }}
          onMarkerClick={onMarkerClick}
          onMapClick={() => setSelectedId(null)}
          onMapLoaded={onMapLoaded}
        />
      ) : (
        <AppleMaps.View
          ref={appleMapRef}
          style={StyleSheet.absoluteFill}
          cameraPosition={INITIAL_CAMERA}
          markers={appleMarkers}
          polylines={routeLines}
          properties={mapProperties}
          colorScheme={
            scheme === "dark" ? AppleMaps.MapColorScheme.DARK : AppleMaps.MapColorScheme.LIGHT
          }
          uiSettings={mapUiSettings}
          onMarkerClick={onMarkerClick}
          onMapClick={() => setSelectedId(null)}
        />
      )}

      <View
        pointerEvents="none"
        style={[styles.statusScrim, { height: insets.top }]}
      />

      <View style={[styles.topArea, { top: insets.top + space[2] }]}>
        <View style={styles.topBar}>
          <Pressable
            onPress={() => router.navigate("profile")}
            accessibilityRole="button"
            accessibilityLabel={t("map.openProfile")}
            style={styles.avatarButton}
          >
            <Avatar
              size={44}
              name={profileData?.name}
              login={profileData?.login}
              imageUrl={profileData?.avatar_url}
            />
          </Pressable>
          <Text style={styles.wordmark} accessibilityRole="header" numberOfLines={1}>
            {t("common.appName")}
          </Text>
          <IconButton
            accessibilityLabel={t("map.openFilter")}
            onPress={() => setShowFilter(true)}
          >
            <SlidersHorizontal size={iconSize} color={color.text.primary} />
          </IconButton>
        </View>

        {permission === "denied" && (
          <InlineAlert
            tone="warning"
            Icon={MapPinOff}
            title={t("map.noLocationTitle")}
            body={t("map.noLocationBody")}
            action={{ label: t("map.allowLocation"), onPress: allowLocation }}
          />
        )}
      </View>

      <Pressable
        onPress={recenter}
        accessibilityRole="button"
        accessibilityLabel={t("map.locate")}
        style={({ pressed }) => [
          styles.locateButton,
          {
            bottom: selected ? sheetHeight + space[4] : insets.bottom + space[6],
            right: space[4] + insets.right,
          },
          pressed && { backgroundColor: color.surface.sunken },
        ]}
      >
        <LocateFixed size={22} color={color.action.default} />
      </Pressable>

      {sheetOpen && selected && (
        <BottomSheet
          testID="location-sheet"
          title={selected.name}
          onClose={() => setSelectedId(null)}
          onLayout={(event) => setSheetHeight(event.nativeEvent.layout.height)}
        >
          <TypeBadge type={selected.type} />
          <View style={styles.infoRows}>
            {!!selected.address && (
              <View style={styles.infoRow} accessible accessibilityLabel={`${t("map.address")}: ${selected.address}`}>
                <MapPinIcon size={16} color={color.text.secondary} />
                <Text style={styles.infoText}>{selected.address}</Text>
              </View>
            )}
            {!!selected.contact && (
              <View style={styles.infoRow} accessible accessibilityLabel={`${t("map.contact")}: ${selected.contact}`}>
                <Phone size={16} color={color.text.secondary} />
                <Text style={styles.infoText}>{selected.contact}</Text>
              </View>
            )}
          </View>
          {/* Google writes the times and the stop names in the locale of the
              request, so a new language starts the section again. */}
          <RouteSection
            key={`${selected.id}:${locale}`}
            locationId={selected.id}
            origin={userLocation?.coords ?? null}
            onAllowLocation={allowLocation}
            onRouteChange={setRoute}
          />
        </BottomSheet>
      )}

      <BottomSheet
        testID="filter-sheet"
        modal
        visible={showFilter}
        title={t("map.filterTitle")}
        onClose={() => setShowFilter(false)}
        footer={
          <View style={styles.filterActions}>
            <View style={styles.filterAction}>
              <Button variant="ghost" label={t("map.clear")} onPress={() => setDraftFilters([])} />
            </View>
            <View style={styles.filterAction}>
              <Button label={t("map.showOnMap")} onPress={applyFilters} />
            </View>
          </View>
        }
      >
        {LOCATION_TYPES.map((type) => (
          <CheckboxRow
            key={type}
            label={t(locationTypeLabelKey(type))}
            Icon={LOCATION_TYPE_ICON[type]}
            checked={draftFilters.includes(type)}
            onToggle={() => toggleDraft(type)}
          />
        ))}
      </BottomSheet>
    </View>
  );
}

const TOP_BAR_HEIGHT = 56;
// The selected pin image is 156 × 180 px, about 60 points high on a 3x screen.
const PIN_HEIGHT = 60;
const ROUTE_WIDTH = 6;

// expo-maps passes the width to the Google map in pixels and to the Apple map
// in points, so the Android line needs the pixel ratio to stay 6 points wide.
function routeWidth() {
  return Platform.OS === "android" ? PixelRatio.getPixelSizeForLayoutSize(ROUTE_WIDTH) : ROUTE_WIDTH;
}

const makeStyles = (color: ColorPalette) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: color.surface.sunken,
  },
  unsupported: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: space[6],
    backgroundColor: color.surface.canvas,
  },
  unsupportedText: {
    fontFamily: font.regular,
    fontSize: fontSize.body,
    textAlign: "center",
    color: color.text.primary,
  },
  statusScrim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: color.overlay.statusBar,
  },
  topArea: {
    position: "absolute",
    left: space[3],
    right: space[3],
    gap: space[3],
  },
  topBar: {
    minHeight: TOP_BAR_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    gap: space[2],
    paddingHorizontal: 6,
    borderRadius: radius.full,
    backgroundColor: color.surface.raised,
    ...shadow(color),
  },
  avatarButton: {
    borderRadius: radius.full,
  },
  wordmark: {
    flex: 1,
    textAlign: "center",
    fontFamily: font.brand,
    fontSize: fontSize.h4,
    color: color.text.primary,
  },
  locateButton: {
    position: "absolute",
    width: 48,
    height: 48,
    borderRadius: radius.full,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: color.surface.raised,
    ...shadow(color),
  },
  infoRows: {
    gap: space[2],
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: space[2],
  },
  infoText: {
    flex: 1,
    fontFamily: font.regular,
    fontSize: 13,
    color: color.text.secondary,
  },
  filterActions: {
    flexDirection: "row",
    gap: space[3],
    paddingTop: space[2],
  },
  filterAction: {
    flex: 1,
  },
});
