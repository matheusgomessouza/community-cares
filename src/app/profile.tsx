import { useContext } from "react";
import { router } from "expo-router";
import { Alert, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  AtSign,
  BriefcaseMedical,
  CircleHelp,
  Clock3,
  Footprints,
  HousePlus,
  Image as ImageIcon,
  MapPin,
  Signpost,
  Trophy,
  Users,
  Utensils,
  type LucideIcon,
} from "lucide-react-native";

import AuthenticationContext from "@contexts/authentication";
import { deleteGithubToken } from "@services/github-auth";
import { Avatar } from "@components/ui/Avatar";
import { Button } from "@components/ui/Button";
import { IconButton, iconColor, iconSize } from "@components/ui/IconButton";
import { ScreenHeader } from "@components/ui/ScreenHeader";
import { useI18n, type MessageKey } from "@i18n/index";
import { color, font, fontSize, radius, space } from "@theme/tokens";

// Achievements, activity and impact are fixed sample data; the API has no
// endpoint for them yet.
const ACHIEVEMENTS: Array<{ key: MessageKey; date: string; Icon: LucideIcon }> = [
  { key: "achievement.streetAngel", date: "2026-04-24", Icon: Footprints },
  { key: "achievement.guide", date: "2026-05-21", Icon: Signpost },
  { key: "achievement.firstAid", date: "2026-05-24", Icon: BriefcaseMedical },
  { key: "achievement.shelterBuilder", date: "2026-08-21", Icon: HousePlus },
  { key: "achievement.mealDonor", date: "2026-09-02", Icon: Utensils },
];
const ACHIEVEMENTS_TOTAL = 15;

const RECENT_ACTIVITY: Array<{ id: string; date: string }> = [
  { id: "clothes", date: "2026-11-12" },
  { id: "meals", date: "2026-11-08" },
];

const IMPACT: Array<{ key: MessageKey; value: number }> = [
  { key: "profile.peopleHelped", value: 85 },
  { key: "profile.hoursVolunteered", value: 120 },
  { key: "profile.projectsSupported", value: 5 },
];

function SectionTitle({ Icon, title }: { Icon: LucideIcon; title: string }) {
  return (
    <View style={styles.sectionTitleRow}>
      <Icon size={20} color={color.action.default} />
      <Text style={styles.sectionTitle} accessibilityRole="header">
        {title}
      </Text>
    </View>
  );
}

