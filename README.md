# Kupongo — Magyar Helyalapú Kuponradar, Okosóra & Online Kuponok (Sprint 2 MVP)

Magyar piacra tervezett **iOS & Android + Apple Watch / Wear OS** mobilalkalmazás (**React Native + Expo SDK 52**) és **FastAPI + SQLite** backend, Vice Coast vizuális világgal.

## Sprint 2 újdonságok
- **Egyedi Vice Coast App-ikon, Adaptive Icon & Splash Screen (`assets/`)**:
  - `1024×1024` átlátszóság nélküli App Store-kompatibilis `icon.png`, Android `adaptive-icon.png` és `splash-icon.png` bekötve az `app.json`-be.
- **Okosóra 1. lépcső — Apple Watch & Wear OS (`geofenceService.ts`, `WatchPreviewModal.tsx`, `watchWalletService.ts`)**:
  - Interaktív értesítés-kategóriák gyorsgombokkal a csuklón: *„Kód mutatása”*, *„Beváltottam +40 XP”*, *„Némítás 12ó”*, *„Online kuponok”*.
  - **Apple Wallet (`.pkpass`) & Google Wallet** helyalapú kártyamanifeszt (`relevantLocations` + `barcodes`) az `/api/v1/wallet-pass/{store_id}` végponton és az appban.
- **App Store / Play Áruház 3-lépéses GPS Onboarding (`PermissionOnboardingModal.tsx`)**:
  - Külön előtér-helymeghatározás, átlátható háttér-radar magyarázat (`max. 18` zóna), majd push + okosóra értesítés-bekapcsolás.
- **Vonalkód Szkenner Törzsvásárlói Kártyákhoz (`CardScannerModal.tsx`)**:
  - Automatikus magyar kártyamárka-felismerés (*Rossmann+, SuperShop, dm Active Beauty, Tesco Clubcard, Lidl Plus, Decathlon*).
- **Országos lefedettség**:
  - **8 magyar pláza** (*Westend, Allee, Aréna Mall, Mammut, Etele Plaza, Fórum Debrecen, Árkád Győr, Árkád Szeged*) és **22 üzlet** + **14 ellenőrzött online kupon**.

---

## Backend API indítása
```bash
cd kupongo/backend
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```
Főbb végpontok: `/health`, `/api/v1/stores/nearby`, `/api/v1/wallet-pass/{store_id}`, `/api/v1/online-coupons`, `/api/v1/coupons/import-feed`, `/api/v1/redemptions`.  
Tesztek futtatása:
```bash
python3 -m unittest discover -s backend/tests -v
```

---

## Feltöltés a GitHub repóra & Indítás iPhone / Android telefonon
```bash
cd kupongo
git init -b main
git add .
git commit -m "Kupongo Sprint 2 MVP"
git remote add origin https://github.com/peklaszlo777-glitch/Kupongo.git
git push -u origin main
```

Indítás telefonon:
```bash
npm install
npx expo start

# Háttér-geofencing & Okosóra értesítés natív buildhez:
npm install -g eas-cli
eas login
eas build --profile preview --platform android
eas build --profile development --platform ios
```
