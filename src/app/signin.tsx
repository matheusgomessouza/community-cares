import { useContext, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as WebBrowser from "expo-web-browser";
import { makeRedirectUri, useAuthRequest } from "expo-auth-session";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import UserCheck from "lucide-react-native/icons/user-check";

import AuthenticationContext from "@contexts/authentication";
import { GITHUB_SCOPES } from "@services/github-auth";
import { showMap } from "@services/navigation";
import { HeroMap } from "@components/HeroMap";
import { Button } from "@components/ui/Button";
import { CheckboxRow } from "@components/ui/CheckboxRow";
import { Dialog } from "@components/ui/Dialog";
import { Logo } from "@components/ui/Logo";
import { useI18n } from "@i18n/index";
import { font, fontSize, radius, shadow, space, type ColorPalette } from "@theme/tokens";
import { useTheme, useThemedStyles } from "@theme/useTheme";
import { env } from "../env";
import { ADULT_TEXT_VERSION } from "@constants/legal";
import { openLegalDocument } from "@services/legal";

WebBrowser.maybeCompleteAuthSession();

const discovery = {
  authorizationEndpoint: "https://github.com/login/oauth/authorize",
  tokenEndpoint: "https://github.com/login/oauth/access_token",
  revocationEndpoint: `https://github.com/settings/connections/applications/${env.EXPO_PUBLIC_CLIENT_ID}`,
};

export default function SignInScreen() {
  const { color } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const {
    codeExchange,
    showSignInError,
    setShowSignInError,
    isAuthenticating,
    isUserAuthenticated,
  } = useContext(AuthenticationContext);
  const [request, response, signInWithGithub] = useAuthRequest(
    {
      clientId: env.EXPO_PUBLIC_CLIENT_ID ? env.EXPO_PUBLIC_CLIENT_ID : "",
      scopes: GITHUB_SCOPES,
      redirectUri: makeRedirectUri({
        scheme: "community-cares",
        // @ts-expect-error: useProxy is not typed in makeRedirectUri options but required for Expo Go
        useProxy: true,
      }),
    },
    discovery
  );
  const { t, locale } = useI18n();
  // ADR-002: the whole app is for adults. The person confirms before each
  // sign-in, and the server stores the date and the text version.
  const [adultConfirmed, setAdultConfirmed] = useState(false);
  const [githubError, setGithubError] = useState(false);

  useEffect(() => {
    if (response?.type === "success") {
      const { code } = response.params;
      const codeVerifier = request?.codeVerifier;
      if (code && codeVerifier && adultConfirmed) {
        codeExchange(code, codeVerifier, ADULT_TEXT_VERSION);
      }
    }
    // A cancel on the GitHub page needs no message: the person chose it.
    if (response?.type === "error" && response.error?.code !== "access_denied") {
      console.error("The GitHub sign-in returned an error", response.error?.code);
      setGithubError(true);
      setShowSignInError(true);
    }
  }, [response]);

  useEffect(() => {
    if (isUserAuthenticated) {
      showMap();
    }
  }, [isUserAuthenticated]);

  function closeError() {
    setShowSignInError(false);
    setGithubError(false);
  }

  function retry() {
    closeError();
    if (adultConfirmed) signInWithGithub();
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <View style={styles.hero}>
        <HeroMap />
        <Logo />
        <Text style={styles.headline} accessibilityRole="header">
          {t("signIn.headline")}
        </Text>
        <Text style={styles.body}>{t("signIn.body")}</Text>
      </View>

      <SafeAreaView edges={["bottom"]} style={styles.sheet}>
        <Text style={styles.sheetTitle} accessibilityRole="header">
          {t("signIn.title")}
        </Text>
        <CheckboxRow
          label={t("signIn.adultConfirm")}
          checked={adultConfirmed}
          onToggle={() => setAdultConfirmed((value) => !value)}
          Icon={UserCheck}
        />
        <Button
          testID="sign-in-github"
          variant="secondary"
          size="provider"
          label={isAuthenticating ? t("signIn.githubLoading") : t("signIn.github")}
          loading={isAuthenticating}
          disabled={!request || !adultConfirmed}
          leading={<FontAwesome name="github" size={20} color={color.text.primary} />}
          onPress={() => signInWithGithub()}
        />
        <Text testID="sign-in-legal" style={styles.legal}>
          {t("signIn.legalPrefix")}
          <Text
            style={styles.legalLink}
            accessibilityRole="link"
            onPress={() => openLegalDocument(locale, "terms", color.action.default)}
          >
            {t("legal.terms")}
          </Text>
          {t("signIn.legalAnd")}
          <Text
            style={styles.legalLink}
            accessibilityRole="link"
            onPress={() => openLegalDocument(locale, "privacy", color.action.default)}
          >
            {t("legal.privacy")}
          </Text>
          {t("signIn.legalSuffix")}
        </Text>
      </SafeAreaView>

      <Dialog
        testID="sign-in-error"
        visible={showSignInError}
        title={t("signIn.errorTitle")}
        body={githubError ? t("signIn.githubErrorBody") : t("signIn.errorBody")}
        onRequestClose={closeError}
        actions={
          <>
            <Button label={t("signIn.retry")} onPress={retry} />
            <Button
              variant="ghost"
              label={t("common.close")}
              onPress={closeError}
            />
          </>
        }
      />
    </SafeAreaView>
  );
}

const makeStyles = (color: ColorPalette) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: color.surface.brandTint,
  },
  hero: {
    flex: 1,
    gap: space[4],
    paddingTop: space[8],
    paddingHorizontal: space[6],
    paddingBottom: space[6],
  },
  headline: {
    fontFamily: font.brand,
    fontSize: fontSize.display,
    color: color.text.primary,
  },
  body: {
    fontFamily: font.regular,
    fontSize: fontSize.body,
    lineHeight: 24,
    color: color.text.onBrandTint,
  },
  sheet: {
    gap: 14,
    paddingTop: space[6],
    paddingHorizontal: space[6],
    paddingBottom: space[4],
    backgroundColor: color.surface.raised,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    ...shadow(color),
  },
  sheetTitle: {
    fontFamily: font.bold,
    fontSize: fontSize.h3,
    color: color.text.primary,
  },
  legal: {
    fontFamily: font.regular,
    fontSize: fontSize.caption,
    lineHeight: 18,
    color: color.text.secondary,
    textAlign: "center",
  },
  // An inline link inside a sentence is exempt from the 44 px target
  // (WCAG 2.5.8), so the line keeps its text size.
  legalLink: {
    fontFamily: font.bold,
    color: color.action.default,
    textDecorationLine: "underline",
  },
});
