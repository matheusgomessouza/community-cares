import { useContext, useState } from "react";
import { router } from "expo-router";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import AtSign from "lucide-react-native/icons/at-sign";
import CircleHelp from "lucide-react-native/icons/circle-question-mark";
import EyeOff from "lucide-react-native/icons/eye-off";
import MapPin from "lucide-react-native/icons/map-pin";
import Medal from "lucide-react-native/icons/medal";
import Trophy from "lucide-react-native/icons/trophy";

import AuthenticationContext from "@contexts/authentication";
import { clearSession, getRefreshToken, SessionExpiredError } from "@services/session";
import * as Services from "@services/index";
import { Avatar } from "@components/ui/Avatar";
import { Button } from "@components/ui/Button";
import { LeaveRankingDialog } from "@components/LeaveRankingDialog";
import { PreferencesSection } from "@components/PreferencesSection";
import { Dialog } from "@components/ui/Dialog";
import { IconButton, iconSize } from "@components/ui/IconButton";
import { ScreenHeader } from "@components/ui/ScreenHeader";
import { SectionTitle } from "@components/ui/SectionTitle";
import { Skeleton, SkeletonBox } from "@components/ui/Skeleton";
import { useAchievements } from "@hooks/useAchievements";
import { monthName, useRanking } from "@hooks/useRanking";
import { useI18n } from "@i18n/index";
import { errorName } from "@services/error-name";
import { appEvents } from "@services/events";
import { openLegalDocument } from "@services/legal";
import { showSignIn } from "@services/navigation";
import { font, fontSize, radius, space, type ColorPalette } from "@theme/tokens";
import { useTheme, useThemedStyles } from "@theme/useTheme";

// The app asks the server to revoke the token before it deletes the session.
// If the app closes during the wait, the person is still signed in and can sign
// out again. The session on the device goes whatever the server answers, so a
// sign-out also works without internet.
async function endSession(): Promise<boolean> {
  try {
    const refreshToken = await getRefreshToken();
    if (refreshToken) await Services.CommunityCaresService.postLogout(refreshToken);
  } catch (error) {
    console.error("Unable to read the refresh token", errorName(error));
  }
  return clearSession();
}

