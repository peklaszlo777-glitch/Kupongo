import React, { useEffect, useState } from "react";
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { AppIcon } from "../components/AppIcon";
import { OnlineCouponCard } from "../components/OnlineCouponCard";
import { SavingsRankCard } from "../components/SavingsRankCard";
import { resolveLoyaltyImageUri } from "../services/loyaltyImageStorage";
import { GTA6_THEME } from "../theme/gta6Theme";
import {
  LoyaltyCard,
  OnlineCategory,
  OnlineCoupon,
  SavingsStats,
} from "../types/coupon";

interface WalletScreenProps {
  stats: SavingsStats;
  loyaltyCards: LoyaltyCard[];
  savedCoupons: OnlineCoupon[];
  savedIds: string[];
  copiedCode: string | null;
  onOpenLoyaltyCard: (card: LoyaltyCard) => void;
  onRequestCardUpload: (brandName?: string) => void;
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

const SUBMIT_CATS: OnlineCategory[] = [
  "Elektronika",
  "Szépség & Drogéria",
  "Divat",
  "Étel & Kiszállítás",
  "Sport & Otthon",
  "Utazás",
];

const LoyaltyCardTile: React.FC<{
  card: LoyaltyCard;
  onPress: () => void;
}> = ({ card, onPress }) => {
  const [imageUri, setImageUri] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    resolveLoyaltyImageUri(card.imageUri)
      .then((uri) => {
        if (active) setImageUri(uri);
      })
      .catch(() => {
        if (active) setImageUri(null);
      });
    return () => {
      active = false;
    };
  }, [card.imageUri]);

  return (
    <TouchableOpacity
      activeOpacity={0.84}
      style={[styles.loyaltyTile, { borderColor: card.accentHex }]}
      onPress={onPress}
    >
      <View style={styles.tilePreview}>
        {imageUri ? (
          <Image source={{ uri: imageUri }} style={styles.tilePreviewImage} resizeMode="contain" />
        ) : (
          <View style={styles.tilePreviewEmpty}>
            <AppIcon name="image" size={22} color={GTA6_THEME.colors.textMuted} />
            <Text style={styles.tilePreviewEmptyText}>Kép hozzáadása</Text>
          </View>
        )}
      </View>
      <View style={styles.tileBrandRow}>
        <View style={[styles.tileAvatar, { backgroundColor: card.accentHex }]}>
          <Text style={styles.tileAvatarText}>{card.brandShort}</Text>
        </View>
        <Text style={styles.tileBrand} numberOfLines={1}>{card.brandName}</Text>
      </View>
      <Text style={styles.tileHint} numberOfLines={1}>
        {imageUri ? "Eredeti kártyakép megnyitása" : "Koppints a kép feltöltéséhez"}
      </Text>
    </TouchableOpacity>
  );
};

export const WalletScreen: React.FC<WalletScreenProps> = ({
  stats,
  loyaltyCards,
  savedCoupons,
  savedIds,
  copiedCode,
  onOpenLoyaltyCard,
  onRequestCardUpload,
  onDeleteLoyaltyCard,
  onCopyCode,
  onToggleSave,
  onVote,
  onRedeemOnlineCoupon,
  onSubmitCoupon,
}) => {
  // Közösségi kupon beküldő
  const [storeName, setStoreName] = useState("");
  const [discountLabel, setDiscountLabel] = useState("-15%");
  const [title, setTitle] = useState("");
  const [code, setCode] = useState("");
  const [category, setCategory] = useState<OnlineCategory>("Elektronika");
  const [submitNote, setSubmitNote] = useState("");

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
    setSubmitNote("Beküldve és hozzáadva az Ellenőrzött Online listához! ✓");
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Törzsvásárlói Tárca Összesítő */}
      <SavingsRankCard
        stats={stats}
        cardsCount={loyaltyCards.length}
        savedCouponsCount={savedCoupons.length}
      />

      {/* Törzsvásárlói Kártya Tárca */}
      <View style={styles.sectionHeaderRow}>
        <Text style={[styles.sectionTitle, styles.sectionHeaderTitle]}>
          Törzsvásárlói Kártyáim ({loyaltyCards.length})
        </Text>
        <View style={styles.cardActionsRow}>
          <TouchableOpacity
            style={styles.smallActionBtn}
            onPress={() => onRequestCardUpload()}
          >
            <AppIcon name="add" size={17} color="#090714" />
            <Text style={styles.smallActionText}>Új kártya</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        horizontal
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        style={styles.horizontalScroll}
        contentContainerStyle={styles.cardsCarousel}
      >
        {loyaltyCards.map((card) => (
          <LoyaltyCardTile
            key={card.id}
            card={card}
            onPress={() => onOpenLoyaltyCard(card)}
          />
        ))}
      </ScrollView>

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
        Új Kupon Beküldése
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
          <Text style={styles.submitBtnText}>+ Kupon beküldése</Text>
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
  smallActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: GTA6_THEME.colors.hotPink,
    borderRadius: 11,
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  smallActionText: {
    color: "#090714",
    fontSize: 12,
    fontWeight: "800",
  },
  cardsCarousel: {
    gap: 10,
    paddingBottom: 4,
  },
  loyaltyTile: {
    width: 196,
    backgroundColor: GTA6_THEME.colors.bgSurface,
    borderWidth: 1,
    borderRadius: 16,
    padding: 10,
  },
  tilePreview: {
    height: 92,
    width: "100%",
    borderRadius: 10,
    backgroundColor: "#08070D",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  tilePreviewImage: { width: "100%", height: "100%" },
  tilePreviewEmpty: { alignItems: "center", gap: 5 },
  tilePreviewEmptyText: { color: GTA6_THEME.colors.textMuted, fontSize: 10 },
  tileBrandRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 10 },
  tileAvatar: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  tileAvatarText: {
    color: "#090714",
    fontSize: 12,
    fontWeight: "900",
  },
  tileBrand: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 13,
    fontWeight: "800",
    flex: 1,
  },
  tileHint: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 10,
    fontWeight: "700",
    marginTop: 8,
  },
  radBtn: {
    backgroundColor: GTA6_THEME.colors.bgElevated,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderSubtle,
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  radBtnActive: {
    backgroundColor: GTA6_THEME.colors.hotPink,
    borderColor: GTA6_THEME.colors.hotPink,
  },
  radText: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 11,
    fontWeight: "700",
  },
  radTextActive: {
    color: GTA6_THEME.colors.textIvory,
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
