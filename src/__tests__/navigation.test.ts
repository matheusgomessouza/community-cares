const mockRouter = { canDismiss: jest.fn(), dismissAll: jest.fn(), replace: jest.fn() };
jest.mock("expo-router", () => ({
  router: {
    canDismiss: () => mockRouter.canDismiss(),
    dismissAll: () => mockRouter.dismissAll(),
    replace: (...args: unknown[]) => mockRouter.replace(...args),
  },
}));

import { redirectSystemPath } from "../app/+native-intent";
import { showMap, showSignIn } from "@services/navigation";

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

describe("showMap", () => {
  beforeEach(() => jest.clearAllMocks());

  it("drops a stray screen under the sign-in before it shows the map", () => {
    mockRouter.canDismiss.mockReturnValue(true);
    const order: string[] = [];
    mockRouter.dismissAll.mockImplementation(() => order.push("dismissAll"));
    mockRouter.replace.mockImplementation((href: string) => order.push(`replace ${href}`));

    showMap();

    expect(order).toEqual(["dismissAll", "replace /map"]);
  });

  it("only replaces the sign-in when it is the only screen", () => {
    mockRouter.canDismiss.mockReturnValue(false);

    showMap();

    expect(mockRouter.dismissAll).not.toHaveBeenCalled();
    expect(mockRouter.replace).toHaveBeenCalledWith("/map");
  });
});

describe("redirectSystemPath", () => {
  it("keeps the current screen for the GitHub sign-in callback", () => {
    expect(redirectSystemPath({ path: "community-cares://?code=abc&state=xyz", initial: false })).toBeNull();
    expect(redirectSystemPath({ path: "/?state=xyz&code=abc", initial: false })).toBeNull();
    expect(redirectSystemPath({ path: "/--/?code=abc&state=xyz", initial: false })).toBeNull();
  });

  it("keeps the current screen for a GitHub error callback", () => {
    for (const path of [
      "community-cares://?error=access_denied&error_description=denied&state=xyz",
      "/?state=xyz&error=redirect_uri_mismatch",
      "/--/?error=application_suspended&state=xyz",
    ]) {
      expect(redirectSystemPath({ path, initial: false })).toBeNull();
    }
  });

  it("lets the launch screen handle a cold start through the callback", () => {
    for (const path of ["community-cares://?code=abc&state=xyz", "community-cares://?error=access_denied&state=xyz"]) {
      expect(redirectSystemPath({ path, initial: true })).toBe(path);
    }
  });

  it("keeps every other link", () => {
    for (const path of [
      "community-cares://map",
      "/profile",
      "/?code=abc",
      "/?state=xyz",
      "/?code=&state=xyz",
      "/?error=access_denied",
      "/?error=&state=xyz",
      "/?error_description=denied&state=xyz",
    ]) {
      expect(redirectSystemPath({ path, initial: false })).toBe(path);
    }
  });
});
