import { useContext, useState } from "react";
import { router } from "expo-router";
import { Alert, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  AtSign,
  BriefcaseMedical,
  CircleHelp,
  Footprints,
  HousePlus,
  MapPin,
  Signpost,
  Trophy,
  Utensils,
  type LucideIcon,
} from "lucide-react-native";

import AuthenticationContext from "@contexts/authentication";
import { clearSession, getRefreshToken, SessionExpiredError } from "@services/session";
import * as Services from "@services/index";
import { Avatar } from "@components/ui/Avatar";
import { Button } from "@components/ui/Button";
import { Dialog } from "@components/ui/Dialog";
import { IconButton, iconColor, iconSize } from "@components/ui/IconButton";
import { ScreenHeader } from "@components/ui/ScreenHeader";
import { useI18n, type MessageKey } from "@i18n/index";
import { color, font, fontSize, radius, space } from "@theme/tokens";

// The achievements are fixed sample data until the achievements endpoint
// exists (ADR-002, PR 4 of the plan).
const ACHIEVEMENTS: Array<{ key: MessageKey; date: string; Icon: LucideIcon }> = [
  { key: "achievement.streetAngel", date: "2026-04-24", Icon: Footprints },
  { key: "achievement.guide", date: "2026-05-21", Icon: Signpost },
  { key: "achievement.firstAid", date: "2026-05-24", Icon: BriefcaseMedical },
  { key: "achievement.shelterBuilder", date: "2026-08-21", Icon: HousePlus },
  { key: "achievement.mealDonor", date: "2026-09-02", Icon: Utensils },
];
const ACHIEVEMENTS_TOTAL = 15;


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
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  function leave() {
    setIsUserAuthenticated(false);
    router.replace("signin");
  }

  async function signOut() {
    const refreshToken = await getRefreshToken();
    if (refreshToken) Services.CommunityCaresService.postLogout(refreshToken);
    if (await clearSession()) {
      leave();
      return;
    }
    Alert.alert(t("profile.signOutFailedTitle"), t("profile.signOutFailedBody"));
  }

  async function deleteAccount() {
    setDeleting(true);
    try {
      await Services.CommunityCaresService.deleteAccount();
    } catch (error) {
      setDeleting(false);
      setConfirmDelete(false);
      if (error instanceof SessionExpiredError) {
        // The account still exists, and only a new sign-in can delete it.
        await clearSession();
        Alert.alert(t("profile.sessionEndedTitle"), t("profile.sessionEndedBody"), [
          { text: t("common.close"), onPress: leave },
        ]);
        return;
      }
      Alert.alert(t("profile.deleteFailedTitle"), t("profile.deleteFailedBody"));
      return;
    }
    setDeleting(false);
    setConfirmDelete(false);
    await clearAfterDeletion();
  }

  // The server account is gone. A token left here fails its next refresh,
  // but the launch screen would open the map as if the user were signed in.
  async function clearAfterDeletion() {
    if (await clearSession()) {
      leave();
      return;
    }
    Alert.alert(t("profile.deleteClearFailedTitle"), t("profile.deleteClearFailedBody"), [
      { text: t("common.close"), style: "cancel", onPress: leave },
      { text: t("common.retry"), onPress: clearAfterDeletion },
    ]);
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

        <View style={styles.accountActions}>
          <Button variant="secondary" label={t("profile.signOut")} onPress={signOut} />
          <Button
            variant="ghost"
            label={t("profile.deleteAccount")}
            onPress={() => setConfirmDelete(true)}
          />
        </View>
      </ScrollView>

      <Dialog
        testID="delete-account"
        visible={confirmDelete}
        title={t("profile.deleteTitle")}
        body={t("profile.deleteBody")}
        onRequestClose={() => !deleting && setConfirmDelete(false)}
        actions={
          <>
            <Button
              variant="danger"
              label={deleting ? t("profile.deleting") : t("profile.deleteConfirm")}
              loading={deleting}
              onPress={deleteAccount}
            />
            <Button
              variant="ghost"
              label={t("common.cancel")}
              disabled={deleting}
              onPress={() => setConfirmDelete(false)}
            />
          </>
        }
      />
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
  accountActions: {
    gap: space[2],
  },
});
