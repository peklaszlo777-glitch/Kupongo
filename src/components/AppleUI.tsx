import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AccessibilityRole,
  AccessibilityState,
  Animated,
  Dimensions,
  LayoutChangeEvent,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from "react-native";

import { useReducedMotion } from "../hooks/useReducedMotion";
import {
  hapticLight,
  hapticSelection,
  hapticSuccess,
} from "../services/hapticsService";
import {
  KUPONGO_THEME,
  projectMomentum,
  rubberbandDistance,
} from "../theme/gta6Theme";
import { AppIcon, AppIconName } from "./AppIcon";

type HapticKind = "none" | "selection" | "light" | "success";

interface PressableScaleProps {
  children: React.ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  scaleTo?: number;
  haptic?: HapticKind;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  hitSlop?: number | { top?: number; bottom?: number; left?: number; right?: number };
  accessibilityRole?: AccessibilityRole;
  accessibilityLabel?: string;
  accessibilityState?: AccessibilityState;
}

/**
 * Apple-style tactile button with instant pointer-down feedback and interruptible
 * spring release. Respects system reduced-motion preferences.
 */
export const PressableScale: React.FC<PressableScaleProps> = ({
  children,
  onPress,
  disabled = false,
  scaleTo = 0.97,
  haptic = "none",
  style,
  contentStyle,
  hitSlop,
  accessibilityRole = "button",
  accessibilityLabel,
  accessibilityState,
}) => {
  const reducedMotion = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;
  const opacity = useRef(new Animated.Value(1)).current;

  const fireHaptic = () => {
    if (haptic === "selection") hapticSelection();
    else if (haptic === "light") hapticLight();
    else if (haptic === "success") hapticSuccess();
  };

  const handlePressIn = () => {
    if (disabled) return;
    if (reducedMotion) {
      Animated.timing(opacity, {
        toValue: 0.72,
        duration: 80,
        useNativeDriver: Platform.OS !== "web",
      }).start();
      return;
    }
    Animated.parallel([
      Animated.spring(scale, {
        toValue: scaleTo,
        ...KUPONGO_THEME.motion.springPress,
      }),
      Animated.timing(opacity, {
        toValue: 0.88,
        duration: 85,
        useNativeDriver: Platform.OS !== "web",
      }),
    ]).start();
  };

  const handlePressOut = () => {
    if (reducedMotion) {
      Animated.timing(opacity, {
        toValue: 1,
        duration: 120,
        useNativeDriver: Platform.OS !== "web",
      }).start();
      return;
    }
    Animated.parallel([
      Animated.spring(scale, {
        toValue: 1,
        ...KUPONGO_THEME.motion.springDefault,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 130,
        useNativeDriver: Platform.OS !== "web",
      }),
    ]).start();
  };

  const handlePress = () => {
    if (disabled) return;
    fireHaptic();
    onPress?.();
  };

  return (
    <Pressable
      disabled={disabled}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onPress={handlePress}
      hitSlop={hitSlop}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={accessibilityState}
      style={style}
    >
      <Animated.View
        style={[
          contentStyle,
          {
            opacity: disabled ? 0.52 : opacity,
            transform: reducedMotion ? [] : [{ scale }],
          },
        ]}
      >
        {children}
      </Animated.View>
    </Pressable>
  );
};

interface LiquidGlassViewProps {
  children: React.ReactNode;
  variant?: "nav" | "control" | "sheet";
  style?: StyleProp<ViewStyle>;
  pointerEvents?: "auto" | "none" | "box-none" | "box-only";
}

/**
 * Liquid Glass floating chrome surface — strictly reserved for floating navigation,
 * map/floating controls, and transient overlays (never content cards).
 */
export const LiquidGlassView: React.FC<LiquidGlassViewProps> = ({
  children,
  variant = "control",
  style,
  pointerEvents,
}) => {
  const webGlassStyle =
    Platform.OS === "web"
      ? ({
          backdropFilter:
            variant === "nav"
              ? "blur(26px) saturate(185%)"
              : "blur(20px) saturate(175%)",
          WebkitBackdropFilter:
            variant === "nav"
              ? "blur(26px) saturate(185%)"
              : "blur(20px) saturate(175%)",
        } as unknown as ViewStyle)
      : undefined;

  return (
    <View
      pointerEvents={pointerEvents}
      style={[
        variant === "nav"
          ? styles.glassNav
          : variant === "sheet"
            ? styles.glassSheet
            : styles.glassControl,
        webGlassStyle,
        style,
      ]}
    >
      {children}
    </View>
  );
};

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: AppIconName;
}

interface SegmentedControlProps<T extends string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  style?: StyleProp<ViewStyle>;
}

