import { useContext, useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import { router } from "expo-router";
import { useImage } from "expo-image";
import * as Location from "expo-location";
import { AppleMaps, GoogleMaps } from "expo-maps";
import { Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useReducedMotion } from "react-native-reanimated";
import { LocateFixed, MapPin as MapPinIcon, MapPinOff, Phone, SlidersHorizontal } from "lucide-react-native";

import UsabilityContext from "@contexts/usability";
import AuthenticationContext from "@contexts/authentication";
import * as interfaces from "@interfaces/index";
import * as Services from "@services/index";
import { Avatar } from "@components/ui/Avatar";
import { BottomSheet } from "@components/ui/BottomSheet";
import { Button } from "@components/ui/Button";
import { CheckboxRow } from "@components/ui/CheckboxRow";
import { IconButton, iconColor, iconSize } from "@components/ui/IconButton";
import { TypeBadge } from "@components/ui/TypeBadge";
import {
  LOCATION_TYPES,
  LOCATION_TYPE_ICON,
  isLocationType,
  locationTypeLabelKey,
  type LocationType,
} from "@constants/locationTypes";
import { useI18n } from "@i18n/index";
import { color, font, fontSize, motion, radius, shadow, space } from "@theme/tokens";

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
  const { showFilter, setShowFilter, selectedFilters, setSelectedFilters } =
    useContext(UsabilityContext);
  const { profileData, setProfileInfo } = useContext(AuthenticationContext);
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const { images, selectedImages } = usePinImages();

  const [permission, setPermission] = useState<PermissionState>("unknown");
  const [userLocation, setUserLocation] = useState<Location.LocationObject | null>(null);
  const [locations, setLocations] = useState<interfaces.LocationsProps[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draftFilters, setDraftFilters] = useState<string[]>(selectedFilters);
  const [sheetHeight, setSheetHeight] = useState(0);
  const googleMapRef = useRef<ComponentRef<typeof GoogleMaps.View>>(null);
  const appleMapRef = useRef<ComponentRef<typeof AppleMaps.View>>(null);
  const hasCenteredOnUser = useRef(false);
  const watcher = useRef<Location.LocationSubscription | null>(null);
  const mounted = useRef(true);
  const startRequest = useRef<Promise<boolean> | null>(null);

  function moveCamera(latitude: number, longitude: number, zoom = FOCUS_ZOOM) {
    const camera = { coordinates: { latitude, longitude }, zoom };
    if (Platform.OS === "android") {
      googleMapRef.current?.setCameraPosition({
        ...camera,
        duration: reduceMotion ? 0 : motion.slow,
      });
    } else {
      appleMapRef.current?.setCameraPosition(camera);
    }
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
      console.error("Unable to start location updates", error);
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
      console.error("Unable to retrieve Locations /getAllLocations", error);
    }
  }

  async function getGitHubUserData() {
    try {
      const res = await Services.GitHubService.getUserData();
      if (res) {
        setProfileInfo({
          name: res.name,
          avatar_url: res.avatar_url,
          bio: res.bio,
          login: res.login,
          location: res.location,
        });
      }
    } catch (err) {
      console.error("Failed to retrieve profile data", err);
    }
  }

  useEffect(() => {
    getAllLocations();
    getGitHubUserData();
    startWatchingLocation();
    return () => {
      mounted.current = false;
      watcher.current?.remove();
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
          properties={mapProperties}
          uiSettings={{ ...mapUiSettings, zoomControlsEnabled: false, mapToolbarEnabled: false }}
          onMarkerClick={onMarkerClick}
          onMapClick={() => setSelectedId(null)}
        />
      ) : (
        <AppleMaps.View
          ref={appleMapRef}
          style={StyleSheet.absoluteFill}
          cameraPosition={INITIAL_CAMERA}
          markers={appleMarkers}
          properties={mapProperties}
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
            <SlidersHorizontal size={iconSize} color={iconColor} />
          </IconButton>
        </View>

        {permission === "denied" && (
          <View style={styles.alert} accessibilityRole="alert">
            <MapPinOff size={18} color={color.status.warning.onSubtle} />
            <View style={styles.alertText}>
              <Text style={styles.alertTitle}>{t("map.noLocationTitle")}</Text>
              <Text style={styles.alertBody}>{t("map.noLocationBody")}</Text>
              <Pressable
                onPress={allowLocation}
                accessibilityRole="button"
                hitSlop={12}
              >
                <Text style={styles.alertLink}>{t("map.allowLocation")}</Text>
              </Pressable>
            </View>
          </View>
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

      {selected && isLocationType(selected.type) && (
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

const styles = StyleSheet.create({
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
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: space[2],
    paddingHorizontal: 6,
    borderRadius: radius.full,
    backgroundColor: color.surface.raised,
    ...shadow,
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
  alert: {
    flexDirection: "row",
    gap: 10,
    paddingVertical: space[3],
    paddingHorizontal: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.status.warning.default,
    backgroundColor: color.status.warning.subtle,
  },
  alertText: {
    flex: 1,
    gap: 2,
  },
  alertTitle: {
    fontFamily: font.bold,
    fontSize: fontSize.small,
    color: color.status.warning.onSubtle,
  },
  alertBody: {
    fontFamily: font.regular,
    fontSize: fontSize.caption,
    color: color.status.warning.onSubtle,
  },
  alertLink: {
    paddingTop: space[1],
    fontFamily: font.bold,
    fontSize: fontSize.caption,
    textDecorationLine: "underline",
    color: color.status.warning.onSubtle,
  },
  locateButton: {
    position: "absolute",
    width: 48,
    height: 48,
    borderRadius: radius.full,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: color.surface.raised,
    ...shadow,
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
