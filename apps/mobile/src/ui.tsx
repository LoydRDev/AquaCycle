import { ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

export const colors = {
  ink: "#102F35",
  muted: "#647A7D",
  brand: "#087F80",
  darkBrand: "#063A43",
  pale: "#EDF7F5",
  border: "#D6E5E2",
  white: "#FFFFFF",
  good: "#18A26B",
  caution: "#E39722",
  danger: "#D74C4C",
  background: "#F5F9F8"
};

export function Card({ children, style }: { children: ReactNode; style?: object }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <View style={styles.sectionRow}>
      <Text style={styles.sectionTitle}>{children}</Text>
      {action}
    </View>
  );
}

export function Badge({ text, tone = "good" }: { text: string; tone?: "good" | "caution" | "danger" | "neutral" }) {
  const toneColor = tone === "good" ? colors.good : tone === "caution" ? colors.caution : tone === "danger" ? colors.danger : colors.muted;
  return (
    <View style={[styles.badge, { backgroundColor: `${toneColor}18` }]}>
      <View style={[styles.dot, { backgroundColor: toneColor }]} />
      <Text style={[styles.badgeText, { color: toneColor }]}>{text}</Text>
    </View>
  );
}

export function Button({ label, onPress, secondary, disabled }: { label: string; onPress: () => void; secondary?: boolean; disabled?: boolean }) {
  return (
    <Pressable disabled={disabled} onPress={onPress} style={[styles.button, secondary && styles.secondaryButton, disabled && styles.disabled]}>
      <Text style={[styles.buttonText, secondary && styles.secondaryButtonText]}>{label}</Text>
    </Pressable>
  );
}

export function Loading() {
  return <ActivityIndicator color={colors.brand} size="large" style={{ marginTop: 30 }} />;
}

export function ErrorNotice({ message }: { message: string }) {
  return (
    <Card style={{ backgroundColor: "#FFF2F2" }}>
      <Text style={{ color: colors.danger }}>{message}</Text>
    </Card>
  );
}

export const styles = StyleSheet.create({
  card: {
    padding: 16,
    borderRadius: 18,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 12
  },
  sectionRow: {
    marginTop: 20,
    marginBottom: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center"
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.ink
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    borderRadius: 20,
    paddingVertical: 6,
    paddingHorizontal: 10
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  badgeText: { fontWeight: "700", fontSize: 12 },
  button: {
    backgroundColor: colors.brand,
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: 14,
    alignItems: "center",
    marginTop: 10
  },
  buttonText: { color: colors.white, fontWeight: "700", fontSize: 15 },
  secondaryButton: { backgroundColor: colors.pale },
  secondaryButtonText: { color: colors.brand },
  disabled: { opacity: 0.5 }
});
