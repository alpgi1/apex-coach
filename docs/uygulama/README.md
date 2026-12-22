# Apex Coach · Forma güncellemesi ve test sonuçları

[Aranabilir rapor](plan.html) · [30 sayfalık PDF](Apex-Coach-Plan.pdf) · [190 hareket ve görsel kaynakları](hareketler.csv) · [48 bulgu](kontrol.csv) · [26 senaryo ve deney](senaryolar.csv) · [Test kanıtları](testler.txt)

İncelenen taban [4b84181](https://github.com/alpgi1/apex-coach/tree/4b84181cd45246260f83bb09deaae21baf5fbfa5). Bu dosya çalışma kopyasındaki değişiklikleri anlatır. [İlk denetim](../audit/README.md) ve [önceki tasarım](../forma/README.md) tarihsel karşılaştırma için korundu.

Forma arayüzü, Arena fotoğrafları ve 190 hareketlik çevrimdışı katalog. 78 istemci ve 44 sunucu testi geçti. İki mobil platform için Hermes paketleri oluşturuldu.

**Yayın öncesinde hareket yönergeleri uzman incelemesi bekliyor (17). Erişilebilirlik gerçek cihazlarda sınanmalı (46). Web deneysel. Gerçek hesap geçişi ayrıca doğrulanmalı.**

| Kapsam | Sonuç |
|---|---|
| 48 bulgu | 45 temel test geçti, 2 kısmi, 1 platform kararı |
| 10 kritik bulgu | 9 temel test geçti, 1 kısmi |
| 15 ölçüm örneği | 15 beklenen sonuç elde edildi |
| Regresyon | 78 Node testi ve 44 Java testi geçti |
| Önceki rapordaki diğer maddeler | 13 yayın senaryosu, 9 koç kararı, 4 deney eşlendi |

Temel test geçti ifadesi ilgili ana davranış için test kanıtı olduğunu gösterir. Kısmi, uygulama veya doğrulama işi kaldığını belirtir. Platform kararı web kapsamını açıklar. Hiçbiri tek başına yayın onayı sayılmaz.

## Uygulamadan görüntüler

| Dambıl | Kardiyo | Bugün |
|---|---|---|
| ![Dambıl](ekranlar/post-done.png) | ![Kardiyo](ekranlar/tempo.png) | ![Bugün](ekranlar/logged.png) |

Görüntüler sahte hesapla tarayıcı uyarlamasında alındı. Ek kontroller [dar ekranda kuvvet](ekranlar/strength-narrow.png), [dar ekranda koşu](ekranlar/narrow.png) ve [bitiş özeti](ekranlar/finish.png) akışlarını kapsıyor.

## Testler ve açık sınırlar

**78 istemci testi** Node 24, gerçek SQLite ve taklit hizmetler kullanıldı. Ölçüm, hesap değişimi, bozuk dosya, silme, kilitli kısa plan, çakışma ve 30 kayıp sohbet yanıtı sınandı.

**44 sunucu testi** JDK 21 ve boş PostgreSQL 17 veritabanında 20 Flyway geçişi uygulandı. İstasyon, rekor kaynağı, sürüm, silme ve paylaşım sınandı. Dış sağlayıcılar taklit edildi.

**Kuvvet akışı** İki adet 12,5 kg dambıl, 10 tekrar ve 2 onay. Üçüncü taslak atıldı. SQLite içinde iki adet 25 kg × 10 tekrar ve toplam 500 kg okundu.

**Kardiyo akışı** Sayaç başlatıldı ve duraklatıldı. Elle girilen 12 dk ve 2 km, 6 dakika/km gösterdi. Bitiş ve ana ekranda aktif süre 12 dk oldu. Mesafesiz kayıt için tempo üretilmedi.

**İki geçmiş deneyi** 501 kayıt 6 sayfada, 1000 kayıt 10 sayfada okundu. Her iki yerel geçmiş okumasında 3 SQL sorgusu sayıldı. 1000 kayıtta ilk sayfa değişti ve silinme günlüğü işlenince 999 kayıt kaldı.

**Doğrulamanın sınırı** Expo, Android ve iOS için Hermes paketleri üretti. Ekranlar Chromium’da 320 ve 390 pikselde, React Native Web ile bellekte SQLite ve test API’si kullanılarak denendi. İki kat yazı denemesi de tarayıcıda yapıldı. Fiziksel cihaz, mağaza paketi, gerçek kimlik sağlayıcısı ve canlı Gemini sınanmadı.

## Uygulama sırası

Süreler ilk rapordaki geliştirme tahminleridir. Yerel uygulama ve testler tamamlandıktan sonra aşağıdaki çıkış koşulları cihaz denemesi ve yayına hazırlık için kullanılır.

### 0 · Hızlı koruma

3–5 iş günü · Mobil, sunucu ve kalite · 09 · 13 · 14 · 15 · 16 · 17 · 36 · 41 · 42

Yeni yazıcıyı açmadan boş kayıtları engelle, sayı ayrıştırmayı, yanlış yönerge korumasını ve tip kontrolünü sabitle.

**Çıkış koşulu** Temiz kurulumda tip kontrolü, boş seans, onay ve içerik testleri geçer. Disk hatasında veri silinmez.

### 1 · Kayıt ve hesap güvenliği

2–3 hafta · Mobil ve sunucu · 01 · 02 · 03 · 04 · 05 · 06 · 07 · 08 · 22 · 33 · 34 · 35 · 37 · 39 · 40 · 43

Önce yedek ve sayım, sonra sunucu güncellemesi, ardından hesap dosyaları ve çevrimdışı kuyruk. Eski kimliklerin sahipliğini incele.

**Çıkış koşulu** İki cihaz ve iki hesapla kayıp, çoğalma, hesaplar arası görünürlük ve geri gelen silinmiş kayıt sayısı sıfır olur.

### 2 · Katalog ve ölçüm

2–3 hafta · Mobil, sunucu ve içerik · 10 · 11 · 12 · 18 · 19 · 20 · 21 · 23 · 25 · 27 · 28

Kayıt bütünlüğünden sonra kimlik eşlemelerini, hareket türlerini, hedefleri, rekorları ve birimleri yerleştir. Katalog için içerik sorumlusu belirle.

**Çıkış koşulu** 15 örnekte sonuç farkı ve geçişte yetim ilişki sıfır olur. Kullanıcının seçmediği birim dönüşümü geçmişe uygulanmaz.

### 3 · Forma ekranları

2–3 hafta · Tasarım, mobil ve kalite · 24 · 26 · 38 · 44 · 45 · 46 · 47 · 48

Başla, devam et, seti düzelt, planı yeniden kullan ve kardiyo kaydet akışlarını birleştir. Küçük ekran, klavye ve erişilebilirlik denemelerini yap.

**Çıkış koşulu** İki platformda ilk antrenman, yanlış seti düzeltme ve önceki kaydı bulma görevleri sorunsuz biter.

### 4 · Koç ve kapalı beta

1–2 hafta · Ürün, mobil, sunucu ve kalite · 29 · 30 · 31 · 32

Kural gerekçelerini ve veri onayını örneklerle doğrula. Kapsamı önce deneme hesaplarına, sonra geri bildirim veren küçük bir gruba aç.

**Çıkış koşulu** Kritik açık kalmaz. Paylaşım iptalinde dış istek sayısı sıfır, hesaplamalar tutarlı ve geri dönüş provası başarılı olur.

## Yayın öncesi sıradaki işler

**Hesap ve taslak** A hesabında yarım antrenman oluştur. Uçak modunda süreci kapat ve aç. B hesabına geçerken A yanıtını geciktir. A’ya dönünce taslak ve kuyruk geri gelmeli. B hesabında A verisi görünmemeli.

**İçerik ve dil · 17 ve 48** 190 hareketi ekipman, yük, taraf ve ölçüm türüne göre incele. Yönerge ve fotoğraf için kaynak, kontrol eden kişi, sürüm ve onay tarihi kaydet. İki dildeki detay ekranlarını kontrol et. Eşleşmeyen görseli gösterme.

**Ardından 35** Yalnız deneme hesaplarında kimlik hizmetinin başarısız olmasını, veritabanı hatasını ve yeniden denemeyi canlandır. Yerel kopya, uzaktaki hesap, sohbet, anahtar ve görsel kalıntılarını ayrı say. Eksik işlem başarı mesajı üretmemeli.

**Çakışma · 07, 22 ve 37** Aynı planı iki cihazda değiştir. Birini çevrimdışı bırak. Profilden iki kopyayı koru. Ölçümde seçilen değer her iki cihaza dönmeli. Eski istemcilerin sürüm bilgisi taşımadan eşzamanlı yazmasına izin verme.

**Son adım 14, 38 ve 46** Bir Android ve bir iOS cihazında ekran kilidini, saat dilimini, izin reddini, yüzde 200 yazı ölçeğini ve ekran okuyucuyu dene. Kaydet ve geri al eylemlerinin klavye açıkken erişilebilirliğini kaydet.

## Hareket ve erişilebilirlik denetimi

Üretilen [katalog dökümü](hareketler.csv) 190 kimliği yerel ad, kayıt türü, yük girişi, içerik sürümü ve yönergeyle eşleştirir. Yedi hareket için altı ayrı fotoğraf kaynağı vardır. Diğerlerinde simge kullanılır. [Fotoğraf kaynakları](../../assets/forma/README.md) burada listelenir. Döküm yeniden üretilir. Uzman onayı, ad ve tarih ayrıca sürümlenmelidir.

Dar ekranda iki kat yazıyı taklit ederken el başına yük, tekrar, zorluk ve onay alanlarının boyutları ölçüldü. [Büyük metin denemesi](ekranlar/large-scale.png) bir tarayıcı uyarlamasıdır. Sistem ekran okuyucularını veya gerçek mobil klavyeyi sınamaz.

## Ek incelemede bulunan ve giderilen sorunlar

**Kaybolan oluşturma yanıtı.** İlk cihazın yanıtı gelmeden diğer cihaz planı değiştirirse tekrarlanan oluşturma isteği çakışmaya düşüyor. Böylece eski içerik yeni sürümle eşleşmiyor.

**Açık düzenleyici.** Plan veya özel hareket ekranda açıkken arka planda değişmişse eski ekran üzerinden yazma veya silme engelleniyor.

**Yarım hazır program.** Dört programın 13 seansı kontrol edildi. İkinci yazmada hata üretildiğinde planlar ve bekleyen gönderimler birlikte geri alındı.

**Yanlış karşılaştırma.** Farklı istasyon veya destek seviyeleri aynı seriye katılmıyor. Tüm vücut hacmi altı kas grubuna dağıtılmıyor. Zorlanma bilgisi eksikse yük değişmiyor.

**Belirsiz dosya sahipliği.** Eski ortak dosya rastgele bir hesaba bağlanmıyor. Belirsiz veriler otomatik silinmiyor. Önceki kullanıcıyı doğrulamak için destek süreci gerekiyor.

**Önbellek sınırı.** Kayıp yanıtlar aynı mesaj kimliğiyle yaklaşık 24 saat yeniden alınabiliyor. Sağlayıcı yanıtından sonra ve kalıcı yazmadan önce sunucu kapanırsa ikinci sağlayıcı isteği olası.

## Geçiş ve geri dönüş

**Yayın öncesi** Her hesap için seans, hareket, set, not, hedef, plan, ölçüm ve bekleyen işlem sayılarını çıkar. Yerel dosya ile sunucu verisinin ayrı yedeğini al. Kimliği doğrulanamayan kurulumları otomatik birleştirme.

**Sunucu önce** Kopyada Flyway V20’ye kadar ilerle. V14–V20 hesap silme, özel hareket, aralıklar, sürüm denetimi, koç tekrarı ve istasyon alanını ekler. Sunucuyu yeni uygulamadan önce güncelle. Mevcut mağaza kimliklerini doğrula.

**Mobil geçiş** SQLite sütunları varlık denetimiyle ekleniyor. Bilinen eski kimlikleri taşı, adla tahmin yapma. Geçişi ikinci kez çalıştır. Önceki ve sonraki sayımları, ilişki denetimlerini ve rastgele seçilen seansları karşılaştır.

**Durdurma ölçütü** Beklenmeyen tek kayıt kaybı, kullanıcılar arasında tek veri sızıntısı, yanlış yönerge veya yanlış ölçüm görülürse dağıtımı durdur. Kuyruğu ve kanıt dosyasını koru. Kimlik anahtarlarını ve sohbet içeriğini hata raporuna alma.

**Geri dönüş** Yeni istemci dağıtımını durdur. Yeni alanları okuyabilen son güvenli sürüme geç. Tabloları veya bekleyen kayıtları silme. Sunucu kopyasında geri yüklemeyi dene ve sayımları eşitle. Eski istemci yeni ölçümleri kayıpsız okuyamıyorsa yazma yetkisini açma.

## Ölçüm kuralları

İki dambıl aynı anda hareket ediyorsa yalnız el başına girilen değer ikiyle çarpılır. Tek ekipman ve dönüşümlü harekette dış yük bir kez sayılır. Tek taraflı harekette sağ ve sol tekrarları ayrı saklanır. Vücut ağırlığı otomatik eklenmez. Destek değeri dış yükten ayrı tutulur. Çalışma ve drop setleri hacme girer. Isınma ve onaysız setler girmez.

Süre ve kardiyo setleri tekrar gerektirmez. Tempo için aktif saniye mesafeye bölünür. Mesafe yoksa tempo gösterilmez. Taşımada ölçü kg·m olur. Yalnız süreli seanslarda aktif süre, karışık seansta geçen süre ile kayıtlı aktif süre toplamından büyük olanı gösterilir. Orijinal başlangıç ve bitiş zamanları saklanır.

[15 sentetik ölçüm örneği](../audit/olcum-ornekleri.json) ve [test kaynağı](../../scripts/regression.cjs) aynı girdileri kullanır. Örnekler kişisel antrenman önerisi değildir.

## 48 bulgu için iş ve kabul listesi

P0 kayıt, gizlilik ve içerik güvenliği açısından yayını durdurur. P1 ana akış, P2 diğer iyileştirmelerdir. Öncelik ve bulgu numarası ilk raporla aynıdır.

### Kayıt bütünlüğü ve eşitleme

#### 01 · Silinen seans geri gelebiliyor

P0 · Aşama 1 · **Temel test geçti** · [src/services/sync.ts](../../src/services/sync.ts)

POST yanıtında üstte id yok. Yerel ID silinince sunucu ID’si engellenmiyor. Örnek sil + çek deneyinde kayıt geri geldi.

**Uygulama** Kalıcı istemci kimliği sunucu kimliğine bağlandı. Silme günlüğü geç gelen kaydın dönüşünü engelliyor. Yanıt kaybı ve tekrar test edildi.

**Kabul** Yanıtı data içinden al. Kalıcı istemci kimliği ve sunucu eşlemesi kullan. Gecikmiş yanıt, silme ve ikinci cihaz sonunda tek bir silme kararı kalmalı.

**Kalan iş** Aynı hesabın iki fiziksel cihazında eski ve yeni istemciyi sırayla çalıştır.

#### 02 · Çevrimdışı kaydı kaybetme

P0 · Aşama 1 · **Temel test geçti** · [src/services/storage/outbox.ts](../../src/services/storage/outbox.ts)

Başarısız gönderim yalnızca uyarı bırakıyor. Çıkış yerel veriyi hemen siliyor. Tekrar girişte gönderilmemiş veri kurtarılamaz.

**Uygulama** Bekleyen işlemler kalıcı. Ağ hatası ile reddedilen satır profilde ayırt ediliyor. Yeniden deneme aynı işlem kimliğini kullanıyor.

**Kabul** Aynı işlemde çıkış kuyruğuna yaz. Bekleyen kayıt varken kullanıcıya durum göster. Ağ geri gelince aynı kaydı tam bir kez işle.

**Kalan iş** Uzun uçak modu ve gerçek kimlik yenilemesinde kuyruk sırasını doğrula.

#### 03 · Yarım antrenman kalıyor

P0 · Aşama 1 · **Temel test geçti** · [src/services/storage/workoutStorage.ts](../../src/services/storage/workoutStorage.ts)

Geçersiz hareket ID’siyle kayıt deneyi ana kaydı bıraktı. Ayrıca uygulama kayıt işlemi bitmeden aktif seansı kapatıyor.

**Uygulama** Seans, hareketler, setler, taslak temizliği ve kuyruk bir SQLite işleminde. İkinci hareketin yabancı anahtarını bozduğumuzda önceki taslak aynen döndü.

**Kabul** Seans, hareket, set ve kuyruk tek işlem olmalı. Hata halinde eski taslak açık kalmalı ve tekrar denenebilmeli.

**Kalan iş** Depolama doluyken ve tam kayıt anında süreci kapatarak aynı sonucu gerçek cihazda doğrula.

#### 04 · Katalog silinince geçmiş yetim kalıyor

P0 · Aşama 1 · **Temel test geçti** · [src/services/api/exerciseApi.ts](../../src/services/api/exerciseApi.ts)

Eşitleme anahtar kontrollerini kapatıp eksik adları siliyor. Bir hareket eksiltilen örnek yanıtta SQLite ilişki denetimi hatası oluştu.

**Uygulama** Eksik yanıt hareket silmiyor. Açık arşiv işareti yerel yenilemede korunuyor. Geçişte eski ilişki hataları sayılıyor.

**Kabul** Geçmişi olan hareketi arşivle. Eksik veya kısmi katalog yanıtı silme anlamına gelmemeli. Geçişte ilişki hatası sıfır olmalı.

**Kalan iş** Gerçek kurulum kopyasındaki eski yetim kayıtları ayrıca incele.

#### 05 · Aktif çalışma ezilebiliyor

P0 · Aşama 1 · **Temel test geçti** · [app/_layout.tsx](../../app/_layout.tsx)

Ana sayfa yeniden başlatmayı engellemiyor. Zustand testinde ikinci başlangıç önceki hareketleri sıfırladı. Süreç kapanınca kurtarılacak taslak da yok.

**Uygulama** İkinci başlangıç engellendi. Taslak, yük alanları, sayaç ve hedefler hesaba özel saklanıyor. İşlem hatası ve yeniden açılış sınandı.

**Kabul** Aktifken ana eylem Devam et olsun. Her onayda taslak yaz. İkinci başlangıç ve zorla kapatma ilk seansı korumalı.

**Kalan iş** Android ve iOS üzerinde zorla kapatmayı, disk doluyken bir sonraki onayı ve arka planı dene.

#### 06 · İçe aktarma alan kaybediyor

P1 · Aşama 1 · **Temel test geçti** · [src/services/api/workoutApi.ts](../../src/services/api/workoutApi.ts)

Yanıtta dolu olan seans notu, hareket notu, vücut ağırlığı ve set dinlenmesi dört boş değere dönüştü. Set kimliği yeniden üretiliyor.

**Uygulama** Sıra, not, RPE, dinlenme, zaman çizgisi, istasyon, hedef ve atlanan hareketler taşınıyor. Eski kısmi hedef korunuyor.

**Kabul** Okuma ve yazmayı ortak şemada tanımla. Kaydı yeni cihaza indir. Kimlik ve alanların korunduğunu doğrula.

**Kalan iş** İkinci telefonda aktarım sonucunu aynı örnekle karşılaştır.

#### 07 · Yalnız ilk sayfa yükleniyor

P1 · Aşama 1 · **Temel test geçti** · [src/services/sync.ts](../../src/services/sync.ts)

Girişte yalnızca ilk 500 seans isteniyor. Aynı ID varsa içerik atlanıyor. Aynı anda başlayan iki seans tek kayıt sanılabilir.

**Uygulama** 501 ve 1000 kayıt, eşit zaman damgaları ve silinen ilk satır sınandı. Plan, ölçüm ve özel hareket sürümü ayrı izleniyor.

**Kabul** İmleçli sayfalama, sürüm ve çakışma politikası kullan. 501. kayıt ve aynı saniyede başlayan iki farklı ID korunmalı.

**Kalan iş** İki gerçek cihazda yazma sırasında eklenen yeni kayıtların sonraki eşitlemede geldiğini kontrol et.

#### 08 · Eşitleme bitişi görünmüyor

P1 · Aşama 1 · **Temel test geçti** · [app/(tabs)/profile.tsx](../../app/(tabs)/profile.tsx)

Ana ekrandaki okuma ve ilk indirme bağımsız. Okuma önce biterse ekran yeniden odaklanana kadar boş kalabilir.

**Uygulama** Bekleyen işlem, yavaş bağlantı, çevrimdışı hata ve son başarı ayrı gösteriliyor. Çakışma çözülmeden başarı zamanı ilerlemiyor.

**Kabul** Yerel değişiklik sonrası sorguyu yenile. Yavaş ağ, çevrimdışı ve son güncelleme durumlarını göster.

**Kalan iş** Ağ hızını cihazda sınırlayarak durum mesajlarının sırasını izle.

### Aktif antrenman ve veri girişi

#### 09 · Boş kg, kaybolan tekrar

P0 · Aşama 0 · **Temel test geçti** · [src/utils/setEntry.ts](../../src/utils/setEntry.ts)

Sadece tekrar doldurulunca iki sayı şartı sağlanmıyor. Tik yine tamamlandı durumuna geçiyor. Boş set de onaylanabilir.

**Uygulama** Vücut ağırlığında ek yük isteğe bağlı. 12 barfiks, ek yükle 6 tekrar ve boş tekrar reddi test edildi.

**Kabul** Hareket türüne göre zorunlu alanları seç. 12 barfiks tam 12 kaydolmalı. Boş satır reddedilmeli.

**Kalan iş** Barfiks, şınav ve dips için ilk kurulumda boş yük ile denenebilirliği gözle.

#### 10 · Dambıl sayısı bilinmiyor

P1 · Aşama 2 · **Temel test geçti** · [src/components/workout/ExerciseCard.tsx](../../src/components/workout/ExerciseCard.tsx)

İki elde 12’şer kg ile tek 12 kg yük aynı alana yazılıyor. isBilateral alanı ekipman adedini belirtmiyor.

**Uygulama** 190 harekette ölçüm ve yük biçimi katalog alanı. Çift dambıl, tek ekipman, dönüşümlü ve ayrı taraf seçimi ölçüm örnekleriyle sınandı.

**Kabul** El başına, toplam, tek ekipman ve ayrı taraf seçimi ekle. İki adet 12 × 10 sonucu 240, tek adet sonucu 120 olmalı.

**Kalan iş** Ekipman varyantlarını içerik uzmanıyla doğrula.

#### 11 · Süre ve mesafe saklanamıyor

P1 · Aşama 2 · **Temel test geçti** · [src/utils/setEntry.ts](../../src/utils/setEntry.ts)

Plank, çiftçi yürüyüşü ve kızak mevcut. Form tümüne kg ve tekrar soruyor. Kondisyon için süre, mesafe ve tur yok.

**Uygulama** Süreli, mesafeli, taşımalı ve aralıklı giriş var. Pozitif çalışma ve negatif mola süreleri saklanıyor. Dört turlu sayaç ve duraklama test edildi.

**Kabul** Süre, taşıma ve kardiyo blokları ekle. 45 sn plank bir tekrar ya da sıfır kg şeklinde görünmemeli.

**Kalan iş** Ekran kilidi ve arka plandaki bildirim teslimini gerçek cihazda ölç.

#### 12 · LBS tercihi etkisiz

P1 · Aşama 2 · **Temel test geçti** · [src/utils/setEntry.ts](../../src/utils/setEntry.ts)

Tercih profilde değişiyor. Set, hacim ve öneri kg gösteriyor. Kullanıcı pound değerini kg olarak kaydedebilir.

**Uygulama** Seans birimi başlangıçta sabit. 100 lb dönüşü, yük etiketleri, toplam hacim ve taşıma gösterimi sınandı.

**Kabul** Görüntüleme ve girişte tek dönüştürücü kullan. 100 lb yaklaşık 45,359 kg saklanmalı ve yeniden 100 lb görünmeli.

**Kalan iş** Farklı dil ve sayı biçimleriyle cihaz paylaşım çıktısını incele.

#### 13 · Ondalık virgül ve geçersiz giriş

P1 · Aşama 0 · **Temel test geçti** · [src/utils/setEntry.ts](../../src/utils/setEntry.ts)

Set alanı parseFloat ile 12,5 değerini 12 okur. Tekrar alanı kesirli girişi keser. Üst sınır sessizce uygulanıyor.

**Uygulama** Virgül ve nokta aynı sayıyı veriyor. Eksik, negatif ve hatalı sayı ile sınır aşımı reddediliyor. Plan metni yazım sırasında kesilmiyor.

**Kabul** Türkçe ondalığı ayrıştır, eksik veya negatif değeri reddet. 12,5 ve 12.5 eşit olmalı. Sınırı aşan değerde açıklama göster.

**Kalan iş** Virgül klavyeli cihazda yapıştırma, silme ve birim değişimini tekrar dene.

#### 14 · Erken tamamlama ve sayaç

P1 · Aşama 0 · **Temel test geçti** · [src/components/workout/RestTimer.tsx](../../src/components/workout/RestTimer.tsx)

RPE ve yük hazırken 10’un ilk rakamı koşulu sağlayabilir. Elle tik aynı sayaç yolunu kullanmıyor. Yeni set sırasında açık sayaç yeniden başlamıyor.

**Uygulama** Set kimliğine bağlı onay, çift dokunma, geri alma, geçen süre ve zaman aşımı test edildi. Kardiyoda otomatik dinlenme yok.

**Kabul** Tek onay olayı kullan. İptal, manuel tik, uygulamayı arka plana alma ve ikinci onayda sayaç testi yaz.

**Kalan iş** İki işletim sisteminde arka plan ve kilit altında bildirim tekrarını kontrol et.

#### 15 · Boş seans bitebiliyor

P1 · Aşama 0 · **Temel test geçti** · [src/utils/finalizeWorkout.ts](../../src/utils/finalizeWorkout.ts)

Egzersiz eklendiğinde set listesi boş. Bitirme öncesi tamamlanmış set şartı yok. Sunucu boş hareket veya boş set listesi kabul etmiyor.

**Uygulama** Bitiş yalnızca onaylı setleri alıyor. Boş seans ile sıfır tekrarlı barfiks sunucuda da reddedildi.

**Kabul** İlk giriş satırını aç, taslakları ayır. Boş seans için Vazgeç göster. Kaydet ve sunucu aynı doğrulamayı kullanmalı.

**Kalan iş** Bitişten geri dönüldüğünde tüm taslak alanlarını karşılaştır. Bağlantısız cihazda vazgeçme yolunu dene.

#### 16 · Silip ekleyince sıra çakışıyor

P1 · Aşama 0 · **Temel test geçti** · [src/store/workoutStore.ts](../../src/store/workoutStore.ts)

İlk hareketi silip bir yenisini eklediğim Zustand testinde iki hareketin sıra numarası da 1 oldu.

**Uygulama** Set veya hareket silinince konumlar yeniden sıralanıyor. Aktif seansın ikinci başlangıçla ezilmesi ve sıra kayması için test var.

**Kabul** Her değişimde sıra numaralarını düzenle. Kapatıp tekrar açınca görünür sıra aynı olmalı.

**Kalan iş** Sürükleme sonrası sil, ekle, yeniden aç akışını küçük ekranda da tekrarla.

### Programlar ve hareket seçimi

#### 17 · Yanlış yönerge gösterilebiliyor

P0 · Aşama 0 · **Kısmi** · [src/services/storage/instructionsMigration.ts](../../src/services/storage/instructionsMigration.ts)

Cable Fly ekranında arka omuz hareketinin metni açıldı. Tek seferlik aktarım düzeltmenin tekrar gelmesini engelliyor.

**Uygulama** 190 harekete kimlik ve sürümle eşleşen özgün Türkçe taslak yönergeler eklendi. Yanlış içerik bildirimi var. Görsel yoksa simge gösteriliyor.

**Kabul** Şüpheli açıklamayı kaldır. İncelenmiş içerik ID’si ve sürüm kullan. Beş örnek için yanlış eşleşme sıfır olmalı.

**Kalan iş** İçerik uzmanı her yönergeyi ve fotoğrafı doğrulamalı. İnceleyen kişi ve onay tarihini kaydet.

#### 18 · İlk kurulumda temel hareketler eksik

P1 · Aşama 2 · **Temel test geçti** · [src/services/storage/defaultExercises.ts](../../src/services/storage/defaultExercises.ts)

Sekiz ad yalnızca sunucu paketinde. Açılış kodu Ab Wheel Rollout kaydını kaldırmayı da deniyor.

**Uygulama** 190 yerel hareket, Türkçe arama ve yönergeler çevrimdışı hazır. İlk girişte bağlantı gereksinimi açıklanıyor.

**Kabul** Tek sürümlü katalog dağıt. Temiz kurulum ve uçak modunda aynı temel hareketler görünmeli.

**Kalan iş** Gerçek cihazda ilk oturumdan sonraki çevrimdışı açılışı tekrarla.

#### 19 · Aynı ad, ayrı kimlikler

P1 · Aşama 2 · **Temel test geçti** · [src/services/api/exerciseApi.ts](../../src/services/api/exerciseApi.ts)

Dumbbell Lateral Raise iki UUID kullanıyor. Yerel isim eşlemesi birini dışarıda bırakıyor. 21 ortak tanımda ölçülen alan farkı var.

**Uygulama** Bilinen eski kimlikler ayrı eşleme üzerinden taşınıyor. Katalogdaki tüm eşlemeler yeni kimliğe çözüldü. Yükler geçmişe dönük çarpılmıyor.

**Kabul** Tek kalıcı kimlik ve eski ID eşlemesi kur. İki kaynağın geçmişi ve planları aynı harekete erişebilmeli.

**Kalan iş** Gerçek kurulum kopyasında plan, favori, rekor ve geçmiş sayımlarını karşılaştır. Bilinmeyen kimliği tahminle birleştirme.

#### 20 · Sabit hedefte yarım şablon

P1 · Aşama 2 · **Temel test geçti** · [src/services/storage/templateStorage.ts](../../src/services/storage/templateStorage.ts)

Üst tekrar sınırı isteğe bağlı. Boş bırakınca yerel NOT NULL kuralı hata verdi ve boş şablon kaldı. Kaydet düğmesi ad ve hareket sayısına bakıyor.

**Uygulama** Sabit ve aralıklı tekrar, süre ve mesafe hedefleri doğrulanıyor. Hatalı hedef eski planı değiştirmiyor. Hazır program tek işlemde ekleniyor.

**Kabul** Şemayı taşı. Sabit 8 ile 8–12 geçerli olmalı, 12–8 reddedilmeli. Düzenleme sırasında tüm eski satırlar korunmalı.

**Kalan iş** Gerçek kullanıcılardan gelen eski hedef biçimlerini anonim kopyada karşılaştır.

#### 21 · Plan ağırlığı aktarılmıyor

P1 · Aşama 2 · **Temel test geçti** · [src/services/api/templateApi.ts](../../src/services/api/templateApi.ts)

12 kg hedefiyle gönderilen şablonun isteğinde targetWeightKg yok. Sunucu alanı destekliyor.

**Uygulama** Ağırlık, hedef süre ve mesafe hem mobil hem sunucu tarafında saklanıyor. Kısa sürümde korunan blok kilidi sınandı.

**Kabul** İstek eşlemesini tamamla. Başka cihazda şablon açınca hedef ve birim aynı kalmalı.

**Kalan iş** Başka birim seçilmiş ikinci cihazda ön doldurma ve kilitli hedefleri kontrol et.

#### 22 · Düzenleme ve silme tutarsız

P1 · Aşama 1 · **Temel test geçti** · [src/services/storage/templateStorage.ts](../../src/services/storage/templateStorage.ts)

Oluşturma cevabı saklanmıyor. Düzenleme ekranı yerelde güncelliyor veya siliyor. Diğer ekranlar yerel ID ile silmeyi deniyor. İçe alma aynı adı atlıyor.

**Uygulama** Kuyruk, sürüm ve iki kopyayı koruma seçeneği eklendi. Kaybolan oluşturma yanıtı, gecikmiş güncelleme, silme ve açık editör yarışı sınandı.

**Kabul** Ortak eşitleme kuyruğu ve eşlenmiş kimlik kullan. Aynı adlı iki plan, ad değişikliği ve ikinci cihaz silmesi ayrı sınanmalı.

**Kalan iş** İki fiziksel cihazla çakışma, çevrimdışı ad değişikliği ve geri açma yolunu çalıştır.

#### 23 · Şablonun amacı kayboluyor

P1 · Aşama 2 · **Temel test geçti** · [src/types/workout.types.ts](../../src/types/workout.types.ts)

Seansa set sayısı ve ağırlık taşınıyor. Hedef tekrar, dinlenme ve RPE bilgisi uygulanmıyor. Öneri genel tekrar aralığına dönüyor.

**Uygulama** Hedefler, atlanan hareket ve nedenleri seansla saklanıyor. Plan silinse de gerçekleşen ve hedef setler haftalık ve seans bazında hesaplanıyor.

**Kabul** Plan hedeflerini seans başında kopyala. Geçmiş planı silince bile hedef ve yapılan ayrı görünmeli.

**Kalan iş** Kısa plan ve alternatif ekipman gösterimini kullanıcıyla doğrula.

#### 24 · Bulma ve kişiselleştirme zayıf

P1 · Aşama 3 · **Temel test geçti** · [src/hooks/useCatalog.ts](../../src/hooks/useCatalog.ts)

İsim LIKE araması ve kas filtresi var. Ekipman filtresi seçim ekranında yok. Özel hareket ekleme işlevine arayüzden ulaşılamıyor.

**Uygulama** Türkçe ve İngilizce arama, favori, son kullanım, özel hareket oluşturma, düzenleme ve arşiv var. Aynı ad, sahiplik ve sürüm yarışı sınandı.

**Kabul** TR/EN eş ad, ekipman, favori, son kullanılan ve özel hareket oluşturma ekle. Barfiks ve pull-up aynı kayda gitmeli.

**Kalan iş** Gerçek hesaptaki özel varyantlar için dışa aktarım örneklerini denetle.

### Analiz, rekorlar ve koç

#### 25 · Tek seans iki ayrı hacim

P1 · Aşama 2 · **Temel test geçti** · [src/utils/finalizeWorkout.ts](../../src/utils/finalizeWorkout.ts)

5×10 ısınma, 12×10 çalışma, 8×8 düşürme setiyle mobil özet 184 kg, kas dağılımı 120 kg verdi. Sunucu yalnız çalışma setlerini topluyor. RPE de farklı.

**Uygulama** Isınma hariç dış yük hacmi 184 kg ve ortalama 8,5 RPE örnekleri sınandı. El başına yük, toplam yük ve belirsiz eski satırlar ayrıldı.

**Kabul** Tek tanımlı metrik sözleşmesi oluştur. Aynı örnek veri mobil, API, rapor ve dış paylaşımda aynı sonucu vermeli.

**Kalan iş** Gerçek bağlı uygulamalarla dışa aktarımda birim ve hacim anlamını doğrula.

#### 26 · Barfiks görünmüyor, ısınma boyuyor

P1 · Aşama 3 · **Temel test geçti** · [src/services/analytics/computeAnalytics.ts](../../src/services/analytics/computeAnalytics.ts)

Dış yükü 0 olan tamamlanmış barfiks haritada boş. Yalnız ısınma yapılan göğüs hareketi renk aldı. Tam vücut altı bölgeye tam hacim yazıyor.

**Uygulama** Harita son yedi günün çalışma ve düşürme setlerini sayıyor. Dağılımda set ve dış yük seçilebilir. Tüm vücut bağımsız, ikincil kaslar ayrı listeleniyor.

**Kabul** Kas dağılımını doğrudan çalışma setleriyle göster. Isınma ve ikincil etkiyi ayır. Harita fizyolojik toparlanma iddiasında bulunmamalı.

**Kalan iş** Görsel renklerin erişilebilirliğini ve ikincil kas etiketlerini kullanıcılarla kontrol et.

#### 27 · Rekorun anlamı değişiyor

P1 · Aşama 2 · **Temel test geçti** · [src/services/analytics/records.ts](../../src/services/analytics/records.ts)

Sunucu en yüksek tahmini tek tekrarı veren seti azami ağırlık olarak da sunuyor. Tek tekrarda 100 kg için JS 100, Java formülü 103,33 üretir.

**Uygulama** Dış yük ve tahmin ayrı. Tekrar, süre, mesafe, destek ve taşıma kayıtları API ve cihazda ayrıldı. İstasyon ve destek seviyesi sonuçları ayırıyor.

**Kabul** En ağır set, tekrar rekoru ve tahmini 1TM’yi ayır. Gerçek tek tekrar aynen dönmeli. Yüksek tekrarda tahmini gizle.

**Kalan iş** Eski API tüketicileri için eklenen alanları ve boş ağırlık davranışını duyur.

#### 28 · Rekor tarihleri gerçek değil

P1 · Aşama 2 · **Temel test geçti** · [app/records.tsx](../../app/records.tsx)

Eşitlemede tarih o an, en fazla tekrar ağır setteki sayı, hacim sıfır yazılıyor. Rekor ekranı ise yeniden geçmişten hesaplıyor.

**Uygulama** Sunucu ve cihazda kaynak set, seans ve tarih tutuluyor. Silinen rekorun ardından sıradaki gerçek kaynağa dönüş sınandı.

**Kabul** Kaynak set kimliği, tarihi ve ölçüm tipini sakla. Kaynak silinirse sıradaki geçerli rekoru bul. İki ekran tutarlı olmalı.

**Kalan iş** İki fiziksel cihazda silme ve yeniden eşitleme sonrası kaynak satırını kontrol et.

#### 29 · Öneri tek seansa dayanıyor

P1 · Aşama 4 · **Temel test geçti** · [src/utils/progressionLogic.ts](../../src/utils/progressionLogic.ts)

Önceki iki seansı değiştirmek örnek çıktıyı değiştirmedi. RPE yokken sonuç boş. 0 kg barfiks ve düşük RPE için motor 2,5 kg önerdi. Sabit güven 0,8 atanıyor.

**Uygulama** Aynı hareket, hedef, ölçüm, istasyon ve destek seviyesiyle kıyas yapılıyor. Kaynak set, eksik bilgi, kural sürümü ve RPE simülasyonu var.

**Kabul** Ölçüm tipine göre farklı kurallar seç. Güven gerekçesi ve veri eksikliği göster. Desteğe, süreye ve barfikse genel kg artışı uygulama.

**Kalan iş** İstasyon etiketi isteğe bağlı. Etiketsiz aynı makine çeşitlerini kullanıcı ayırmalı. Ekipman envanteri tanımlı değil.

#### 30 · Koçun bağlamı sınırlı

P1 · Aşama 4 · **Temel test geçti** · [backend/src/main/java/com/apexcoach/api/service/TrainingContextService.java](../../backend/src/main/java/com/apexcoach/api/service/TrainingContextService.java)

Sunucu sohbet için son 7 günden en fazla 20 seans okuyor. Eşitlenmeyen seanslar görünmez. README başka bir kapsam anlatıyor.

**Uygulama** Paylaşılacak sunucu özeti onaydan önce gösteriliyor. Yedi günde en çok 20 seans, özet sınırı ve bekleyen kayıtlar açıklanıyor. Değişen özet yeniden onay gerektiriyor.

**Kabul** Öneride tarih aralığı, sayılan seanslar ve bekleyen kayıtları göster. Eksik geçmişte kesin hüküm verme.

**Kalan iş** Gerçek sağlayıcıda sınır, dil ve saklama koşullarını test hesabıyla doğrula.

#### 31 · Uzun sohbet ve yeniden deneme

P1 · Aşama 4 · **Temel test geçti** · [src/services/api/aiApi.ts](../../src/services/api/aiApi.ts)

Geçmişin tamamı taşınıyor. API sınırı 50 mesaj. 26 soru ve yanıtın ardından 27. istekte 52 mesaj olur. Tekrar deneme yeni kullanıcı satırı ekler.

**Uygulama** En fazla 12 mesaj ve mesaj başına 2000 karakter. Aynı kimlikle 30 yanıt kaybı denendi. API cevabı yaklaşık 24 saat tekrar sunabilir.

**Kabul** Son mesaj penceresi ve özet sınırı koy. Aynı mesaj ID’sini yeniden gönder. 30 turluk konuşma ve hata testi yap.

**Kalan iş** Sağlayıcı yanıtı ile sunucu kaydı arasındaki çökmede ikinci çağrı olasılığı var. Gerçek ağda ölç.

#### 32 · Haftalık içgörüler kaba

P2 · Aşama 4 · **Temel test geçti** · [src/services/analytics/computeInsights.ts](../../src/services/analytics/computeInsights.ts)

Farklı seansların RPE’leri tek eğriye bağlanıyor. Son yedi gün bu hafta diye sunulabiliyor. Ağırlık özeti gün sayısı olarak ölçüm adedini yazıyor.

**Uygulama** Son 35 takvim günü, farklı gün ve seans sayısı belirtiliyor. Son iki tam yedi günlük dönem, her birinde en az iki aktif gün varsa karşılaştırılıyor.

**Kabul** Karşılaştırmayı hareket ve hedefe göre yap. Kayan pencereyi açık adlandır. Üç ölçümün yapıldığı 30 günü doğru tarif et.

**Kalan iş** Seyrek geçmişi ve yolculuk sırasında yerel gün sınırını cihazda doğrula.

### Hesap, gizlilik ve süreklilik

#### 33 · Sohbet vaadi gerçek akışla uyuşmuyor

P0 · Aşama 1 · **Temel test geçti** · [backend/src/test/java/com/apexcoach/api/service/CoachPrivacyTest.java](../../backend/src/test/java/com/apexcoach/api/service/CoachPrivacyTest.java)

README geçmişin buluta gitmediğini söylüyor. İstemci mesaj geçmişi, isim ve varsa kilo özetini gönderiyor. Sunucu Gemini isteğine katıyor.

**Uygulama** İlk gönderimde konuşma ve antrenman paylaşımı kapalı. Gerçek ekranın iptal testinde dış istek sayısı sıfır. README güncellendi.

**Kabul** İlk gönderimden önce kapsamı göster. Kişisel alanları varsayılan kapalı tut. İsim ve ölçüm kapalıyken gövdeye girmediğini test et.

**Kalan iş** Model sağlayıcısının güncel saklama koşullarını sürüm öncesi teyit et.

#### 34 · Hesap değişiminde veri karışma riski

P0 · Aşama 1 · **Temel test geçti** · [src/services/storage/database.ts](../../src/services/storage/database.ts)

Ortak yerel veritabanında kullanıcı sütunu yok. Çıkışta aktif seans bellekte kalıyor. Oturum olayında yalnız session güncelleniyor. Eski istek geç dönebilir.

**Uygulama** Hesap dosyası, sahiplik, geç yanıt engeli ve bellek temizliği sınandı. Sahibi belirsiz ortak dosya korunuyor ve otomatik devralınmıyor.

**Kabul** Hesap bazlı alan, istek iptali, sahiplik kontrolü ve bellek temizliği kur. A’dan B’ye geçince A’nın taslağı veya geç yanıtı görünmemeli.

**Kalan iş** Eski gerçek kurulumda dosya sahibini doğrula. Sahibi belirlenemeyen kayıtları dışarı aktarma veya kurtarma yolunu destekle.

#### 35 · Tüm veriyi sil açıklaması yanıltıcı

P0 · Aşama 1 · **Temel test geçti** · [app/(tabs)/profile.tsx](../../app/(tabs)/profile.tsx)

Profil kalıcı silme vaat ediyor. İşlem yerel tabloları temizliyor. Sunucudaki kayıtlar tekrar çekilebilir. Hesap silmede dış kimlik silme hatası yalnız loglanıyor.

**Uygulama** Cihaz temizliği ve hesap silme ayrıldı. Sunucu kısmi hatada erişimi kapatıyor ve tekrar deniyor. Yarım yerel temizlik sürdürülüyor.

**Kabul** Yerel kopya temizliği ile hesap silmeyi ayır. Kimlik silme başarısızsa tamamlandı yazma. Tekrar deneme ve durum takibi sağla.

**Kalan iş** Deneme hesabında gerçek kimlik sağlayıcısı, anahtar ve yerel kalıntı kontrollerini tamamla.

#### 36 · Başlatma hatasında kilitlenme

P1 · Aşama 0 · **Temel test geçti** · [app/_layout.tsx](../../app/_layout.tsx)

Veritabanı kurulumu hata verirse auth.initialize öncesi kesiliyor. isInitialized yanlış kalırsa açılış katmanı kalkmıyor.

**Uygulama** Bozuk SQLite, dolu disk ve süre aşımı hataları enjekte edildi. Kurtarma ekranı tekrar deniyor. Özgün dosya otomatik silinmiyor.

**Kabul** Açılışı yükleniyor, hazır, kurtarılabilir hata durumlarına ayır. Disk hatasında kullanıcı tekrar deneyebilmeli ve veriler korunmalı.

**Kalan iş** Gerçek işletim sistemi izinleri ve cihaz yedeklerinden geri yüklemeyi doğrula.

#### 37 · Aynı gün kaydı başka güne yazılabiliyor

P1 · Aşama 1 · **Temel test geçti** · [src/services/storage/weightStorage.ts](../../src/services/storage/weightStorage.ts)

Profil gün anahtarı UTC ile kesiliyor. Örneğin İstanbul’da 1 Mayıs 00.30 girdisi 30 Nisan olur. Sunucudan çekim yereli tarihe göre koşulsuz değiştiriyor.

**Uygulama** Yerel gün ve saat dilimi saklanıyor. Son kararı sunucu sürümü belirliyor. Saat kayması, Berlin yaz saati geçişi ve aynı güne çakışma sınandı.

**Kabul** Yerel gün ve saat dilimi sakla. Güncelleme sürümünü karşılaştır. Gece yarısı ve iki cihaz senaryosunda son doğru ölçüm korunmalı.

**Kalan iş** Farklı saat dilimlerine taşınan iki fiziksel cihazda tekrarla.

#### 38 · İzin ve hatırlatıcı zamanı

P1 · Aşama 3 · **Temel test geçti** · [src/services/notifications/workoutReminder.ts](../../src/services/notifications/workoutReminder.ts)

Uygulama açılışında doğrudan izin istiyor. Son antrenmandan 48 saat sonrası herkese aynı. Çıkış bekleyen hatırlatmayı kaldırmıyor.

**Uygulama** Çoklu gün, saat, geceyi aşan sessiz aralık ve kapatma eklendi. Tekrarlı izin, kısmi zamanlama hatası ve iptal taklit hizmetle sınandı.

**Kabul** Planlı gün, saat, sessiz dönem ve kapatma sun. Reddedilen izin tekrar zorlanmamalı. Çıkışta hesaba bağlı bildirim iptal edilmeli.

**Kalan iş** İşletim sistemi altında teslimi, saat dilimi değişimini ve çıkışta iptali doğrula.

#### 39 · Bağlı uygulama kaydı yarım kalabilir

P2 · Aşama 1 · **Temel test geçti** · [app/connected-apps.tsx](../../app/connected-apps.tsx)

Sunucuda anahtar oluşup yerel SecureStore yazımı başarısız olursa kullanıcı genel hata görür. İptal ve yerel temizlik de aynı hata bloğunda.

**Uygulama** Güvenli saklama, iptal ve yeniden deneme durumu ayrıldı. Yazma ve silme hatasında anahtar değerinin kayıt defterine girmediği sınandı.

**Kabul** Sunucu durumunu yeniden oku. Yerel saklama sorununu ayrı anlat, iptal seçeneği ver. Anahtar değerini loglama.

**Kalan iş** Cihaz anahtar zinciri ve iptal edilen erişimi deneme hesabıyla doğrula.

#### 40 · Oturum yenilenince ekran değişebilir

P1 · Aşama 1 · **Temel test geçti** · [app/_layout.tsx](../../app/_layout.tsx)

Yönlendirme etkisi oturum nesnesi değiştiğinde sekme köküne dönüyor. Tanıtım kararı ise ilk render’daki kullanıcı adını kullanıyor.

**Uygulama** Profil yüklenmeden korumalı alan açılmıyor. Oturum yenileme ve geç hesap yanıtı denendi. Hesap değişince istekler durduruluyor.

**Kabul** Yalnız giriş durumu gerçekten değiştiğinde yönlendir. Kalıcı profil yüklenmesini bekle. Token yenileme set düzenini kesmemeli.

**Kalan iş** Gerçek oturum süresi dolarken açık klavye ve aktif formu iki platformda gözle.

### Arayüz, erişilebilirlik ve bakım

#### 41 · Tip kontrolü kırmızı

P1 · Aşama 0 · **Temel test geçti** · [nativewind-env.d.ts](../../nativewind-env.d.ts)

Varsayılan tip kontrolü 509 hata mesajı verdi. Kurulu NativeWind’in tiplerini ayrıca yüklemekle tamamı kalktı.

**Uygulama** Tip başvuruları kurulu sürüme göre düzenlendi. Ek TypeScript bayrağı gerektirmeyen kontrol ile Node ve Java iş akışı eklendi.

**Kabul** Tip referansını kurulu sürüm ile hizala. Temiz kurulum sonrası CI’da ek parametresiz tsc geçmeli.

**Kalan iş** Temiz bağımlılık kurulumu yapılan ilk uzak CI çalışmasını incele. Yerel test sonucunu uzak çalışmanın yerine kullanma.

#### 42 · Web başlatma engeli

P1 · Aşama 0 · **Platform kararı** · [README.md](../../README.md)

Tanımlı web komutu PostCSS eklentisini bulamadı. Deney kopyasında ESM ve SQLite Worker uyumluluğu da sorun çıkardı.

**Uygulama** Ürün hedefleri Android ve iOS olarak belgelendi. Webdeki deneme ayrı bir SQLite uyarlaması ve sahte hizmetler kullanıyor.

**Kabul** Web desteklenecekse tek Tailwind zinciri ve web depolama testi ekle. Desteklenmiyorsa README’de platform sınırını açık yaz.

**Kalan iş** Web ürün olarak seçilirse tek Tailwind zinciri, SQLite WASM, izolasyon başlıkları, tarayıcıda kalıcılık ve sürüm derlemesini ayrı projelendir.

#### 43 · Geçmişi görüntülemek pahalı

P1 · Aşama 1 · **Temel test geçti** · [src/services/storage/workoutStorage.ts](../../src/services/storage/workoutStorage.ts)

100 seans ve 500 hareket için tek okumada 601 sorgu. Yeni kart açılışında öneri için de geçmişin tamamı okunuyor. Ekran sayfalaması okuma miktarını azaltmıyor.

**Uygulama** Ana sayfa zaman aralığını, öneri hareketin son kayıtlarını, grafik toplamları okuyor. Geçmiş sayfalı, rekor taraması 100 seanslık. Geçmiş sayfası üç sorguda.

**Kabul** Özet sorgusu, hareket bazlı son kayıt sorgusu ve sayfalama ekle. Aynı deneyde sayfa başına en fazla dört SQL okumasını hedefle.

**Kalan iş** Orta sınıf Android üzerinde bellek ve yüzde 95 gecikme değerlerini ölç.

#### 44 · Tamamlanmamış set başarı sayılıyor

P1 · Aşama 3 · **Temel test geçti** · [src/services/storage/streakStorage.ts](../../src/services/storage/streakStorage.ts)

Ana ekran ve detay tüm set satırlarını sayıyor. Boş gün de haftalık seri hesabına girebilir.

**Uygulama** Isınma ve onaysız setler toplamları yükseltmiyor. Planlı ve gerçekleşen setler farklı sayılıyor. Atlanan hedefler paydada kalıyor.

**Kabul** Tamamlanmış çalışma ve planlananı ayır. Üç hedeften biri bittiyse 1/3 göster. Boş kayıt seri kazandırmamalı.

**Kalan iş** Kısa plan ve ekipman değişimiyle hedef özetini kullanıcıyla dene.

#### 45 · İlk ekran ve seans hiyerarşisi

P1 · Aşama 3 · **Temel test geçti** · [app/(tabs)/index.tsx](../../app/(tabs)/index.tsx)

Geçmişsiz durumda seri, boş özet ve boş liste yer kaplıyor. Aktif ekranda süre ve kg, asıl set alanının önünde. Merkezdeki koç ikonu etiketsiz.

**Uygulama** Forma düzeni ile Arena fotoğrafları birleştirildi. Aktif taslağa dönüş, ilk plan ve serbest başlama eylemleri var. Kuvvet ve kardiyo akışı çalıştırıldı.

**Kabul** Boş durumda tek başlangıç seçimi ve örnek plan göster. Aktif sette önceki değeri ve doğrulamayı başparmak erişimine taşı.

**Kalan iş** İlk kullanım süresini ve tek elle erişimi kullanıcılarla ölç.

#### 46 · Küçük dokunma hedefleri

P1 · Aşama 3 · **Kısmi** · [src/components/workout/ExerciseCard.tsx](../../src/components/workout/ExerciseCard.tsx)

Set onay simgesi dar bir sütunda. Bağımsız etiket ve seçili durumu belirtilmemiş. Renk ve ikon bilgisi tek başına yeterli olmayabilir.

**Uygulama** 320 ve 390 piksel denendi. İki kat metin denemesinde ağırlık, tekrar, zorluk ve onay en az 48 × 48 piksel. Kart ve favori artık ayrı düğme.

**Kabul** iOS 44 pt, Android 48 dp hedefle. VoiceOver ve TalkBack ile set numarası, birim, durum okut. Büyük metinle üst üste binmeyi test et.

**Kalan iş** VoiceOver ve TalkBack sırasını, klavyeyi, büyütülmüş yazıyı ve tüm dokunma hedeflerini fiziksel cihazda denetle.

#### 47 · Aramada önceki durum kalabilir

P2 · Aşama 3 · **Temel test geçti** · [src/hooks/useCatalog.ts](../../src/hooks/useCatalog.ts)

Seçim dışı kapatmada filtre durumu korunabiliyor. Açılış filtresiz veri çekiyor. Gecikmeli aramada eski istek yeni sonucu örtebilir.

**Uygulama** Hızlı arama, pencereyi yeniden açma, eski yanıtı yok sayma, sonuçsuz liste ve yeniden deneme sınandı.

**Kabul** Açılışta filtre ve listeyi birlikte geri yükle veya sıfırla. Yalnız en güncel sorguya cevap ver. Sonuçsuz ve ağ hatası ayrı olsun.

**Kalan iş** Depolama hatasını gerçek cihazda tekrar üret.

#### 48 · Kırık içerik çıkmazı

P2 · Aşama 3 · **Temel test geçti** · [src/constants/catalogText.ts](../../src/constants/catalogText.ts)

GIF adresi varsa görsel hatasına alternatif yok. Yönerge ilk okumada boşsa aynı sayfada yeniden çekilmiyor. Etiket ve açıklamalar çoğunlukla İngilizce.

**Uygulama** Detay ve boş katalog için Türkçe ve İngilizce ekran kaynakları ortak anahtarlara bağlı. Görsel hatasında simge, bildirim ve tekrar deneme eklendi. Çevrimdışı yönergeler Türkçe.

**Kabul** Yerel yönlendirme, görsel yükleme hatası ve tekrar deneme ekle. TR/EN metinleri bileşenlerden çıkar. Çevrimdışı yönerge açılmalı.

**Kalan iş** Yedi fotoğraflı hareketin içerik ve kaynak kontrolünü uzman incelemesine ekle. Uçak modunda uygulamayı tekrar aç.

## Yayın öncesi kontrol

### Y01 · Temiz kurulum, çevrimdışı ilk katalog

Yerel temel hareketler, ölçüm tipi ve kısa metin görünür. Katalog güncellemesi zorunlu değildir.

190 kayıt, 190 yerel yönerge ve eski kimlik eşlemeleri denetlendi. İlk hesap girişi için ağ gerekir. Cihazda tekrar açılış bekliyor.

### Y02 · 12 barfiks, kilo boş, RPE boş

12 tekrar kaydedilir, harita çalışma setini sayar, kg artışı önerilmez.

Sıfır dış yükle 12 tekrar ve ısı haritasında çalışma seti sınandı. İsteğe bağlı RPE boşken cihazda da dene.

### Y03 · İki dambıl, tek dambıl, dönüşümlü ve farklı taraf sayıları

Ölçüm bölümündeki örneklerle sonuçlar birebir eşleşir. Birim değişimi geçmişi değiştirmez.

15 ölçüm örneği geçti. 12,5 kg/el ile 25 kg toplam arasında geçildi. İki setin hacmi 500 kg oldu.

### Y04 · 12,5 / 12.5 / geçersiz karakter / boş set

Ondalıklar eşit. Hatalı değer açıkça reddedilir. Onay ve sayaç yalnız bir kez oluşur.

Virgül, nokta, hatalı sayı, sınır ve hızlı çift onay sınandı. Farklı klavye düzenlerini cihazda dene.

### Y05 · Üç hedef, biri tamamlandı, biri silindi

Bitişte taslak görünür. İptal edilirse önceki ekran ve doğru sıralama korunur.

Üç satırdan iki onaylı set yazıldı. Yeniden sıralama, atlanan hedef ve nedeni korundu. Cihazda bitişten geri dönmeyi sına.

### Y06 · Kayıt sırasında disk hatası ve uygulamayı kapatma

Yarım üst kayıt oluşmaz. Yeniden açınca son onaylı set geri gelir.

Yabancı anahtar hatası işlemden geri döndü. Dolu disk, bozuk dosya ve yeniden açılış testleri geçti. İşletim sisteminin süreci kapatması ayrıca denenmeli.

### Y07 · Çevrimdışı bitir, tekrar bağlan, aynı isteği iki kez al

Yerel ve uzak tek seans. Eşitleme durumu kullanıcıya görünür.

Ağ kesintisi ve kaybolan POST yanıtı taklit edildi. Oluşturma tekrarı yeni sürümü ezemiyor. Fiziksel cihazda uçak modunu dene.

### Y08 · Gönderim gecikirken sil, ikinci cihazı yenile

Kayıt dirilmez. İki cihazda aynı sonuç. Hata halinde geri alma açıklaması görünür.

Silme günlüğü ve gecikmiş indirme test edildi. Silinen planın bekleyen yerel değişikliği yeni bir kopya olarak korunabiliyor.

### Y09 · Planı ikinci cihazda düzenle, aynı adla yeni plan oluştur

İki kimlik ayrı, hedef kg, tekrar, dinlenme ve son sürüm korunur.

Aynı adlı iki plan, eskimiş düzenleme, başka cihazda silme, kopyalama ve değişen sürüme karşı güncelleme reddi sınandı.

### Y10 · 501 ve 1.000 seans, iki hesap, saat dilimi değişimi

Tüm sayfalar eksiksiz, hesaplar ayrı. Yerel gün doğru. Profil açılışı tüm setleri okumaz.

501 ve 1000 kayıt, sayfalama, geç yanıt, yaz saati, hesap ayrımı sınandı. Orta sınıf cihazda süre ve bellek ölçümü bekliyor.

### Y11 · İnterval, arka plan, duraklama ve sensör izni reddi

Tek tur geçişi. Aktif süre doğru. İzin olmadan manuel kayıt tamamlanır.

12 dk, 2 km, duraklatma ve 6 dk/km doğrulandı. Çalışma ve mola aralıklarında dört tur taklit edildi. Sistem kilidinde tekrar dene.

### Y12 · Sohbet kapalı, eksik geçmiş, 30 tur, ağ hatası

Paylaşım kapalıyken dış çağrı yok. Yeniden deneme mesaj çoğaltmaz.

Kapsam seçimi, iptalde sıfır ağ isteği, son 12 mesaj ve 30 yanıt kaybı sınandı. Canlı sağlayıcı ve çökme penceresi açık.

### Y13 · iOS ve Android, küçük ekran ve büyük yazı

Klavye açıkken kayıt ve geri alma erişilir. Ekran okuyucu birim ve tamamlanmayı söyler.

320 ve 390 piksel ile iki kat yazı denemesi yapıldı. Dört set kontrolü en az 48 piksel. Ekran okuyucu ve işletim sistemi yazı ölçeği cihazda tekrar ölçülmeli.

## Koç kararları

### K01 · Yeni hareket veya veri yok

Plan hedefini göster, önceki performans alanını boş bırak. Tarihsiz kişisel rekor ve sayısal güven puanı üretme.

Geçmiş boşsa önceki performans üretilmiyor. Yalnız plan hedefi gösterilebilir.

### K02 · 12 tekrar barfiks, dış yük boş

Tekrar ve set geçmişine ekle. Serbest ağırlık artışı kuralı çalışmasın. Sıfır kg, eksik performans demek değildir.

Sıfır yükle 12 barfiks hesaplandı. Destek miktarı ayrı tutuluyor. Kayıt otomatik yük artışına yol açmıyor.

### K03 · Kaydın el başına mı toplam mı olduğu bilinmiyor

Kullanıcıya eski gösterimi sor. Yanıt yoksa yük eğrisini ve otomatik artışı beklet. Ham geçmişi göster.

Kullanıcı eski dambıl kayıtlarını seçip el başına yorumun hacim etkisini görebilir. Ham yük ve rekor değişmez. Belirsiz eski kayıtta yük önerisi verilmez.

### K04 · Son seans farklı makinede

Egzersiz aynı olsa da istasyon ve düzenek farklı. Aynı makinedeki en son kaydı tarihiyle göster. Yoksa yeni seri başlat.

İstasyon veya parkur etiketi öneri ve rekoru ayırıyor. Aynı etikette kaydı yoksa öneri boş. Etiket boş bırakılırsa iki aynı makine ayırt edilemez.

### K05 · İki karşılaştırılabilir seansta tüm çalışma setleri hedefin üst sınırında, efor hedefi sağlanmış

Seçilen ilerleme kuralı izin veriyorsa kullanıcıya uygun en küçük ekipman adımını seçenek olarak sun. Kabul edilmeden planı güncelleme.

Aynı yükte ve hedefte son iki seansın tüm çalışma setleri, tekrar üst sınırı ve RPE kontrol edilir. Bilinen ekipman adımı yoksa sayısal öneri üretilmez.

### K06 · Efor eksik, hedefin altında kalınmış veya spor salonunda uygun ara değer yok

Otomatik değişiklik yapma. Hangi verinin eksik olduğunu veya hangi koşulun sağlanmadığını açıkla.

Eksik RPE ve aralık dışı setler ayrı açıklanır. Kullanılabilir ağırlık listesi tanımlı olmadığı için otomatik değişiklik yok.

### K07 · Destekli hareket veya süreli blok

Destek seviyesini ve tekrarları, süreli harekette zamanı karşılaştır. Aynı işaretli kg artış kuralını uygulama.

Destek seviyeleri ayrı. Süreli blok ve kardiyo için benzer hedefler, aktif süre ve tur biçimi karşılaştırılır.

### K08 · Koşu kaydında süre var, mesafe yok

Aktif süreyi karşılaştır. Tempo veya tahmini mesafe üretme. İç ve dış mekân geçmişlerini ayır.

Mesafe yokken süreler gösterilir, tempo üretilmez. Park ve salon etiketlerinin karışmadığı sınandı.

### K09 · Ağ kapalı veya uzak sohbet paylaşımı kapalı

Aynı yerel karar ve kısa açıklama çalışmalı. Ağ isteği olmamalı. Yeniden açıldığında eski konuşmaları otomatik gönderme.

Yerel kurallar cihazda çalışıyor. Sohbet ekranında iptal testi sıfır ağ çağrısıyla sonuçlandı. Gerçek sağlayıcı koşullarını ayrıca denetle.

## Ürün deneyleri

### D01 · Geçmişi düzeltme önizlemesi

Kullanıcı doğrulamasını tamamla.

Eski dambıl deneyi tarih aralığı, satır seçimi, hacim farkı ve geri alma içeriyor. Seçim bu cihazda saklanır. Ham kayıt ve grafikler değişmez. Beş katılımcıyla yanlış seçimleri ölç.

### D02 · Öneride “Ne değişseydi?”

Kullanıcı doğrulamasını tamamla.

Öneride seans tarihi ve kaynak set açılıyor. RPE değişimi gerçek hedefe yazılmadan hesaplanıyor. Kullanıcının kuralı kendi sözcükleriyle açıklayabildiğini kontrol et.

### D03 · Süre daralınca korunan hedefler

Kullanıcı doğrulamasını tamamla.

45 dakikalık örnek plan 25 dakikaya sığdırıldı. Kilit korundu. Bütün hareketler kilitliyken işlem reddedildi. Asıl plan sabit kalır. Tahminle gerçekleşen süreyi karşılaştır.

### D04 · Ekipman değişiminin izi

Kullanıcı doğrulamasını tamamla.

Giriş yapılmamış harekette uygun ekipman alternatifi seçilebilir. Gerekçe, önceki hareket ve yeni ekipman saklanır. Yük sıfırlanır. İlk harekete dönüşü salonda dene.

## Kontrolleri yineleme

Node 24 ve Python 3.10 veya üstü ile depo kökünde `npm ci` ve `npm run check` çalıştır. Komut, TypeScript, SQLite ve ölçüm testlerinden sonra önceki denetimin bulgu ve senaryo listesini karşılaştırır. Kapsam kontrolü davranış testlerinin yerine geçmez.

Sunucu için [CI yapılandırmasındaki](../../.github/workflows/quality.yml) ortamı kullan. **Ayrı ve boş bir PostgreSQL 17 test veritabanı seç.** JDK 21 ile `backend` içinde `bash mvnw test` çalıştır. Flyway bağlı veritabanını değiştirir. Bu denemede canlı hizmet kullanılmadı.

Expo ortam değişkenlerini test uçlarına yönlendirerek `npx expo export --platform android --platform ios --output-dir /tmp/apex-export` ile paketlemeyi kontrol et. Bu işlem yüklenebilir mağaza dosyası üretmez.

İş durumları [kapsam.txt](kapsam.txt), senaryo notları [senaryolar.txt](senaryolar.txt) içinde tutulur. Durum değiştiğinde `python3 scripts/audit-coverage.py --write` üç CSV dosyasını günceller. Markdown, HTML ve PDF bu inceleme anının sabit kopyalarıdır.
