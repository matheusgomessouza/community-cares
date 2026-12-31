import { useContext } from "react";
import { StyleSheet, Text, View } from "react-native";
import Settings from "lucide-react-native/icons/settings";

import PreferencesContext from "@contexts/preferences";
import { SectionTitle } from "@components/ui/SectionTitle";
import { SegmentedControl } from "@components/ui/SegmentedControl";
import { useI18n } from "@i18n/index";
import type { LanguagePreference, ThemePreference } from "@services/preferences";
import { font, fontSize, radius, space, type ColorPalette } from "@theme/tokens";
import { useThemedStyles } from "@theme/useTheme";

export function PreferencesSection() {
  const styles = useThemedStyles(makeStyles);
  const { t } = useI18n();
  const { language, theme, setLanguage, setTheme } = useContext(PreferencesContext);

  return (
    <View testID="preferences" style={styles.section}>
      <SectionTitle Icon={Settings} title={t("preferences.title")} />
      <View style={styles.card}>
        <View style={styles.group}>
          <Text style={styles.label}>{t("preferences.language")}</Text>
          <SegmentedControl<LanguagePreference>
            testID="preferences-language"
            kind="choice"
            accessibilityLabel={t("preferences.language")}
            value={language}
            onChange={setLanguage}
            options={[
              { value: "auto", label: t("preferences.auto") },
              { value: "pt-BR", label: t("preferences.portuguese") },
              { value: "en", label: t("preferences.english") },
            ]}
          />
          <Text style={styles.hint}>{t("preferences.languageHint")}</Text>
        </View>
        <View style={styles.group}>
          <Text style={styles.label}>{t("preferences.theme")}</Text>
          <SegmentedControl<ThemePreference>
            testID="preferences-theme"
            kind="choice"
            accessibilityLabel={t("preferences.theme")}
            value={theme}
            onChange={setTheme}
            options={[
              { value: "auto", label: t("preferences.auto") },
              { value: "light", label: t("preferences.light") },
              { value: "dark", label: t("preferences.dark") },
            ]}
          />
          <Text style={styles.hint}>{t("preferences.themeHint")}</Text>
        </View>
      </View>
    </View>
  );
}

const makeStyles = (color: ColorPalette) => StyleSheet.create({
  section: {
    gap: space[3],
  },
  card: {
    gap: space[5],
    padding: space[4],
    borderWidth: 1,
    borderColor: color.border.default,
    borderRadius: radius.lg,
    backgroundColor: color.surface.raised,
  },
  group: {
    gap: space[2],
  },
  label: {
    fontFamily: font.semibold,
    fontSize: fontSize.small,
    color: color.text.primary,
  },
  hint: {
    fontFamily: font.regular,
    fontSize: fontSize.caption,
    color: color.text.secondary,
  },
});