export default function ProfileScreen() {
  const { setIsUserAuthenticated, profileData } = useContext(AuthenticationContext);
  const { t, formatDate } = useI18n();

  async function signOut() {
    if (await deleteGithubToken()) {
      setIsUserAuthenticated(false);
      router.replace("signin");
      return;
    }
    Alert.alert(t("profile.signOutFailedTitle"), t("profile.signOutFailedBody"));
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <ScreenHeader
        title={t("profile.title")}
        onBack={() => router.navigate("map")}
        trailing={
          <IconButton accessibilityLabel={t("profile.help")} onPress={() => router.navigate("assistant")}>
            <CircleHelp size={iconSize} color={iconColor} />
          </IconButton>
        }
      />

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.profileBlock}>
          <Avatar
            size={72}
            name={profileData?.name}
            login={profileData?.login}
            imageUrl={profileData?.avatar_url}
          />
          <View style={styles.profileText}>
            {!!profileData?.name && <Text style={styles.profileName}>{profileData.name}</Text>}
            {!!profileData?.bio && <Text style={styles.profileBio}>{profileData.bio}</Text>}
            {!!profileData?.login && (
              <View style={styles.meta}>
                <AtSign size={14} color={color.action.default} />
                <Text style={styles.metaText}>{profileData.login}</Text>
              </View>
            )}
            {!!profileData?.location && (
              <View style={styles.meta}>
                <MapPin size={14} color={color.action.default} />
                <Text style={styles.metaText}>{profileData.location}</Text>
              </View>
            )}
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <SectionTitle Icon={Trophy} title={t("profile.achievements")} />
            <Text style={styles.sectionMeta}>
              {t("profile.achievementsCount", {
                done: ACHIEVEMENTS.length,
                total: ACHIEVEMENTS_TOTAL,
              })}
            </Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.achievements}
          >
            {ACHIEVEMENTS.map(({ key, date, Icon }) => (
              <View key={key} style={styles.achievementCard} accessible>
                <View style={styles.achievementIcon}>
                  <Icon size={28} color={color.action.default} />
                </View>
                <Text style={styles.achievementTitle} numberOfLines={2}>
                  {t(key)}
                </Text>
                <Text style={styles.secondarySmall}>{formatDate(date)}</Text>
              </View>
            ))}
          </ScrollView>
        </View>

        <View style={styles.section}>
          <SectionTitle Icon={Clock3} title={t("profile.recentActivity")} />
          {RECENT_ACTIVITY.map(({ id, date }) => (
            <View key={id} style={styles.activityCard} accessible>
              <View style={styles.activityText}>
                <Text style={styles.activityTitle}>
                  {t(`activity.${id}.title` as MessageKey)}
                </Text>
                <Text style={styles.secondarySmall}>{formatDate(date)}</Text>
                <Text style={styles.activityDescription}>
                  {t(`activity.${id}.description` as MessageKey)}
                </Text>
              </View>
              <View
                style={styles.activityPhoto}
                accessibilityLabel={t("profile.photoPlaceholder")}
              >
                <ImageIcon size={20} color={color.text.secondary} />
              </View>
            </View>
          ))}
        </View>

        <View style={styles.section}>
          <SectionTitle Icon={Users} title={t("profile.myImpact")} />
          <View style={styles.impactCard}>
            {IMPACT.map(({ key, value }, index) => (
              <View key={key} style={styles.impactCell}>
                {index > 0 && <View style={styles.impactDivider} />}
                <View style={styles.impactItem} accessible>
                  <Text style={styles.impactValue}>{value}</Text>
                  <Text style={styles.impactLabel}>{t(key)}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        <Button variant="secondary" label={t("profile.signOut")} onPress={signOut} />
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
    gap: 28,
    paddingTop: space[2],
    paddingHorizontal: space[5],
    paddingBottom: 28,
  },
  profileBlock: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[4],
  },
  profileText: {
    flex: 1,
    gap: space[1],
  },
  profileName: {
    fontFamily: font.bold,
    fontSize: fontSize.h3,
    color: color.text.primary,
  },
  profileBio: {
    fontFamily: font.regular,
    fontSize: fontSize.small,
    color: color.text.secondary,
  },
  meta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  metaText: {
    fontFamily: font.regular,
    fontSize: fontSize.caption,
    color: color.text.secondary,
  },
  section: {
    gap: space[3],
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space[2],
  },
  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[2],
  },
  sectionTitle: {
    fontFamily: font.bold,
    fontSize: fontSize.body,
    color: color.text.primary,
  },
  sectionMeta: {
    fontFamily: font.regular,
    fontSize: fontSize.caption,
    color: color.text.secondary,
  },
  achievements: {
    gap: space[3],
  },
  achievementCard: {
    width: 128,
    alignItems: "center",
    gap: space[2],
    padding: space[4],
    backgroundColor: color.surface.raised,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border.default,
  },
  achievementIcon: {
    width: 56,
    height: 56,
    borderRadius: radius.full,
    backgroundColor: color.surface.brandTint,
    justifyContent: "center",
    alignItems: "center",
  },
  achievementTitle: {
    fontFamily: font.bold,
    fontSize: 13,
    textAlign: "center",
    color: color.text.primary,
  },
  secondarySmall: {
    fontFamily: font.regular,
    fontSize: fontSize.caption,
    color: color.text.secondary,
  },
  activityCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[3],
    padding: space[3],
    backgroundColor: color.surface.raised,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border.default,
  },
  activityText: {
    flex: 1,
    gap: 2,
  },
  activityTitle: {
    fontFamily: font.bold,
    fontSize: fontSize.small,
    color: color.text.primary,
  },
  activityDescription: {
    fontFamily: font.regular,
    fontSize: 13,
    color: color.text.secondary,
  },
  activityPhoto: {
    width: 64,
    height: 64,
    borderRadius: radius.md,
    backgroundColor: color.surface.sunken,
    justifyContent: "center",
    alignItems: "center",
  },
  impactCard: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: space[4],
    paddingHorizontal: space[2],
    backgroundColor: color.surface.raised,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border.default,
  },
  impactCell: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
  },
  impactDivider: {
    width: 1,
    height: 40,
    backgroundColor: color.border.default,
  },
  impactItem: {
    flex: 1,
    alignItems: "center",
    gap: 2,
  },
  impactValue: {
    fontFamily: font.bold,
    fontSize: 24,
    color: color.text.primary,
  },
  impactLabel: {
    fontFamily: font.regular,
    fontSize: fontSize.caption,
    textAlign: "center",
    color: color.text.secondary,
  },
});
