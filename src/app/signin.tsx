import { useContext, useEffect, useState } from "react";
import { useRouter } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as WebBrowser from "expo-web-browser";
import { makeRedirectUri, useAuthRequest } from "expo-auth-session";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import { UserCheck } from "lucide-react-native";

import AuthenticationContext from "@contexts/authentication";
import { GITHUB_SCOPES } from "@services/github-auth";
import { HeroMap } from "@components/HeroMap";
import { Button } from "@components/ui/Button";
import { CheckboxRow } from "@components/ui/CheckboxRow";
import { Dialog } from "@components/ui/Dialog";
import { Logo } from "@components/ui/Logo";
import { useI18n } from "@i18n/index";
import { color, font, fontSize, neutral, radius, shadow, space } from "@theme/tokens";
import { env } from "env";
import { ADULT_TEXT_VERSION } from "@constants/legal";

WebBrowser.maybeCompleteAuthSession();

const discovery = {
  authorizationEndpoint: "https://github.com/login/oauth/authorize",
  tokenEndpoint: "https://github.com/login/oauth/access_token",
  revocationEndpoint: `https://github.com/settings/connections/applications/${env.EXPO_PUBLIC_CLIENT_ID}`,
};

export default function SignInScreen() {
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
  const router = useRouter();
  const { t } = useI18n();
  // ADR-002: the whole app is for adults. The person confirms before each
  // sign-in, and the server stores the date and the text version.
  const [adultConfirmed, setAdultConfirmed] = useState(false);

  useEffect(() => {
    if (response?.type === "success") {
      const { code } = response.params;
      const codeVerifier = request?.codeVerifier;
      if (code && codeVerifier && adultConfirmed) {
        codeExchange(code, codeVerifier, ADULT_TEXT_VERSION);
      }
    }
  }, [response]);

  useEffect(() => {
    if (isUserAuthenticated) {
      router.navigate("/map");
    }
  }, [isUserAuthenticated, router]);

  function retry() {
    setShowSignInError(false);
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
          leading={<FontAwesome name="github" size={20} color={neutral[900]} />}
          onPress={() => signInWithGithub()}
        />
      </SafeAreaView>

      <Dialog
        testID="sign-in-error"
        visible={showSignInError}
        title={t("signIn.errorTitle")}
        body={t("signIn.errorBody")}
        onRequestClose={() => setShowSignInError(false)}
        actions={
          <>
            <Button label={t("signIn.retry")} onPress={retry} />
            <Button
              variant="ghost"
              label={t("common.close")}
              onPress={() => setShowSignInError(false)}
            />
          </>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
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
    color: neutral[900],
  },
  body: {
    fontFamily: font.regular,
    fontSize: fontSize.body,
    lineHeight: 24,
    color: neutral[800],
  },
  sheet: {
    gap: 14,
    paddingTop: space[6],
    paddingHorizontal: space[6],
    paddingBottom: space[4],
    backgroundColor: color.surface.raised,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    ...shadow,
  },
  sheetTitle: {
    fontFamily: font.bold,
    fontSize: fontSize.h3,
    color: color.text.primary,
  },
});
