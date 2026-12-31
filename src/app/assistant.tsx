import { useEffect, useRef, useState } from "react";
import { router } from "expo-router";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useReducedMotion } from "react-native-reanimated";
import type { LucideIcon } from "lucide-react-native";
import BadgeCheck from "lucide-react-native/icons/badge-check";
import CircleAlert from "lucide-react-native/icons/circle-exclamation-point";
import Globe from "lucide-react-native/icons/globe";
import HandHeart from "lucide-react-native/icons/hand-heart";
import Heart from "lucide-react-native/icons/heart";
import Map from "lucide-react-native/icons/map";
import ShieldExclamationPoint from "lucide-react-native/icons/shield-exclamation-point";

import { ChatBubble } from "@components/ui/ChatBubble";
import { Composer } from "@components/ui/Composer";
import { InlineAlert } from "@components/ui/InlineAlert";
import { ScreenHeader } from "@components/ui/ScreenHeader";
import { SuggestionChip } from "@components/ui/SuggestionChip";
import { useSignedIn } from "@hooks/useSignedIn";
import { useI18n, type MessageKey } from "@i18n/index";
import { assistantClient, QUESTION_MAX_LENGTH, type AssistantReply } from "@services/assistant";
import { font, fontSize, space, type ColorPalette } from "@theme/tokens";
import { useTheme, useThemedStyles } from "@theme/useTheme";

const COMMON_QUESTIONS: Array<{ id: string; Icon: LucideIcon }> = [
  { id: "find", Icon: Map },
  { id: "suggest", Icon: HandHeart },
  { id: "free", Icon: BadgeCheck },
  { id: "global", Icon: Globe },
  { id: "why", Icon: Heart },
];

interface Message {
  id: number;
  author: "user" | "assistant";
  text: string;
}

interface Failure {
  reason: Extract<AssistantReply, { ok: false }>["reason"];
  question: string;
}

export default function QuestionsAndAnswersScreen() {
  const { color } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { t, locale } = useI18n();
  const reduceMotion = useReducedMotion();
  const signedIn = useSignedIn();
  const assistantOn = assistantClient !== null && signedIn === true;

  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [hasSent, setHasSent] = useState(false);
  const nextId = useRef(0);
  const mounted = useRef(true);
  const scroll = useRef<ScrollView>(null);

  useEffect(
    () => () => {
      mounted.current = false;
    },
    []
  );

  function append(author: Message["author"], text: string) {
    const id = nextId.current++;
    setMessages((current) => [...current, { id, author, text }]);
  }

  async function ask(question: string, { retry = false } = {}) {
    if (!assistantClient || !assistantOn || pending) return;
    if (!retry) append("user", question);
    setHasSent(true);
    setFailure(null);
    setPending(true);

    let reply: AssistantReply;
    try {
      reply = await assistantClient(question, locale);
    } catch {
      reply = { ok: false, reason: "unavailable" };
    }
    if (!mounted.current) return;

    setPending(false);
    if (reply.ok) {
      append("assistant", reply.text);
    } else {
      setFailure({ reason: reply.reason, question });
    }
  }

  // The free model quota is a few questions a day for each person, so a question
  // with an approved answer never uses it.
  function pickCommonQuestion(id: string) {
    append("user", t(`faq.${id}.question` as MessageKey));
    append("assistant", t(`faq.${id}.answer` as MessageKey));
  }

  function sendDraft() {
    const question = draft.trim();
    if (!question) return;
    setDraft("");
    ask(question);
  }

  const isLimit = failure?.reason === "limit";

  let composerHint: string | undefined;
  if (assistantClient === null) composerHint = t("assistant.comingSoon");
  else if (signedIn === false) composerHint = t("assistant.signInToAsk");

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <ScreenHeader title={t("assistant.title")} onBack={() => router.dismissTo("/profile")} />
      <KeyboardAvoidingView
        style={styles.body}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          ref={scroll}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: !reduceMotion })}
        >
          <ChatBubble author="assistant" authorLabel={t("assistant.botSaid")}>
            {t("assistant.greeting")}
          </ChatBubble>

          {assistantOn && !hasSent && (
            <InlineAlert
              testID="privacy-notice"
              tone="warning"
              Icon={ShieldExclamationPoint}
              title={t("assistant.noticeTitle")}
              body={t("assistant.noticeBody")}
            />
          )}

          <View style={styles.suggestions}>
            <Text style={styles.sectionLabel} accessibilityRole="header">
              {t("assistant.commonQuestions")}
            </Text>
            {COMMON_QUESTIONS.map(({ id, Icon }) => (
              <SuggestionChip
                key={id}
                Icon={Icon}
                label={t(`faq.${id}.question` as MessageKey)}
                disabled={pending}
                onPress={() => pickCommonQuestion(id)}
              />
            ))}
          </View>

          {messages.map((message) => (
            <ChatBubble
              key={message.id}
              testID={`message-${message.author}`}
              author={message.author}
              authorLabel={
                message.author === "user" ? t("assistant.youSaid") : t("assistant.botSaid")
              }
            >
              {message.text}
            </ChatBubble>
          ))}

          {pending && (
            <ChatBubble author="assistant" authorLabel={t("assistant.botSaid")} testID="pending">
              <View
                style={styles.pending}
                accessible
                accessibilityLabel={t("assistant.pending")}
                accessibilityLiveRegion="polite"
              >
                <ActivityIndicator size="small" color={color.action.default} />
                <Text style={styles.pendingText}>{t("assistant.pending")}</Text>
              </View>
            </ChatBubble>
          )}

          {failure && (
            <InlineAlert
              testID="assistant-error"
              tone="danger"
              Icon={CircleAlert}
              title={isLimit ? t("assistant.limitTitle") : t("assistant.errorTitle")}
              body={isLimit ? t("assistant.limitBody") : t("assistant.errorBody")}
              action={
                isLimit
                  ? undefined
                  : {
                      label: t("assistant.retry"),
                      onPress: () => ask(failure.question, { retry: true }),
                    }
              }
            />
          )}
        </ScrollView>

        <Composer
          value={draft}
          onChangeText={setDraft}
          onSend={sendDraft}
          maxLength={QUESTION_MAX_LENGTH}
          disabled={!assistantOn || isLimit}
          busy={pending}
          hint={composerHint}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const makeStyles = (color: ColorPalette) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: color.surface.canvas,
  },
  body: {
    flex: 1,
  },
  content: {
    gap: space[3],
    paddingTop: space[2],
    paddingHorizontal: space[5],
    paddingBottom: space[6],
  },
  suggestions: {
    gap: space[2],
  },
  sectionLabel: {
    paddingTop: space[2],
    fontFamily: font.bold,
    fontSize: fontSize.small,
    color: color.text.secondary,
  },
  pending: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[2],
  },
  pendingText: {
    fontFamily: font.regular,
    fontSize: 15,
    color: color.text.secondary,
  },
});
