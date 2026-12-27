import axios from "axios";

import type { AppLocale } from "@i18n/index";
import { env } from "../env";
import { postAssistantMessage } from "./community-cares";

// The contract between the Q&A screen and the server route
// POST /assistant/messages (ADR-001). The screen renders `text` as plain text.
export type AssistantReply =
  | { ok: true; text: string }
  | { ok: false; reason: "limit" | "unavailable" };

export type AssistantClient = (question: string, locale: AppLocale) => Promise<AssistantReply>;

export const QUESTION_MAX_LENGTH = 500;

const UNAVAILABLE: AssistantReply = { ok: false, reason: "unavailable" };

// Another 429, such as one from the host, does not mean that the person used
// all their questions, so the body must name the limit.
function isLimit(error: unknown) {
  return (
    axios.isAxiosError(error) &&
    error.response?.status === 429 &&
    (error.response.data as { reason?: unknown } | null | undefined)?.reason === "limit"
  );
}

const askServer: AssistantClient = async (question, locale) => {
  try {
    const { status, data } = await postAssistantMessage(question, locale);
    const text = (data as { text?: unknown } | null | undefined)?.text;
    if (status !== 200 || typeof text !== "string" || text === "") return UNAVAILABLE;
    return { ok: true, text };
  } catch (error) {
    return isLimit(error) ? { ok: false, reason: "limit" } : UNAVAILABLE;
  }
};

// The client exists only in a build with EXPO_PUBLIC_ASSISTANT_ENABLED=true.
// With null, the screen closes the text box and sends nothing. The server
// accepts signed-in users only, so the screen does the same for a signed-out
// person. The common questions use the approved FAQ text in every case.
export const assistantClient: AssistantClient | null =
  env.EXPO_PUBLIC_ASSISTANT_ENABLED === "true" ? askServer : null;
