import { useCallback, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from 'expo-status-bar';
import { useFonts, Shrikhand_400Regular } from "@expo-google-fonts/shrikhand";
// The index of the Montserrat package requires all 18 font files, and Metro
// bundles every file that a module requires. The app uses 4 weights.
import Montserrat_400Regular from "@expo-google-fonts/montserrat/Montserrat_400Regular.ttf";
import Montserrat_500Medium from "@expo-google-fonts/montserrat/Montserrat_500Medium.ttf";
import Montserrat_600SemiBold from "@expo-google-fonts/montserrat/Montserrat_600SemiBold.ttf";
import Montserrat_700Bold from "@expo-google-fonts/montserrat/Montserrat_700Bold.ttf";
import { PreferencesProvider } from "@contexts/preferences";
import { UsabilityProvider } from "@contexts/usability";
import { AuthenticationProvider } from "@contexts/authentication";
import LaunchContext from "@contexts/launch";
import { AchievementToastHost } from "@components/AchievementToastHost";
import { LaunchSplash } from "@components/LaunchSplash";
import { useTheme } from "@theme/useTheme";

// The native splash stays until the fonts load, so the launch screen never
// draws its wordmark in a fallback font.
SplashScreen.preventAutoHideAsync();
// The native splash leaves at once: LaunchSplash draws the same tile at the
// same place and fades its texts in. The default 400 ms native fade covered
// most of the 600 ms minimum, so the texts only flashed.
SplashScreen.setOptions({ duration: 0, fade: false });

// The theme hook must run under PreferencesProvider, so the bar and the stack
// live in a child of App and not in App itself.
function ThemedStack() {
  const { color, scheme } = useTheme();
  return (
    <>
      {/* The icons follow the app theme, not the phone: a dark phone with the
          light theme chosen still needs dark icons. */}
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      {/* The stack paints the canvas under each screen, so a push never shows
          the white default card in the dark theme. */}
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: color.surface.canvas },
        }}
      >
        <Stack.Screen name="signin" />
        <Stack.Screen name="map" />
        <Stack.Screen name="profile" />
        <Stack.Screen name="achievements" />
        <Stack.Screen name="ranking" />
        <Stack.Screen name="assistant" />
      </Stack>
    </>
  );
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    Shrikhand_400Regular,
    Montserrat_400Regular,
    Montserrat_500Medium,
    Montserrat_600SemiBold,
    Montserrat_700Bold,
  });
  const [launchReady, setLaunchReady] = useState(false);
  const [launchShown, setLaunchShown] = useState(true);
  const launch = useMemo(() => ({ markReady: () => setLaunchReady(true) }), []);
  const hideLaunch = useCallback(() => setLaunchShown(false), []);
  // Hiding on layout and not on mount keeps the native splash up until the
  // launch screen has drawn, so no blank frame shows between the two.
  const hideNativeSplash = useCallback(() => SplashScreen.hide(), []);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <PreferencesProvider>
      <LaunchContext.Provider value={launch}>
        <AuthenticationProvider>
          <UsabilityProvider>
            {/* Only the launch screen is open to screen readers while it shows:
                the first route draws under it, and TalkBack would focus it first. */}
            <View
              style={styles.app}
              importantForAccessibility={launchShown ? "no-hide-descendants" : "auto"}
              accessibilityElementsHidden={launchShown}
            >
              <ThemedStack />
              <AchievementToastHost />
            </View>
            {launchShown && (
              <LaunchSplash ready={launchReady} onHidden={hideLaunch} onLayout={hideNativeSplash} />
            )}
          </UsabilityProvider>
        </AuthenticationProvider>
      </LaunchContext.Provider>
    </PreferencesProvider>
  );
}

const styles = StyleSheet.create({
  app: {
    flex: 1,
  },
});
