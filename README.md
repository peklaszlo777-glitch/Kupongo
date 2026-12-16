# Kupongo

Magyarországi kuponradar és hűségkártya-tárca React Native + Expo alkalmazás. Az app négy alsó navigációs nézetet kínál: Radar, Online, Tárca és Profil. A Radaron alapértelmezésben valós OpenStreetMap utcai térkép jelenik meg (API-kulcs és fizetős előfizetés nélkül), amely egy koppintással átváltható az animált radar nézetre.

## Fő funkciók

- **Utcai térkép & Radar:** OpenStreetMap csempés térkép Androidon, iOS-en és Web PWA-n is, API-kulcs nélkül. Megjeleníti a felhasználó kék GPS-pontját, a figyelési zóna körét és a közeli kuponos / mentett hűségkártyás üzleteket (legfeljebb 12 jelölő, nagyítás/kicsinyítés és középre igazítás). Minden üzlet jelölőjén és adatlapján egy koppintásos **Google Maps ↗** útvonal-navigáció is elérhető.
- **Eredeti hűségkártyák:** fénykép vagy képernyőkép kiválasztása, változatlan fájlmásolás, csere, törlés és teljes képernyős megjelenítés (a kártya megnyitásakor opcionális maximális fényerővel, bezáráskor visszaállítással). A Kupongo nem rajzol hamis vonalkódot. Weben a képek IndexedDB-ben tárolódnak.
- **Smart Arrival & Háttér-geofencing:**
  - Kuponos boltoknál az élő OSM boltok szinkronizálódnak a dinamikus háttér-geofence zónákba, így zsebre tett telefonnal és okosórán (Wear OS / Apple Watch / Huawei Watch értesítéstükrözés) is érkeznek a kuponértesítések.
  - Mentett hűségkártyás boltoknál a Smart Arrival több pontos GPS-mérést és 45 m-es újraaktiválási távolságot ellenőriz, és értesítésre koppintva közvetlenül a megfelelő saját kártyaképet nyitja meg.
- **Okosóra-értesítések:** valós értesítéskategóriák gyorsgombokkal + önálló Wear OS óra mód.

## Technológia

- Expo SDK 58, React Native 0.88, React 19, TypeScript 6
- Beépített, 0 Ft-os OpenStreetMap csempés térkép (`src/components/StoreMap.tsx`) — nem igényel Google Cloud API-kulcsot vagy `react-native-maps` SDK-t
- Expo Location, Task Manager és Notifications a helyalapú és háttérfolyamatokhoz
- Expo Image Picker, FileSystem és Brightness a kártyaképekhez
- Opcionális FastAPI + SQLite backend a `backend/` mappában

Telepítés és indítás:

```bash
npm install --legacy-peer-deps
npm run typecheck
npx expo start
```

## Smart Arrival viselkedése és korlátai

Alapbeállításként a Smart Arrival a mentett kártyával egyező üzlet 25 méteres koordináta-körzetét, legfeljebb ±35 méteres GPS-pontosságot és legalább 2 időben elkülönülő (minimum 8 másodpercet átfogó) megerősítő mérést kér. A Profil fülön a sugár, pontossági határ és megerősítésszám szabadon állítható. Új érkezéshez két pontos mérésnek 45 méteren kívül (bizonytalansággal korrigálva) kell történnie.

A helyadat üzletet jelöl, nem bejáratot; beltérben a GPS pontossága romolhat, az Android/iOS akkukímélő módja pedig késleltetheti a háttérfrissítéseket. Weben a háttér-GPS nem támogatott.

## Backend

```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

Backend tesztek:

```bash
python3 -m unittest discover -s backend/tests -v
```

## Ellenőrzések

```bash
npm run typecheck
node scripts/targeted-regression-checks.cjs
python3 -m unittest discover -s backend/tests -v
```
