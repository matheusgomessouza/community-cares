import { useContext } from "react";
import { router } from "expo-router";
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CircleAlert, LogIn, Trophy } from "lucide-react-native";

import AuthenticationContext from "@contexts/authentication";
import { AchievementRow } from "@components/AchievementRow";
import { InlineAlert } from "@components/ui/InlineAlert";
import { ScreenHeader } from "@components/ui/ScreenHeader";
import { useAchievements } from "@hooks/useAchievements";
import { useI18n } from "@i18n/index";
import { appEvents } from "@services/events";
import { showSignIn } from "@services/navigation";
import { clearSession } from "@services/session";
import { color, font, fontSize, radius, space } from "@theme/tokens";

export default function AchievementsScreen() {
  const { setIsUserAuthenticated } = useContext(AuthenticationContext);
  const { t } = useI18n();
  const { state, reload } = useAchievements();

  // The launch screen opens the map while a refresh token is on the device,
  // so the app leaves only after the tokens are gone.
  async function signInAgain() {
    appEvents.clear();
    if (!(await clearSession())) {
      Alert.alert(t("achievements.clearFailedTitle"), t("achievements.clearFailedBody"), [
        { text: t("common.close"), style: "cancel" },
        { text: t("common.retry"), onPress: signInAgain },
      ]);
      return;
    }
    setIsUserAuthenticated(false);
    showSignIn();
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <ScreenHeader title={t("achievements.title")} onBack={() => router.back()} />

      <ScrollView contentContainerStyle={styles.content}>
        {state.status === "loading" && (
          <ActivityIndicator
            accessibilityLabel={t("achievements.loading")}
            color={color.action.default}
            style={styles.loading}
          />
        )}

        {state.status === "error" && (
          <InlineAlert
            tone="danger"
            Icon={CircleAlert}
            title={t("achievements.loadFailedTitle")}
            body={t("achievements.loadFailedBody")}
            action={{ label: t("common.retry"), onPress: reload }}
          />
        )}

        {state.status === "expired" && (
          <InlineAlert
            tone="warning"
            Icon={LogIn}
            title={t("profile.sessionEndedTitle")}
            body={t("achievements.sessionEndedBody")}
            action={{ label: t("achievements.signIn"), onPress: signInAgain }}
          />
        )}

        {state.status === "ready" && (
          <>
            <View style={styles.summary} accessible>
              <View style={styles.summaryIcon}>
                <Trophy size={28} color={color.action.default} />
              </View>
              <View style={styles.summaryText}>
                <Text style={styles.summaryPoints}>
                  {t("achievements.points", {
                    points: state.view.points,
                    max: state.view.maxPoints,
                  })}
                </Text>
                <Text style={styles.summaryMeta}>
                  {t("achievements.unlockedCount", {
                    done: state.view.unlocked.length,
                    total: state.view.total,
                  })}
                </Text>
                <Text style={styles.summaryMeta}>{t("achievements.privateNote")}</Text>
              </View>
            </View>

            {state.view.unlocked.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle} accessibilityRole="header">
                  {t("achievements.unlockedSection")}
                </Text>
                {state.view.unlocked.map((item) => (
                  <AchievementRow key={item.id} item={item} />
                ))}
              </View>
            )}

            {state.view.locked.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle} accessibilityRole="header">
                  {t("achievements.lockedSection")}
                </Text>
                {state.view.locked.map((item) => (
                  <AchievementRow key={item.id} item={item} />
                ))}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: color.surface.canvas,
  },
  content: {
    gap: space[6],
    paddingTop: space[2],
    paddingHorizontal: space[6],
    paddingBottom: space[8],
  },
  loading: {
    marginTop: space[8],
  },
  summary: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[4],
    padding: space[4],
    backgroundColor: color.surface.raised,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border.default,
  },
  summaryIcon: {
    width: 56,
    height: 56,
    borderRadius: radius.full,
    backgroundColor: color.surface.brandTint,
    justifyContent: "center",
    alignItems: "center",
  },
  summaryText: {
    flex: 1,
    gap: space[1],
  },
  summaryPoints: {
    fontFamily: font.bold,
    fontSize: fontSize.h3,
    color: color.text.primary,
  },
  summaryMeta: {
    fontFamily: font.regular,
    fontSize: fontSize.caption,
    color: color.text.secondary,
  },
  section: {
    gap: space[3],
  },
  sectionTitle: {
    fontFamily: font.bold,
    fontSize: fontSize.body,
    color: color.text.primary,
  },
});
