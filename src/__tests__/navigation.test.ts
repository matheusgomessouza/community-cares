const mockRouter = { canDismiss: jest.fn(), dismissAll: jest.fn(), replace: jest.fn() };
jest.mock("expo-router", () => ({
  router: {
    canDismiss: () => mockRouter.canDismiss(),
    dismissAll: () => mockRouter.dismissAll(),
    replace: (...args: unknown[]) => mockRouter.replace(...args),
  },
}));

import { showSignIn } from "@services/navigation";

describe("showSignIn", () => {
  beforeEach(() => jest.clearAllMocks());

  it("drops the screens of the account before it shows the sign-in", () => {
    mockRouter.canDismiss.mockReturnValue(true);
    const order: string[] = [];
    mockRouter.dismissAll.mockImplementation(() => order.push("dismissAll"));
    mockRouter.replace.mockImplementation((href: string) => order.push(`replace ${href}`));

    showSignIn();

    expect(order).toEqual(["dismissAll", "replace /signin"]);
  });

  it("only replaces the screen when it is the only one", () => {
    mockRouter.canDismiss.mockReturnValue(false);

    showSignIn();

    expect(mockRouter.dismissAll).not.toHaveBeenCalled();
    expect(mockRouter.replace).toHaveBeenCalledWith("/signin");
  });
});
