import React from "react";
import { Platform, Share, StyleSheet, Text, View } from "react-native";

import { KUPONGO_THEME } from "../theme/gta6Theme";
import { AppIcon } from "./AppIcon";
import { PressableScale } from "./AppleUI";

interface AppErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

interface AppErrorBoundaryProps {
  children: React.ReactNode;
}

export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = {
    hasError: false,
    errorMessage: "",
  };

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: (error?.message || "Ismeretlen hiba").slice(0, 240),
    };
  }

  componentDidCatch(_error: Error, _info: React.ErrorInfo): void {
    // No silent third-party telemetry is sent; user can share diagnostics explicitly.
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: "" });
  };

  private handleShareError = () => {
    const message = [
      "Kupongo hibajelentés",
      `Platform: ${Platform.OS}`,
      `Hiba: ${this.state.errorMessage || "Ismeretlen hiba"}`,
    ].join("\n");
    Share.share({ title: "Kupongo hibajelentés", message }).catch(() => {});
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <View style={styles.root}>
        <View style={styles.card}>
          <View style={styles.iconCircle}>
            <AppIcon
              name="warning"
              size={24}
              color={KUPONGO_THEME.colors.gold}
            />
          </View>
          <Text style={styles.title}>Valami váratlan történt</Text>
          <Text style={styles.body}>
            A Kupongo megjelenítése hibába ütközött. A mentett hűségkártyáid és
            beállításaid biztonságban maradtak a készülékeden.
          </Text>
          {this.state.errorMessage ? (
            <Text style={styles.code} numberOfLines={3}>
              {this.state.errorMessage}
            </Text>
          ) : null}

          <PressableScale
            haptic="light"
            onPress={this.handleReset}
            style={styles.fullWidth}
            contentStyle={styles.primaryBtn}
          >
            <AppIcon name="refresh" size={16} color="#09090F" />
            <Text style={styles.primaryBtnText}>Alkalmazás újratöltése</Text>
          </PressableScale>

          <PressableScale
            haptic="selection"
            onPress={this.handleShareError}
            style={styles.fullWidth}
            contentStyle={styles.secondaryBtn}
          >
            <AppIcon
              name="external"
              size={15}
              color={KUPONGO_THEME.colors.textIvory}
            />
            <Text style={styles.secondaryBtnText}>Hibajelentés megosztása</Text>
          </PressableScale>
        </View>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: KUPONGO_THEME.colors.bgMidnight,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  card: {
    width: "100%",
    maxWidth: 400,
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    borderRadius: KUPONGO_THEME.radii.xl,
    padding: 24,
    alignItems: "center",
    gap: 12,
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: KUPONGO_THEME.colors.warningBg,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderGold,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  title: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: -0.3,
    textAlign: "center",
  },
  body: {
    color: KUPONGO_THEME.colors.textDusk,
    ...KUPONGO_THEME.typography.subhead,
    textAlign: "center",
  },
  code: {
    width: "100%",
    color: KUPONGO_THEME.colors.textMuted,
    fontSize: 12,
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    backgroundColor: KUPONGO_THEME.colors.bgElevated,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    overflow: "hidden",
  },
  fullWidth: {
    width: "100%",
  },
  primaryBtn: {
    minHeight: 46,
    borderRadius: 14,
    backgroundColor: KUPONGO_THEME.colors.turquoise,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 4,
  },
  primaryBtnText: {
    color: "#09090F",
    fontSize: 15,
    fontWeight: "700",
  },
  secondaryBtn: {
    minHeight: 44,
    borderRadius: 14,
    backgroundColor: KUPONGO_THEME.colors.bgElevated,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  secondaryBtnText: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 14,
    fontWeight: "600",
  },
});
