import React, { useEffect, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { OnlineCouponCard } from "../components/OnlineCouponCard";
import { SavingsRankCard } from "../components/SavingsRankCard";
import { LOYALTY_BRAND_PRESETS } from "../data/malls";
import { testApiHealth } from "../services/apiClient";
import { isDemoLoyaltyCard } from "../services/appRedirectService";
import { GTA6_THEME } from "../theme/gta6Theme";
import {
  LoyaltyCard,
  OnlineCategory,
  OnlineCoupon,
  RadarSettings,
  SavingsStats,
} from "../types/coupon";

interface WalletScreenProps {
  stats: SavingsStats;
  loyaltyCards: LoyaltyCard[];
  savedCoupons: OnlineCoupon[];
  savedIds: string[];
  copiedCode: string | null;
  settings: RadarSettings;
  prefillCardRequest?: { brandName: string; requestId: number } | null;
  onUpdateSettings: (next: RadarSettings) => void;
  onClearCooldowns: () => void;
  onOpenLoyaltyCard: (card: LoyaltyCard) => void;
  onOpenScanner: () => void;
  onOpenOnboarding: () => void;
  onAddLoyaltyCard: (input: {
    brandName: string;
    cardNumber: string;
    accentHex?: string;
    note?: string;
  }) => void;
  onDeleteLoyaltyCard: (cardId: string) => void;
  onCopyCode: (coupon: OnlineCoupon) => void;
  onToggleSave: (couponId: string) => void;
  onVote: (couponId: string, worked: boolean) => void;
  onRedeemOnlineCoupon: (coupon: OnlineCoupon) => void;
  onSubmitCoupon: (input: {
    storeName: string;
    category: OnlineCategory;
    discountLabel: string;
    title: string;
    code: string;
    minSpendHuf: number;
  }) => void;
}

const RADIUS_CHOICES = [50, 100, 150, 250, 300];
const COOLDOWN_CHOICES = [
  { hours: 0, label: "0ó Teszt" },
  { hours: 4, label: "4 óra" },
  { hours: 12, label: "12 óra" },
  { hours: 24, label: "24 óra" },
];
const SUBMIT_CATS: OnlineCategory[] = [
  "Elektronika",
  "Szépség & Drogéria",
  "Divat",
  "Étel & Kiszállítás",
  "Sport & Otthon",
  "Utazás",
];

export const WalletScreen: React.FC<WalletScreenProps> = ({
  stats,
  loyaltyCards,
  savedCoupons,
  savedIds,
  copiedCode,
  settings,
  prefillCardRequest,
  onUpdateSettings,
  onClearCooldowns,
  onOpenLoyaltyCard,
  onOpenScanner,
  onOpenOnboarding,
  onAddLoyaltyCard,
  onDeleteLoyaltyCard,
  onCopyCode,
  onToggleSave,
  onVote,
  onRedeemOnlineCoupon,
  onSubmitCoupon,
}) => {
  // Törzsvásárlói kártya űrlap
  const [showAddCard, setShowAddCard] = useState(false);
  const [cardBrand, setCardBrand] = useState("dm Active Beauty");
  const [cardNumber, setCardNumber] = useState("");
  const [cardNote, setCardNote] = useState("");

  useEffect(() => {
    if (prefillCardRequest?.brandName) {
      setCardBrand(prefillCardRequest.brandName);
      setShowAddCard(true);
    }
  }, [prefillCardRequest]);

  // Backend API teszt állapot
  const [apiInput, setApiInput] = useState(settings.apiBaseUrl);
  const [apiTestStatus, setApiTestStatus] = useState<string>("");
  const [isTestingApi, setIsTestingApi] = useState(false);

  // Közösségi kupon beküldő
  const [storeName, setStoreName] = useState("");
  const [discountLabel, setDiscountLabel] = useState("-15%");
  const [title, setTitle] = useState("");
  const [code, setCode] = useState("");
  const [category, setCategory] = useState<OnlineCategory>("Elektronika");
  const [submitNote, setSubmitNote] = useState("");

  const handleAddCard = () => {
    if (!cardBrand.trim() || !cardNumber.trim()) {
      return;
    }
    const preset = LOYALTY_BRAND_PRESETS.find(
      (p) => p.brandName.toLowerCase() === cardBrand.trim().toLowerCase()
    );
    onAddLoyaltyCard({
      brandName: cardBrand.trim(),
      cardNumber: cardNumber.trim(),
      accentHex: preset?.accentHex,
      note: cardNote.trim() || preset?.defaultNote,
    });
    setCardNumber("");
    setCardNote("");
    setShowAddCard(false);
  };

  const handleTestApi = async () => {
    setIsTestingApi(true);
    try {
      const cleaned = apiInput.trim();
      onUpdateSettings({ ...settings, apiBaseUrl: cleaned });
      const res = await testApiHealth(cleaned);
      setApiTestStatus(res.message);
    } finally {
      setIsTestingApi(false);
    }
  };

  const handleSubmit = () => {
    if (!storeName.trim() || !title.trim() || !code.trim()) {
      setSubmitNote("Töltsd ki a bolt nevét, leírást és kuponkódot!");
      return;
    }
    onSubmitCoupon({
      storeName,
      category,
      discountLabel,
      title,
      code,
      minSpendHuf: 0,
    });
    setStoreName("");
    setTitle("");
    setCode("");
    setSubmitNote("Beküldve (+50 XP) és hozzáadva az Ellenőrzött Online listához! ✓");
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Vice Street Cred & Megtakarítás HUD */}
      <SavingsRankCard stats={stats} />

      {/* Törzsvásárlói Kártya Tárca */}
      <View style={styles.sectionHeaderRow}>
        <Text style={[styles.sectionTitle, styles.sectionHeaderTitle]}>
          Törzsvásárlói Kártyáim ({loyaltyCards.length})
        </Text>
        <View style={styles.cardActionsRow}>
          <TouchableOpacity style={styles.scanActionBtn} onPress={onOpenScanner}>
            <Text style={styles.scanActionText}>📷 Szkennelés</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.smallActionBtn}
            onPress={() => setShowAddCard((p) => !p)}
          >
            <Text style={styles.smallActionText}>
              {showAddCard ? "Bezár" : "+ Új kártya"}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {showAddCard && (
        <View style={[styles.panel, { marginBottom: 12 }]}>
          <Text style={styles.label}>Gyors márka választás</Text>
          <ScrollView
            horizontal
            nestedScrollEnabled
            showsHorizontalScrollIndicator={false}
            style={styles.horizontalScroll}
            contentContainerStyle={styles.catPickRow}
          >
            {LOYALTY_BRAND_PRESETS.map((p) => (
              <TouchableOpacity
                key={p.brandName}
                style={[styles.radBtn, cardBrand === p.brandName && styles.radBtnActive]}
                onPress={() => setCardBrand(p.brandName)}
              >
                <Text
                  style={[
                    styles.radText,
                    cardBrand === p.brandName && styles.radTextActive,
                  ]}
                >
                  {p.brandName}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <TextInput
            value={cardBrand}
            onChangeText={setCardBrand}
            placeholder="Márka neve (pl. dm Active Beauty)"
            placeholderTextColor={GTA6_THEME.colors.textMuted}
            style={styles.input}
          />
          <TextInput
            value={cardNumber}
            onChangeText={setCardNumber}
            placeholder="Vonalkód / kártyaszám (pl. 5990004407781)"
            placeholderTextColor={GTA6_THEME.colors.textMuted}
            style={styles.input}
          />
          <TextInput
            value={cardNote}
            onChangeText={setCardNote}
            placeholder="Megjegyzés (opcionális)"
            placeholderTextColor={GTA6_THEME.colors.textMuted}
            style={styles.input}
          />
          <TouchableOpacity style={styles.submitBtn} onPress={handleAddCard}>
            <Text style={styles.submitBtnText}>+ Kártya mentése a tárcába</Text>
          </TouchableOpacity>
        </View>
      )}

      <ScrollView
        horizontal
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        style={styles.horizontalScroll}
        contentContainerStyle={styles.cardsCarousel}
      >
        {loyaltyCards.map((card) => {
          const isDemo = isDemoLoyaltyCard(card);
          return (
            <TouchableOpacity
              key={card.id}
              activeOpacity={0.85}
              style={[styles.loyaltyTile, { borderColor: card.accentHex }]}
              onPress={() => onOpenLoyaltyCard(card)}
            >
              <View style={styles.tileTop}>
                <View style={[styles.tileAvatar, { backgroundColor: card.accentHex }]}>
                  <Text style={styles.tileAvatarText}>{card.brandShort}</Text>
                </View>
                <View style={styles.tileTopRight}>
                  {isDemo && (
                    <View style={styles.tileDemoPill}>
                      <Text style={styles.tileDemoText}>MINTA</Text>
                    </View>
                  )}
                  <TouchableOpacity
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    onPress={() => onDeleteLoyaltyCard(card.id)}
                  >
                    <Text style={styles.tileDelete}>✕</Text>
                  </TouchableOpacity>
                </View>
              </View>
              <Text style={styles.tileBrand} numberOfLines={1}>
                {card.brandName}
              </Text>
              <Text style={styles.tileCode} numberOfLines={1}>
                {card.cardNumber}
              </Text>
              <Text style={styles.tileHint} numberOfLines={1}>
                {isDemo ? "Minta • cseréld le!" : "Vonalkód megnyitása →"}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Helyalapú értesítési & Anti-spam beállítások */}
      <Text style={[styles.sectionTitle, { marginTop: 18 }]}>
        Radar, Okosóra &amp; Backend
      </Text>
      <View style={styles.panel}>
        <TouchableOpacity style={styles.wizardBtn} onPress={onOpenOnboarding}>
          <Text style={styles.wizardBtnText}>
            📍 GPS &amp; Okosóra engedély-varázsló megnyitása
          </Text>
        </TouchableOpacity>

        <Text style={styles.label}>Észlelési sugár az üzletek körül</Text>
        <View style={styles.radiusRow}>
          {RADIUS_CHOICES.map((r) => {
            const active = settings.radiusMeters === r;
            return (
              <TouchableOpacity
                key={r}
                style={[styles.radBtn, active && styles.radBtnActive]}
                onPress={() => onUpdateSettings({ ...settings, radiusMeters: r })}
              >
                <Text style={[styles.radText, active && styles.radTextActive]}>
                  {r} m
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.cooldownHeader}>
          <Text style={styles.label}>Anti-spam értesítési cooldown (ugyanaz a bolt)</Text>
          <TouchableOpacity onPress={onClearCooldowns}>
            <Text style={styles.clearLink}>Történet törlése</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.radiusRow}>
          {COOLDOWN_CHOICES.map((c) => {
            const active = settings.cooldownHours === c.hours;
            return (
              <TouchableOpacity
                key={c.hours}
                style={[styles.radBtn, active && styles.radBtnActive]}
                onPress={() =>
                  onUpdateSettings({ ...settings, cooldownHours: c.hours })
                }
              >
                <Text style={[styles.radText, active && styles.radTextActive]}>
                  {c.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.switchRow}>
          <View style={styles.switchLabelWrap}>
            <Text style={styles.switchTitle}>Pláza összefoglaló mód</Text>
            <Text style={styles.switchSub}>
              Westend / Allee / Etele / Debrecen / Győr / Szeged belépéskor összesítő kártya.
            </Text>
          </View>
          <Switch
            value={settings.mallSummaryEnabled}
            onValueChange={(val) =>
              onUpdateSettings({ ...settings, mallSummaryEnabled: val })
            }
            trackColor={{ false: "#2D274A", true: GTA6_THEME.colors.turquoise }}
            thumbColor={GTA6_THEME.colors.textIvory}
          />
        </View>

        <View style={styles.switchRow}>
          <View style={styles.switchLabelWrap}>
            <Text style={styles.switchTitle}>Háttér &amp; Okosóra értesítések</Text>
            <Text style={styles.switchSub}>
              Zárt képernyőnél Apple Watch-ra / Wear OS-re is küldi a gyorsgombokat.
            </Text>
          </View>
          <Switch
            value={settings.backgroundAlertsEnabled}
            onValueChange={(val) =>
              onUpdateSettings({ ...settings, backgroundAlertsEnabled: val })
            }
            trackColor={{ false: "#2D274A", true: GTA6_THEME.colors.turquoise }}
            thumbColor={GTA6_THEME.colors.textIvory}
          />
        </View>

        <Text style={styles.label}>Kupongo Backend API URL (opcionális)</Text>
        <View style={styles.twoCol}>
          <TextInput
            value={apiInput}
            onChangeText={setApiInput}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="http://192.168.0.10:8000"
            placeholderTextColor={GTA6_THEME.colors.textMuted}
            style={[styles.input, { flex: 1, minWidth: 0 }]}
          />
          <TouchableOpacity
            style={styles.apiTestBtn}
            onPress={handleTestApi}
            disabled={isTestingApi}
          >
            <Text style={styles.apiTestBtnText}>
              {isTestingApi ? "..." : "Teszt"}
            </Text>
          </TouchableOpacity>
        </View>
        {Boolean(apiTestStatus) && (
          <Text style={styles.noteText}>{apiTestStatus}</Text>
        )}
      </View>

      {/* Mentett kuponok */}
      <Text style={[styles.sectionTitle, { marginTop: 18 }]}>
        Mentett Kuponjaim ({savedCoupons.length})
      </Text>
      {savedCoupons.length === 0 ? (
        <View style={styles.panel}>
          <Text style={styles.emptyText}>
            Még nincs mentett kuponod. Az Online fülön a ☆ Ment gombbal tehetsz ide kódokat.
          </Text>
        </View>
      ) : (
        savedCoupons.map((c) => (
          <OnlineCouponCard
            key={c.id}
            coupon={c}
            isSaved={savedIds.includes(c.id)}
            isCopied={copiedCode === c.code}
            onCopyCode={onCopyCode}
            onToggleSave={onToggleSave}
            onVote={onVote}
            onRedeem={onRedeemOnlineCoupon}
          />
        ))
      )}

      {/* Közösségi kupon beküldése */}
      <Text style={[styles.sectionTitle, { marginTop: 18 }]}>
        Új Kupon Beküldése (+50 XP)
      </Text>
      <View style={styles.panel}>
        <TextInput
          value={storeName}
          onChangeText={setStoreName}
          placeholder="Üzlet vagy webáruház neve (pl. Müller, eMAG)"
          placeholderTextColor={GTA6_THEME.colors.textMuted}
          style={styles.input}
        />
        <View style={styles.twoCol}>
          <TextInput
            value={discountLabel}
            onChangeText={setDiscountLabel}
            placeholder="Kedvezmény (-20%)"
            placeholderTextColor={GTA6_THEME.colors.textMuted}
            style={[styles.input, { flex: 1, minWidth: 0 }]}
          />
          <TextInput
            value={code}
            onChangeText={setCode}
            autoCapitalize="characters"
            placeholder="Kuponkód"
            placeholderTextColor={GTA6_THEME.colors.textMuted}
            style={[styles.input, { flex: 1, minWidth: 0 }]}
          />
        </View>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="Rövid leírás (pl. 15% minden parfümre)"
          placeholderTextColor={GTA6_THEME.colors.textMuted}
          style={styles.input}
        />
        <ScrollView
          horizontal
          nestedScrollEnabled
          showsHorizontalScrollIndicator={false}
          style={styles.horizontalScroll}
          contentContainerStyle={styles.catPickRow}
        >
          {SUBMIT_CATS.map((cat) => (
            <TouchableOpacity
              key={cat}
              style={[styles.radBtn, category === cat && styles.radBtnActive]}
              onPress={() => setCategory(cat)}
            >
              <Text style={[styles.radText, category === cat && styles.radTextActive]}>
                {cat}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <TouchableOpacity style={styles.submitBtn} onPress={handleSubmit}>
          <Text style={styles.submitBtnText}>+ Kupon beküldése (+50 XP)</Text>
        </TouchableOpacity>
        {Boolean(submitNote) && <Text style={styles.noteText}>{submitNote}</Text>}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: "100%",
    minWidth: 0,
    backgroundColor: GTA6_THEME.colors.bgMidnight,
  },
  content: {
    padding: 14,
    paddingBottom: 34,
    width: "100%",
  },
  horizontalScroll: {
    width: "100%",
    maxWidth: "100%",
  },
  sectionHeaderRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
    rowGap: 8,
    gap: 8,
  },
  sectionHeaderTitle: {
    marginBottom: 0,
    flexShrink: 1,
  },
  cardActionsRow: {
    flexDirection: "row",
    flexShrink: 0,
    gap: 6,
  },
  sectionTitle: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 16,
    fontWeight: "800",
    marginBottom: 8,
  },
  scanActionBtn: {
    backgroundColor: GTA6_THEME.colors.bgElevated,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderTurquoise,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  scanActionText: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 12,
    fontWeight: "800",
  },
  smallActionBtn: {
    backgroundColor: GTA6_THEME.colors.hotPink,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  smallActionText: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 12,
    fontWeight: "800",
  },
  wizardBtn: {
    backgroundColor: GTA6_THEME.colors.bgElevated,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderPink,
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 12,
    alignItems: "center",
  },
  wizardBtnText: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 12,
    fontWeight: "800",
  },
  cardsCarousel: {
    gap: 10,
    paddingBottom: 4,
  },
  loyaltyTile: {
    width: 168,
    backgroundColor: GTA6_THEME.colors.bgTwilight,
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
  },
  tileTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  tileAvatar: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  tileAvatarText: {
    color: "#090714",
    fontSize: 12,
    fontWeight: "900",
  },
  tileTopRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  tileDemoPill: {
    backgroundColor: GTA6_THEME.colors.warningBg,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderGold,
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  tileDemoText: {
    color: GTA6_THEME.colors.gold,
    fontSize: 9,
    fontWeight: "900",
  },
  tileDelete: {
    color: GTA6_THEME.colors.textMuted,
    fontSize: 14,
    fontWeight: "800",
  },
  tileBrand: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 14,
    fontWeight: "900",
  },
  tileCode: {
    color: GTA6_THEME.colors.gold,
    fontSize: 11,
    fontWeight: "700",
    marginTop: 2,
    letterSpacing: 0.6,
  },
  tileHint: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 11,
    fontWeight: "800",
    marginTop: 8,
  },
  panel: {
    backgroundColor: GTA6_THEME.colors.bgTwilight,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderSubtle,
    borderRadius: GTA6_THEME.radii.md,
    padding: 14,
    gap: 10,
  },
  label: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 12,
    fontWeight: "700",
  },
  cooldownHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  clearLink: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 11,
    fontWeight: "800",
  },
  radiusRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  radBtn: {
    backgroundColor: GTA6_THEME.colors.bgElevated,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderSubtle,
    borderRadius: 8,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  radBtnActive: {
    backgroundColor: GTA6_THEME.colors.hotPink,
    borderColor: GTA6_THEME.colors.hotPink,
  },
  radText: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 12,
    fontWeight: "700",
  },
  radTextActive: {
    color: GTA6_THEME.colors.textIvory,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: GTA6_THEME.colors.borderSubtle,
    gap: 10,
  },
  switchLabelWrap: {
    flex: 1,
    minWidth: 0,
  },
  switchTitle: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 13,
    fontWeight: "700",
  },
  switchSub: {
    color: GTA6_THEME.colors.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  emptyText: {
    color: GTA6_THEME.colors.textMuted,
    fontSize: 13,
  },
  twoCol: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    width: "100%",
    minWidth: 0,
  },
  input: {
    minWidth: 0,
    backgroundColor: GTA6_THEME.colors.bgInset,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderSubtle,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: GTA6_THEME.colors.textIvory,
    fontSize: 13,
  },
  apiTestBtn: {
    backgroundColor: GTA6_THEME.colors.turquoise,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  apiTestBtnText: {
    color: "#090714",
    fontSize: 12,
    fontWeight: "900",
  },
  catPickRow: {
    gap: 6,
  },
  submitBtn: {
    backgroundColor: GTA6_THEME.colors.turquoise,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: "center",
  },
  submitBtnText: {
    color: "#090714",
    fontSize: 13,
    fontWeight: "900",
  },
  noteText: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 12,
    fontWeight: "700",
  },
});
