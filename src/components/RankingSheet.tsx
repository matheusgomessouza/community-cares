import { useEffect, useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, StyleSheet, Text, View } from "react-native";

import { BottomSheet } from "@components/ui/BottomSheet";
import { Button } from "@components/ui/Button";
import { TextField } from "@components/ui/TextField";
import { useI18n } from "@i18n/index";
import * as Services from "@services/index";
import { RankingRefusedError, type RankingProfile } from "@services/community-cares";
import { openLegalDocument } from "@services/legal";
import { SessionExpiredError } from "@services/session";
import { font, fontSize, radius, space, type ColorPalette } from "@theme/tokens";
import { useTheme, useThemedStyles } from "@theme/useTheme";

// "join" saves the nickname and then shows the consent; "change" only saves
// the nickname. Both steps share 1 modal: on iOS a 2nd modal that opens
// while the 1st one closes does not show.
export type RankingSheetStep =
  | { step: "nickname"; purpose: "join" | "change" }
  | { step: "consent" };

interface RankingSheetProps {
  step: RankingSheetStep | null;
  profile: RankingProfile;
  onStep: (step: RankingSheetStep | null) => void;
  onChanged: () => void;
  onExpired: () => void;
}

export function RankingSheet({ step, profile, onStep, onChanged, onExpired }: RankingSheetProps) {
  const { color } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { t, locale, formatDate } = useI18n();
  const [nickname, setNickname] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const stepName = step?.step ?? null;

  useEffect(() => {
    setNickname(profile.nickname ?? "");
    setError(null);
  }, [stepName, profile.nickname]);

  const changeOn = step?.step === "nickname" && step.purpose === "change" ? profile.nicknameChangeOn : null;

  function close() {
    if (!busy) onStep(null);
  }

  function expired() {
    onStep(null);
    onExpired();
  }

  async function saveNickname() {
    if (step?.step !== "nickname") return;
    const value = nickname.trim();
    if (!value) return;
    if (value === profile.nickname) {
      onStep(step.purpose === "join" ? { step: "consent" } : null);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await Services.CommunityCaresService.putNickname(value);
      onChanged();
      onStep(step.purpose === "join" ? { step: "consent" } : null);
    } catch (failure) {
      if (failure instanceof SessionExpiredError) return expired();
      if (failure instanceof RankingRefusedError) {
        if (failure.code === "nickname_invalid") return setError(t("nickname.invalid"));
        // The app does not tell a refused nickname from a taken one, so the
        // answer does not reveal which nicknames other people use.
        if (failure.code === "nickname_not_allowed" || failure.code === "nickname_taken") {
          return setError(t("nickname.taken"));
        }
        if (failure.code === "nickname_change_too_soon" && failure.date) {
          return setError(t("nickname.tooSoon", { date: formatDate(failure.date) }));
        }
      }
      Alert.alert(t("nickname.saveFailedTitle"), t("ranking.actionFailedBody"));
    } finally {
      setBusy(false);
    }
  }

  async function turnOn() {
    setBusy(true);
    try {
      await Services.CommunityCaresService.putRankingConsent(true);
      onChanged();
      onStep(null);
    } catch (failure) {
      if (failure instanceof SessionExpiredError) return expired();
      if (failure instanceof RankingRefusedError) {
        if (failure.code === "nickname_required") {
          return onStep({ step: "nickname", purpose: "join" });
        }
        if (failure.code === "ranking_account_too_new") {
          Alert.alert(
            t("ranking.joinFailedTitle"),
            failure.date
              ? t("ranking.tooNew", { date: formatDate(failure.date) })
              : t("ranking.tooNewNoDate")
          );
          onChanged();
          return onStep(null);
        }
        if (failure.code === "ranking_text_version_unknown") {
          return Alert.alert(t("ranking.joinFailedTitle"), t("ranking.updateApp"));
        }
      }
      Alert.alert(t("ranking.joinFailedTitle"), t("ranking.actionFailedBody"));
    } finally {
      setBusy(false);
    }
  }

  if (!step) return null;

  if (step.step === "consent") {
    return (
      <BottomSheet
        modal
        testID="ranking-consent"
        title={t("consent.title")}
        onClose={close}
        footer={
          <View style={styles.actions}>
            <View style={styles.action}>
              <Button variant="ghost" label={t("consent.decline")} disabled={busy} onPress={close} />
            </View>
            <View style={styles.action}>
              <Button label={t("consent.accept")} loading={busy} onPress={turnOn} />
            </View>
          </View>
        }
      >
        <Text style={styles.body}>{t("consent.body")}</Text>
        {(["consent.item1", "consent.item2", "consent.item3"] as const).map((key) => (
          <View key={key} style={styles.item}>
            <View style={styles.bullet} />
            <Text style={[styles.body, styles.itemText]}>{t(key)}</Text>
          </View>
        ))}
        <Text style={styles.body}>
          {t("consent.learnMore")}
          <Text
            style={styles.link}
            accessibilityRole="link"
            onPress={() => openLegalDocument(locale, "privacy", color.action.default)}
          >
            {t("legal.privacy")}
          </Text>
          {t("consent.learnMoreSuffix")}
        </Text>
      </BottomSheet>
    );
  }

  return (
    <BottomSheet
      modal
      testID="ranking-nickname"
      title={t(step.purpose === "join" ? "nickname.chooseTitle" : "nickname.changeTitle")}
      onClose={close}
      footer={
        <View style={styles.actions}>
          <View style={styles.action}>
            <Button variant="ghost" label={t("common.cancel")} disabled={busy} onPress={close} />
          </View>
          <View style={styles.action}>
            <Button
              label={busy ? t("nickname.saving") : t("nickname.save")}
              loading={busy}
              disabled={!nickname.trim() || changeOn !== null}
              onPress={saveNickname}
            />
          </View>
        </View>
      }
    >
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={styles.nickname}>
          <Text style={styles.body}>{t("nickname.body")}</Text>
          <TextField
            testID="nickname-input"
            label={t("nickname.label")}
            helper={t("nickname.helper")}
            error={changeOn ? t("nickname.tooSoon", { date: formatDate(changeOn) }) : error}
            disabled={changeOn !== null || busy}
            value={nickname}
            onChangeText={(text) => {
              setNickname(text);
              setError(null);
            }}
            onSubmitEditing={saveNickname}
            autoFocus={changeOn === null}
            autoCapitalize="none"
            maxLength={20}
          />
        </View>
      </KeyboardAvoidingView>
    </BottomSheet>
  );
}

const makeStyles = (color: ColorPalette) => StyleSheet.create({
  body: {
    fontFamily: font.regular,
    fontSize: fontSize.small,
    lineHeight: 20,
    color: color.text.secondary,
  },
  item: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: space[2],
  },
  bullet: {
    width: 6,
    height: 6,
    marginTop: 7,
    borderRadius: radius.full,
    backgroundColor: color.text.secondary,
  },
  itemText: {
    flex: 1,
  },
  link: {
    fontFamily: font.bold,
    color: color.action.default,
    textDecorationLine: "underline",
  },
  nickname: {
    gap: space[3],
  },
  actions: {
    flexDirection: "row",
    gap: space[3],
    paddingTop: space[2],
  },
  action: {
    flex: 1,
  },
});
