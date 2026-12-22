import type { ReactNode } from "react";
import { StyleSheet, Text } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import type { AssistantClient, AssistantReply } from "@services/assistant";

const mockLocales = { current: [{ languageCode: "en" }] };
jest.mock("expo-localization", () => ({
  useLocales: () => mockLocales.current,
}));

const mockNavigate = jest.fn();
const mockDismissTo = jest.fn();
jest.mock("expo-router", () => ({
  router: {
    navigate: (...args: unknown[]) => mockNavigate(...args),
    dismissTo: (...args: unknown[]) => mockDismissTo(...args),
  },
}));

jest.mock("react-native-safe-area-context", () => {
  const { View } = jest.requireActual("react-native");
  return {
    SafeAreaView: ({ children, style }: { children: ReactNode; style: unknown }) => (
      <View style={style}>{children}</View>
    ),
    useSafeAreaInsets: () => ({ top: 24, bottom: 16, left: 0, right: 0 }),
  };
});

jest.mock("react-native-reanimated", () => ({ useReducedMotion: () => false }));

// The screen reads `assistantClient` when it renders, so each test can switch
// between "no client yet" and a fake client.
const mockClient: { current: jest.Mock<ReturnType<AssistantClient>, Parameters<AssistantClient>> | null } =
  { current: null };
jest.mock("@services/assistant", () => ({
  QUESTION_MAX_LENGTH: 500,
  get assistantClient() {
    return mockClient.current;
  },
}));

import QuestionsAndAnswersScreen from "../app/assistant";

function deferred() {
  let resolve: (value: AssistantReply) => void = () => undefined;
  const promise = new Promise<AssistantReply>((r) => (resolve = r));
  return { promise, resolve };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockLocales.current = [{ languageCode: "en" }];
  mockClient.current = null;
});

describe("Questions and answers without an assistant client", () => {
  it("lists the 5 common questions in Portuguese and closes the composer", () => {
    mockLocales.current = [{ languageCode: "pt" }];
    render(<QuestionsAndAnswersScreen />);

    expect(screen.getByRole("header", { name: "Perguntas e respostas" })).toBeTruthy();
    for (const question of [
      "Como encontro um local?",
      "Posso indicar um local?",
      "O app é gratuito?",
      "Qual é o dado mundial?",
      "Por que isso importa?",
    ]) {
      expect(screen.getByRole("button", { name: question })).toBeTruthy();
    }
    expect(screen.getByLabelText("Sua pergunta").props.editable).toBe(false);
    expect(screen.getByText(/O assistente com IA chega em breve/)).toBeTruthy();
    expect(screen.queryByTestId("privacy-notice")).toBeNull();
  });

  it("answers a common question with the approved text", () => {
    render(<QuestionsAndAnswersScreen />);

    fireEvent.press(screen.getByRole("button", { name: "Is the app free?" }));

    expect(screen.getAllByTestId("message-user")).toHaveLength(1);
    expect(screen.getByText("Yes. Community Cares is free for everyone.")).toBeTruthy();
  });

  it("keeps the send button off", () => {
    render(<QuestionsAndAnswersScreen />);

    expect(screen.getByRole("button", { name: "Send" }).props.accessibilityState).toMatchObject({
      disabled: true,
    });
  });

  it("goes back to the profile under it instead of adding a new profile", () => {
    render(<QuestionsAndAnswersScreen />);

    fireEvent.press(screen.getByRole("button", { name: "Back" }));
    expect(mockDismissTo).toHaveBeenCalledWith("/profile");
    expect(mockNavigate).not.toHaveBeenCalled();
  });
});

