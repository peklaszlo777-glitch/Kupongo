# Radar és Smart Arrival tesztforgatókönyv

## Hatókör és elvárt működés

- Az OpenStreetMap utcai térkép legfeljebb 12, közeli kuponnal vagy valódi mentett hűségkártyával releváns üzletet mutat (API-kulcs nélkül Androidon, iOS-en és Weben is), minden üzletnél egy koppintásos Google Maps útvonal-navigációval.
- Demókártya nem adhat térképes jelölőt. Élő GPS mellett, ha az OSM nem ad találatot, a helyi ismert üzletlista csak egyértelműen illeszkedő saját kártyával egészítheti ki a Radart.
- A beállított Radar-körön kívüli közelség csak előkészítő állapot; mentett kártyás üzletnél (bekapcsolt Smart Arrival mellett) nem indíthat korai kupont vagy Smart Arrival értesítést.
- Smart Arrival alapértéke: 25 m célkörzet, legfeljebb ±35 m jelentett GPS-pontosság és legalább 2, időben elkülönülő (min. 8 mp) megerősítő mérés. A Profil fülön ezek szabadon módosíthatók.
- Egy üzletlátogatás alatt egy Smart Arrival értesítés engedélyezett. Új értesítéshez két, legalább 3,5 másodperccel elkülönülő, megfelelő pontosságú mérés kell, amelyeknél a mért távolság és a jelentett pontosság különbsége eléri a 45 métert. Ez a jelentett GPS-bizonytalanságot konzervatívan kezeli, de nem garantál fizikai helyzetet.
- Az értesítés megérintése a mentett kártya eredeti képét nyitja meg.

## Előkészület

1. Készíts iOS- vagy Android-fejlesztői buildet; Expo Go nem elég a háttérben futó helymeghatározás ellenőrzésére.
2. Engedélyezd a pontos helyadatot, a háttérben történő helymeghatározást és az értesítéseket. Androidon hagyd bekapcsolva a Kupongo helyadatot kezelő előtérszolgáltatását.
3. Ments el egy valódi üzlethez illeszkedő, saját, eredeti képfájlos hűségkártyát. A teszt idejére távolítsd el az ugyanahhoz a márkához tartozó demókártyát.
4. Kapcsold be a Smart Arrivalt. Jegyezd fel a Radar által mutatott valós koordinátát és mérési pontosságot; ne helyettesítsd ezeket kézzel beállított tesztértékekkel.

## Tesztesetek

| ID | Eset és lépések | Elvárt eredmény |
| --- | --- | --- |
| MAP-01 | Keress valós, közeli üzletet, amelyhez nincs kupon, de van saját mentett kártya. Kapcsold be az élő GPS-t. | Az üzlet megjelenik a térképen a valós koordinátáján, tényleges távolság szerinti helyen; kiválasztva a kártya megnyitható. |
| MAP-02 | Ismételd meg úgy, hogy csak demókártya illeszkedik, majd GPS nélkül vagy bemutatóhelyszínen. | A demókártya nem teszi relevánssá az üzletet; bemutató GPS-helyszínen nincs kártyás üzletjelölő. Legfeljebb 10 legközelebbi jelölő látszik. |
| MAP-03 | Élő GPS mellett szimuláld/ellenőrizd azt az állapotot, amikor az OSM keresés üres, de a helyi ismert üzletlistában van közeli, saját mentett kártyához egyértelműen illeszkedő üzlet. | A helyi üzlet a Radarban és a kártyamegnyitásnál megmarad. Ha az üzlethez nincs ismert valós koordináta a helyi listában sem, a térképen nem helyezhető el. |
| CARD-02 | Hozz létre hasonló nevű üzleteket/kártyákat, például „Rossmann” és „dm”, illetve olyan nevet, amely csak részszóban tartalmazza a kártya kulcsszavát. | Csak teljes név-/kulcsszóegyezés választhat kártyát; generikus szó vagy részszó nem. Több különböző márka azonos erősségű találatánál nincs automatikus kártyaválasztás. A valódi mentett kártya elsőbbséget élvez a demóval szemben. |
| ARR-01 | Közelíts egy saját kártyával párosított üzlethez; figyeld az előkészítő zónát és a készülék értesítéseit a beállított Radar-sugáron belül, de a Smart Arrival célkörzetén kívül. | A külső zóna önmagában nem mutat Smart Arrivalt és nem küld korai kuponértesítést. A korábbi in-app/geofence útvonal nem duplikálja a Smart Arrivalt. |
| ARR-02 | Gyalog közelíts tovább; figyeld a valós mért pontosságot és az üzlet koordinátáját. | Smart Arrival csak akkor jelez, ha a mért pontosság legfeljebb a beállított határ, a mért/simított távolság a célkörzeten belül van, és a megerősítő mérések teljesülnek. Rosszabb pontosság esetén késik vagy elmarad; a határ nem lazul automatikusan. |
| ARR-03 | Maradj a célkörzetben, és figyeld az értesítéseket legalább 5 percig, beleértve a háttérfrissítéseket is. | Ugyanarra a kártyára, ugyanazon látogatás alatt csak egy Smart Arrival értesítés érkezik. |
| ARR-04 | Távolodj el úgy, hogy két egymástól legalább 3,5 másodpercre lévő, megfelelő pontosságú mérésnél a mért távolság mínusz a jelentett pontosság legalább 45 m legyen; ezután térj vissza. | Egy mérés nem aktiválja újra a látogatást. A második megfelelő mérés után újra megerősítés szükséges a következő értesítéshez; a korábbi 12 órás általános kupon-cooldown ezt nem tiltja. |
| ARR-05 | Maradj az üzlet közelében, és figyeld a GPS-ingadozást 45 m körül, például 48–59 m távolságokkal ±15 m jelentett pontosságnál. | Az ilyen bizonytalanságú mérések nem törlik a korábbi értesítés reteszét, ezért nem keletkezik ismételt jelzés. |
| CARD-01 | Érintsd meg a Smart Arrival értesítést úgy, hogy több kártya is van a tárcában. | A megadott `cardId`-hez tartozó kártya nyílik meg, a mentett eredeti kép látszik, nem generált vonalkód vagy másik márka kártyája. |
| OS-01 | Ismételd meg lezárt képernyővel, alkalmazás-háttérbe küldésével, majd kényszerített bezárással is. | Jegyezd fel külön a platform viselkedését, az engedélyállapotot, a GPS-pontosságot és az értesítés idejét. Kényszerített bezárás után az automatikus felismerés nem garantált.

## Beltéri GPS-korlátok

A rendszer a készülék által jelentett, valós pontosságot használja, de a GPS-koordináta nem bizonyítja, hogy valaki átlépte az üzlet bejáratát. A helyi ismert üzletlista koordinátája sem feltétlenül a bejáratot jelöli, és ha egy üzlet koordinátája sem OSM-ből, sem a helyi listából nem érhető el, a Radar nem tudja térképre tenni. Beltérben a mérés romolhat vagy hosszabb ideig nem érkezhet megfelelő pontosságú adat. Emiatt az értesítés késhet vagy elmaradhat, és a pontos belépés utáni aktiválás nem garantálható. A teszt eredménye nem értelmezhető biztos beltéri felismerésként.

Háttérben futó helyadat- és értesítési teszteket valódi készüléken, engedélyezett fejlesztői buildben kell elvégezni. A böngészős export nem igazolja az iOS- vagy Android-háttérműködést.