export default function ProfileScreen() {
  const { color } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { setIsUserAuthenticated, profileData } = useContext(AuthenticationContext);
  const { t, locale, formatDate } = useI18n();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { state: achievements, reload: reloadAchievements } = useAchievements();
  const { state: ranking, reload: reloadRanking } = useRanking();
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  // A pending event belongs to this account; the next account on the device
  // must not send it.
  function leave() {
    appEvents.clear();
    setIsUserAuthenticated(false);
    showSignIn();
  }

  async function signOut() {
    setSigningOut(true);
    if (await endSession()) {
      leave();
      return;
    }
    setSigningOut(false);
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
    <SafeAreaView style={styles.container} edges={["top", "left", "right", "bottom"]}>
      <ScreenHeader
        title={t("profile.title")}
        onBack={() => router.dismissTo("/map")}
        trailing={
          <IconButton accessibilityLabel={t("profile.help")} onPress={() => router.navigate("assistant")}>
            <CircleHelp size={iconSize} color={color.text.primary} />
          </IconButton>
        }
      />

      <ScrollView testID="profile-scroll" contentContainerStyle={styles.content}>
        <View style={styles.profileBlock}>
          <Avatar
            size={72}
            name={profileData?.name}
            login={profileData?.login}
            imageUrl={profileData?.avatar_url}
          />
          <View style={styles.profileText}>
            {!!profileData?.name && <Text style={styles.profileName}>{profileData.name}</Text>}
            {!!profileData?.bio && (
              <Text style={styles.profileBio} numberOfLines={1}>
                {profileData.bio}
              </Text>
            )}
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
            {achievements.status === "ready" && (
              <Text style={styles.sectionMeta}>
                {t("profile.achievementsCount", {
                  done: achievements.view.unlocked.length,
                  total: achievements.view.total,
                })}
              </Text>
            )}
          </View>

          {achievements.status === "loading" && (
            <Skeleton
              testID="profile-achievements-skeleton"
              label={t("achievements.loading")}
              style={styles.section}
            >
              <View style={styles.skeletonCards}>
                {[0, 1, 2].map((index) => (
                  <View key={index} style={styles.achievementCard}>
                    <SkeletonBox width={56} height={56} radius={radius.full} />
                    <SkeletonBox width={72} height={12} />
                    <SkeletonBox width={56} height={10} />
                  </View>
                ))}
              </View>
              <View style={styles.skeletonLinkRow}>
                <SkeletonBox width={56} height={12} />
              </View>
            </Skeleton>
          )}

          {achievements.status === "error" && (
            <View style={styles.achievementsNote}>
              <Text style={styles.secondarySmall}>{t("achievements.loadFailedTitle")}</Text>
              <Pressable
                onPress={reloadAchievements}
                accessibilityRole="button"
                style={styles.linkTarget}
              >
                <Text style={styles.link}>{t("common.retry")}</Text>
              </Pressable>
            </View>
          )}

          {achievements.status === "expired" && (
            <Text style={styles.secondarySmall}>{t("achievements.sessionEndedBody")}</Text>
          )}

          {achievements.status === "ready" && achievements.view.unlocked.length === 0 && (
            <Text style={styles.secondarySmall}>{t("achievements.empty")}</Text>
          )}

          {achievements.status === "ready" && achievements.view.unlocked.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.achievements}
            >
              {achievements.view.unlocked.map((item) => {
                const { Icon } = item.look;
                return (
                  <View
                    key={item.id}
                    testID={`profile-achievement-${item.id}`}
                    style={styles.achievementCard}
                    accessible
                  >
                    <View style={styles.achievementIcon}>
                      <Icon size={28} color={color.action.default} />
                    </View>
                    <Text style={styles.achievementTitle} numberOfLines={2}>
                      {t(item.look.name)}
                    </Text>
                    {!!item.unlockedOn && (
                      <Text style={styles.secondarySmall}>{formatDate(item.unlockedOn)}</Text>
                    )}
                    {!item.public && (
                      <View style={styles.privateRow}>
                        <EyeOff size={12} color={color.text.secondary} />
                        <Text style={styles.privateLabel}>{t("achievements.private")}</Text>
                      </View>
                    )}
                  </View>
                );
              })}
            </ScrollView>
          )}

          {achievements.status === "ready" && (
            <Pressable
              onPress={() => router.navigate("achievements")}
              accessibilityRole="button"
              style={[styles.linkTarget, styles.seeAll]}
            >
              <Text style={styles.link}>{t("profile.seeAll")}</Text>
            </Pressable>
          )}
        </View>

        <View testID="profile-ranking" style={styles.section}>
          <SectionTitle Icon={Medal} title={t("profile.ranking")} />

          {ranking.status === "loading" && (
            <Skeleton
              testID="profile-ranking-skeleton"
              label={t("ranking.loading")}
              style={styles.section}
            >
              <View style={styles.skeletonLine}>
                <SkeletonBox width="80%" height={12} />
              </View>
              <View style={styles.skeletonLinkRow}>
                <SkeletonBox width={88} height={12} />
              </View>
            </Skeleton>
          )}

          {ranking.status === "error" && (
            <View style={styles.achievementsNote}>
              <Text style={styles.secondarySmall}>{t("profile.rankingLoadFailed")}</Text>
              <Pressable onPress={reloadRanking} accessibilityRole="button" style={styles.linkTarget}>
                <Text style={styles.link}>{t("common.retry")}</Text>
              </Pressable>
            </View>
          )}

          {ranking.status === "expired" && (
            <Text style={styles.secondarySmall}>{t("ranking.sessionEndedBody")}</Text>
          )}

          {ranking.status === "ready" && (
            <>
              <Text style={styles.rankingStatus}>
                {ranking.ranking.profile.optIn && ranking.ranking.profile.nickname
                  ? t("profile.rankingOn", {
                      nickname: ranking.ranking.profile.nickname,
                      points: ranking.ranking.months[0]?.me?.points ?? 0,
                      month: monthName(t, ranking.ranking.months[0]?.month ?? ""),
                    })
                  : t("profile.rankingOff")}
              </Text>
              <View style={styles.rankingActions}>
                {ranking.ranking.profile.optIn && (
                  <View style={styles.leaveRanking}>
                    <Button
                      variant="ghost"
                      label={t("ranking.leave")}
                      onPress={() => setConfirmLeave(true)}
                    />
                  </View>
                )}
                <Pressable
                  onPress={() => router.navigate("ranking")}
                  accessibilityRole="button"
                  style={[styles.linkTarget, styles.seeRanking]}
                >
                  <Text style={styles.link}>{t("profile.seeRanking")}</Text>
                </Pressable>
              </View>
            </>
          )}
        </View>

        <PreferencesSection />

        <View testID="legal-links" style={styles.legalLinks}>
          <Pressable
            onPress={() => openLegalDocument(locale, "privacy", color.action.default)}
            accessibilityRole="link"
            style={styles.linkTarget}
          >
            <Text style={styles.link}>{t("legal.privacy")}</Text>
          </Pressable>
          <Pressable
            onPress={() => openLegalDocument(locale, "terms", color.action.default)}
            accessibilityRole="link"
            style={styles.linkTarget}
          >
            <Text style={styles.link}>{t("legal.terms")}</Text>
          </Pressable>
        </View>

        <View testID="account-actions" style={styles.accountActions}>
          <Button
            variant="secondary"
            label={signingOut ? t("profile.signingOut") : t("profile.signOut")}
            loading={signingOut}
            onPress={signOut}
          />
          <Button
            variant="ghost"
            label={t("profile.deleteAccount")}
            disabled={signingOut}
            onPress={() => setConfirmDelete(true)}
          />
        </View>
      </ScrollView>

      <LeaveRankingDialog
        visible={confirmLeave}
        onClose={() => setConfirmLeave(false)}
        onLeft={reloadRanking}
        onExpired={reloadRanking}
      />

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

