# Apex Coach · Forma

[Üç ana ekran](forma.png) · [Çevrimdışı ekran galerisi](ekranlar.html) · [Fotoğrafların kaynakları](../../assets/forma/README.md)

Bu çalışma [4b84181](https://github.com/alpgi1/apex-coach/tree/4b84181cd45246260f83bb09deaae21baf5fbfa5) sürümü üzerine hazırlandı. Forma’nın açık zemini, mavi kontrolleri ve haftalık görünümü Arena’nın spor fotoğraflarıyla birleştirildi. 12 ekranlık galeri, uygulama ekranlarının örnek verilerle alınan görüntülerini içerir. Galeride ok tuşlarıyla veya kaydırarak gezilebilir.

`Apex-Coach-Forma.zip` değişen ve yeni eklenen dosyaları depo içindeki yollarıyla taşır. Kurulabilir bir uygulama paketi içermez.

## Ekranlar

- **Bugün** seçilen haftanın tamamlanmış seanslarını ve toplam süresini gösterir. Tarihler yerel saate göre hesaplanır. Aktif seans varsa ana kart onu açar. Kayıtlı planlar otomatik olarak bir güne atanmaz.
- **Antrenman** ekranından serbest seans başlatılabilir, kişisel plan oluşturulabilir veya bir program incelenebilir. Program kapakları ve mavi dambıl uygulamayla birlikte gelir.
- **Set tablosunda** yazmaya başlamak seti tamamlamaz. Onay işareti seti kaydeder. Yeniden dokunmak düzenlemeyi açar. Otomatik dinlenme açıksa sayaç ısınma dışındaki setlerin onayından sonra başlar.
- **Geçmiş** yalnızca onaylanan setleri içerir. Hacim hesabına çalışma ve drop setleri girer. Isınma setleri ayrıca saklanır. Yerel kayıt işlemi başarısız olursa aktif seans yeniden kaydedilebilir.

## Ağırlığın anlamı

| Giriş | Kaydedilen dış yük | Hacim |
| --- | --- | --- |
| İki dambıl, el başına 12,5 kg, 10 tekrar | 25 kg | 250 kg |
| Aynı set, toplam 25 kg, 10 tekrar | 25 kg | 250 kg |
| Tek kol row, 12,5 kg, 10 tekrar | 12,5 kg | 125 kg |
| Barfiks, 8 tekrar, ek yük yok | 0 kg | 0 kg |

Yeni eklenen ve iki dambılla aynı anda yapılan destekli hareketlerde giriş el başına başlar. Planlardan gelen yüklere toplam kg olarak davranılır. Birim değiştirmek girilen sayıyı dönüştürür. Hangi hareketlerde iki dambıl seçeneğinin açılacağı [setEntry.ts](../../src/utils/setEntry.ts) içinde tanımlıdır. Eski kayıtlara dönüştürme uygulanmaz. Tek kol girişinde iki tarafın toplam tekrarları kendiliğinden hesaplanmaz.

## Doğrulama

- Android ve iOS için Expo ile JavaScript ve görsel varlıklar paketlendi. Bu adım imzalı uygulama derlemesi veya cihaz testi içermez.
- TypeScript için `node_modules/.bin/tsc --noEmit` çalıştırıldı.
- Node 24 ile `node --experimental-strip-types --test scripts/setEntry.test.mjs` komutu birim dönüşümü, sınır değerleri, tek ve çift dambıl, vücut ağırlığı ve seans özeti için beş test çalıştırır.
- 320, 360 ve 390 piksel genişliğindeki Chromium testlerinde React Native Web, yerel test API’si ve bellekte SQLite kullanıldı. Dış görsel istekleri engellenerek yerel yedekler denendi. Üç satırdan ikisi onaylandığında veritabanına iki set ve 500 kg hacim yazıldı. Tek dambıl ve barfiks birlikte 125 kg hacim verdi. Set eklenirken oluşturulan yapay hata sonrasında yarım kayıt kalmadı ve ikinci deneme başarılı oldu.
- Galerideki hesap ve süreler test verileridir. Görüntülerdeki örnekler kişisel antrenman önerisi değildir.

## Kapsam

Bu sürümde set girişleri kg cinsindendir. Kardiyo, süreye dayalı hareketler, sağ ve sol tarafın ayrı kaydı, tam dil desteği ve öneri motorunun yenilenmesi önceki incelemenin açık başlıklarıdır. Ana testler yerel veriyle yapıldı. Gerçek cihazda klavye, arka plan bildirimleri ve üretim sunucusuyla eşitleme ayrıca doğrulanmalıdır.
