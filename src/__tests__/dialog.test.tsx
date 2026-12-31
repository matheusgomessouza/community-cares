import { AccessibilityInfo, Text } from "react-native";
import { act, render, screen } from "@testing-library/react-native";

import PreferencesContext from "@contexts/preferences";
import { Button } from "@components/ui/Button";
import { Dialog } from "@components/ui/Dialog";
import { colorsDrawn, lightColorsDrawn } from "../test-support/theme-colors";
import { darkColor } from "@theme/tokens";

it("moves the screen reader focus to the title when the dialog opens", async () => {
  const focus = jest.spyOn(AccessibilityInfo, "sendAccessibilityEvent").mockImplementation(() => {});
  await render(
    <Dialog
      visible
      title="Delete your account?"
      body="You cannot undo it."
      onRequestClose={() => {}}
      actions={<Text>Cancel</Text>}
    />
  );

  const [modal] = screen.container.queryAll((node) => node.type === "Modal");
  await act(() => modal.props.onShow());

  expect(focus).toHaveBeenCalledTimes(1);
  const [target, event] = focus.mock.calls[0];
  expect(event).toBe("focus");
  expect((target as unknown as { props: { children: string } }).props.children).toBe(
    "Delete your account?"
  );
  focus.mockRestore();
});

const DARK_PREFERENCES = {
  language: "auto" as const,
  theme: "dark" as const,
  setLanguage: () => undefined,
  setTheme: () => undefined,
};

it("draws the dialog and its buttons with no light-only color in the dark theme", async () => {
  await render(
    <PreferencesContext.Provider value={DARK_PREFERENCES}>
      <Dialog
        visible
        title="Delete your account?"
        body="You cannot undo it."
        onRequestClose={() => {}}
        actions={
          <>
            <Button label="Cancel" variant="secondary" onPress={() => {}} />
            <Button label="Delete" variant="danger" onPress={() => {}} />
            <Button label="Later" variant="ghost" onPress={() => {}} disabled />
            <Button label="Wait" onPress={() => {}} loading />
          </>
        }
      />
    </PreferencesContext.Provider>
  );

  const tree = screen.toJSON();
  expect(lightColorsDrawn(tree)).toEqual([]);
  expect(colorsDrawn(tree)).toContain(darkColor.overlay.dialog.toUpperCase());
});
