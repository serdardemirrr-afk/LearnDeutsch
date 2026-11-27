# Almanca Okuma & Test (ASP.NET Core MVC - .NET 10)

Bu proje; A1–C1 CEFR seviyelerinde Almanca okuma parçaları, tarayıcı tabanlı (Web Speech API `de-DE`) sesli telaffuz ve Türkçe açıklamalı 5 soruluk çoktan seçmeli testler sunan bir **ASP.NET Core MVC (.NET 10)** web uygulamasıdır.

## Gereksinimler

- .NET 10 SDK (`dotnet --version`)
- Yerel Microsoft SQL Server (`localhost`) ve `sqlcmd` (veya SQL Server Management Studio - SSMS)
- Google Gemini API anahtarı (Admin panelinden içerik üretimi için)

---

## 1. Veritabanı Kurulumu (`database/schema.sql`)

`database/schema.sql` betiği idempotent yapıdadır; `GermanReadingQuizDb` veritabanını, `Articles` ve `Questions` tablolarını ve `A1` + `B1` başlangıç (seed) makalelerini oluşturur.

**Windows PowerShell (`sqlcmd` ile):**

```powershell
cd GermanReadingQuiz
sqlcmd -S localhost -E -C -i .\database\schema.sql
```

*(SQL Server Management Studio kullanıyorsanız `database\schema.sql` dosyasını açıp doğrudan `Execute` ile çalıştırabilirsiniz.)*

---

## 2. `GEMINI_API_KEY` Yapılandırması

API anahtarı kesinlikle `appsettings.json` veya kaynak koda yazılmaz; `dotnet user-secrets` veya ortam değişkeni üzerinden okunur.

**Seçenek A — User Secrets (Geliştirme için önerilen):**

```powershell
cd GermanReadingQuiz
dotnet user-secrets set "GEMINI_API_KEY" "BURAYA_KENDI_GEMINI_API_ANAHTARINIZI_YAZIN"
```

**Seçenek B — PowerShell Ortam Değişkeni:**

```powershell
$env:GEMINI_API_KEY = "BURAYA_KENDI_GEMINI_API_ANAHTARINIZI_YAZIN"
```

*(İsteğe bağlı olarak kullanılacak Gemini modeli `appsettings.json` içindeki `Gemini:Model` alanından değiştirilebilir.)*

---

## 3. Uygulamayı Derleme ve Çalıştırma

```powershell
cd GermanReadingQuiz
dotnet restore
dotnet run
```

Uygulama varsayılan olarak **`http://localhost:5080`** adresinde başlar.

- **Varsayılan Demo Admin Giriş Bilgileri:**
  - **Kullanıcı Adı:** `admin`
  - **Şifre:** `123456`

---

## 4. Manuel Test Kontrol Listesi (`KR-01` – `KR-14`)

- [ ] **KR-01 (Seviye Filtreleme ve Sıralama):** Ana sayfada `A1` ve `B1` sekmelerine tıklayın; her seviyede yalnızca o seviyeye ait makalelerin en yeniden eskiye listelendiğini doğrulayın.
- [ ] **KR-02 (Boş Seviye Durumu):** Makale bulunmayan bir seviyeyi (ör. `C1`) seçin; *"Bu seviyede henüz makale yok"* mesajının görüntülendiğini doğrulayın.
- [ ] **KR-03 (Makale Detay ve Sesli Okuma / Durdurma):** Bir makale detayına girip **Dinle** düğmesine basın; metnin cümle bazlı `de-DE` olarak okunduğunu ve **Durdur** düğmesiyle hemen durduğunu doğrulayın.
- [ ] **KR-04 (Almanca Ses Desteği Yokluğu Uyarısı):** Tarayıcıda `de-DE` ses paketi yoksa veya Web Speech API devre dışıysa Türkçe uyarı kutusunun göründüğünü ve okuma/testin çalıştığını doğrulayın.
- [ ] **KR-05 (Test Değerlendirme ve Geri Bildirim):** 5 sorunun tamamını işaretleyip **Testi Tamamla** deyin; skorun, doğru/yanlış şık vurgularının ve Türkçe açıklamaların gösterildiğini, veritabanına skor yazılmadığını ve **Tekrar Çöz** bağlantısının testi sıfırladığını doğrulayın.
- [ ] **KR-06 (Cevapsız Soru Kontrolü):** En az bir soruyu boş bırakıp formu gönderin; testin puanlanmadığını, eksik sorunun kırmızı kenarlıkla vurgulandığını, mevcut seçimlerin korunduğunu ve Türkçe uyarı çıktığını doğrulayın.
- [ ] **KR-07 (Yetkisiz Admin Erişimi Engeli):** Oturum açmadan doğrudan `/Admin` adresine gidin; sistemin sizi `/Admin/Login` sayfasına yönlendirdiğini doğrulayın.
- [ ] **KR-08 (Admin Girişi ve Çerez Güvenliği):** Yanlış şifre ile Türkçe hata mesajı alındığını, `admin` / `123456` ile giriş yapıldığında `HttpOnly` `.GermanReadingQuiz.Admin` çerezinin oluşturulduğunu ve `/Admin` panelinin açıldığını doğrulayın.
- [ ] **KR-09 (Admin Girdi Doğrulama):** `/Admin` formunda konuyu 3 karakterden kısa veya kelime sayısını `50`–`600` aralığı dışında girip gönderin; Gemini API çağrısı yapılmadan Türkçe doğrulama hatası döndüğünü doğrulayın.
- [ ] **KR-10 (Başarılı Üretim, Şık Karıştırma ve Atomik Kayıt):** Geçerli parametrelerle (`A2`, `"Im Supermarkt"`, `150`) **Üret ve Kaydet** deyin; makale ve 5 sorunun (2 gramer, 3 okuduğunu anlama) tek seferde kaydedildiğini ve önizleme linkiyle açılabildiğini doğrulayın.
- [ ] **KR-11 (Geçersiz AI Yanıtında Tekrar ve Geri Alma):** Şema/iş kuralı ihlalinde sistemin en fazla 1 kez tekrar denediğini ve ikinci hatada veritabanına kısmi kayıt eklemeden Türkçe hata gösterdiğini doğrulayın.
- [ ] **KR-12 (Dış Servis Hataları):** API anahtarı eksik, `429` kota aşımı, zaman aşımı veya güvenlik filtresi durumlarında veritabanına kayıt yazılmadan duruma özel Türkçe mesaj gösterildiğini doğrulayın.
- [ ] **KR-13 (XSS ve CSRF Koruması):** Razor görünümlerinde `@Html.Raw` bulunmadığını ve tüm POST formlarında antiforgery doğrulamasının aktif olduğunu doğrulayın.
- [ ] **KR-14 (Yapılandırılmış ve Güvenli Loglama):** Konsol loglarının zaman damgalı tek satır formatında yazıldığını, beklenmeyen hataların `TraceIdentifier` içerdiğini ve API anahtarı, admin şifresi veya çerez değerinin loglanmadığını doğrulayın.
