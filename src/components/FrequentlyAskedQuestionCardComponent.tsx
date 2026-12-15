import { StyleSheet, Text, View } from "react-native";
import type { LucideIcon } from "lucide-react-native";

import { color, font, fontSize, radius, space } from "@theme/tokens";

interface FrequentlyAskedQuestionCardProps {
  question: string;
  answer: string;
  Icon: LucideIcon;
}

export function FrequentlyAskedQuestionCardComponent({
  question,
  answer,
  Icon,
}: FrequentlyAskedQuestionCardProps) {
  return (
    <View style={styles.card} accessible accessibilityLabel={`${question} ${answer}`}>
      <View style={styles.iconCircle}>
        <Icon size={20} color={color.action.default} />
      </View>
      <View style={styles.text}>
        <Text style={styles.question}>{question}</Text>
        <Text style={styles.answer}>{answer}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    gap: 14,
    padding: space[4],
    backgroundColor: color.surface.raised,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border.default,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: color.surface.brandTint,
    justifyContent: "center",
    alignItems: "center",
  },
  text: {
    flex: 1,
    gap: space[1],
  },
  question: {
    fontFamily: font.bold,
    fontSize: fontSize.body,
    color: color.text.primary,
  },
  answer: {
    fontFamily: font.regular,
    fontSize: fontSize.small,
    lineHeight: 20,
    color: color.text.secondary,
  },
});
