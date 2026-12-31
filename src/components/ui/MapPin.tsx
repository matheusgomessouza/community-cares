import { StyleSheet, View } from "react-native";

import { LOCATION_TYPE_ICON, type LocationType } from "@constants/locationTypes";
import { color, radius } from "@theme/tokens";

// The pin keeps the light palette in both themes. The native markers on the map
// are fixed images, and the sign-in drawing must show the same pin.
export function MapPin({ type, selected = false }: { type: LocationType; selected?: boolean }) {
  const Icon = LOCATION_TYPE_ICON[type];
  const size = selected ? 52 : 40;

  return (
    <View testID="map-pin" style={styles.pin} accessible={false}>
      <View
        style={[
          styles.dot,
          {
            width: size,
            height: size,
            backgroundColor: selected ? color.action.pressed : color.action.default,
          },
        ]}
      >
        <Icon size={selected ? 24 : 18} color={color.text.onAction} />
      </View>
      <View style={styles.shadow} />
    </View>
  );
}

const styles = StyleSheet.create({
  pin: {
    alignItems: "center",
    gap: 2,
  },
  dot: {
    borderRadius: radius.full,
    borderWidth: 3,
    borderColor: color.text.onAction,
    justifyContent: "center",
    alignItems: "center",
  },
  shadow: {
    width: 18,
    height: 6,
    borderRadius: radius.full,
    backgroundColor: color.overlay.pinShadow,
  },
});
