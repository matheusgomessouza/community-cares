import { Animated, StyleSheet } from "react-native";
import { render, screen } from "@testing-library/react-native";

import { Skeleton, SkeletonBox } from "@components/ui/Skeleton";

const mockReduceMotion = { current: false };
jest.mock("react-native-reanimated", () => ({ useReducedMotion: () => mockReduceMotion.current }));

function spyOnLoop() {
  const pulse = { start: jest.fn(), stop: jest.fn(), reset: jest.fn() };
  const loop = jest.spyOn(Animated, "loop").mockReturnValue(pulse);
  return { loop, pulse };
}

async function renderSkeleton() {
  return render(
    <Skeleton testID="skeleton" label="Loading achievements…">
      <SkeletonBox width={56} height={12} />
    </Skeleton>
  );
}

afterEach(() => {
  jest.restoreAllMocks();
  mockReduceMotion.current = false;
});

it("reads as 1 busy progress bar with the label", async () => {
  spyOnLoop();
  await renderSkeleton();

  const skeleton = screen.getByRole("progressbar", { name: "Loading achievements…" });
  expect(skeleton.props.accessibilityState).toEqual({ busy: true });
});

it("pulses until the skeleton leaves the screen", async () => {
  const { loop, pulse } = spyOnLoop();
  const { unmount } = await renderSkeleton();

  expect(loop).toHaveBeenCalledTimes(1);
  expect(pulse.start).toHaveBeenCalledTimes(1);
  expect(pulse.stop).not.toHaveBeenCalled();

  await unmount();

  expect(pulse.stop).toHaveBeenCalledTimes(1);
});

it("does not pulse when the system reduces motion", async () => {
  mockReduceMotion.current = true;
  const { loop } = spyOnLoop();
  await renderSkeleton();

  expect(loop).not.toHaveBeenCalled();
  expect(StyleSheet.flatten(screen.getByTestId("skeleton").props.style).opacity).toBe(1);
});
