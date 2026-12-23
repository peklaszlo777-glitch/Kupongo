import React, { useEffect, useState } from "react";
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { AppIcon } from "../components/AppIcon";
import { PressableScale } from "../components/AppleUI";
import { OnlineCouponCard } from "../components/OnlineCouponCard";
import { SavingsRankCard } from "../components/SavingsRankCard";
import { hapticSuccess } from "../services/hapticsService";
import { resolveLoyaltyImageUri } from "../services/loyaltyImageStorage";
import { KUPONGO_THEME } from "../theme/gta6Theme";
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
  onOpenBackup?: () => void;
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

const LoyaltyCardRow: React.FC<{
  card: LoyaltyCard;
  isLast: boolean;
  onPress: () => void;
}> = ({ card, isLast, onPress }) => {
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
    <View>
      <PressableScale
        haptic="light"
        scaleTo={0.985}
        onPress={onPress}
        accessibilityLabel={`${card.brandName} hűségkártya megnyitása`}
        contentStyle={styles.cardRow}
      >
        <View style={[styles.cardAccentBar, { backgroundColor: card.accentHex }]} />

        {/* Változatlan eredeti kártyakép előnézet — soha nincs szintetikus vonalkód */}
        <View style={[styles.cardThumb, !imageUri && styles.cardThumbEmpty]}>
          {imageUri ? (
            <Image
              source={{ uri: imageUri }}
              style={styles.cardThumbImg}
              resizeMode="contain"
            />
          ) : (
            <View
              style={[
                styles.cardThumbFallback,
                { backgroundColor: card.accentHex },
              ]}
            >
              <Text style={styles.cardThumbMonogram}>{card.brandShort}</Text>
            </View>
          )}
        </View>

        <View style={styles.cardInfo}>
          <Text style={styles.cardBrand} numberOfLines={1}>
            {card.brandName}
          </Text>
          <Text style={styles.cardSub} numberOfLines={1}>
            {imageUri
              ? card.note || "Eredeti kártyakép · 1 koppintás a kasszánál"
              : "Koppints az eredeti kártyakép feltöltéséhez"}
          </Text>
        </View>

        <View style={styles.cardTrailing}>
          {imageUri ? (
            <View style={styles.originalBadge}>
              <Text style={styles.originalBadgeText}>Kép</Text>
            </View>
          ) : null}
          <AppIcon
            name="chevron-right"
            size={17}
            color={KUPONGO_THEME.colors.textMuted}
          />
        </View>
      </PressableScale>
      {!isLast ? <View style={styles.rowSeparator} /> : null}
    </View>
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
  onDeleteLoyaltyCard: _onDeleteLoyaltyCard,
  onOpenBackup,
  onCopyCode,
  onToggleSave,
  onVote,
  onRedeemOnlineCoupon,
  onSubmitCoupon,
}) => {
  const [cardSearch, setCardSearch] = useState("");
  // Közösségi kupon beküldő (összecsukható, hogy a tárca letisztult maradjon)
  const [showSubmitForm, setShowSubmitForm] = useState(false);
  const [storeName, setStoreName] = useState("");
  const [discountLabel, setDiscountLabel] = useState("-15%");
  const [title, setTitle] = useState("");
  const [code, setCode] = useState("");
  const [category, setCategory] = useState<OnlineCategory>("Elektronika");
  const [submitNote, setSubmitNote] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  const normalizedCardQuery = cardSearch.trim().toLowerCase();
  const visibleLoyaltyCards = normalizedCardQuery
    ? loyaltyCards.filter(
        (c) =>
          c.brandName.toLowerCase().includes(normalizedCardQuery) ||
          c.note.toLowerCase().includes(normalizedCardQuery) ||
          c.matchKeywords.some((k) => k.toLowerCase().includes(normalizedCardQuery))
      )
    : loyaltyCards;

  const handleSubmit = () => {
    if (!storeName.trim() || !title.trim() || !code.trim()) {
      setSubmitNote({
        kind: "error",
        text: "Add meg az üzlet nevét, a kedvezmény leírását és a kuponkódot.",
      });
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
    hapticSuccess();
    setStoreName("");
    setTitle("");
    setCode("");
    setSubmitNote({
      kind: "success",
      text: "Beküldve és hozzáadva az Online kuponok közé.",
    });
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Apple Large Title fejléc + gyors kártyafeltöltés */}
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text style={styles.eyebrow}>DIGITÁLIS TÁRCA</Text>
          <Text style={styles.pageTitle}>Tárca</Text>
        </View>
        <PressableScale
          haptic="light"
          onPress={() => onRequestCardUpload()}
          accessibilityLabel="Új hűségkártya hozzáadása"
          contentStyle={styles.addCardBtn}
        >
          <AppIcon name="add" size={17} color="#09090F" />
          <Text style={styles.addCardBtnText}>Új kártya</Text>
        </PressableScale>
      </View>

      {/* Nyugodt összegző sáv */}
      <SavingsRankCard
        stats={stats}
        cardsCount={loyaltyCards.length}
        savedCouponsCount={savedCoupons.length}
      />

      {/* 1. Szekció: Saját hűségkártyák (eredeti fotók, elkülönítve a promóciós kuponoktól) */}
      <View style={styles.sectionBlock}>
        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleRow}>
            <View style={styles.sectionBadgeTurquoise}>
              <AppIcon
                name="card"
                size={14}
                color={KUPONGO_THEME.colors.turquoise}
              />
            </View>
            <View>
              <Text style={styles.sectionTitle}>Hűségkártyák</Text>
              <Text style={styles.sectionSub}>
                Saját eredeti kártyaképeid · helyben tárolva
              </Text>
            </View>
          </View>
          <Text style={[styles.sectionCount, KUPONGO_THEME.typography.tabular]}>
            {loyaltyCards.length}
          </Text>
        </View>

        {loyaltyCards.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <AppIcon
                name="card"
                size={22}
                color={KUPONGO_THEME.colors.turquoise}
              />
            </View>
            <Text style={styles.emptyTitle}>Nincs még hűségkártyád</Text>
            <Text style={styles.emptyDesc}>
              Töltsd fel a klubkártyád eredeti fotóját vagy képernyőképét — a pénztárnál teljes képernyőn, egy koppintással nyitható.
            </Text>
            <PressableScale
              haptic="light"
              onPress={() => onRequestCardUpload()}
              contentStyle={styles.emptyPrimaryBtn}
            >
              <AppIcon name="add" size={16} color="#09090F" />
              <Text style={styles.emptyPrimaryBtnText}>Hűségkártya hozzáadása</Text>
            </PressableScale>
          </View>
        ) : (
          <View style={styles.walletListWrap}>
            {loyaltyCards.length >= 6 ? (
              <View style={styles.cardSearchBox}>
                <AppIcon name="search" size={15} color={KUPONGO_THEME.colors.textMuted} />
                <TextInput
                  value={cardSearch}
                  onChangeText={setCardSearch}
                  placeholder="Kártya keresése..."
                  placeholderTextColor={KUPONGO_THEME.colors.textMuted}
                  style={styles.cardSearchInput}
                />
                {cardSearch.length > 0 ? (
                  <PressableScale
                    haptic="selection"
                    onPress={() => setCardSearch("")}
                    hitSlop={8}
                    accessibilityLabel="Keresés törlése"
                  >
                    <AppIcon name="close" size={14} color={KUPONGO_THEME.colors.textMuted} />
                  </PressableScale>
                ) : null}
              </View>
            ) : null}

            <View style={styles.groupedSurface}>
              {visibleLoyaltyCards.length === 0 ? (
                <View style={styles.emptyCompact}>
                  <Text style={styles.emptyCompactText}>
                    Nincs ilyen nevű hűségkártya.
                  </Text>
                </View>
              ) : (
                visibleLoyaltyCards.map((card, index) => (
                  <LoyaltyCardRow
                    key={card.id}
                    card={card}
                    isLast={index === visibleLoyaltyCards.length - 1}
                    onPress={() => onOpenLoyaltyCard(card)}
                  />
                ))
              )}
            </View>

            {loyaltyCards.length >= 2 && onOpenBackup ? (
              <PressableScale
                haptic="selection"
                onPress={onOpenBackup}
                contentStyle={styles.backupHintRow}
              >
                <AppIcon
                  name="shield"
                  size={14}
                  color={KUPONGO_THEME.colors.turquoise}
                />
                <Text style={styles.backupHintText}>
                  A kártyák csak ezen a készüléken vannak — érdemes menteni őket a Profil fülön.
                </Text>
                <AppIcon
                  name="chevron-right"
                  size={14}
                  color={KUPONGO_THEME.colors.textMuted}
                />
              </PressableScale>
            ) : null}
          </View>
        )}
      </View>

      {/* 2. Szekció: Mentett promóciós kuponok */}
      <View style={styles.sectionBlock}>
        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleRow}>
            <View style={styles.sectionBadgePink}>
              <AppIcon
                name="tag"
                size={14}
                color={KUPONGO_THEME.colors.hotPink}
              />
            </View>
            <View>
              <Text style={styles.sectionTitle}>Mentett kuponok</Text>
              <Text style={styles.sectionSub}>
                Promóciós kedvezmények és kuponkódok
              </Text>
            </View>
          </View>
          <Text style={[styles.sectionCount, KUPONGO_THEME.typography.tabular]}>
            {savedCoupons.length}
          </Text>
        </View>

        {savedCoupons.length === 0 ? (
          <View style={styles.emptyCompact}>
            <Text style={styles.emptyCompactText}>
              Még nincs mentett kuponod. Az Online fülön a könyvjelző ikonnal tehetsz ide ajánlatokat.
            </Text>
          </View>
        ) : (
          <View style={styles.couponStack}>
            {savedCoupons.map((c) => (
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
            ))}
          </View>
        )}
      </View>

      {/* 3. Szekció: Közösségi kupon beküldése (összecsukható disclosure sor) */}
      <View style={styles.sectionBlock}>
        <View style={styles.groupedSurface}>
          <PressableScale
            haptic="selection"
            scaleTo={0.99}
            onPress={() => setShowSubmitForm((prev) => !prev)}
            accessibilityLabel="Új kupon beküldése"
            contentStyle={styles.disclosureRow}
          >
            <View style={styles.disclosureIcon}>
              <AppIcon
                name="sparkles"
                size={16}
                color={KUPONGO_THEME.colors.gold}
              />
            </View>
            <View style={styles.disclosureTextCol}>
              <Text style={styles.disclosureTitle}>Új kupon beküldése</Text>
              <Text style={styles.disclosureSub}>
                Találtál működő kedvezménykódot? Add hozzá a listához.
              </Text>
            </View>
            <AppIcon
              name={showSubmitForm ? "chevron-up" : "chevron-down"}
              size={17}
              color={KUPONGO_THEME.colors.textMuted}
            />
          </PressableScale>

          {showSubmitForm ? (
            <View style={styles.formBody}>
              <TextInput
                value={storeName}
                onChangeText={setStoreName}
                placeholder="Üzlet vagy webáruház neve (pl. Müller, eMAG)"
                placeholderTextColor={KUPONGO_THEME.colors.textMuted}
                style={styles.input}
              />
              <View style={styles.twoCol}>
                <TextInput
                  value={discountLabel}
                  onChangeText={setDiscountLabel}
                  placeholder="Kedvezmény (-20%)"
                  placeholderTextColor={KUPONGO_THEME.colors.textMuted}
                  style={[styles.input, styles.flexInput]}
                />
                <TextInput
                  value={code}
                  onChangeText={setCode}
                  autoCapitalize="characters"
                  placeholder="Kuponkód"
                  placeholderTextColor={KUPONGO_THEME.colors.textMuted}
                  style={[styles.input, styles.flexInput]}
                />
              </View>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="Rövid leírás (pl. 15% minden parfümre)"
                placeholderTextColor={KUPONGO_THEME.colors.textMuted}
                style={styles.input}
              />
              <ScrollView
                horizontal
                nestedScrollEnabled
                showsHorizontalScrollIndicator={false}
                style={styles.horizontalScroll}
                contentContainerStyle={styles.catPickRow}
              >
                {SUBMIT_CATS.map((cat) => {
                  const selected = category === cat;
                  return (
                    <PressableScale
                      key={cat}
                      haptic="selection"
                      onPress={() => setCategory(cat)}
                      contentStyle={[
                        styles.catChip,
                        selected && styles.catChipActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.catChipText,
                          selected && styles.catChipTextActive,
                        ]}
                      >
                        {cat}
                      </Text>
                    </PressableScale>
                  );
                })}
              </ScrollView>

              <PressableScale
                haptic="light"
                onPress={handleSubmit}
                contentStyle={styles.submitBtn}
              >
                <AppIcon name="add" size={16} color="#09090F" />
                <Text style={styles.submitBtnText}>Kupon beküldése</Text>
              </PressableScale>

              {submitNote ? (
                <Text
                  style={[
                    styles.noteText,
                    submitNote.kind === "error" && styles.noteError,
                  ]}
                >
                  {submitNote.text}
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: "100%",
    minWidth: 0,
    backgroundColor: KUPONGO_THEME.colors.bgMidnight,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 112,
    gap: 18,
    width: "100%",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 12,
  },
  headerText: {
    flex: 1,
    minWidth: 0,
  },
  eyebrow: {
    ...KUPONGO_THEME.typography.eyebrow,
    color: KUPONGO_THEME.colors.turquoise,
  },
  pageTitle: {
    ...KUPONGO_THEME.typography.largeTitle,
    color: KUPONGO_THEME.colors.textIvory,
    marginTop: 2,
  },
  addCardBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: KUPONGO_THEME.colors.turquoise,
    borderRadius: KUPONGO_THEME.radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  addCardBtnText: {
    color: "#09090F",
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: -0.1,
  },
  sectionBlock: {
    gap: 10,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingHorizontal: 2,
  },
  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  sectionBadgeTurquoise: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: KUPONGO_THEME.colors.successBg,
  },
  sectionBadgePink: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: KUPONGO_THEME.colors.dangerBg,
  },
  sectionTitle: {
    ...KUPONGO_THEME.typography.sectionTitle,
    color: KUPONGO_THEME.colors.textIvory,
  },
  sectionSub: {
    ...KUPONGO_THEME.typography.footnote,
    color: KUPONGO_THEME.colors.textMuted,
    marginTop: 1,
  },
  sectionCount: {
    ...KUPONGO_THEME.typography.subhead,
    color: KUPONGO_THEME.colors.textMuted,
    fontWeight: "600",
  },
  groupedSurface: {
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderRadius: KUPONGO_THEME.radii.lg,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    overflow: "hidden",
  },
  walletListWrap: {
    gap: 10,
  },
  cardSearchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
  },
  cardSearchInput: {
    flex: 1,
    minWidth: 0,
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 14,
    paddingVertical: 6,
  },
  backupHintRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
  },
  backupHintText: {
    flex: 1,
    ...KUPONGO_THEME.typography.footnote,
    color: KUPONGO_THEME.colors.textDusk,
    lineHeight: 16,
  },
  cardRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    paddingRight: 14,
    paddingLeft: 12,
  },
  cardAccentBar: {
    width: 3.5,
    height: 44,
    borderRadius: 999,
    flexShrink: 0,
  },
  cardThumb: {
    width: 72,
    height: 48,
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
    padding: 4,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    flexShrink: 0,
  },
  cardThumbEmpty: {
    backgroundColor: KUPONGO_THEME.colors.bgElevated,
    padding: 0,
  },
  cardThumbImg: {
    width: "100%",
    height: "100%",
  },
  cardThumbFallback: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  cardThumbMonogram: {
    color: "#09090F",
    fontSize: 15,
    fontWeight: "800",
  },
  cardInfo: {
    flex: 1,
    minWidth: 0,
  },
  cardBrand: {
    ...KUPONGO_THEME.typography.cardTitle,
    color: KUPONGO_THEME.colors.textIvory,
  },
  cardSub: {
    ...KUPONGO_THEME.typography.footnote,
    color: KUPONGO_THEME.colors.textDusk,
    marginTop: 2,
  },
  cardTrailing: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 0,
  },
  originalBadge: {
    backgroundColor: KUPONGO_THEME.colors.successBg,
    borderRadius: KUPONGO_THEME.radii.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  originalBadgeText: {
    ...KUPONGO_THEME.typography.caption,
    color: KUPONGO_THEME.colors.turquoise,
  },
  rowSeparator: {
    height: 1,
    marginLeft: 99,
    backgroundColor: KUPONGO_THEME.colors.borderSubtle,
  },
  emptyCard: {
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderRadius: KUPONGO_THEME.radii.lg,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    padding: 20,
    alignItems: "center",
    gap: 8,
  },
  emptyIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: KUPONGO_THEME.colors.successBg,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  emptyTitle: {
    ...KUPONGO_THEME.typography.cardTitle,
    color: KUPONGO_THEME.colors.textIvory,
    textAlign: "center",
  },
  emptyDesc: {
    ...KUPONGO_THEME.typography.subhead,
    color: KUPONGO_THEME.colors.textDusk,
    textAlign: "center",
    maxWidth: 300,
  },
  emptyPrimaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: KUPONGO_THEME.colors.turquoise,
    borderRadius: KUPONGO_THEME.radii.pill,
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginTop: 6,
  },
  emptyPrimaryBtnText: {
    color: "#09090F",
    fontSize: 13,
    fontWeight: "700",
  },
  emptyCompact: {
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderRadius: KUPONGO_THEME.radii.lg,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    padding: 15,
  },
  emptyCompactText: {
    ...KUPONGO_THEME.typography.subhead,
    color: KUPONGO_THEME.colors.textMuted,
    lineHeight: 19,
  },
  couponStack: {
    gap: 10,
  },
  disclosureRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  disclosureIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: KUPONGO_THEME.colors.warningBg,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  disclosureTextCol: {
    flex: 1,
    minWidth: 0,
  },
  disclosureTitle: {
    ...KUPONGO_THEME.typography.cardTitle,
    color: KUPONGO_THEME.colors.textIvory,
  },
  disclosureSub: {
    ...KUPONGO_THEME.typography.footnote,
    color: KUPONGO_THEME.colors.textMuted,
    marginTop: 2,
  },
  formBody: {
    borderTopWidth: 1,
    borderTopColor: KUPONGO_THEME.colors.borderSubtle,
    padding: 14,
    gap: 10,
  },
  twoCol: {
    flexDirection: "row",
    gap: 8,
    width: "100%",
    minWidth: 0,
  },
  flexInput: {
    flex: 1,
    minWidth: 0,
  },
  input: {
    minWidth: 0,
    backgroundColor: KUPONGO_THEME.colors.bgInset,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    borderRadius: KUPONGO_THEME.radii.md,
    paddingHorizontal: 13,
    paddingVertical: 10,
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 14,
  },
  horizontalScroll: {
    width: "100%",
    maxWidth: "100%",
  },
  catPickRow: {
    gap: 7,
  },
  catChip: {
    backgroundColor: KUPONGO_THEME.colors.bgElevated,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    borderRadius: KUPONGO_THEME.radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  catChipActive: {
    backgroundColor: KUPONGO_THEME.colors.hotPink,
    borderColor: KUPONGO_THEME.colors.hotPink,
  },
  catChipText: {
    ...KUPONGO_THEME.typography.footnote,
    color: KUPONGO_THEME.colors.textDusk,
    fontWeight: "600",
  },
  catChipTextActive: {
    color: KUPONGO_THEME.colors.textIvory,
  },
  submitBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: KUPONGO_THEME.colors.turquoise,
    borderRadius: KUPONGO_THEME.radii.md,
    paddingVertical: 12,
    marginTop: 2,
  },
  submitBtnText: {
    color: "#09090F",
    fontSize: 14,
    fontWeight: "700",
  },
  noteText: {
    ...KUPONGO_THEME.typography.footnote,
    color: KUPONGO_THEME.colors.turquoise,
  },
  noteError: {
    color: KUPONGO_THEME.colors.hotPink,
  },
});
