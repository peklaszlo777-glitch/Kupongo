import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";

import { encodeBarcodeBars } from "../services/walletService";

interface BarcodeViewProps {
  digits: string;
  height?: number;
  compact?: boolean;
}

export const BarcodeView: React.FC<BarcodeViewProps> = ({
  digits,
  height = 48,
  compact = false,
}) => {
  const segments = useMemo(() => encodeBarcodeBars(digits), [digits]);
  const scale = compact ? 0.62 : 1;

  return (
    <View style={[styles.container, compact && styles.containerCompact]}>
      <View style={[styles.barsRow, { height }]}>
        {segments.map((seg, idx) => (
          <View
            key={idx}
            style={{
              width: Math.max(0.8, seg.width * scale),
              height,
              backgroundColor: seg.dark ? "#111111" : "#FFF7FA",
            }}
          />
        ))}
      </View>
      <Text
        style={[styles.digitsText, compact && styles.digitsTextCompact]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {digits}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#FFF7FA",
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignItems: "center",
  },
  containerCompact: {
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  barsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    maxWidth: "100%",
  },
  digitsText: {
    color: "#1B172B",
    fontSize: 12,
    fontWeight: "800",
    marginTop: 6,
    letterSpacing: 3,
    fontVariant: ["tabular-nums"],
  },
  digitsTextCompact: {
    fontSize: 10,
    marginTop: 4,
    letterSpacing: 1.5,
  },
});
