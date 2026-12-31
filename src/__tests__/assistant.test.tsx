import type { ReactNode } from "react";
import { StyleSheet } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import type { AssistantClient, AssistantReply } from "@services/assistant";
import PreferencesContext from "@contexts/preferences";
import { darkColor } from "@theme/tokens";
import { colorsDrawn, lightColorsDrawn } from "../test-support/theme-colors";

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

const mockGetRefreshToken = jest.fn();
const mockSettledListeners = new Set<() => void>();
jest.mock("@services/session", () => ({
  getRefreshToken: () => mockGetRefreshToken(),
  onSessionSettled: (listener: () => void) => {
    mockSettledListeners.add(listener);
    return () => mockSettledListeners.delete(listener);
  },
}));

async function settleSession(token: string | null) {
  mockGetRefreshToken.mockResolvedValue(token);
  await act(async () => {
    for (const listener of mockSettledListeners) listener();
  });
}

import QuestionsAndAnswersScreen from "../app/assistant";

async function renderScreen() {
  await render(<QuestionsAndAnswersScreen />);
  await act(async () => undefined);
}

function deferred() {
  let resolve: (value: AssistantReply) => void = () => undefined;
  const promise = new Promise<AssistantReply>((r) => (resolve = r));
  return { promise, resolve };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockLocales.current = [{ languageCode: "en" }];
  mockClient.current = null;
  mockGetRefreshToken.mockResolvedValue("rt");
});

