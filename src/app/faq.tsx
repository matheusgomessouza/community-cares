import { router } from "expo-router";
import { ScrollView, StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BadgeCheck, Globe, HandHeart, Heart, Map, type LucideIcon } from "lucide-react-native";

import { FrequentlyAskedQuestionCardComponent } from "@components/FrequentlyAskedQuestionCardComponent";
import { ScreenHeader } from "@components/ui/ScreenHeader";
import { useI18n, type MessageKey } from "@i18n/index";
import { color, font, fontSize, space } from "@theme/tokens";

const QUESTIONS: Array<{ id: string; Icon: LucideIcon }> = [
  { id: "find", Icon: Map },
  { id: "suggest", Icon: HandHeart },
  { id: "free", Icon: BadgeCheck },
  { id: "global", Icon: Globe },
  { id: "why", Icon: Heart },
];

export default function FrequentlyAskedQuestionsScreen() {
  const { t } = useI18n();

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <ScreenHeader title={t("faq.title")} onBack={() => router.navigate("profile")} />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.intro}>{t("faq.intro")}</Text>
        {QUESTIONS.map(({ id, Icon }) => (
          <FrequentlyAskedQuestionCardComponent
            key={id}
            Icon={Icon}
            question={t(`faq.${id}.question` as MessageKey)}
            answer={t(`faq.${id}.answer` as MessageKey)}
          />
        ))}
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
    gap: space[3],
    paddingTop: space[2],
    paddingHorizontal: space[5],
    paddingBottom: space[8],
  },
  intro: {
    fontFamily: font.regular,
    fontSize: fontSize.small,
    color: color.text.secondary,
  },
});
