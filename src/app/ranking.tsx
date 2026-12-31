import { useState } from "react";
import { router } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import CircleAlert from "lucide-react-native/icons/circle-exclamation-point";
import Info from "lucide-react-native/icons/info";
import LogIn from "lucide-react-native/icons/log-in";
import Users from "lucide-react-native/icons/users";

import { LeaveRankingDialog } from "@components/LeaveRankingDialog";
import { RankingRow } from "@components/RankingRow";
import { RankingSheet, type RankingSheetStep } from "@components/RankingSheet";
import { Button } from "@components/ui/Button";
import { InlineAlert } from "@components/ui/InlineAlert";
import { ScreenHeader } from "@components/ui/ScreenHeader";
import { SegmentedControl } from "@components/ui/SegmentedControl";
import { Skeleton, SkeletonBox } from "@components/ui/Skeleton";
import { joinBlockedUntil, localIsoDate, monthTitle, useRanking } from "@hooks/useRanking";
import { useSignInAgain } from "@hooks/useSignInAgain";
import { useI18n } from "@i18n/index";
import type { RankingMonth, RankingProfile } from "@services/community-cares";
import { font, fontSize, radius, space, type ColorPalette } from "@theme/tokens";
import { useTheme, useThemedStyles } from "@theme/useTheme";

type MonthChoice = "current" | "previous";

function ParticipationCard({
  profile,
  onJoin,
  onChangeNickname,
  onLeave,
}: {
  profile: RankingProfile;
  onJoin: () => void;
  onChangeNickname: () => void;
  onLeave: () => void;
}) {
  const { color } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { t, formatDate } = useI18n();
  const blockedUntil = joinBlockedUntil(profile.eligibleOn, localIsoDate(new Date()));
  const on = profile.optIn && !!profile.nickname;

  return (
    <View testID="ranking-participation" style={styles.card}>
      <View style={styles.cardTitleRow}>
        <View style={styles.cardIcon}>
          <Users size={20} color={color.action.default} />
        </View>
        <Text style={styles.cardTitle} accessibilityRole="header">
          {on
            ? t("ranking.participating", { nickname: profile.nickname ?? "" })
            : t("ranking.joinTitle")}
        </Text>
      </View>
      {on ? (
        <View style={styles.cardActions}>
          <Button variant="ghost" label={t("ranking.changeNickname")} onPress={onChangeNickname} />
          <Button variant="ghost" label={t("ranking.leave")} onPress={onLeave} />
        </View>
      ) : (
        <>
          <Text style={styles.cardBody}>
            {blockedUntil === null
              ? t("ranking.joinBody")
              : blockedUntil
                ? t("ranking.tooNew", { date: formatDate(blockedUntil) })
                : t("ranking.tooNewNoDate")}
          </Text>
          <Button label={t("ranking.join")} disabled={blockedUntil !== null} onPress={onJoin} />
        </>
      )}
    </View>
  );
}

function MonthList({
  month,
  profile,
  minimumUsers,
}: {
  month: RankingMonth;
  profile: RankingProfile;
  minimumUsers: number;
}) {
  const styles = useThemedStyles(makeStyles);
  const { t } = useI18n();

  if (!month.available) {
    return (
      <InlineAlert
        testID="ranking-unavailable"
        tone="info"
        Icon={Info}
        title={t("ranking.unavailableTitle")}
        body={t("ranking.unavailableBody", { count: minimumUsers })}
      />
    );
  }

  const nickname = profile.optIn ? profile.nickname : null;
  const mineInTop = !!nickname && month.top.some((entry) => entry.nickname === nickname);
  // A tie at the last place can leave the person out of the top 10 with
  // the same position as a listed row, so the check uses the nickname.
  const mineBelow =
    !!nickname && !mineInTop && month.me !== null && month.me.position !== null
      ? { position: month.me.position, points: month.me.points }
      : null;

  return (
    <>
      <View testID="ranking-list" style={styles.list}>
        {month.top.map((entry, index) => (
          <RankingRow
            key={entry.nickname}
            testID={`ranking-row-${entry.nickname}`}
            position={entry.position}
            nickname={entry.nickname}
            points={entry.points}
            mine={entry.nickname === nickname}
            last={index === month.top.length - 1}
          />
        ))}
      </View>
      {mineBelow && nickname && (
        <View style={[styles.list, styles.mineBelow]}>
          <RankingRow
            testID="ranking-row-mine"
            position={mineBelow.position}
            nickname={nickname}
            points={mineBelow.points}
            mine
            last
          />
        </View>
      )}
      {!!nickname && month.me === null && (
        <Text style={styles.noPoints}>{t("ranking.noPointsYet")}</Text>
      )}
    </>
  );
}

