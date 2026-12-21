import { AccessibilityInfo, Modal, Text } from "react-native";
import { render, screen } from "@testing-library/react-native";

import { Dialog } from "@components/ui/Dialog";

it("moves the screen reader focus to the title when the dialog opens", () => {
  const focus = jest.spyOn(AccessibilityInfo, "sendAccessibilityEvent").mockImplementation(() => {});
  render(
    <Dialog
      visible
      title="Delete your account?"
      body="You cannot undo it."
      onRequestClose={() => {}}
      actions={<Text>Cancel</Text>}
    />
  );

  screen.UNSAFE_getByType(Modal).props.onShow();

  expect(focus).toHaveBeenCalledTimes(1);
  const [target, event] = focus.mock.calls[0];
  expect(event).toBe("focus");
  expect((target as unknown as { props: { children: string } }).props.children).toBe(
    "Delete your account?"
  );
  focus.mockRestore();
});
