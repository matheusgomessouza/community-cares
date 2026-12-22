import { Stack } from "expo-router";
import { StatusBar } from 'expo-status-bar';
import { useFonts, Shrikhand_400Regular } from "@expo-google-fonts/shrikhand";
import {
  Montserrat_400Regular,
  Montserrat_500Medium,
  Montserrat_600SemiBold,
  Montserrat_700Bold,
} from "@expo-google-fonts/montserrat";
import { UsabilityProvider } from "@contexts/usability";
import { AuthenticationProvider } from "@contexts/authentication";
import { AchievementToastHost } from "@components/AchievementToastHost";

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    Shrikhand_400Regular,
    Montserrat_400Regular,
    Montserrat_500Medium,
    Montserrat_600SemiBold,
    Montserrat_700Bold,
  });

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
      <AuthenticationProvider>
        <UsabilityProvider>
          <StatusBar />
          <Stack
            screenOptions={{
              headerShown: false,
            }}
          >
            <Stack.Screen name="signin" />
            <Stack.Screen name="map" />
            <Stack.Screen name="profile" />
            <Stack.Screen name="achievements" />
            <Stack.Screen name="ranking" />
            <Stack.Screen name="assistant" />
          </Stack>
          <AchievementToastHost />
        </UsabilityProvider>
      </AuthenticationProvider>
  );
}
