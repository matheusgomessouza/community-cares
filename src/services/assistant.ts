import type { AppLocale } from "@i18n/index";

// The contract between the Q&A screen and the future server route
// POST /assistant/messages (ADR-001). The screen renders `text` as plain text.
export type AssistantReply =
  | { ok: true; text: string }
  | { ok: false; reason: "limit" | "unavailable" };

export type AssistantClient = (question: string, locale: AppLocale) => Promise<AssistantReply>;

export const QUESTION_MAX_LENGTH = 500;

// No client exists until the server route and the OpenRouter account exist.
// With null, the screen answers the common questions from the approved FAQ text
// and sends nothing.
export const assistantClient: AssistantClient | null = null;
