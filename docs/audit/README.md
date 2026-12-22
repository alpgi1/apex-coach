# Apex Coach • Ürün ve mühendislik incelemesi

**İncelenen sürüm** [alpgi1/apex-coach · 4b84181](https://github.com/alpgi1/apex-coach/tree/4b84181cd45246260f83bb09deaae21baf5fbfa5) · Expo 54 · iOS yapı 8 · Spring Boot 4

## Karar özeti

**Kayıt güvenliğini ve hareket modelini önce düzeltin.** Uygulama bugün bir seti her yerde aynı anlamla saklayamıyor. Bu, antrenman sırasında hissedilen kullanım zorluğunu, tutarsız grafikleri ve zayıf önerileri aynı anda açıklıyor. Yeni arayüzü bu sözleşmenin üzerinde kurmak en düşük riskli yol.

| Ölçüm | Sonuç | Kullanıcıya etkisi |
|---|---|---|
| Yerel katalog / sunucu | 176 / 185 satır | Şınav ve deadlift dahil 8 hareket ilk pakette yok. |
| Eşitleme sonrası | 184 farklı ad | Bir hareket iki farklı sunucu kimliğiyle tanımlı. |
| İçerik deneyi | 39 harekette iki kaynak da boş | Kullanıcı açıklama veya GIF bulamayabiliyor. |
| Aynı örnek seans | 184 ve 120 kg | Mobil özet ile sunucu farklı sonuç veriyor. |
| 100 seans, her birinde 5 hareket | 601 SELECT | Tek bir geçmiş çağrısının maliyeti. |
| Testler | 18/18 sunucu testi geçti | Mobil sözleşme hataları bu testlerin dışında. |

**48 bulgu** · 10 P0, 34 P1, 4 P2. 20 deney bulgusu, 24 kod bulgusu ve 4 ürün değerlendirmesi. [Tümünü filtrele](bulgular.csv).

### İlk üç ürün kararı

1. **Koru.** Expo, gezinme, SQLite, Spring, PostgreSQL ve mevcut geçmişi koru. Eski kayıtları olduğu gibi okuyacak bir uyumluluk katmanı ekle.
2. **Yeniden yaz.** Set düzenleyici, hareketlerin ölçüm kuralları, eşitleme kuyruğu, ölçüm hesapları ve öneri mantığını bağımsız modüllere ayır.
3. **Önce dene.** Arena, Forma ve Ritim akışlarında aynı antrenmanı dene. Seçimde kayıt doğruluğunu, süreyi ve kullanıcının kalan işi anlayıp anlamadığını ölç.

[Üç etkileşimli tasarım](tasarimlar.html) · [185 satırlık katalog incelemesi](hareketler.csv) · [Tekrarlanabilir deney](probe.cjs) · [Ham sonuç](evidence/probe.json)

> İnceleme ve tasarım çalışmasıdır. Uygulama kodu ve kullanıcı kayıtları değiştirilmedi. Örnek ağırlıklar, süreler ve zorluk değerleri yazılım test verisidir.

---

## Yöntem ve kanıt düzeyi

**Kapsam** Giriş ve ilk kurulum, ana ekran, egzersiz seçimi, antrenman, planlar, analiz, rekorlar, sohbet, profil, bağlantılar, istemci depolama ve sunucu veri akışları incelendi. Tüm cihazlar veya tüm üretim durumları denenmedi.

| İşaret | Anlamı |
|---|---|
| D | Deneyde gerçekleşti. Testin tarayıcı, izole SQLite veya örnek yanıt kullandığı ilgili bölümde belirtilir. |
| K | Kaynak kodunda görülen davranış veya risk. Üretimde gerçekleşme sıklığı ölçülmedi. |
| Ü | Ürün eksiği ya da kullanılabilirlik hipotezi. Kullanıcı araştırmasıyla sınanmalı. |
| P0 | Veri kaybı, yanlış hareket öğretimi veya güven sorunu. İlgili akış düzelmeden yayına çıkmamalı. |
| P1 | Ana görevi veya karar kalitesini etkiler. Yeni sürümün çekirdek kapsamı. |
| P2 | Sonraki iyileştirme veya deney. |

### Tekrarlanabilir kontroller

- Kilit dosyasıyla npm ci, Node 24.22.3. Normal tsc --noEmit çalışmasında 428 TS2769, 81 TS2322. Ayrı deneyde --types nativewind/types ile 0 hata. 509 bağımsız uygulama hatası olarak sayılmadı.
- Java 21 ve Maven Wrapper. Veri kaynağı verilmediğinde 17 test geçti, contextLoads açılmadı. Yerel PostgreSQL 17.5, deneme yapılandırması ve gerçek V1–V11 geçişleriyle 18/18 geçti. Ayrı test kopyasındaki üç sözleşme deneyi de beklenen mevcut davranışı doğruladı. Yanlış sıfır tekrara HTTP 201, boş seansa 400, karma set örneğine 120 kg ve RPE 8 döndü. Kimlik servisi yerel kullanıcıyla taklit edildi.
- Repo kökünde **node docs/audit/probe.cjs** ile orijinal TypeScript fonksiyonları, bellekte SQLite ve örnek HTTP yanıtları çalışır. Gerçek bir hesap gerekmez. Deney mevcut davranışı ölçer. Başarıyla bitmesi kusurların giderildiği anlamına gelmez.
- Katalogda gerçek geçişlerin satırları, yerel başlangıç verisi, hazır plan referansları ve uygulamanın yönerge eşleştirmesi karşılaştırıldı. Eşitleme sırası ve dış veri değişince içerik sayıları değişebilir.
- Rakipler ürünün kendi sayfalarından incelendi. Kapalı kod, ücretli oturum, özel API veya sunucu içi algoritma incelenmedi. Pazarlama iddiaları performans testi sayılmadı.

---

## Uygulama deneyi

**Üç kez sorunlu kayıt ürettim.** İlkinde ekranın kabul ettiği değer saklanmadı. İkincisinde ondalık sayı kesildi. Üçüncüsünde mobilin bitirebildiği seansı API kabul etmedi.

<img src="evidence/web-checked.png" alt="12 tekrar onaylı" width="30%"> <img src="evidence/web-dumbbell.png" alt="12,5 kg ve 120 kg hacim" width="30%"> <img src="evidence/web-empty-saved.png" alt="Boş seans bitişi" width="30%">

| Uyguladığım adımlar | Gerçekleşen | Olması gereken |
|---|---|---|
| Pull Up → Set ekle → kg boş → 12 tekrar → tik → bitir | Ekranda 12 ve turuncu tik. Yerel satır ve [gönderilen JSON](evidence/pull-up.json) içinde tekrar 0, tamamlandı doğru. | 12 tekrar. Dış yük zorunlu olmamalı. |
| Dumbbell Bench Press → 12,5 × 10 → tik | Ekranda 12,5 kaldı. Yerelde 12 ve hacim 120. | Toplam yükse 125, iki elde 12,5 ise 250 kg. Önce giriş biçimi belirlenmeli. |
| Yeni seans → hareket eklemeden bitir | Yerel geçmişte yeni kayıt. [İstek](evidence/empty.json) içinde boş liste. | Yerelde geçersiz kaydı engelle, vazgeç veya taslağa dön. |

**Test koşulları** 390 × 844 mobil Chromium, Expo Web ve sentetik kullanıcı. Orijinal web paketi [PostCSS hatası](evidence/web-build.png) verdi. Ayrı kopyada statik sunum ve PostCSS yapılandırmasını değiştirdim, tarayıcı için import.meta uyarlaması, SQL.js bellek adaptörü ve yerel HTTP yanıtları kullandım. Dar ekranda taşan girdilere testte genişlik kuralı ekledim. Set bileşenleri, giriş, hesaplama ve kayıt mantığı orijinaldir. Bunlar mobil tarayıcı sonuçlarıdır.

**Cihaz sınırı** Android için Metro 2.160 modülü paketledi. KVM’siz Android 11 x86_64 emülatöründe [sistem iki kez yeniden başladı](evidence/android.txt). Apex cihazda açılamadı. iOS, canlı Supabase ve Gemini, mağaza sürümü, bildirim teslimi ve fiziksel performans denenmedi.



---

## Katalog neden eksik hissediliyor?

**Başlangıçta yerel olarak 176 hareket var.** Dört hazır plan, 13 seans ve 78 hareket yuvasının tamamı buradaki kimliklere bağlanıyor. Sayısal olarak bu bağlar sağlam. İlk kurulum ile sunucunun sunduğu içerik farklı.

### Ölçülen farklar

- Sunucuda olup ilk pakette bulunmayanlar **Ab Wheel Rollout, Deadlift, Dumbbell Fly, Dumbbell Tricep Kickback, Hanging Leg Raise, Incline Dumbbell Press, Power Clean ve Push Up**. Bunlar eşitleme tamamlanmadan ve çevrimdışı ilk açılışta seçilemiyor.
- Örnek eşitlemede **77 yerel hareketin kimliği değişti**. Hazır plan kodu ad üzerinden güncel kimliği arıyor. V2 ve V9 içinde **Dumbbell Lateral Raise** iki ayrı ID ile var. Adla eşitleme deneyinde 185 ID’den 184 satır kaldı. Kaybolan ID, aynı adla dönen satırların sırasına bağlı. Bu ID’yi kullanan geçmişi içe almak riskli.
- Ortak adların 21’inde grup, ekipman, kategori, tekrar sınırları veya çift taraf bilgisi arasında en az bir fark var. Örneğin Barbell Bench Press yerelde 3–6, sunucuda 4–10. Eşitleme mevcut tanımı tam güncellemiyor.
- Yerel aramada “şınav”, “push up”, “push-up”, “barfiks”, “running”, “treadmill”, “cycling” sıfır sonuç verdi. “pull up” üç sonuç verdi. İlk pakette gerçek bir kardiyo ölçümü yok.

### Yönerge ve görsel eşleşmesi

Yönerge yüklemesini 176 yerel harekette çalıştırıp ardından sunucu listesini uyguladığım sırada 184 hareketten **117’si** bir metinle eşleşti. Bunların 43’ü birebir aynı addaydı. 77 hareketin GIF adresi vardı. **39’unda ikisi de yoktu.** Veritabanında bir URL bulunması dosyanın çalıştığını veya doğru olduğunu kanıtlamaz.

| Uygulamada seçilen | Eşleyicinin seçtiği kaynak | Sonuç |
|---|---|---|
| Cable Fly | Cable Rear Delt Fly | Farklı hareket ve hedef bölge |
| Barbell Row | Upright Barbell Row | Farklı çekiş yönü |
| Pull Up | Scapular Pull-Up | Farklı hareket açıklığı |
| Machine Row | Smith Machine Upright Row | Farklı makine ve yön |
| Leg Curl | Ball Leg Curl | Farklı ekipman |

> Önce şüpheli içerikleri yayından gizle. İncelenmiş kaynak kimliğiyle tekrar bağla. CSV’de 18 farklı adı öncelikli işaretledim. Yinelenen kimlikle beraber 19 satır var. Diğer eşleşmeler henüz uzman onayı almadı.

---

## Kayıt bütünlüğü ve eşitleme

| No | Sorun ve kaynak | Düzeltme ve kabul ölçütü |
|---|---|---|
| **01** P0 D | **Silinen seans geri gelebiliyor.** POST yanıtında üstte id yok. Yerel ID silinince sunucu ID’si engellenmiyor. Örnek sil + çek deneyinde kayıt geri geldi. <br>[useWorkoutSession L45](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/hooks/useWorkoutSession.ts#L45) · [workoutApi L53](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/services/api/workoutApi.ts#L53) · [WorkoutController L27](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/backend/src/main/java/com/apexcoach/api/controller/WorkoutController.java#L27) | Yanıtı data içinden al. Kalıcı istemci kimliği ve sunucu eşlemesi kullan. Gecikmiş yanıt, silme ve ikinci cihaz sonunda tek bir silme kararı kalmalı. |
| **02** P0 K | **Çevrimdışı kaydı kaybetme.** Başarısız gönderim yalnızca uyarı bırakıyor. Çıkış yerel veriyi hemen siliyor. Tekrar girişte gönderilmemiş veri kurtarılamaz. <br>[useWorkoutSession L30](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/hooks/useWorkoutSession.ts#L30) · [authStore L55](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/store/authStore.ts#L55) | Aynı işlemde çıkış kuyruğuna yaz. Bekleyen kayıt varken kullanıcıya durum göster. Ağ geri gelince aynı kaydı tam bir kez işle. |
| **03** P0 D | **Yarım antrenman kalıyor.** Geçersiz hareket ID’siyle kayıt deneyi ana kaydı bıraktı. Ayrıca uygulama kayıt işlemi bitmeden aktif seansı kapatıyor. <br>[workoutStorage L67](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/services/storage/workoutStorage.ts#L67) · [useWorkoutSession L22](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/hooks/useWorkoutSession.ts#L22) | Seans, hareket, set ve kuyruk tek işlem olmalı. Hata halinde eski taslak açık kalmalı ve tekrar denenebilmeli. |
| **04** P0 D | **Katalog silinince geçmiş yetim kalıyor.** Eşitleme anahtar kontrollerini kapatıp eksik adları siliyor. Bir hareket eksiltilen örnek yanıtta SQLite ilişki denetimi hatası oluştu. <br>[exerciseApi L61](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/services/api/exerciseApi.ts#L61) · [exerciseApi L126](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/services/api/exerciseApi.ts#L126) | Geçmişi olan hareketi arşivle. Eksik veya kısmi katalog yanıtı silme anlamına gelmemeli. Geçişte ilişki hatası sıfır olmalı. |
| **05** P0 D | **Aktif çalışma ezilebiliyor.** Ana sayfa yeniden başlatmayı engellemiyor. Zustand testinde ikinci başlangıç önceki hareketleri sıfırladı. Süreç kapanınca kurtarılacak taslak da yok. <br>[index L115](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/app/%28tabs%29/index.tsx#L115) · [workoutStore L23](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/store/workoutStore.ts#L23) | Aktifken ana eylem Devam et olsun. Her onayda taslak yaz. İkinci başlangıç ve zorla kapatma ilk seansı korumalı. |
| **06** P1 D | **İçe aktarma alan kaybediyor.** Yanıtta dolu olan seans notu, hareket notu, vücut ağırlığı ve set dinlenmesi dört boş değere dönüştü. Set kimliği yeniden üretiliyor. <br>[workoutStorage L239](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/services/storage/workoutStorage.ts#L239) · [workoutApi L58](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/services/api/workoutApi.ts#L58) | Okuma ve yazmayı ortak şemada tanımla. Kaydı yeni cihaza indir. Kimlik ve alanların korunduğunu doğrula. |
| **07** P1 K | **Yalnız ilk sayfa yükleniyor.** Girişte yalnızca ilk 500 seans isteniyor. Aynı ID varsa içerik atlanıyor. Aynı anda başlayan iki seans tek kayıt sanılabilir. <br>[_layout L103](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/app/_layout.tsx#L103) · [workoutStorage L194](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/services/storage/workoutStorage.ts#L194) | İmleçli sayfalama, sürüm ve çakışma politikası kullan. 501. kayıt ve aynı saniyede başlayan iki farklı ID korunmalı. |
| **08** P1 K | **Eşitleme bitişi görünmüyor.** Ana ekrandaki okuma ve ilk indirme bağımsız. Okuma önce biterse ekran yeniden odaklanana kadar boş kalabilir. <br>[_layout L100](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/app/_layout.tsx#L100) · [index L87](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/app/%28tabs%29/index.tsx#L87) | Yerel değişiklik sonrası sorguyu yenile. Yavaş ağ, çevrimdışı ve son güncelleme durumlarını göster. |

---

## Aktif antrenman ve veri girişi

| No | Sorun ve kaynak | Düzeltme ve kabul ölçütü |
|---|---|---|
| **09** P0 D | **Boş kg, kaybolan tekrar.** Sadece tekrar doldurulunca iki sayı şartı sağlanmıyor. Tik yine tamamlandı durumuna geçiyor. Boş set de onaylanabilir. <br>[ExerciseCard L309](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/components/workout/ExerciseCard.tsx#L309) · [ExerciseCard L340](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/components/workout/ExerciseCard.tsx#L340) | Hareket türüne göre zorunlu alanları seç. 12 barfiks tam 12 kaydolmalı. Boş satır reddedilmeli. |
| **10** P1 Ü | **Dambıl sayısı bilinmiyor.** İki elde 12’şer kg ile tek 12 kg yük aynı alana yazılıyor. isBilateral alanı ekipman adedini belirtmiyor. <br>[exercise.types L83](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/types/exercise.types.ts#L83) · [workout.types L27](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/types/workout.types.ts#L27) | El başına, toplam, tek ekipman ve ayrı taraf seçimi ekle. İki adet 12 × 10 sonucu 240, tek adet sonucu 120 olmalı. |
| **11** P1 Ü | **Süre ve mesafe saklanamıyor.** Plank, çiftçi yürüyüşü ve kızak mevcut. Form tümüne kg ve tekrar soruyor. Kondisyon için süre, mesafe ve tur yok. <br>[defaultExercises L784](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/services/storage/defaultExercises.ts#L784) · [workout.types L27](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/types/workout.types.ts#L27) | Süre, taşıma ve kardiyo blokları ekle. 45 sn plank bir tekrar ya da sıfır kg şeklinde görünmemeli. |
| **12** P1 K | **LBS tercihi etkisiz.** Tercih profilde değişiyor. Set, hacim ve öneri kg gösteriyor. Kullanıcı pound değerini kg olarak kaydedebilir. <br>[profile L261](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/app/%28tabs%29/profile.tsx#L261) · [ExerciseCard L238](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/components/workout/ExerciseCard.tsx#L238) | Görüntüleme ve girişte tek dönüştürücü kullan. 100 lb yaklaşık 45,359 kg saklanmalı ve yeniden 100 lb görünmeli. |
| **13** P1 D | **Ondalık virgül ve geçersiz giriş.** Set alanı parseFloat ile 12,5 değerini 12 okur. Tekrar alanı kesirli girişi keser. Üst sınır sessizce uygulanıyor. <br>[ExerciseCard L36](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/components/workout/ExerciseCard.tsx#L36) · [ExerciseCard L292](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/components/workout/ExerciseCard.tsx#L292) | Türkçe ondalığı ayrıştır, eksik veya negatif değeri reddet. 12,5 ve 12.5 eşit olmalı. Sınırı aşan değerde açıklama göster. |
| **14** P1 K | **Erken tamamlama ve sayaç.** RPE ve yük hazırken 10’un ilk rakamı koşulu sağlayabilir. Elle tik aynı sayaç yolunu kullanmıyor. Yeni set sırasında açık sayaç yeniden başlamıyor. <br>[workout L218](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/app/%28tabs%29/workout.tsx#L218) · [RestTimer L56](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/components/workout/RestTimer.tsx#L56) | Tek onay olayı kullan. İptal, manuel tik, uygulamayı arka plana alma ve ikinci onayda sayaç testi yaz. |
| **15** P1 D | **Boş seans bitebiliyor.** Egzersiz eklendiğinde set listesi boş. Bitirme öncesi tamamlanmış set şartı yok. Sunucu boş hareket veya boş set listesi kabul etmiyor. <br>[workout L267](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/app/%28tabs%29/workout.tsx#L267) · [workout L295](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/app/%28tabs%29/workout.tsx#L295) · [CreateExerciseLogRequest L18](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/backend/src/main/java/com/apexcoach/api/dto/request/CreateExerciseLogRequest.java#L18) | İlk giriş satırını aç, taslakları ayır. Boş seans için Vazgeç göster. Kaydet ve sunucu aynı doğrulamayı kullanmalı. |
| **16** P1 D | **Silip ekleyince sıra çakışıyor.** İlk hareketi silip bir yenisini eklediğim Zustand testinde iki hareketin sıra numarası da 1 oldu. <br>[workoutStore L182](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/store/workoutStore.ts#L182) · [useWorkoutSession L51](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/hooks/useWorkoutSession.ts#L51) | Her değişimde sıra numaralarını düzenle. Kapatıp tekrar açınca görünür sıra aynı olmalı. |

---

## Programlar ve hareket seçimi

| No | Sorun ve kaynak | Düzeltme ve kabul ölçütü |
|---|---|---|
| **17** P0 D | **Yanlış yönerge gösterilebiliyor.** Cable Fly ekranında arka omuz hareketinin metni açıldı. Tek seferlik aktarım düzeltmenin tekrar gelmesini engelliyor. <br>[instructionsMigration L36](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/services/storage/instructionsMigration.ts#L36) · [instructionsMigration L86](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/services/storage/instructionsMigration.ts#L86) | Şüpheli açıklamayı kaldır. İncelenmiş içerik ID’si ve sürüm kullan. Beş örnek için yanlış eşleşme sıfır olmalı. |
| **18** P1 D | **İlk kurulumda temel hareketler eksik.** Sekiz ad yalnızca sunucu paketinde. Açılış kodu Ab Wheel Rollout kaydını kaldırmayı da deniyor. <br>[defaultExercises L19](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/services/storage/defaultExercises.ts#L19) · [database L198](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/services/storage/database.ts#L198) | Tek sürümlü katalog dağıt. Temiz kurulum ve uçak modunda aynı temel hareketler görünmeli. |
| **19** P1 D | **Aynı ad, ayrı kimlikler.** Dumbbell Lateral Raise iki UUID kullanıyor. Yerel isim eşlemesi birini dışarıda bırakıyor. 21 ortak tanımda ölçülen alan farkı var. <br>[exerciseApi L44](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/services/api/exerciseApi.ts#L44) · [exerciseStorage L56](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/services/storage/exerciseStorage.ts#L56) | Tek kalıcı kimlik ve eski ID eşlemesi kur. İki kaynağın geçmişi ve planları aynı harekete erişebilmeli. |
| **20** P1 D | **Sabit hedefte yarım şablon.** Üst tekrar sınırı isteğe bağlı. Boş bırakınca yerel NOT NULL kuralı hata verdi ve boş şablon kaldı. Kaydet düğmesi ad ve hareket sayısına bakıyor. <br>[templateStorage L58](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/services/storage/templateStorage.ts#L58) · [create L76](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/app/template/create.tsx#L76) · [database L128](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/services/storage/database.ts#L128) | Şemayı taşı. Sabit 8 ile 8–12 geçerli olmalı, 12–8 reddedilmeli. Düzenleme sırasında tüm eski satırlar korunmalı. |
| **21** P1 D | **Plan ağırlığı aktarılmıyor.** 12 kg hedefiyle gönderilen şablonun isteğinde targetWeightKg yok. Sunucu alanı destekliyor. <br>[templateApi L10](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/services/api/templateApi.ts#L10) · [TemplateService L92](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/backend/src/main/java/com/apexcoach/api/service/TemplateService.java#L92) | İstek eşlemesini tamamla. Başka cihazda şablon açınca hedef ve birim aynı kalmalı. |
| **22** P1 K | **Düzenleme ve silme tutarsız.** Oluşturma cevabı saklanmıyor. Düzenleme ekranı yerelde güncelliyor veya siliyor. Diğer ekranlar yerel ID ile silmeyi deniyor. İçe alma aynı adı atlıyor. <br>[create L116](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/app/template/create.tsx#L116) · [[templateId] L159](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/app/template/%5BtemplateId%5D.tsx#L159) · [templateStorage L182](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/services/storage/templateStorage.ts#L182) | Ortak eşitleme kuyruğu ve eşlenmiş kimlik kullan. Aynı adlı iki plan, ad değişikliği ve ikinci cihaz silmesi ayrı sınanmalı. |
| **23** P1 K | **Şablonun amacı kayboluyor.** Seansa set sayısı ve ağırlık taşınıyor. Hedef tekrar, dinlenme ve RPE bilgisi uygulanmıyor. Öneri genel tekrar aralığına dönüyor. <br>[workout L86](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/app/%28tabs%29/workout.tsx#L86) · [workout L256](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/app/%28tabs%29/workout.tsx#L256) | Plan hedeflerini seans başında kopyala. Geçmiş planı silince bile hedef ve yapılan ayrı görünmeli. |
| **24** P1 Ü | **Bulma ve kişiselleştirme zayıf.** İsim LIKE araması ve kas filtresi var. Ekipman filtresi seçim ekranında yok. Özel hareket ekleme işlevine arayüzden ulaşılamıyor. <br>[ExercisePickerModal L56](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/components/workout/ExercisePickerModal.tsx#L56) · [exerciseStorage L104](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/services/storage/exerciseStorage.ts#L104) | TR/EN eş ad, ekipman, favori, son kullanılan ve özel hareket oluşturma ekle. Barfiks ve pull-up aynı kayda gitmeli. |

---

## Analiz, rekorlar ve koç

| No | Sorun ve kaynak | Düzeltme ve kabul ölçütü |
|---|---|---|
| **25** P1 D | **Tek seans iki ayrı hacim.** 5×10 ısınma, 12×10 çalışma, 8×8 düşürme setiyle mobil özet 184 kg, kas dağılımı 120 kg verdi. Sunucu yalnız çalışma setlerini topluyor. RPE de farklı. <br>[workoutStore L55](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/store/workoutStore.ts#L55) · [WorkoutService L112](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/backend/src/main/java/com/apexcoach/api/service/WorkoutService.java#L112) · [computeAnalytics L181](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/services/analytics/computeAnalytics.ts#L181) | Tek tanımlı metrik sözleşmesi oluştur. Aynı örnek veri mobil, API, rapor ve dış paylaşımda aynı sonucu vermeli. |
| **26** P1 D | **Barfiks görünmüyor, ısınma boyuyor.** Dış yükü 0 olan tamamlanmış barfiks haritada boş. Yalnız ısınma yapılan göğüs hareketi renk aldı. Tam vücut altı bölgeye tam hacim yazıyor. <br>[computeAnalytics L111](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/services/analytics/computeAnalytics.ts#L111) | Kas dağılımını doğrudan çalışma setleriyle göster. Isınma ve ikincil etkiyi ayır. Harita fizyolojik toparlanma iddiasında bulunmamalı. |
| **27** P1 K | **Rekorun anlamı değişiyor.** Sunucu en yüksek tahmini tek tekrarı veren seti azami ağırlık olarak da sunuyor. Tek tekrarda 100 kg için JS 100, Java formülü 103,33 üretir. <br>[PersonalRecordService L66](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/backend/src/main/java/com/apexcoach/api/service/PersonalRecordService.java#L66) · [rpeCalculator L15](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/utils/rpeCalculator.ts#L15) | En ağır set, tekrar rekoru ve tahmini 1TM’yi ayır. Gerçek tek tekrar aynen dönmeli. Yüksek tekrarda tahmini gizle. |
| **28** P1 K | **Rekor tarihleri gerçek değil.** Eşitlemede tarih o an, en fazla tekrar ağır setteki sayı, hacim sıfır yazılıyor. Rekor ekranı ise yeniden geçmişten hesaplıyor. <br>[_layout L116](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/app/_layout.tsx#L116) · [records L50](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/app/records.tsx#L50) | Kaynak set kimliği, tarihi ve ölçüm tipini sakla. Kaynak silinirse sıradaki geçerli rekoru bul. İki ekran tutarlı olmalı. |
| **29** P1 D | **Öneri tek seansa dayanıyor.** Önceki iki seansı değiştirmek örnek çıktıyı değiştirmedi. RPE yokken sonuç boş. 0 kg barfiks ve düşük RPE için motor 2,5 kg önerdi. Sabit güven 0,8 atanıyor. <br>[progressionLogic L44](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/utils/progressionLogic.ts#L44) · [useProgressiveOverload L35](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/hooks/useProgressiveOverload.ts#L35) | Ölçüm tipine göre farklı kurallar seç. Güven gerekçesi ve veri eksikliği göster. Desteğe, süreye ve barfikse genel kg artışı uygulama. |
| **30** P1 K | **Koçun bağlamı sınırlı.** Sunucu sohbet için son 7 günden en fazla 20 seans okuyor. Eşitlenmeyen seanslar görünmez. README başka bir kapsam anlatıyor. <br>[TrainingContextService L43](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/backend/src/main/java/com/apexcoach/api/service/TrainingContextService.java#L43) · [coach L166](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/app/%28tabs%29/coach.tsx#L166) | Öneride tarih aralığı, sayılan seanslar ve bekleyen kayıtları göster. Eksik geçmişte kesin hüküm verme. |
| **31** P1 K | **Uzun sohbet ve yeniden deneme.** Geçmişin tamamı taşınıyor. API sınırı 50 mesaj. 26 soru ve yanıtın ardından 27. istekte 52 mesaj olur. Tekrar deneme yeni kullanıcı satırı ekler. <br>[coach L149](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/app/%28tabs%29/coach.tsx#L149) · [AiChatRequest L16](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/backend/src/main/java/com/apexcoach/api/dto/request/AiChatRequest.java#L16) | Son mesaj penceresi ve özet sınırı koy. Aynı mesaj ID’sini yeniden gönder. 30 turluk konuşma ve hata testi yap. |
| **32** P2 K | **Haftalık içgörüler kaba.** Farklı seansların RPE’leri tek eğriye bağlanıyor. Son yedi gün bu hafta diye sunulabiliyor. Ağırlık özeti gün sayısı olarak ölçüm adedini yazıyor. <br>[computeInsights L36](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/services/analytics/computeInsights.ts#L36) · [weightStorage L91](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/services/storage/weightStorage.ts#L91) | Karşılaştırmayı hareket ve hedefe göre yap. Kayan pencereyi açık adlandır. Üç ölçümün yapıldığı 30 günü doğru tarif et. |

---

## Hesap, gizlilik ve süreklilik

| No | Sorun ve kaynak | Düzeltme ve kabul ölçütü |
|---|---|---|
| **33** P0 K | **Sohbet vaadi gerçek akışla uyuşmuyor.** README geçmişin buluta gitmediğini söylüyor. İstemci mesaj geçmişi, isim ve varsa kilo özetini gönderiyor. Sunucu Gemini isteğine katıyor. <br>[aiApi L20](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/services/api/aiApi.ts#L20) · [AiCoachService L28](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/backend/src/main/java/com/apexcoach/api/service/AiCoachService.java#L28) · [README L144](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/README.md#L144) | İlk gönderimden önce kapsamı göster. Kişisel alanları varsayılan kapalı tut. İsim ve ölçüm kapalıyken gövdeye girmediğini test et. |
| **34** P0 K | **Hesap değişiminde veri karışma riski.** Ortak yerel veritabanında kullanıcı sütunu yok. Çıkışta aktif seans bellekte kalıyor. Oturum olayında yalnız session güncelleniyor. Eski istek geç dönebilir. <br>[authStore L29](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/store/authStore.ts#L29) · [database L43](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/services/storage/database.ts#L43) · [workoutStore L21](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/store/workoutStore.ts#L21) | Hesap bazlı alan, istek iptali, sahiplik kontrolü ve bellek temizliği kur. A’dan B’ye geçince A’nın taslağı veya geç yanıtı görünmemeli. |
| **35** P0 K | **Tüm veriyi sil açıklaması yanıltıcı.** Profil kalıcı silme vaat ediyor. İşlem yerel tabloları temizliyor. Sunucudaki kayıtlar tekrar çekilebilir. Hesap silmede dış kimlik silme hatası yalnız loglanıyor. <br>[profile L143](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/app/%28tabs%29/profile.tsx#L143) · [UserDeletionService L35](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/backend/src/main/java/com/apexcoach/api/service/UserDeletionService.java#L35) | Yerel kopya temizliği ile hesap silmeyi ayır. Kimlik silme başarısızsa tamamlandı yazma. Tekrar deneme ve durum takibi sağla. |
| **36** P1 K | **Başlatma hatasında kilitlenme.** Veritabanı kurulumu hata verirse auth.initialize öncesi kesiliyor. isInitialized yanlış kalırsa açılış katmanı kalkmıyor. <br>[_layout L75](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/app/_layout.tsx#L75) · [_layout L141](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/app/_layout.tsx#L141) | Açılışı yükleniyor, hazır, kurtarılabilir hata durumlarına ayır. Disk hatasında kullanıcı tekrar deneyebilmeli ve veriler korunmalı. |
| **37** P1 K | **Aynı gün kaydı başka güne yazılabiliyor.** Profil gün anahtarı UTC ile kesiliyor. Örneğin İstanbul’da 1 Mayıs 00.30 girdisi 30 Nisan olur. Sunucudan çekim yereli tarihe göre koşulsuz değiştiriyor. <br>[profile L70](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/app/%28tabs%29/profile.tsx#L70) · [weightStorage L71](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/services/storage/weightStorage.ts#L71) | Yerel gün ve saat dilimi sakla. Güncelleme sürümünü karşılaştır. Gece yarısı ve iki cihaz senaryosunda son doğru ölçüm korunmalı. |
| **38** P1 K | **İzin ve hatırlatıcı zamanı.** Uygulama açılışında doğrudan izin istiyor. Son antrenmandan 48 saat sonrası herkese aynı. Çıkış bekleyen hatırlatmayı kaldırmıyor. <br>[_layout L69](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/app/_layout.tsx#L69) · [workoutReminder L13](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/services/notifications/workoutReminder.ts#L13) | Planlı gün, saat, sessiz dönem ve kapatma sun. Reddedilen izin tekrar zorlanmamalı. Çıkışta hesaba bağlı bildirim iptal edilmeli. |
| **39** P2 K | **Bağlı uygulama kaydı yarım kalabilir.** Sunucuda anahtar oluşup yerel SecureStore yazımı başarısız olursa kullanıcı genel hata görür. İptal ve yerel temizlik de aynı hata bloğunda. <br>[connected-apps L65](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/app/connected-apps.tsx#L65) · [connected-apps L118](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/app/connected-apps.tsx#L118) | Sunucu durumunu yeniden oku. Yerel saklama sorununu ayrı anlat, iptal seçeneği ver. Anahtar değerini loglama. |
| **40** P1 K | **Oturum yenilenince ekran değişebilir.** Yönlendirme etkisi oturum nesnesi değiştiğinde sekme köküne dönüyor. Tanıtım kararı ise ilk render’daki kullanıcı adını kullanıyor. <br>[_layout L79](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/app/_layout.tsx#L79) · [_layout L93](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/app/_layout.tsx#L93) | Yalnız giriş durumu gerçekten değiştiğinde yönlendir. Kalıcı profil yüklenmesini bekle. Token yenileme set düzenini kesmemeli. |

---

## Arayüz, erişilebilirlik ve bakım

| No | Sorun ve kaynak | Düzeltme ve kabul ölçütü |
|---|---|---|
| **41** P1 D | **Tip kontrolü kırmızı.** Varsayılan tip kontrolü 509 hata mesajı verdi. Kurulu NativeWind’in tiplerini ayrıca yüklemekle tamamı kalktı. <br>[nativewind-env.d L1](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/nativewind-env.d.ts#L1) · [tsconfig L11](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/tsconfig.json#L11) | Tip referansını kurulu sürüm ile hizala. Temiz kurulum sonrası CI’da ek parametresiz tsc geçmeli. |
| **42** P1 D | **Web başlatma engeli.** Tanımlı web komutu PostCSS eklentisini bulamadı. Deney kopyasında ESM ve SQLite Worker uyumluluğu da sorun çıkardı. <br>[postcss.config L3](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/postcss.config.mjs#L3) · [package L8](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/package.json#L8) · [metro.config L4](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/metro.config.js#L4) | Web desteklenecekse tek Tailwind zinciri ve web depolama testi ekle. Desteklenmiyorsa README’de platform sınırını açık yaz. |
| **43** P1 D | **Geçmişi görüntülemek pahalı.** 100 seans ve 500 hareket için tek okumada 601 sorgu. Yeni kart açılışında öneri için de geçmişin tamamı okunuyor. Ekran sayfalaması okuma miktarını azaltmıyor. <br>[workoutStorage L93](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/services/storage/workoutStorage.ts#L93) · [useProgressiveOverload L27](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/hooks/useProgressiveOverload.ts#L27) | Özet sorgusu, hareket bazlı son kayıt sorgusu ve sayfalama ekle. Aynı deneyde sayfa başına en fazla dört SQL okumasını hedefle. |
| **44** P1 K | **Tamamlanmamış set başarı sayılıyor.** Ana ekran ve detay tüm set satırlarını sayıyor. Boş gün de haftalık seri hesabına girebilir. <br>[index L284](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/app/%28tabs%29/index.tsx#L284) · [[sessionId] L18](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/app/workout/%5BsessionId%5D.tsx#L18) · [streakStorage L54](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/services/storage/streakStorage.ts#L54) | Tamamlanmış çalışma ve planlananı ayır. Üç hedeften biri bittiyse 1/3 göster. Boş kayıt seri kazandırmamalı. |
| **45** P1 Ü | **İlk ekran ve seans hiyerarşisi.** Geçmişsiz durumda seri, boş özet ve boş liste yer kaplıyor. Aktif ekranda süre ve kg, asıl set alanının önünde. Merkezdeki koç ikonu etiketsiz. <br>[index L257](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/app/%28tabs%29/index.tsx#L257) · [workout L482](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/app/%28tabs%29/workout.tsx#L482) · [_layout L183](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/app/%28tabs%29/_layout.tsx#L183) | Boş durumda tek başlangıç seçimi ve örnek plan göster. Aktif sette önceki değeri ve doğrulamayı başparmak erişimine taşı. |
| **46** P1 K | **Küçük dokunma hedefleri.** Set onay simgesi dar bir sütunda. Bağımsız etiket ve seçili durumu belirtilmemiş. Renk ve ikon bilgisi tek başına yeterli olmayabilir. <br>[ExerciseCard L339](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/components/workout/ExerciseCard.tsx#L339) · [RPESelector L71](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/components/workout/RPESelector.tsx#L71) | iOS 44 pt, Android 48 dp hedefle. VoiceOver ve TalkBack ile set numarası, birim, durum okut. Büyük metinle üst üste binmeyi test et. |
| **47** P2 K | **Aramada önceki durum kalabilir.** Seçim dışı kapatmada filtre durumu korunabiliyor. Açılış filtresiz veri çekiyor. Gecikmeli aramada eski istek yeni sonucu örtebilir. <br>[ExercisePickerModal L76](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/src/components/workout/ExercisePickerModal.tsx#L76) | Açılışta filtre ve listeyi birlikte geri yükle veya sıfırla. Yalnız en güncel sorguya cevap ver. Sonuçsuz ve ağ hatası ayrı olsun. |
| **48** P2 K | **Kırık içerik çıkmazı.** GIF adresi varsa görsel hatasına alternatif yok. Yönerge ilk okumada boşsa aynı sayfada yeniden çekilmiyor. Etiket ve açıklamalar çoğunlukla İngilizce. <br>[exercise-detail L48](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/app/exercise-detail.tsx#L48) · [exercises L125](https://github.com/alpgi1/apex-coach/blob/4b84181cd45246260f83bb09deaae21baf5fbfa5/app/exercises.tsx#L125) | Yerel yönlendirme, görsel yükleme hatası ve tekrar deneme ekle. TR/EN metinleri bileşenlerden çıkar. Çevrimdışı yönerge açılmalı. |

---

## Rakiplerden alınacak kararlar

**Apex için en iyi üç referans** set kaydı için Hevy, ekipmana göre program ve ilerleme için MacroFactor Workouts, kardiyo ile kuvvetin aynı haftada planlanması için Runna. Bu seçim Apex’in eksiklerine göre yapıldı. Genel pazar sıralaması veya kişisel kullanım puanı değildir.

| Ürün ve birincil kaynak | Belgelenen davranış | Apex’te alınacak karar |
|---|---|---|
| [Hevy](https://www.hevyapp.com/features/custom-exercises/) · [önceki değer](https://www.hevyapp.com/features/track-exercises/) | Sekiz ölçüm tipi, aynı program veya son hareket üzerinden geçmiş değerini dokunarak kopyalama | Tür bazlı form ve tek dokunuşla geçmişi al. Hedef ile yapılanı ayrı tut. |
| [Strong](https://help.strongapp.io/article/101-how-are-dumbbell-exercises-counted) · [taşıma](https://help.strongapp.io/article/209-how-do-i-merge-data-between-two-exercises) | 2021 tarihli belgede dambılı iki sayma tercihi ve platform farkı var. Aynı kategoride geçmiş aktarımı belgelenmiş. | Genel çarpan tek dambılda yanlış sonuç verir. Kayıt başına ekipman adedi ve geri alınabilir dönüşüm kullan. |
| [MacroFactor Workouts](https://macrofactor.com/workouts/) | Salon profilleri, mevcut ağırlıklar, kural tabanlı ilerleme, RIR, özel dinlenme ve çok açılı anlatım | Öneriden önce salonda kullanılabilir yükleri filtrele. Hesabı çevrimdışı üret. |
| [Alpha Progression](https://alphaprogression.com/en) | Kendi programında da çalışma seti bazında yük ve tekrar önerisi, mevcut ağırlıklara uyum | Kullanıcının planına saygı göster. Genel egzersiz tekrar aralığına dönme. |
| [Fitbod](https://help.fitbod.me/hc/en-us/articles/360006427673-Cardio-Recommendations) · [çeşitlilik](https://help.fitbod.me/hc/en-us/articles/29976242163223-Exercise-Variability) | Kardiyoyu başa veya sona yerleştiriyor. Hedef ve zamana göre süre öneriyor. Hareket değişim sıklığı seçilebiliyor. | Zaman bütçesi ve “bunu koru” seçeneğini aynı kararda kullan. |
| [Liftosaur](https://www.liftosaur.com/) | Doğrusal, çift ilerleme ve toplam tekrar kuralları. İleri düzeyde özelleştirme | Yaygın kuralları sade seçimlere çevir. Kural değişikliğini geçmişe sessizce uygulama. |

> Yalnızca “AI koç”, “salon profili” veya “el başına ağırlık” benzersizlik sağlamıyor. Bu yeteneklerin benzerleri belgelenmiş durumda.

---

## İkinci karşılaştırma ve ürün akışları

| Ürün | Kamuya açık davranış | Uyarlama |
|---|---|---|
| [Runna](https://www.runna.com/) | Koşu sırasında canlı tempo desteği ve koşuyla birlikte kuvvet, kondisyon, mobilite planları | Kardiyoya ayrı bir antrenman bloğu ayır. Koşu geçmişi ile kuvvet rekorlarını ayır. |
| [Boostcamp](https://www.boostcamp.app/) | Program takip etme, plan oluşturma, önceki yük, dinlenme ve plaka hesabı | Hazır planı yalnız şablonlara kopyalamak yerine haftası ve sonraki günü olan bir takvime dönüştür. |
| [JEFIT](https://www.jefit.com/) | Kas ve ekipman filtresi, video ve animasyon, süperset, not ve set etiketleri | Filtreleri hem kütüphanede hem antrenman içinde aynı bileşende sun. |
| [StrengthLog](https://www.strengthlog.com/) | Yaygın mesafelerde kardiyo istatistikleri, kas çalışması ve program ilerlemesi | Kardiyoda eş mesafe ve tür, kuvvette aynı varyant ve yük biçimi üzerinden kıyasla. |

### Belgelenen davranıştan tasarıma

**01 · Hızlı kayıt.** [Hevy’nin tarif ettiği akışta](https://www.hevyapp.com/features/track-exercises/) kullanıcı önceki değeri seçer ve güncel sete taşır. Apex önce aynı hareket, ekipman ve ölçüm tipini aramalı. Bir önceki değer soluk örnek olarak görünmeli. “Kopyala” satırı doldurmalı, “Tamamla” kaydetmeli. [Düşürme seti](https://www.hevyapp.com/features/workout-set-types/) sırasında sayaç tercihi ayrıca tanımlanmalı.

**02 · Ekipman ve ilerleme.** MacroFactor ile Alpha Progression, yük seçimini mevcut ekipmanla ilişkilendiriyor. Apex’te giriş verileri plan, son karşılaştırılabilir setler ve salon envanteri olur. Çıktı, uygulanabilir seçenekler, gerekçe ve “koru” eylemidir. Bu, Apex için önerilen uygulamadır. Rakiplerin iç formülleri bilinmiyor.

**03 · Hibrit gün.** Fitbod’un zaman ve sıra tercihini Runna’nın canlı tempo görünümüyle birlikte düşün. Önce bütçe, sonra blokların sırası, sonra her blok için uygun sayaç. Özet toplam aktif süreyi bir kez sayar. Isınma ile kayıt cihazı çakışırsa kullanıcıya birleştirme önizlemesi gösterir.

**04 · Yorgunluk yorumu.** [Fitbod toparlanmayı tahmin ettiğini](https://help.fitbod.me/hc/en-us/articles/360006269014-Muscle-Recovery) açıklıyor. Apex’in sabit tonaj eşiklerinden tıbbi değerlendirme çıkarması uygun olmaz. “Son yedi gündeki doğrudan setler” gibi doğrulanabilir bilgi sunulmalı.

---

## Üç tasarım yönü

![Üç arayüz prototipi](evidence/prototypes.png)

**A · Arena.** Antrenman ve hareket sırası ilk ekranda. Fotoğraf, sıkışık başlık yazısı ve turuncu aksiyonlar bir spor dergisi hissi veriyor. Set ekranında büyük sayaçlar, geçmişte sütun grafik var.

**B · Forma.** Gün seçimi ve antrenman kartı önde. Üç boyutlu dambıl, açık zemin ve mavi vurgu. Set tablosunda yapılan, düzenlenen ve bekleyen setler yan yana kıyaslanabiliyor. Süre eğrisi altı haftayı gösteriyor.

**C · Ritim.** Haftalık süre, seans ve set hedefi arasında geçiş var. Aynı gösterge antrenmanda set sırasını, koşuda kalan zamanı, gelişim ekranında hedefe ulaşma oranını gösteriyor.

> [Etkileşimli prototipler](tasarimlar.html) · [Dört ekranın karşılaştırması](Tasarimlar.pdf). Üst menüden aynı ekranı üçünde de aç. 12,5 kg/el girip toplama geç, bir set kaydet ve geri al. Sonra koşu sayacını ve haftalık görünümü dene.

---

## Ekran planı ve etkileşimler

**Gezinme** Bugün, Planlar, Geçmiş, Profil. Aktif seans her sekmede tek satırla geri çağrılır. Koç, son veriyi görebildiği ekranda “Neden?” ve “Koça sor” ile açılır. Sohbet geçmişine de profilden ulaşılır. Erişilebilir gezinme için her sekme metinle adlandırılır.

| Akış | Yeni davranış | Hata ve boş durum |
|---|---|---|
| İlk giriş | Dil, birim, hedef, ekipman ve süre sorularını atlanabilir yap. Örnek bir kayıt göster. | İzinleri ihtiyaç anında sor. Kimlik veya bağlantı sorunu varsa taslağa dön. |
| Bugün | Önce aktif seans, sonra sıradaki gün ve süre. Boşta tek başlangıç eylemi. | Geçmiş yokken sıfırlarla dolu kartlar yerine şablon veya serbest seans seçimi. |
| Kütüphane | Son kullanılanlar, favori, TR/EN ad, ekipman, ölçüm, kas, alternatif. Birden fazla seçim. | Sonuç yoksa yazımı öner, filtreyi temizle veya özel hareket oluştur. |
| Hareket detayı | Düzenek, yükün nasıl yazılacağı, kısa açıklama, doğrulanmış medya, geçmiş setler. | Bağlantı yokken yerel açıklama. Yanlış eşleşmeyi bildir ve içeriği gizle. |
| Seans | Hareketle birlikte ilk boş satırı aç. Son değer, plan ve yapılan ayrı. Geri al, sırala, değiştir, durdur ve taslak kaydet. | Klavye açıkken onay görünür. Tamamlanmayan satırlar bitişte listelenir. |
| Bitiş | Çalışma seti, süre, kardiyo ve yeni rekorlar. Yerel kayıt ve bulut durumları ayrı. | Başarısız kayıtta seansı açık tut. Çift dokunuş ikinci seans üretmesin. |
| Geçmiş | Takvim, hareket eğrisi, filtre, not, düzenleme, kopyalama ve dışa aktarım. | Silmeden önce etkiyi göster. Kısa geri alma ve yeniden hesaplama. |
| Profil ve koç | Salonlar, veri paylaşımı, bildirimler ve bağlantılar. Koçun kullandığı kayıtlara git. | Bekleyen eşitleme, kısıtlı veri, iptal ve hesap silme durumları açık. |

### Tasarım sisteminin ölçülebilir sınırları

Metin kontrastı normal boyutta en az 4,5:1. Renkle birlikte metin ve şekil. 320–430 px telefon, tablet, büyük yazı ve ekran okuyucu testleri. Hareket azaltma seçeneğiyle sürekli parlayan düğme durmalı. Yerel onayda titreşim isteğe bağlı olmalı.

---

## Yeni hareket ve yük sözleşmesi

**Ekipman, kaç parçanın taşındığı, hareketin tek veya çift taraflı oluşu ve tekrarın nasıl sayıldığı ayrı alanlar olmalı.** Bir dambılı iki elle tutmak ile iki dambılı birlikte kaldırmak aynı şey değil. Giriş biçimini hareket ve kullanıcıya göre hatırla. Her sette değişikliğe izin ver.

| Hareket ve kayıt örneği | Saklanacak değer | Karşılaştırılabilir sonuç |
|---|---|---|
| Barbell Bench Press | Bar dahil 60 kg × 8 | 480 kg dış yük hacmi |
| Dumbbell Bench Press | 12 kg/el, iki dambıl, 10 eşzamanlı tekrar | 24 kg toplam × 10 = 240 kg |
| Goblet Squat | İki elle tutulan tek 12 kg × 10 | 120 kg. İki elle tutmak çarpan oluşturmaz. |
| One Arm Row | Bir 12 kg, sol 8, sağ 10 | 12 × (8 + 10) = 216 kg. Fark ayrıca gösterilir. |
| Dönüşümlü curl | 8 kg/el, toplam 12 tek kol tekrarı | 96 kg. Toplam tekrar ikinci kez ikiyle çarpılmaz. |
| Lunge | İki 10 kg, 8 sol ve 8 sağ adım | 20 × 16 = 320 kg. İki yük her adımda taşınır. |
| Şınav / barfiks | 12 tekrar, dış yük yok | 12 tekrar ve bir çalışma seti. Kg zorunlu değil. |
| Ek yükle barfiks | +5 kg × 6 | 30 kg ek yük hacmi ve 6 tekrar. Vücut ağırlığı ayrıca izlenir. |
| Destekli barfiks | 20 kg destek × 8 | Destek pozitif ayrı alanda. Aynı koşullarda daha az destek ayrı ilerleme sinyali. |
| Kablo / makine / Smith | İstasyon, gösterge, plaka, bar ayarı | Aynı düzenek içinde kıyasla. Bilinmeyen makara oranı için tahmin yapma. |
| Plank / taşıma | 45 sn veya 2 × 12 kg ve 30 m | Süre ya da mesafe rekoru. Kg·m ayrı metrik. |
| Koşu / bisiklet / kürek | 2 km ve aktif 12 dk | 6:00 dk/km. Bisiklette km/sa, kürekte 500 m süresi seçilebilir. |

**[15 kabul örneğini indir](olcum-ornekleri.json)** veya HTML raporunun bu bölümünde değerleri değiştir. Bunlar önerilen kurallar için sentetik test verileridir.

> Hacim dış yükün tekrarlarla çarpımını ifade eden bir kayıt metriğidir. Kas gelişimi, enerji harcaması veya fiziksel iş ölçümü olarak sunulmamalı.

---
## Hesaplama, kardiyo ve öneri motoru

### Ortak hesaplama kuralları

Kayıt türü, ölçüm ve set amacı ayrı tutulmalı. Tamamlanan çalışma ve düşürme setlerinin dış yük hacmi toplanır, ısınma ayrı gösterilir. “Tükeniş” bir setin bitiş biçimi, “düşürme” bir grup ilişkisi olmalı. Eski FAILURE setleri kaybolmadan çevrilsin. RPE algılanan zorluk, RIR ise tahmini kalan tekrar sayısıdır. İkisi de isteğe bağlıdır. Eksik RPE ortalamaya sıfır olarak eklenmez.

**Ortak kabul örneği** Ağırlıkları toplam olarak girilen 5×10 ısınma, 12×10 çalışma ve 8×8 düşürme seti için çalışma hacmi 184, ısınma hacmi 50 ve çalışma RPE ortalaması 8,5 olmalı. Aynı veri seti hem mobil hem Java testlerinin girdisi olmalı. Kas haritası kilogram yerine tamamlanan doğrudan çalışma setlerini saymalı. Düşürme grubunun kaç parça olduğu ayrıca görünmeli.

### İlk kardiyo sürümü

1. Yürüyüş, koşu, bisiklet, kürek ve eliptik ile başla. Açık/kapalı ortamı ve makineyi seçtir. Süre tek başına geçerli. Mesafe, eğim, direnç, ortalama nabız ve algılanan efor isteğe bağlı.
2. Isınma, aktif bölüm, toparlanma ve soğuma için tekrarlanabilir bloklar ekle. Zamanlayıcı geçişleri cihaz saatindeki birikimli kaymayla değil, saklanan başlangıç ve duraklamalardan hesapla.
3. Örneğin 2 km, geçen 14 dk ve duraklama 2 dk ise aktif süre 12 dk ve tempo 6:00 dk/km. Mesafe sıfırsa tempo boş. Tur tempolarının basit ortalaması yerine toplam aktif süreyi toplam mesafeye böl.
4. İkinci aşamada HealthKit ve Health Connect. Kaynak ID’si, izin durumu, başlangıç ve bitişle mükerrer kayıt önizlemesi göster. GPS veya nabız izni ilk sürümün koşulu olmamalı.

### Kural sırası

Önce veri geçerliliği, aynı varyant ve ekipman, sonra program hedefi, ardından son karşılaştırılabilir seanslar. İlk kayıtta önceki değer uydurma. Eksik RPE’de geçmişi ve tekrar hedefini göster, otomatik yük artışı yapma. Hedef üstü zorlanma veya tutarsız veride ilerlemeyi beklet. Ağrı bildiriminde otomatik artışı kapat ve uygun destek yönlendirmesi sun.

> Örnek açıklama “Son iki kayıtta hedef aralığındaydın. Bu salonda bir sonraki dambıl mevcut değil. Aynı yükü koruyabilirsin.” Kullanıcı kaynak setleri görür, öneriyi reddedebilir. Model veri seçmez ve kendiliğinden plan yazmaz.

---

## Fark yaratabilecek dört deney

Bunlar doğrulanacak ürün hipotezleridir. İncelenen kaynaklar bütün pazarın eksiksiz dökümü değil. Her özelliğin ayrı ayrı benzersiz olduğu iddia edilemez. Avantaj, hatadan geri dönüş ile açıklanabilirliği aynı kayıt akışında birleştirmek olabilir.

### 1 · Geçmişi düzeltme önizlemesi

Kullanıcı geçmişte dambıl değerini bazen toplam, bazen el başına yazmış olabilir. Hareket ve tarih aralığı seçer. Uygulama “14 set etkilenecek” diyerek önce ve sonra hacmini, değişecek rekorları gösterir. Kaynak değer saklanır. Kullanıcının onayı olmadan geriye dönük çarpan uygulanmaz. Tek adımda geri alınır.

**Deney** Karışık bir geçmiş üzerinde beş kişiyle görev testi. Başarı, örnekte doğru setleri seçip ilgisiz kayıtları değiştirmemek ve dönüşümü geri alabilmek.

### 2 · Öneride “Ne değişseydi?”

“Bu seti neden korudun?” kartında önceki iki kayıt, RPE bilgisi, salon yük aralığı ve kural sürümü görünür. Kullanıcı ekipman veya süreyi değiştirip sonuçları deneme alanında karşılaştırır. Kayıtlı geçmiş ve plan kendiliğinden değişmez.

**Deney** Kullanıcı bir cümleyle önerinin nedenini açıklayabiliyor mu? Ölçüt, gerekçeyi doğru anlatma ve mevcut olmayan ekipmanı önerme oranı.

### 3 · Süre daralınca korunan hedefler

45 dakikalık planın 25 dakikası kaldığında kullanıcı bir hareketi veya kardiyo bloğunu kilitler. Uygulama çıkarılacak bölümleri ve haftalık etkisini önizletir. Dinlenmeyi veya ısınmayı sessizce kesmez. Plan sığmıyorsa açıkça söyler. Kullanıcı tek dokunuşla eski plana döner.

**Deney** Plan süresini değiştirenlerin kaçında korunan blok bozuldu? Hedef sıfır. Tamamlanan ve ertelenen blokları ayrı ölç.

### 4 · Ekipman değişiminin izi

Salon doluysa eşdeğer hareket seçilir. Makine adı, tutuş, yük biçimi ve alternatif seçme nedeni oturuma eklenir. İki hareketin rekorları ayrı kalır. Eski ekipmana dönüldüğünde o ekipmandaki son karşılaştırılabilir setler geri gelir.

**Deney** Makine değişiminden sonra yanlış kişisel rekor sayısı ve alternatif seçme süresi. İlk pilotta tek bir salon ve en sık kullanılan hareketlerle sınanabilir.

---

## Teknik geçiş planı

**Neden kademeli geçiş?** Veri saklama, mobil gezinme ve API iskeletini birlikte değiştirmek, mevcut kullanıcının geçmişini doğrulamayı zorlaştırır. Önerim, yeni çekirdeği eskisiyle aynı örnek veriler üzerinde karşılaştırıp özellik bayraklarıyla devreye almak.

| Bileşen | Karar | Teslim ölçütü |
|---|---|---|
| Mobil kabuk | Expo ve Router kalsın. Giriş kapısı ile hesap alanlarını ayır. | Giriş yenileme aktif seansı kapatmıyor. |
| Hareket kataloğu | Sürüm kontrollü tek paket, kalıcı ID, eski ID listesi, TR/EN adlar, medya kaynağı, lisans ve inceleme durumu. | Başlangıç ve güncelleme aynı kimlikleri veriyor. |
| Set ve blok | Tür ayrımlı nesneler. Kuvvet, süre, mesafe, taşıma ve kardiyo. Planlanmış değerler yapılanlardan ayrı. | Süre setinde sahte tekrar ve kg gerekmiyor. |
| Veri yazımı | Yerel kayıt, taslak, değişiklik kuyruğu ve silme kaydı tek SQLite işlemi. İstemci ID’si değişmez. | Hata, tekrar gönderim ve gecikmiş yanıt kayıt çoğaltmıyor. |
| Sunucu | Mevcut Spring ve Flyway kalsın. Yeni alanlar ve sürümlenmiş yanıtlar ekle. Kullanıcı + istemci ID’si tekil olsun. | İkinci aynı yazım mevcut sonucu döndürüyor. Eski istemci okunabilir durumda. |
| Ölçümler | TypeScript ve Java ortak örnek dosyaları. Kural sürümü, kaynak set, birim ve tarih kayıtlı. | API, telefon ve dışa aktarılan özet aynı örneklerde tutarlı. |
| Koç | Yerel kural motoru kararı verir. Dil modeli isteğe bağlı açıklar. | Çevrimdışı gerekçe çalışır. Paylaşım kapsamı kullanıcı denetiminde. |

### Taşıma sırası ve geri dönüş

1. **Envanter.** Hesap başına seans, set, plan, not ve ilişki sayılarını çıkar. Yerel yedek ve kurtarma denemesi yap. Kimliği belirsiz kayıtları karantinaya al.
2. **Eklemeli şema.** Eski tabloları koru. ID dönüşüm tablosu ve yeni alanlar ekle. Geçmişin belirsiz ağırlığını legacy_unknown olarak işaretle. Ham değeri ve eski özeti sakla.
3. **Karşılaştırma.** Geçişi kopyada kur. Eşleşmeyen kayıt, yetim referans ve beklenmeyen toplam farkında dur. Aynı geçişi iki kez çalıştır.
4. **Kademeli yayın.** Önce iç test, sonra küçük beta. Hata olursa yeni yazıcıyı durdur, yeni tipleri kaybetmeden uyumlu okuyucuya dön. Eski kod ancak geri yükleme ve veri uzlaşması doğrulanınca kaldırılır.

---

## Uygulanabilir iş sırası

Aşamalar sırayla yürütülürse toplam yaklaşık 8–12 hafta öngörüyorum. Bir mobil geliştirici, bir sunucu geliştiricisi, yarı zamanlı tasarım ve test desteği, içerik için ayrıca hareket incelemesi varsaydım. Mağaza onayı ve yeni medya üretimi dahil değil. Her satır bir önceki kalite koşuluna bağlı.

| Aşama | Tahmin | Yapılacak iş ve çıkış koşulu |
|---|---|---|
| 0 · Hızlı koruma | 3–5 iş günü | Yanlış içerikleri gizle. Boş kayıt, virgül, tekrar kaybı ve POST yanıtını düzelt. Tip denetimi ve ortak test verisini CI’a ekle. |
| 1 · Güvenli kayıt | 2–3 hafta | Taslak, hesap ayrımı, yerel işlem, tekrar gönderim, silme ve geri alma. Çift cihaz ve uçak modunda veri kaybolmamalı. |
| 2 · Hareket çekirdeği | 2–3 hafta | Katalog, kimlik taşıma, profil bazlı form, doğrulama, şablon hedefleri ve ortak formüller. Eski geçmiş çarpılmadan açılmalı. |
| 3 · Yeni deneyim | 2–3 hafta | Seçilen tasarımda plan, set girişi, kardiyo, erişilebilirlik ve geçmiş düzenleme. Üç temel görevi kullanıcı yardımsız tamamlamalı. |
| 4 · Koç ve beta | 1–2 hafta | Karar açıklaması, veri izni, örnek senaryolar, performans, iki platformda sürüm denemesi. P0 açıkken geniş yayın yok. |

### İlk geliştirme paketleri

- **PR 1 · Hata kanıtları ve derleme.** Mobil tipleri düzelt, 09, 13, 15, 20 ve 25 için gerileme testi ekle. Sunucuda temiz PostgreSQL üzerinde geçişleri otomatik çalıştır.
- **PR 2 · Veri güvenliği.** 01–08 ve 33–36 için envanter, çıkış kuyruğu, taslak ve kullanıcı kapsamı. Başarısız istekleri görünür yap.
- **PR 3 · Katalog.** 17–19 için ID haritası, şüpheli içerik engeli, uygulama içi geri bildirim ve insan incelemesi. Tüm 185 satırı tek tek kapat.
- **PR 4 · Uçtan uca örnek.** Barbell Bench Press, Dumbbell Bench Press, Goblet Squat, One Arm Row, Pull Up, Assisted Pull Up, Plank ve koşuyu plan → kayıt → geçmiş → analiz zincirinde bitir. Sonra profilleri genişlet.

> İlk sürümde sosyal akış, yeni ücretli abonelik sistemi, sürekli GPS ve otomatik video değerlendirmesi kapsam dışı tutulabilir. Önce doğru kaydın ve doğru geri bildirimin işe yaradığını ölç.

---

## Yayın öncesi test matrisi

| Senaryo | Beklenen sonuç |
|---|---|
| Temiz kurulum, çevrimdışı ilk katalog | Yerel temel hareketler, ölçüm tipi ve kısa metin görünür. Katalog güncellemesi zorunlu değildir. |
| 12 barfiks, kilo boş, RPE boş | 12 tekrar kaydedilir, harita çalışma setini sayar, kg artışı önerilmez. |
| İki dambıl, tek dambıl, dönüşümlü ve farklı taraf sayıları | Ölçüm bölümündeki örneklerle sonuçlar birebir eşleşir. Birim değişimi geçmişi değiştirmez. |
| 12,5 / 12.5 / geçersiz karakter / boş set | Ondalıklar eşit. Hatalı değer açıkça reddedilir. Onay ve sayaç yalnız bir kez oluşur. |
| Üç hedef, biri tamamlandı, biri silindi | Bitişte taslak görünür. İptal edilirse önceki ekran ve doğru sıralama korunur. |
| Kayıt sırasında disk hatası ve uygulamayı kapatma | Yarım üst kayıt oluşmaz. Yeniden açınca son onaylı set geri gelir. |
| Çevrimdışı bitir, tekrar bağlan, aynı isteği iki kez al | Yerel ve uzak tek seans. Eşitleme durumu kullanıcıya görünür. |
| Gönderim gecikirken sil, ikinci cihazı yenile | Kayıt dirilmez. İki cihazda aynı sonuç. Hata halinde geri alma açıklaması görünür. |
| Planı ikinci cihazda düzenle, aynı adla yeni plan oluştur | İki kimlik ayrı, hedef kg, tekrar, dinlenme ve son sürüm korunur. |
| 501 ve 1.000 seans, iki hesap, saat dilimi değişimi | Tüm sayfalar eksiksiz, hesaplar ayrı. Yerel gün doğru. Profil açılışı tüm setleri okumaz. |
| İnterval, arka plan, duraklama ve sensör izni reddi | Tek tur geçişi. Aktif süre doğru. İzin olmadan manuel kayıt tamamlanır. |
| Sohbet kapalı, eksik geçmiş, 30 tur, ağ hatası | Paylaşım kapalıyken dış çağrı yok. Yeniden deneme mesaj çoğaltmaz. |
| iOS ve Android, küçük ekran ve büyük yazı | Klavye açıkken kayıt ve geri alma erişilir. Ekran okuyucu birim ve tamamlanmayı söyler. |

**Önerilen beta ölçümleri** Kayıp veya çoğalan seans sayısı 0, doğrulanmış örneklerde metrik farkı 0, cihazdaki yerel set onaylarının %95’i 200 ms altında, geçmiş ekranında ilk sayfa en fazla dört sorgu. Bunlar hedeflerdir. Gerçek cihaz performansı ve kullanıcı başarı oranı henüz ölçülmedi.



---

## Kanıtlar ve tekrar çalıştırma

### Dosya rehberi

- **README.md** düzenlenebilir ana rapordur. **rapor.html** arama, öncelik filtresi ve 15 hesaplama örneği içerir. PDF’de kaynak dosya bağlantıları incelenen GitHub sürümüne gider.
- **bulgular.csv** öncelik, kanıt türü, karar, kabul ölçütü ve dosya satırıyla 48 kayıt içerir. **hareketler.csv** sunucu ID’si başına bir satırdır. Yük biçimi, tekrar, süre ve varyant sütunları ürün taslağıdır. Yönerge sütununda otomatik seçilen kaynak adı yer alır.
- **tasarimlar.html** örnek verilerle çalışan üç bağımsız prototip. Set, ondalık giriş, yük türü, geri alma, kardiyo, özet ve gelişim Chromium’da denendi. 320–1440 px arasında 12 ekran genişliği kontrol edildi. Veriler yenilemede sıfırlanır. [Tasarım galerisi](Tasarimlar.pdf) ana ekran, set girişi, kardiyo ve gelişimi yan yana gösterir.
- **evidence/** klasöründe test görüntüleri, örnek istekler, iki sunucu cevabı ve deney çıktıları bulunur. web-12 ilk yerleşimi, web-fit ve web-checked yalnız giriş genişliği uyarlandıktan sonraki durumu gösterir. Bu yerleşim bulgusunu iOS veya Android hatası olarak genellemedim.

Prototipteki [Pexels](https://www.pexels.com/license/) fotoğraflarının kaynakları ve yazı tipi lisansları HTML dosyasında. Dambıl görseli Blender’da modellendi.

### Testi tekrarlama

**Mobil mantık.** İncelenen commit ve kilit dosyasıyla npm ci çalıştır. Node 24 altında node docs/audit/probe.cjs komutunu kullan. Bellekteki veritabanı gerçek SQLite sorgularını çalıştırır. Silme senaryosu başarısız ID eşlemesinden sonraki durumu örnekler. Katalog çıkarma senaryosu bilinçli olarak eksik liste döndürür.

**Sunucu.** Ayrı bir test kopyasında [WorkoutContractProbeTest.java](WorkoutContractProbeTest.java) dosyasını backend/src/test/java/com/apexcoach/api altına koy. Test için boş PostgreSQL 17 üzerinde dev profili, SPRING_DATASOURCE_URL, SPRING_DATASOURCE_USERNAME ve SPRING_DATASOURCE_PASSWORD ayarla. GEMINI_API_KEY ve SUPABASE_SERVICE_ROLE_KEY için sahte test değerleri kullan. backend dizininde bash mvnw test çalıştır. MockMvc ile gerçek denetleyici, hizmet, depo, doğrulama ve yerel veritabanı kullanılır. Kimlik filtreleri bu testte kapsam dışıdır. Her deney geri alınır. İki test bugünkü hatalı davranışa göre yazıldı, düzeltmede beklentileri yeni sözleşmeye çevir.

**İçerik.** [free-exercise-db](https://github.com/yuhonas/free-exercise-db) ana dalındaki [kaynak liste](https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json) değişebilir. Eşleme sırası tam ad, önek ve sözcük benzerliğidir. [Kaynak özeti](evidence/run.txt) veri dosyasının sürüm parmak izini içerir. Bağlantı varlığı, kullanım lisansı ve hareket doğruluğu ayrı onaylar gerektirir.

> Üretim veritabanı, gerçek kişisel bilgiler, canlı koç yanıtları, kapalı rakip uygulamaları ve fiziksel cihaz performansı bu raporun kapsamına girmez. Örnek kullanıcılar ve tüm kayıtlar sentetiktir.

---

## Ekran kanıtları · iki akış

**Kütüphane → Cable Fly → Instructions.** İlk iki görsel aynı hareketin sekmeleridir. Özet göğsü gösteriyor. Talimatta kolların geriye ve dışarıya açılması tarif ediliyor. Kaynak veride metin Cable Rear Delt Fly kaydına ait. Üçüncü görsel, plan oluşturucuda Plank seçilince açılan alanları gösteriyor.

<img src="evidence/route-detail.png" alt="Cable Fly kas grubu" width="30%"> <img src="evidence/route-instructions.png" alt="Yanlış hareketin yönergesi" width="30%"> <img src="evidence/route-template.png" alt="Plank için tekrar ve kilo isteyen şablon" width="30%">

| Gözlem | Yeni sürüm için kontrol |
|---|---|
| Cable Fly için yanlış kaynağa bağlanan yönerge, uygulamanın kendi içeriği gibi gösteriliyor. | Kurulumdan ve güncellemeden sonra doğrulanmış hareket kimliğini kontrol et. Bağ yoksa yanlış içeriği göstermeden bildirim seçeneği sun. |
| Plank seçip Test 3 adlı planı kaydettim. SQLite satırında 3 set, alt ve üst tekrar 1. Süre alanı yok. | Hedef süresi ve gerçekleşen süre saniye olarak ayrı tutulmalı. Yeni planı başka cihazda ve geçmişte açıp aynı süreyi doğrula. |

### Nasıl okumalısın?

İzole Expo Web kopyasında bölüm geçişleri için Router üzerinden ekranı açtım. Arama, hareket seçimi, sekme değiştirme ve plan kaydı ekrandan yapıldı. Görsellerdeki İngilizce metin uygulamaya ait. Bu denemeler cihazın geri tuşunu, sekme geçiş hızını ya da dış medya sunucusunun erişilebilirliğini doğrulamıyor.

> Arşivdeki diğer ekranlar giriş, ana sayfa, boş analiz, koç, rekor, profil, program listesi, hazır plan ve hareket kütüphanesini içerir. Bir ekranın açılması bütün işlevlerinin test edildiği anlamına gelmez.

---

## Koç için karar testleri

**Üç ayrı karar var.** Hangi geçmiş setlerin kıyaslanabileceğini uygulama belirler. Kural motoru göstereceği seçeneği ve gerekçeyi üretir. Kullanıcı isterse dil modeli bu gerekçeyi açıklar. Yönetilen bir programda antrenörün kilitlediği alanlar değişmez.

| Sınanacak durum | Beklenen davranış |
|---|---|
| Yeni hareket veya veri yok | Plan hedefini göster, önceki performans alanını boş bırak. Tarihsiz kişisel rekor ve sayısal güven puanı üretme. |
| 12 tekrar barfiks, dış yük boş | Tekrar ve set geçmişine ekle. Serbest ağırlık artışı kuralı çalışmasın. Sıfır kg, eksik performans demek değildir. |
| Kaydın el başına mı toplam mı olduğu bilinmiyor | Kullanıcıya eski gösterimi sor. Yanıt yoksa yük eğrisini ve otomatik artışı beklet. Ham geçmişi göster. |
| Son seans farklı makinede | Egzersiz aynı olsa da istasyon ve düzenek farklı. Aynı makinedeki en son kaydı tarihiyle göster. Yoksa yeni seri başlat. |
| İki karşılaştırılabilir seansta tüm çalışma setleri hedefin üst sınırında, efor hedefi sağlanmış | Seçilen ilerleme kuralı izin veriyorsa kullanıcıya uygun en küçük ekipman adımını seçenek olarak sun. Kabul edilmeden planı güncelleme. |
| Efor eksik, hedefin altında kalınmış veya spor salonunda uygun ara değer yok | Otomatik değişiklik yapma. Hangi verinin eksik olduğunu veya hangi koşulun sağlanmadığını açıkla. |
| Destekli hareket veya süreli blok | Destek seviyesini ve tekrarları, süreli harekette zamanı karşılaştır. Aynı işaretli kg artış kuralını uygulama. |
| Koşu kaydında süre var, mesafe yok | Aktif süreyi karşılaştır. Tempo veya tahmini mesafe üretme. İç ve dış mekân geçmişlerini ayır. |
| Ağ kapalı veya uzak sohbet paylaşımı kapalı | Aynı yerel karar ve kısa açıklama çalışmalı. Ağ isteği olmamalı. Yeniden açıldığında eski konuşmaları otomatik gönderme. |

### Bir kararı yeniden üretebilmek için

Kararla beraber kural sürümünü, hareket ve ekipman kimliğini, kullanılan set kimliklerini, zaman aralığını, eksik alanları, gerekçe kodunu ve kullanıcı seçimini tut. Kaynak seans düzenlenirse eski öneriyi geçersiz kıl. Kullanıcı verisini sildiğinde türetilmiş karar kayıtlarını da kapsa.

> Bu tablo önerilen ürün davranışını tanımlar. Kabul testi aynı girdide çevrimdışı ve çevrimiçi kararların tutarlı olması, geçersiz yük önerisi sayısının sıfır olması ve her gerekçenin ilgili kayda açılmasıdır.
