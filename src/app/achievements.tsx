import { router } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import CircleAlert from "lucide-react-native/icons/circle-exclamation-point";
import LogIn from "lucide-react-native/icons/log-in";
import Trophy from "lucide-react-native/icons/trophy";

import { AchievementRow } from "@components/AchievementRow";
import { InlineAlert } from "@components/ui/InlineAlert";
import { ScreenHeader } from "@components/ui/ScreenHeader";
import { Skeleton, SkeletonBox } from "@components/ui/Skeleton";
import { useAchievements } from "@hooks/useAchievements";
import { useSignInAgain } from "@hooks/useSignInAgain";
import { useI18n } from "@i18n/index";
import { font, fontSize, radius, space, type ColorPalette } from "@theme/tokens";
import { useTheme, useThemedStyles } from "@theme/useTheme";

export default function AchievementsScreen() {
  const { color } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { t } = useI18n();
  const { state, reload } = useAchievements();
  const signInAgain = useSignInAgain();

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <ScreenHeader title={t("achievements.title")} onBack={() => router.back()} />

      <ScrollView contentContainerStyle={styles.content}>
        {state.status === "loading" && <AchievementsSkeleton label={t("achievements.loading")} />}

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

function AchievementsSkeleton({ label }: { label: string }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <Skeleton testID="achievements-skeleton" label={label} style={styles.skeleton}>
      <View style={styles.summary}>
        <SkeletonBox width={56} height={56} radius={radius.full} />
        <View style={styles.summaryText}>
          <SkeletonBox width={140} height={16} />
          <SkeletonBox width={96} height={10} />
          <SkeletonBox width={180} height={10} />
        </View>
      </View>
      <View style={styles.section}>
        <SkeletonBox width={96} height={12} />
        {[0, 1, 2].map((index) => (
          <View key={index} style={styles.skeletonRow}>
            <SkeletonBox width={48} height={48} radius={radius.full} />
            <View style={styles.skeletonRowText}>
              <SkeletonBox width="50%" height={12} />
              <SkeletonBox width="85%" height={12} />
              <SkeletonBox width="40%" height={10} />
            </View>
          </View>
        ))}
      </View>
    </Skeleton>
  );
}

const makeStyles = (color: ColorPalette) => StyleSheet.create({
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
  skeleton: {
    gap: space[6],
  },
  skeletonRow: {
    flexDirection: "row",
    gap: space[3],
    padding: space[4],
    backgroundColor: color.surface.raised,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border.default,
  },
  skeletonRowText: {
    flex: 1,
    gap: space[2],
  },
  sectionTitle: {
    fontFamily: font.bold,
    fontSize: fontSize.body,
    color: color.text.primary,
  },
});