const makeStyles = (color: ColorPalette) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: color.surface.canvas,
  },
  // flexGrow lets the content fill the screen, so the account actions can
  // sit at the bottom; a long profile still scrolls past them.
  content: {
    flexGrow: 1,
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
    marginTop: "auto",
    gap: space[2],
  },
  // The skeletons keep the height of the loaded section, so the content
  // below does not jump when the data arrives.
  skeletonCards: {
    flexDirection: "row",
    gap: space[3],
    overflow: "hidden",
  },
  skeletonLine: {
    height: 21,
    justifyContent: "center",
  },
  skeletonLinkRow: {
    minHeight: 44,
    alignItems: "flex-end",
    justifyContent: "center",
  },
  achievementsNote: {
    gap: space[1],
  },
  privateRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[1],
  },
  privateLabel: {
    fontFamily: font.regular,
    fontSize: fontSize.caption,
    color: color.text.secondary,
    textAlign: "center",
    flexShrink: 1,
  },
  // The link text is small; the pressable keeps the 44 px touch target.
  linkTarget: {
    alignSelf: "flex-start",
    minHeight: 44,
    justifyContent: "center",
  },
  seeAll: {
    alignSelf: "flex-end",
  },
  rankingStatus: {
    fontFamily: font.regular,
    fontSize: fontSize.small,
    lineHeight: 21,
    color: color.text.secondary,
  },
  rankingActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[2],
  },
  // The ghost button has 14 px of inner padding; the negative margin lines
  // its label up with the text above.
  leaveRanking: {
    marginLeft: -14,
  },
  seeRanking: {
    marginLeft: "auto",
  },
  legalLinks: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: space[4],
  },
  link: {
    fontFamily: font.bold,
    fontSize: fontSize.small,
    color: color.action.default,
    textDecorationLine: "underline",
  },
});
