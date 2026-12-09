import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";

import { encodeBarcodeBars } from "../services/walletService";

interface BarcodeViewProps {
  digits: string;
  height?: number;
}

export const BarcodeView: React.FC<BarcodeViewProps> = ({ digits, height = 48 }) => {
  const segments = useMemo(() => encodeBarcodeBars(digits), [digits]);

  return (
    <View style={styles.container}>
      <View style={[styles.barsRow, { height }]}>
        {segments.map((seg, idx) => (
          <View
            key={idx}
            style={{
              width: seg.width,
              height,
              backgroundColor: seg.dark ? "#111111" : "#FFF7FA",
            }}
          />
        ))}
      </View>
      <Text style={styles.digitsText}>{digits}</Text>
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
});