/**
 * Apple-style segmented control with an interruptible spring-sliding glass thumb.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  style,
}: SegmentedControlProps<T>) {
  const reducedMotion = useReducedMotion();
  const [trackWidth, setTrackWidth] = useState(0);
  const activeIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value)
  );
  const slideAnim = useRef(new Animated.Value(activeIndex)).current;

  useEffect(() => {
    if (reducedMotion) {
      slideAnim.setValue(activeIndex);
      return;
    }
    Animated.spring(slideAnim, {
      toValue: activeIndex,
      ...KUPONGO_THEME.motion.springSegment,
    }).start();
  }, [activeIndex, reducedMotion, slideAnim]);

  const innerPadding = 3;
  const segmentWidth =
    trackWidth > innerPadding * 2
      ? (trackWidth - innerPadding * 2) / Math.max(1, options.length)
      : 0;

  const translateX = slideAnim.interpolate({
    inputRange: options.map((_, i) => i),
    outputRange: options.map((_, i) => i * segmentWidth),
  });

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    if (w > 0 && Math.abs(w - trackWidth) > 1) {
      setTrackWidth(w);
    }
  };

  return (
    <View style={[styles.segmentTrack, style]} onLayout={handleLayout}>
      {segmentWidth > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.segmentThumb,
            {
              width: segmentWidth,
              transform: [{ translateX }],
            },
          ]}
        />
      ) : null}
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            style={styles.segmentItem}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => {
              if (!selected) {
                hapticSelection();
                onChange(option.value);
              }
            }}
          >
            {option.icon ? (
              <AppIcon
                name={option.icon}
                size={15}
                color={
                  selected
                    ? KUPONGO_THEME.colors.turquoise
                    : KUPONGO_THEME.colors.textDusk
                }
              />
            ) : null}
            <Text
              style={[
                styles.segmentLabel,
                selected && styles.segmentLabelActive,
              ]}
              numberOfLines={1}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

interface AppleSheetProps {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  maxHeightPct?: `${number}%`;
  showGrabber?: boolean;
}

/**
 * Interruptible, velocity-aware bottom sheet following Apple's Designing Fluid Interfaces:
 * - Synchronized dimming scrim
 * - 1:1 finger tracking on drag handle
 * - Rubber-banding upward resistance
 * - Momentum projection (`projectMomentum`) + velocity handoff on release
 * - Graceful opacity cross-fade under reduced motion
 */
