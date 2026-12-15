# Kupongo

Magyarországi kuponradar és hűségkártya-tárca React Native + Expo alkalmazás. Az app a meglévő pink–lila–türkiz arculatot használja, és négy alsó navigációs nézetet kínál: Radar, Online kuponok, Tárca és Profil. A Google Maps a Radaron belül, az animált radar alternatív nézeteként érhető el.

## Fő funkciók

- **Radar:** közeli, kuponnal rendelkező üzletek távolság szerinti listája, élő GPS és elkülönített demóhelyszínek.
- **Radar és Google Maps:** a natív térkép az aktuális GPS-helyzetre központosít; a kuponos üzleteket a valós koordináták és a beállított radarsugár alapján rendezi, legfeljebb tíz jelölővel jeleníti meg. A marker rövid adatlapja kuponösszefoglalót és mentett hűségkártyát nyit. Az animált radarnézet is megmarad a Radar képernyőn belüli kapcsolóval. A demókoordináták nem jelennek meg a Google Térképen.
- **Eredeti hűségkártyák:** fénykép vagy képernyőkép kiválasztása, változatlan fájlmásolás, csere, törlés és teljes képernyős megjelenítés. A Kupongo nem rajzol új vonalkódot a kártyához. Az IndexedDB-t támogató webes böngésző a képet IndexedDB-ben tárolja.
- **Smart Arrival:** a mentett kártyához illeszkedő, támogatott valódi üzletnél pontos GPS-méréseket, ismételt közelséget és újraaktiválási távolságot ellenőriz, majd értesítésből megnyitja a megfelelő kártyát. A fényerő emelése csak az értesítésre koppintás után történik, és a kártya bezárásakor visszaáll.
- **Okosóra-értesítések:** a meglévő kuponértesítések és műveletek továbbra is elérhetők.

## Technológia

- Expo SDK 58, React Native 0.88, React 19, TypeScript 6
- `react-native-maps` natív térképhez
- Expo Location, Task Manager és Notifications a helyalapú és háttérfolyamatokhoz
- Expo Image Picker és FileSystem a kártyaképekhez
- Opcionális FastAPI + SQLite backend a `backend/` mappában

Telepítés és indítás:

```bash
npm install
npm run typecheck
npx expo start
```

Az Expo Go nem tartalmazza az alkalmazás Maps pluginjának natív konfigurációját. A Google Maps kulcsok beállítása után egyedi development build vagy EAS build szükséges.

## Google Maps kulcsok

Hozz létre külön, alkalmazásra korlátozott kulcsot az Android és iOS Maps SDK-hoz, engedélyezd a hozzájuk tartozó Google Maps SDK API-kat és a számlázást, majd állítsd be a build környezetében:

```bash
export EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_API_KEY="ANDROID_MAPS_KULCS"
export EXPO_PUBLIC_GOOGLE_MAPS_IOS_API_KEY="IOS_MAPS_KULCS"
```

Az `app.config.js` a kulcsokat a `react-native-maps` config pluginnek adja át a natív buildhez. A kulcsokat korlátozd Android csomagnévre/aláírási ujjlenyomatra és iOS bundle identifierre. Kulcs nélkül a natív térkép komponense és üzletjelölői be vannak kötve, de a Google térképcsempék, a Google provideres megjelenítés és az eszközön végzett térképteszt nem tekinthető ellenőrzöttnek. A webes változat térképképet mutatása helyett üzletlistát és Google Térkép hivatkozást ad.

Ha a kulcsokat később adod meg, készíts új natív buildet:

```bash
npx expo prebuild
npx expo run:android
# vagy
npx expo run:ios
```

## Smart Arrival viselkedése és korlátai

Alapbeállításként a rendszer a mentett kártyával egyező üzlet 18 méteres koordináta-körzetét, legfeljebb ±25 méteres GPS pontosságot, legalább három időben elkülönülő mérést és legalább 8 másodpercnyi megerősítést kér. A Profil nézetben a sugár, pontossági határ és megerősítésszám módosítható. Új érkezéshez két pontos mérésnek 90 méteren kívül kell történnie; az ismételt értesítést a kuponértesítések cooldownja is korlátozza.

A helyadat üzletet jelöl, nem bejáratot: egy pláza üzletszintű koordinátája eltérhet a kasszától, épületen belül pedig a GPS pontossága romolhat. Az operációs rendszer ritkíthatja vagy késleltetheti a háttérhely-frissítéseket, az energiatakarékossági módok pedig leállíthatják őket. Emiatt az értesítés a legközelebbi megbízható GPS-fixnél érkezik; 0 méteres vagy bejáratpontos felismerést nem ígér. A későbbi beltéri igazoláshoz Bluetooth beacon, NFC vagy üzletben kihelyezett QR-kód vizsgálható.

Háttérműködéshez a felhasználónak engedélyeznie kell az előtér- és háttérhely-hozzáférést, valamint az értesítéseket. iOS-en a rendszer háttérfrissítési szabályai, Androidon a háttérhely-engedély, az értesítési engedély és egyes gyártók akkumulátorkorlátozásai befolyásolják a működést. Weben a Smart Arrival csak az aktív oldal helymeghatározásával működik; bezárt böngészőből nem kap háttér-GPS-t.

## Backend

```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

Fontosabb végpontok: `/health`, `/api/v1/stores/nearby`, `/api/v1/wallet-pass/{store_id}`, `/api/v1/online-coupons`, `/api/v1/coupons/import-feed` és `/api/v1/redemptions`.

Backend tesztek:

```bash
python3 -m unittest discover -s backend/tests -v
```

## Ellenőrzések

```bash
npm run typecheck
python3 -m unittest discover -s backend/tests -v
npx expo install --check
```

A teljes natív Maps megjelenést, a háttérben érkező Smart Arrival értesítést, a natív fényerőállítást és az iOS/Android engedélykéréseket valódi készüléken, a saját API-kulcsokkal készült buildben kell ellenőrizni.
