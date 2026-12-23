# iOS ve TestFlight

[GitHub Actions → Apex checks](https://github.com/alpgi1/apex-coach/actions/workflows/quality.yml) akışında **Run workflow → main** seçerek aynı sürümün yeni derlemesini isteyebilirsin. Mobil dosyalar değiştiğinde main dalına gönderim de akışı başlatır. Her iki yolda mobil ve sunucu testleri geçmelidir. Pull request, diğer dallar ve yalnız doküman veya sunucu değişiklikleri otomatik iOS derlemesi başlatmaz.

## Bir defalık kurulum

1. [Expo erişim anahtarı](https://expo.dev/settings/access-tokens) oluştur. Expo hesabında bu EAS projesi için derleme ve gönderim izni olmalı. [GitHub Actions secrets](https://github.com/alpgi1/apex-coach/settings/secrets/actions) ekranına **EXPO_TOKEN** adlı repository secret ekle. Anahtarları sohbet veya Git üzerinden paylaşma.
2. [App Store Connect](https://appstoreconnect.apple.com/apps) içinde paket kimliği `com.alpgiraycelik.apexcoach` olan uygulamayı aç. App Information bölümündeki sayısal Apple ID değerini [Actions variables](https://github.com/alpgi1/apex-coach/settings/variables/actions) ekranına **ASC_APP_ID** adıyla kaydet. Elle çalıştırmada bu sayı formdan da verilebilir. TestFlight davet kodu ve Apple Team ID farklı değerlerdir.
3. EAS üzerinde iOS dağıtım sertifikası, provisioning profile ve App Store Connect API anahtarı hazır olmalı. Eksikler için yetkili Apple hesabıyla proje kökünde `npx eas-cli@28.5.0 credentials -p ios` kullan. Apple parolasını GitHub'a koyma.
4. EAS uzaktaki build numarasını otomatik artırır. Geçmiş yüklemeler daha yüksek numaradaysa ilk çalıştırma öncesi `npx eas-cli@28.5.0 build:version:set -p ios` ile son kullanılan numarayı eşitle. Canlı API'nin V20 geçişlerine hazır olduğunu doğrula.

Eksik ayarlar otomatik çalıştırmanın özetinde uyarı olarak gösterilir. Elle çalıştırma bu durumda hata verir. Ayarları tamamladıktan sonra **Run workflow** ile tekrar başlat. Derleme EAS kotası kullanabilir. EAS Build ve Submissions kayıtlarını kontrol et. Apple işlemesi bittikten sonra TestFlight sekmesinde gerekiyorsa derlemeyi dahili test grubuna ekle. Harici testçiler için beta incelemesi gerekebilir. Bu akış App Store'da yayın yapmaz.