export default function RankingScreen() {
  const styles = useThemedStyles(makeStyles);
  const { t } = useI18n();
  const { state, reload } = useRanking();
  const signInAgain = useSignInAgain();
  const [choice, setChoice] = useState<MonthChoice>("current");
  const [sheet, setSheet] = useState<RankingSheetStep | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);

  const ranking = state.status === "ready" ? state.ranking : null;
  const month = ranking?.months[choice === "current" ? 0 : 1];

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <ScreenHeader title={t("ranking.title")} onBack={() => router.back()} />

      <ScrollView contentContainerStyle={styles.content}>
        {state.status === "loading" && <RankingSkeleton label={t("ranking.loading")} />}

        {state.status === "error" && (
          <InlineAlert
            tone="danger"
            Icon={CircleAlert}
            title={t("ranking.loadFailedTitle")}
            body={t("ranking.loadFailedBody")}
            action={{ label: t("common.retry"), onPress: reload }}
          />
        )}

        {state.status === "expired" && (
          <InlineAlert
            tone="warning"
            Icon={LogIn}
            title={t("profile.sessionEndedTitle")}
            body={t("ranking.sessionEndedBody")}
            action={{ label: t("achievements.signIn"), onPress: signInAgain }}
          />
        )}

        {ranking && (
          <>
            <ParticipationCard
              profile={ranking.profile}
              onJoin={() =>
                setSheet(
                  ranking.profile.nickname
                    ? { step: "consent" }
                    : { step: "nickname", purpose: "join" }
                )
              }
              onChangeNickname={() => setSheet({ step: "nickname", purpose: "change" })}
              onLeave={() => setConfirmLeave(true)}
            />

            <SegmentedControl<MonthChoice>
              testID="ranking-month"
              value={choice}
              onChange={setChoice}
              options={[
                { value: "current", label: t("ranking.thisMonth") },
                { value: "previous", label: t("ranking.lastMonth") },
              ]}
            />

            {month && (
              <View style={styles.month}>
                <Text style={styles.monthTitle} accessibilityRole="header">
                  {monthTitle(t, month.month)}
                </Text>
                <MonthList
                  month={month}
                  profile={ranking.profile}
                  minimumUsers={ranking.minimumUsers}
                />
              </View>
            )}

            <Text style={styles.note}>{t("ranking.footnote")}</Text>
          </>
        )}
      </ScrollView>

      {ranking && (
        <RankingSheet
          step={sheet}
          profile={ranking.profile}
          onStep={setSheet}
          onChanged={reload}
          onExpired={reload}
        />
      )}
      <LeaveRankingDialog
        visible={confirmLeave}
        onClose={() => setConfirmLeave(false)}
        onLeft={reload}
        onExpired={reload}
      />
    </SafeAreaView>
  );
}

const SKELETON_ROWS = 5;

function RankingSkeleton({ label }: { label: string }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <Skeleton testID="ranking-skeleton" label={label} style={styles.skeleton}>
      <View style={styles.card}>
        <View style={styles.cardTitleRow}>
          <SkeletonBox width={40} height={40} radius={radius.full} />
          <SkeletonBox width={160} height={12} />
        </View>
        <View>
          <View style={styles.skeletonBodyLine}>
            <SkeletonBox width="100%" height={12} />
          </View>
          <View style={styles.skeletonBodyLine}>
            <SkeletonBox width="70%" height={12} />
          </View>
        </View>
        <SkeletonBox width="100%" height={44} radius={radius.md} />
      </View>
      <SkeletonBox width="100%" height={44} radius={radius.full} />
      <View style={styles.month}>
        <SkeletonBox width={120} height={12} />
        <View style={styles.list}>
          {Array.from({ length: SKELETON_ROWS }, (_, index) => (
            <View
              key={index}
              style={[styles.skeletonRow, index < SKELETON_ROWS - 1 && styles.skeletonDivider]}
            >
              <SkeletonBox width={32} height={32} radius={radius.full} />
              <View style={styles.skeletonName}>
                <SkeletonBox width="60%" height={12} />
              </View>
              <SkeletonBox width={48} height={12} />
            </View>
          ))}
        </View>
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
    gap: space[4],
    paddingTop: space[2],
    paddingHorizontal: space[6],
    paddingBottom: space[8],
  },
  skeleton: {
    gap: space[4],
  },
  skeletonBodyLine: {
    height: 21,
    justifyContent: "center",
  },
  skeletonRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[3],
    minHeight: 56,
    paddingHorizontal: space[4],
  },
  skeletonDivider: {
    borderBottomWidth: 1,
    borderBottomColor: color.border.default,
  },
  skeletonName: {
    flex: 1,
  },
  card: {
    gap: space[3],
    padding: space[4],
    backgroundColor: color.surface.raised,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border.default,
  },
  cardTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[3],
  },
  cardIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: color.surface.brandTint,
    justifyContent: "center",
    alignItems: "center",
  },
  cardTitle: {
    flex: 1,
    fontFamily: font.bold,
    fontSize: fontSize.body,
    lineHeight: 22,
    color: color.text.primary,
  },
  cardBody: {
    fontFamily: font.regular,
    fontSize: fontSize.small,
    lineHeight: 21,
    color: color.text.secondary,
  },
  cardActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space[2],
  },
  month: {
    gap: space[2],
  },
  monthTitle: {
    fontFamily: font.bold,
    fontSize: fontSize.small,
    color: color.text.primary,
  },
  list: {
    paddingVertical: space[1],
    backgroundColor: color.surface.raised,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border.default,
    overflow: "hidden",
  },
  mineBelow: {
    marginTop: space[1],
  },
  noPoints: {
    fontFamily: font.regular,
    fontSize: fontSize.small,
    lineHeight: 20,
    color: color.text.secondary,
  },
  note: {
    fontFamily: font.regular,
    fontSize: fontSize.caption,
    lineHeight: 18,
    color: color.text.secondary,
  },
});