export const AppleSheet: React.FC<AppleSheetProps> = ({
  visible,
  onClose,
  children,
  maxHeightPct = "88%",
  showGrabber = true,
}) => {
  const reducedMotion = useReducedMotion();
  const [rendered, setRendered] = useState(visible);
  const screenHeight = Dimensions.get("window").height || 760;
  const closedOffset = Math.min(620, Math.round(screenHeight * 0.72));

  const translateY = useRef(new Animated.Value(visible ? 0 : closedOffset)).current;
  const scrimOpacity = useRef(new Animated.Value(visible ? 1 : 0)).current;
  const isClosingRef = useRef(false);

  const dismissAnimated = (velocityPxPerSec = 0) => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;
    hapticLight();

    if (reducedMotion) {
      Animated.timing(scrimOpacity, {
        toValue: 0,
        duration: KUPONGO_THEME.motion.reducedFadeMs,
        useNativeDriver: Platform.OS !== "web",
      }).start(() => {
        isClosingRef.current = false;
        setRendered(false);
        onClose();
      });
      return;
    }

    Animated.parallel([
      Animated.spring(translateY, {
        toValue: closedOffset,
        velocity: Math.max(0.5, velocityPxPerSec / 400),
        damping: 30,
        stiffness: 320,
        mass: 0.9,
        overshootClamping: true,
        useNativeDriver: Platform.OS !== "web",
      }),
      Animated.timing(scrimOpacity, {
        toValue: 0,
        duration: 190,
        useNativeDriver: Platform.OS !== "web",
      }),
    ]).start(() => {
      isClosingRef.current = false;
      setRendered(false);
      onClose();
    });
  };

  useEffect(() => {
    if (visible) {
      isClosingRef.current = false;
      setRendered(true);
      if (reducedMotion) {
        translateY.setValue(0);
        scrimOpacity.setValue(0);
        Animated.timing(scrimOpacity, {
          toValue: 1,
          duration: KUPONGO_THEME.motion.reducedFadeMs,
          useNativeDriver: Platform.OS !== "web",
        }).start();
      } else {
        translateY.setValue(closedOffset);
        scrimOpacity.setValue(0);
        Animated.parallel([
          Animated.spring(translateY, {
            toValue: 0,
            ...KUPONGO_THEME.motion.springSheet,
          }),
          Animated.timing(scrimOpacity, {
            toValue: 1,
            duration: 210,
            useNativeDriver: Platform.OS !== "web",
          }),
        ]).start();
      }
    } else if (rendered && !isClosingRef.current) {
      if (reducedMotion) {
        Animated.timing(scrimOpacity, {
          toValue: 0,
          duration: KUPONGO_THEME.motion.reducedFadeMs,
          useNativeDriver: Platform.OS !== "web",
        }).start(() => setRendered(false));
      } else {
        Animated.parallel([
          Animated.timing(translateY, {
            toValue: closedOffset,
            duration: 180,
            useNativeDriver: Platform.OS !== "web",
          }),
          Animated.timing(scrimOpacity, {
            toValue: 0,
            duration: 180,
            useNativeDriver: Platform.OS !== "web",
          }),
        ]).start(() => setRendered(false));
      }
    }
  }, [visible, reducedMotion, closedOffset, rendered, scrimOpacity, translateY]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 6,
        onPanResponderMove: (_, g) => {
          if (reducedMotion) return;
          if (g.dy >= 0) {
            translateY.setValue(g.dy);
            const progress = Math.max(0, 1 - g.dy / (closedOffset * 0.9));
            scrimOpacity.setValue(progress);
          } else {
            // Progressive rubber-banding when pulling upward past the natural resting position
            translateY.setValue(rubberbandDistance(g.dy, 220, 0.42));
          }
        },
        onPanResponderRelease: (_, g) => {
          const velocityPxPerSec = g.vy * 1000;
          const projected = g.dy + projectMomentum(velocityPxPerSec, 0.994);
          if (projected > 130 || g.dy > 110) {
            dismissAnimated(velocityPxPerSec);
          } else {
            Animated.parallel([
              Animated.spring(translateY, {
                toValue: 0,
                velocity: velocityPxPerSec / 500,
                ...KUPONGO_THEME.motion.springDefault,
              }),
              Animated.timing(scrimOpacity, {
                toValue: 1,
                duration: 160,
                useNativeDriver: Platform.OS !== "web",
              }),
            ]).start();
          }
        },
      }),
    [closedOffset, reducedMotion, scrimOpacity, translateY]
  );

  if (!rendered) return null;

  return (
    <Modal
      visible={rendered}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={() => dismissAnimated(0)}
    >
      <View style={styles.sheetOverlay}>
        <Animated.View
          style={[styles.sheetScrim, { opacity: scrimOpacity }]}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            accessibilityLabel="Bezárás"
            onPress={() => dismissAnimated(0)}
          />
        </Animated.View>

        <Animated.View
          style={[
            styles.sheetContainer,
            KUPONGO_THEME.shadows.sheetShadow,
            {
              maxHeight: maxHeightPct,
              opacity: reducedMotion ? scrimOpacity : 1,
              transform: reducedMotion ? [] : [{ translateY }],
            },
          ]}
        >
          {showGrabber ? (
            <View
              style={styles.grabberHitArea}
              {...panResponder.panHandlers}
            >
              <View style={styles.grabberPill} />
            </View>
          ) : null}
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  glassNav: {
    backgroundColor: KUPONGO_THEME.colors.bgGlass,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.glassHighlight,
    ...KUPONGO_THEME.shadows.floatingGlass,
  },
  glassControl: {
    backgroundColor: KUPONGO_THEME.colors.bgGlassControl,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderStrong,
    ...KUPONGO_THEME.shadows.subtleCard,
  },
  glassSheet: {
    backgroundColor: KUPONGO_THEME.colors.bgGlassOpaque,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderStrong,
  },
  segmentTrack: {
    flexDirection: "row",
    position: "relative",
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    borderRadius: 14,
    padding: 3,
    alignItems: "center",
  },
  segmentThumb: {
    position: "absolute",
    top: 3,
    bottom: 3,
    left: 3,
    borderRadius: 11,
    backgroundColor: KUPONGO_THEME.colors.bgElevated,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.glassHighlight,
  },
  segmentItem: {
    flex: 1,
    minHeight: 36,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 10,
    zIndex: 2,
  },
  segmentLabel: {
    color: KUPONGO_THEME.colors.textDusk,
    fontSize: 13,
    fontWeight: "600",
    letterSpacing: -0.1,
  },
  segmentLabelActive: {
    color: KUPONGO_THEME.colors.textIvory,
  },
  sheetOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    alignItems: "center",
  },
  sheetScrim: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(4, 4, 9, 0.72)",
  },
  sheetContainer: {
    width: "100%",
    maxWidth: 460,
    backgroundColor: KUPONGO_THEME.colors.bgTwilight,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderStrong,
    overflow: "hidden",
  },
  grabberHitArea: {
    width: "100%",
    alignItems: "center",
    paddingTop: 10,
    paddingBottom: 6,
  },
  grabberPill: {
    width: 38,
    height: 4.5,
    borderRadius: 999,
    backgroundColor: "rgba(255, 255, 255, 0.24)",
  },
});