describe("Questions and answers with an assistant client", () => {
  it("warns about personal data until the first question", async () => {
    mockClient.current = jest.fn().mockResolvedValue({ ok: true, text: "Answer." });
    render(<QuestionsAndAnswersScreen />);

    expect(screen.getByText("Do not send personal data")).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText("Your question"), "Where can I eat?");
    await act(async () => fireEvent.press(screen.getByRole("button", { name: "Send" })));

    expect(screen.queryByTestId("privacy-notice")).toBeNull();
  });

  it("sends the trimmed question in the app language and shows the answer", async () => {
    const reply = deferred();
    mockClient.current = jest.fn().mockReturnValue(reply.promise);
    mockLocales.current = [{ languageCode: "pt" }];
    render(<QuestionsAndAnswersScreen />);

    fireEvent.changeText(screen.getByLabelText("Sua pergunta"), "  Onde posso comer?  ");
    fireEvent.press(screen.getByRole("button", { name: "Enviar" }));

    expect(mockClient.current).toHaveBeenCalledWith("Onde posso comer?", "pt-BR");
    expect(screen.getByLabelText("Sua pergunta").props.value).toBe("");
    expect(screen.getByText("Buscando a resposta…")).toBeTruthy();
    expect(screen.getByRole("button", { name: "O app é gratuito?" }).props.accessibilityState)
      .toMatchObject({ disabled: true });

    await act(async () => reply.resolve({ ok: true, text: "Na Cozinha Central." }));

    expect(screen.queryByTestId("pending")).toBeNull();
    expect(screen.getByText("Na Cozinha Central.")).toBeTruthy();
  });

  it("does not send a blank question", () => {
    mockClient.current = jest.fn();
    render(<QuestionsAndAnswersScreen />);

    fireEvent.changeText(screen.getByLabelText("Your question"), "   ");
    const send = screen.getByRole("button", { name: "Send" });
    expect(send.props.accessibilityState).toMatchObject({ disabled: true });
    fireEvent.press(send);

    expect(mockClient.current).not.toHaveBeenCalled();
  });

  it("sends a common question to the client", async () => {
    mockClient.current = jest.fn().mockResolvedValue({ ok: true, text: "Free." });
    render(<QuestionsAndAnswersScreen />);

    await act(async () => fireEvent.press(screen.getByRole("button", { name: "Is the app free?" })));

    expect(mockClient.current).toHaveBeenCalledWith("Is the app free?", "en");
    expect(screen.getByText("Free.")).toBeTruthy();
  });

  it("retries a failed question without repeating it", async () => {
    mockClient.current = jest
      .fn()
      .mockResolvedValueOnce({ ok: false, reason: "unavailable" })
      .mockResolvedValueOnce({ ok: true, text: "Second try." });
    render(<QuestionsAndAnswersScreen />);

    fireEvent.changeText(screen.getByLabelText("Your question"), "Hello?");
    await act(async () => fireEvent.press(screen.getByRole("button", { name: "Send" })));
    expect(screen.getByText("Could not answer right now")).toBeTruthy();

    await act(async () => fireEvent.press(screen.getByRole("button", { name: "Try again" })));

    expect(mockClient.current).toHaveBeenNthCalledWith(2, "Hello?", "en");
    expect(screen.getAllByTestId("message-user")).toHaveLength(1);
    expect(screen.queryByTestId("assistant-error")).toBeNull();
    expect(screen.getByText("Second try.")).toBeTruthy();
  });

  it("treats a thrown error as an unavailable assistant", async () => {
    mockClient.current = jest.fn().mockRejectedValue(new Error("network"));
    render(<QuestionsAndAnswersScreen />);

    fireEvent.changeText(screen.getByLabelText("Your question"), "Hello?");
    await act(async () => fireEvent.press(screen.getByRole("button", { name: "Send" })));

    expect(screen.getByText("Could not answer right now")).toBeTruthy();
  });

  it("stops at the daily limit with no retry", async () => {
    mockClient.current = jest.fn().mockResolvedValue({ ok: false, reason: "limit" });
    render(<QuestionsAndAnswersScreen />);

    fireEvent.changeText(screen.getByLabelText("Your question"), "Hello?");
    await act(async () => fireEvent.press(screen.getByRole("button", { name: "Send" })));

    expect(screen.getByText("Question limit reached")).toBeTruthy();
    expect(screen.getByText("Try again later.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    expect(screen.getByLabelText("Your question").props.editable).toBe(false);
  });

  it("shows model text as plain text", async () => {
    const markup = "<b>bold</b> [link](https://example.test)";
    mockClient.current = jest.fn().mockResolvedValue({ ok: true, text: markup });
    render(<QuestionsAndAnswersScreen />);

    fireEvent.changeText(screen.getByLabelText("Your question"), "Hello?");
    await act(async () => fireEvent.press(screen.getByRole("button", { name: "Send" })));

    expect(screen.getByText(markup)).toBeTruthy();
  });

  it("shows the character counter from 80 % of the limit", () => {
    mockClient.current = jest.fn();
    render(<QuestionsAndAnswersScreen />);

    fireEvent.changeText(screen.getByLabelText("Your question"), "a".repeat(399));
    expect(screen.queryByText(/of 500 characters/)).toBeNull();
    fireEvent.changeText(screen.getByLabelText("Your question"), "a".repeat(400));
    expect(screen.getByText("400 of 500 characters")).toBeTruthy();
  });

  it("caps the question length in the text box", () => {
    mockClient.current = jest.fn();
    render(<QuestionsAndAnswersScreen />);

    expect(screen.getByLabelText("Your question").props.maxLength).toBe(500);
  });
});

describe("Questions and answers text scaling", () => {
  it("never turns off font scaling and never fixes a text height", () => {
    mockClient.current = jest.fn();
    render(<QuestionsAndAnswersScreen />);

    for (const node of screen.UNSAFE_getAllByType(Text)) {
      expect(node.props.allowFontScaling).not.toBe(false);
      expect(node.props.maxFontSizeMultiplier).toBeUndefined();
      expect(StyleSheet.flatten(node.props.style)?.height).toBeUndefined();
    }
  });
});

describe("Inline alert action", () => {
  it("keeps a 44 px touch target", async () => {
    mockClient.current = jest.fn().mockResolvedValue({ ok: false, reason: "unavailable" });
    render(<QuestionsAndAnswersScreen />);

    fireEvent.changeText(screen.getByLabelText("Your question"), "Hello?");
    await act(async () => fireEvent.press(screen.getByRole("button", { name: "Send" })));

    const target = screen.getByRole("button", { name: "Try again" });
    expect(StyleSheet.flatten(target.props.style).minHeight).toBeGreaterThanOrEqual(44);
  });
});