describe("Questions and answers without an assistant client", () => {
  it("lists the 5 common questions in Portuguese and closes the composer", async () => {
    mockLocales.current = [{ languageCode: "pt" }];
    await renderScreen();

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

  it("answers a common question with the approved text", async () => {
    await renderScreen();

    await fireEvent.press(screen.getByRole("button", { name: "Is the app free?" }));

    expect(screen.getAllByTestId("message-user")).toHaveLength(1);
    expect(screen.getByText("Yes. Community Cares is free for everyone.")).toBeTruthy();
  });

  it.each([
    ["a session", "rt"],
    ["no session", null],
  ])("says that the assistant comes soon with %s", async (_name, token) => {
    mockGetRefreshToken.mockResolvedValue(token);
    await renderScreen();

    expect(screen.getByText(/The AI assistant is coming soon/)).toBeTruthy();
    expect(screen.queryByText(/Sign in to ask/)).toBeNull();
  });

  it("keeps the send button off", async () => {
    await renderScreen();

    expect(screen.getByRole("button", { name: "Send" }).props.accessibilityState).toMatchObject({
      disabled: true,
    });
  });

  it("goes back to the profile under it instead of adding a new profile", async () => {
    await renderScreen();

    await fireEvent.press(screen.getByRole("button", { name: "Back" }));
    expect(mockDismissTo).toHaveBeenCalledWith("/profile");
    expect(mockNavigate).not.toHaveBeenCalled();
  });
});

describe("Questions and answers with an assistant client", () => {
  it("warns about personal data until the first question", async () => {
    mockClient.current = jest.fn().mockResolvedValue({ ok: true, text: "Answer." });
    await renderScreen();

    expect(screen.getByText("Do not send personal data")).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText("Your question"), "Where can I eat?");
    await act(async () => fireEvent.press(screen.getByRole("button", { name: "Send" })));

    expect(screen.queryByTestId("privacy-notice")).toBeNull();
  });

  it("sends the trimmed question in the app language and shows the answer", async () => {
    const reply = deferred();
    mockClient.current = jest.fn().mockReturnValue(reply.promise);
    mockLocales.current = [{ languageCode: "pt" }];
    await renderScreen();

    await fireEvent.changeText(screen.getByLabelText("Sua pergunta"), "  Onde posso comer?  ");
    await fireEvent.press(screen.getByRole("button", { name: "Enviar" }));

    expect(mockClient.current).toHaveBeenCalledWith("Onde posso comer?", "pt-BR");
    expect(screen.getByLabelText("Sua pergunta").props.value).toBe("");
    expect(screen.getByText("Buscando a resposta…")).toBeTruthy();
    expect(screen.getByRole("button", { name: "O app é gratuito?" }).props.accessibilityState)
      .toMatchObject({ disabled: true });

    await act(async () => reply.resolve({ ok: true, text: "Na Cozinha Central." }));

    expect(screen.queryByTestId("pending")).toBeNull();
    expect(screen.getByText("Na Cozinha Central.")).toBeTruthy();
  });

  it("does not send a blank question", async () => {
    mockClient.current = jest.fn();
    await renderScreen();

    await fireEvent.changeText(screen.getByLabelText("Your question"), "   ");
    const send = screen.getByRole("button", { name: "Send" });
    expect(send.props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(send);

    expect(mockClient.current).not.toHaveBeenCalled();
  });

  it("answers a common question from the FAQ text and does not call the client", async () => {
    mockClient.current = jest.fn().mockResolvedValue({ ok: true, text: "Free." });
    await renderScreen();

    await act(async () => fireEvent.press(screen.getByRole("button", { name: "Is the app free?" })));

    expect(screen.getAllByTestId("message-user")).toHaveLength(1);
    expect(screen.getByText("Yes. Community Cares is free for everyone.")).toBeTruthy();
    expect(mockClient.current).not.toHaveBeenCalled();
    expect(screen.getByTestId("privacy-notice")).toBeTruthy();
  });

  it("retries a failed question without repeating it", async () => {
    mockClient.current = jest
      .fn()
      .mockResolvedValueOnce({ ok: false, reason: "unavailable" })
      .mockResolvedValueOnce({ ok: true, text: "Second try." });
    await renderScreen();

    await fireEvent.changeText(screen.getByLabelText("Your question"), "Hello?");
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
    await renderScreen();

    await fireEvent.changeText(screen.getByLabelText("Your question"), "Hello?");
    await act(async () => fireEvent.press(screen.getByRole("button", { name: "Send" })));

    expect(screen.getByText("Could not answer right now")).toBeTruthy();
  });

  it("stops at the daily limit with no retry", async () => {
    mockClient.current = jest.fn().mockResolvedValue({ ok: false, reason: "limit" });
    await renderScreen();

    await fireEvent.changeText(screen.getByLabelText("Your question"), "Hello?");
    await act(async () => fireEvent.press(screen.getByRole("button", { name: "Send" })));

    expect(screen.getByText("Question limit reached")).toBeTruthy();
    expect(screen.getByText("Try again later.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    expect(screen.getByLabelText("Your question").props.editable).toBe(false);
  });

  it("shows model text as plain text", async () => {
    const markup = "<b>bold</b> [link](https://example.test)";
    mockClient.current = jest.fn().mockResolvedValue({ ok: true, text: markup });
    await renderScreen();

    await fireEvent.changeText(screen.getByLabelText("Your question"), "Hello?");
    await act(async () => fireEvent.press(screen.getByRole("button", { name: "Send" })));

    expect(screen.getByText(markup)).toBeTruthy();
  });

  it("shows the character counter from 80 % of the limit", async () => {
    mockClient.current = jest.fn();
    await renderScreen();

    await fireEvent.changeText(screen.getByLabelText("Your question"), "a".repeat(399));
    expect(screen.queryByText(/of 500 characters/)).toBeNull();
    await fireEvent.changeText(screen.getByLabelText("Your question"), "a".repeat(400));
    expect(screen.getByText("400 of 500 characters")).toBeTruthy();
  });

  it("caps the question length in the text box", async () => {
    mockClient.current = jest.fn();
    await renderScreen();

    expect(screen.getByLabelText("Your question").props.maxLength).toBe(500);
  });
});

describe("Questions and answers for a signed-out person", () => {
  let log: jest.SpyInstance;

  beforeEach(() => {
    mockClient.current = jest.fn();
    log = jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => log.mockRestore());

  it.each([
    ["no session is on the phone", () => mockGetRefreshToken.mockResolvedValue(null)],
    ["the phone cannot read the session", () => mockGetRefreshToken.mockRejectedValue(new Error("rt-secret"))],
  ])("answers from the FAQ text and closes the composer when %s", async (_name, arrange) => {
    arrange();
    await renderScreen();

    expect(screen.queryByTestId("privacy-notice")).toBeNull();
    expect(screen.getByLabelText("Your question").props.editable).toBe(false);
    expect(screen.getByTestId("composer-hint").props.children).toBe("Sign in to ask your own question.");
    expect(screen.queryByText(/The AI assistant is coming soon/)).toBeNull();

    await fireEvent.press(screen.getByRole("button", { name: "Is the app free?" }));

    expect(screen.getByText("Yes. Community Cares is free for everyone.")).toBeTruthy();
    expect(mockClient.current).not.toHaveBeenCalled();
    expect(JSON.stringify(log.mock.calls)).not.toContain("rt-secret");
  });

  it("asks for the sign-in in Portuguese", async () => {
    mockLocales.current = [{ languageCode: "pt" }];
    mockGetRefreshToken.mockResolvedValue(null);
    await renderScreen();

    expect(screen.getByText("Entre para fazer a sua pergunta.")).toBeTruthy();
    expect(screen.queryByText(/O assistente com IA chega em breve/)).toBeNull();
  });

  it("opens the composer when the person signs in on another screen", async () => {
    mockGetRefreshToken.mockResolvedValue(null);
    await renderScreen();
    expect(screen.getByLabelText("Your question").props.editable).toBe(false);

    await settleSession("rt");

    expect(screen.getByLabelText("Your question").props.editable).toBe(true);
    expect(screen.queryByTestId("composer-hint")).toBeNull();
  });

  it("closes the composer when the person signs out on another screen", async () => {
    await renderScreen();
    expect(screen.getByLabelText("Your question").props.editable).toBe(true);

    await settleSession(null);

    expect(screen.getByLabelText("Your question").props.editable).toBe(false);
    expect(screen.getByTestId("composer-hint").props.children).toBe("Sign in to ask your own question.");
  });

  it("keeps the result of the last read when an older read answers later", async () => {
    let resolveFirst: (token: string | null) => void = () => undefined;
    mockGetRefreshToken.mockReturnValueOnce(new Promise<string | null>((r) => (resolveFirst = r)));
    await renderScreen();

    await settleSession(null);
    await act(async () => resolveFirst("rt"));

    expect(screen.getByLabelText("Your question").props.editable).toBe(false);
  });

  it("stops listening after the screen closes", async () => {
    await render(<QuestionsAndAnswersScreen />);
    await act(async () => undefined);
    expect(mockSettledListeners.size).toBe(1);

    await screen.unmount();

    expect(mockSettledListeners.size).toBe(0);
  });

  it("keeps the composer closed with no hint until the phone reads the session", async () => {
    let resolve: (token: string) => void = () => undefined;
    mockGetRefreshToken.mockReturnValue(new Promise<string>((r) => (resolve = r)));
    await renderScreen();

    expect(screen.getByLabelText("Your question").props.editable).toBe(false);
    expect(screen.queryByTestId("composer-hint")).toBeNull();

    await act(async () => resolve("rt"));

    expect(screen.getByLabelText("Your question").props.editable).toBe(true);
    expect(screen.queryByTestId("composer-hint")).toBeNull();
    expect(screen.getByTestId("privacy-notice")).toBeTruthy();
  });
});

describe("Questions and answers text scaling", () => {
  it("never turns off font scaling and never fixes a text height", async () => {
    mockClient.current = jest.fn();
    await renderScreen();

    for (const node of screen.container.queryAll((node) => node.type === "Text")) {
      expect(node.props.allowFontScaling).not.toBe(false);
      expect(node.props.maxFontSizeMultiplier).toBeUndefined();
      expect(StyleSheet.flatten(node.props.style)?.height).toBeUndefined();
    }
  });
});

describe("Inline alert action", () => {
  it("keeps a 44 px touch target", async () => {
    mockClient.current = jest.fn().mockResolvedValue({ ok: false, reason: "unavailable" });
    await renderScreen();

    await fireEvent.changeText(screen.getByLabelText("Your question"), "Hello?");
    await act(async () => fireEvent.press(screen.getByRole("button", { name: "Send" })));

    const target = screen.getByRole("button", { name: "Try again" });
    expect(StyleSheet.flatten(target.props.style).minHeight).toBeGreaterThanOrEqual(44);
  });
});

describe("Questions and answers in the dark theme", () => {
  const DARK_PREFERENCES = {
    language: "auto" as const,
    theme: "dark" as const,
    setLanguage: () => undefined,
    setTheme: () => undefined,
  };

  it("draws the notice, the chips, both bubbles and the composer with no light-only color", async () => {
    const reply = deferred();
    mockClient.current = jest.fn().mockReturnValue(reply.promise);
    await render(
      <PreferencesContext.Provider value={DARK_PREFERENCES}>
        <QuestionsAndAnswersScreen />
      </PreferencesContext.Provider>
    );
    await act(async () => undefined);
    expect(lightColorsDrawn(screen.toJSON())).toEqual([]);

    await fireEvent.changeText(screen.getByLabelText("Your question"), "Where can I eat?");
    await fireEvent.press(screen.getByRole("button", { name: "Send" }));
    expect(lightColorsDrawn(screen.toJSON())).toEqual([]);

    await act(async () => reply.resolve({ ok: true, text: "At the Central Kitchen." }));

    const tree = screen.toJSON();
    expect(lightColorsDrawn(tree)).toEqual([]);
    expect(colorsDrawn(tree)).toContain(darkColor.surface.brandTint.toUpperCase());
  });
});
