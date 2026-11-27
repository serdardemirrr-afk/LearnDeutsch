\# Uygulama Planı ve Görev Listesi (Tasks)



Her görev küçük, doğrulanabilir bir teslimat adımı olarak tanımlanmıştır. Bir görevin tamamlanmış sayılması için ilgili \*\*Kabul Kriterlerini (KR)\*\* eksiksiz karşılaması gerekir.



\---



\### Adım 1: Proje İskeleti, Yapılandırma ve Yapılandırılmış Loglama Altyapısı

\* \*\*Kapsam:\*\* Sistem geneli altyapı

\* \*\*Yapılacaklar:\*\*

&#x20; \* `.NET 10` ASP.NET Core MVC proje dosyasını (`GermanReadingQuiz.csproj`) EF Core 10 (`Microsoft.EntityFrameworkCore.SqlServer`) paketleriyle oluştur.

&#x20; \* `appsettings.json` dosyasını (`ConnectionStrings`, `AdminAuth`, `Gemini` ayarlarıyla; API anahtarı olmadan) ve `http://localhost:5080` port ayarını yapılandır.

&#x20; \* `Program.cs` içinde tek satır, zaman damgalı konsol loglamasını (`AddSimpleConsole`), açılış logunu (`HasGeminiApiKey` evet/hayır), HTTP istek loglama middleware'ini (`Method`, `Path`, `StatusCode`, `ElapsedMs`) ve beklenmeyen hatalar için `TraceIdentifier` loglayan global hata yakalayıcıyı (`Views/Shared/Error.cshtml`) kur.

\* \*\*Bitti Tanımı (Definition of Done):\*\*

&#x20; \* `dotnet build` hatasız tamamlanır.

&#x20; \* Uygulama `http://localhost:5080` adresinde başlar ve konsola zaman damgalı tek satır açılış ve istek logları basar; gizli veriler loglanmaz (\*\*KR-14\*\*).



\---



\### Adım 2: Veritabanı Şeması, Seed Verileri ve EF Core Veri Katmanı

\* \*\*Kapsam:\*\* Veri katmanı (UC-01, UC-02, UC-03, UC-05 desteği)

\* \*\*Yapılacaklar:\*\*

&#x20; \* `database/schema.sql` dosyasını idempotent olacak şekilde yaz: `Articles` ve `Questions` tabloları, indeksler, `CHECK` kısıtları ve `A1` ile `B1` seviyeleri için 1'er adet Almanca makale + 5'er adet (2 gramer, 3 okuduğunu anlama, Türkçe açıklamalı) seed verisi.

&#x20; \* `Models/Entities/Article.cs`, `Models/Entities/Question.cs` ve `Data/AppDbContext.cs` sınıflarını ilişkiler ve kısıtlarla oluştur.

\* \*\*Bitti Tanımı (Definition of Done):\*\*

&#x20; \* `database/schema.sql` yerel SQL Server üzerinde art arda iki kez çalıştırıldığında hata vermez ve seed verilerini mükerrer oluşturmaz.

&#x20; \* EF Core modelleri tablo şemasıyla birebir eşleşir (\*\*KR-01\*\*, \*\*KR-10\*\*).



\---



\### Adım 3: Ortak Arayüz Yerleşimi ve Seviyeye Göre Makale Listeleme (UC-01)

\* \*\*Kapsam:\*\* `UC-01`

\* \*\*Yapılacaklar:\*\*

&#x20; \* `Views/Shared/\_Layout.cshtml` dosyasını Bootstrap 5.3.3 CDN ile oluştur (özel CSS dosyası olmadan).

&#x20; \* `HomeController.Index` action'ını ve `ArticleListViewModel` yapısını yaz; seçilen CEFR seviyesine (`A1`–`C1`, varsayılan `A1`) göre makaleleri `CreatedAtUtc DESC` sırasıyla getir.

&#x20; \* `Views/Home/Index.cshtml` içinde seviye sekmelerini, makale kartlarını ve liste boşsa \*"Bu seviyede henüz makale yok"\* uyarısını oluştur.

\* \*\*Bitti Tanımı (Definition of Done):\*\*

&#x20; \* Seçilen seviyedeki makaleler yeniden eskiye listelenir (\*\*KR-01\*\*).

&#x20; \* Makale olmayan seviyede \*"Bu seviyede henüz makale yok"\* mesajı görünür (\*\*KR-02\*\*).



\---



\### Adım 4: Makale Okuma Ekranı ve Tarayıcı Tabanlı Sesli Okuma (UC-02)

\* \*\*Kapsam:\*\* `UC-02`

\* \*\*Yapılacaklar:\*\*

&#x20; \* `HomeController.Detail` (GET) action'ını ve `ArticleDetailViewModel` yapısını oluştur; geçersiz makale ID'si için `NotFound()` dön.

&#x20; \* `Views/Home/Detail.cshtml` içinde makale başlığı, seviye bilgisi, otomatik HTML-encode edilen paragraf metni ve "Dinle" / "Durdur" butonlarını yerleştir.

&#x20; \* `wwwroot/js/tts.js` dosyasında Web Speech API (`de-DE`) entegrasyonunu yaz: metni cümlelere bölerek sırayla oku, "Durdur" ile iptal et, `de-DE` sesi yoksa Türkçe uyarı göster.

\* \*\*Bitti Tanımı (Definition of Done):\*\*

&#x20; \* Makale metni güvenli (HTML-encode) şekilde görüntülenir (\*\*KR-13\*\*).

&#x20; \* "Dinle" metni cümle bazlı `de-DE` seslendirir, "Durdur" anında keser (\*\*KR-03\*\*).

&#x20; \* Almanca ses desteği yoksa ekranda Türkçe uyarı görünür (\*\*KR-04\*\*).



\---



\### Adım 5: Test Çözme, Sunucu Tarafı Değerlendirme ve Tekrar Çöz Akışı (UC-03)

\* \*\*Kapsam:\*\* `UC-03`

\* \*\*Yapılacaklar:\*\*

&#x20; \* `Views/Home/Detail.cshtml` altına 5 soruluk test formunu (`@Html.AntiForgeryToken()`) ekle.

&#x20; \* `HomeController.Detail` (POST, `\[ValidateAntiForgeryToken]`) action'ını yaz:

&#x20;   \* Cevapsız soru varsa değerlendirme yapma, seçili cevapları koru, boş soruları vurgula ve uyarı mesajı dön.

&#x20;   \* Tüm sorular cevaplandıysa doğru sayısını hesapla, veritabanına kayıt atmadan sonuçları, doğru şıkları ve Türkçe açıklamaları ekrana bas; "Tekrar Çöz" linkini göster.

\* \*\*Bitti Tanımı (Definition of Done):\*\*

&#x20; \* Eksik soruyla gönderimde uyarı ve soru vurgusu çalışır, mevcut seçimler korunur (\*\*KR-06\*\*).

&#x20; \* Tam cevapla gönderimde doğru/yanlış ve Türkçe açıklamalar gösterilir, skor kaydedilmez ve "Tekrar Çöz" testi sıfırlar (\*\*KR-05\*\*, \*\*KR-13\*\*).



\---



\### Adım 6: Admin Cookie Kimlik Doğrulama ve Yetkilendirme (UC-04)

\* \*\*Kapsam:\*\* `UC-04`

\* \*\*Yapılacaklar:\*\*

&#x20; \* `Program.cs` içinde Cookie Authentication (`HttpOnly = true`, `LoginPath = "/Admin/Login"`) yapılandır.

&#x20; \* `AdminController` içinde `Login` (GET/POST), `Logout` (POST) ve `\[Authorize]` korumalı `Index` (GET) action'larını oluştur.

&#x20; \* `Views/Admin/Login.cshtml` ve `Views/Admin/Index.cshtml` (ilk iskelet) görünümlerini hazırla; giriş denemelerini şifre loglamadan `ILogger` ile kaydet.

\* \*\*Bitti Tanımı (Definition of Done):\*\*

&#x20; \* Oturumsuz `/Admin` istekleri `/Admin/Login` adresine yönlenir (\*\*KR-07\*\*).

&#x20; \* Geçerli girişte `HttpOnly` çerez oluşur ve `/Admin` açılır; hatalı girişte Türkçe uyarı verilir ve şifre/çerez loglanmaz (\*\*KR-08\*\*, \*\*KR-13\*\*, \*\*KR-14\*\*).



\---



\### Adım 7: Gemini API İstemcisi, Doğrulama, Karıştırma ve Atomik Kayıt (UC-05)

\* \*\*Kapsam:\*\* `UC-05`

\* \*\*Yapılacaklar:\*\*

&#x20; \* `IHttpClientFactory` kullanan `GeminiArticleGenerationService` sınıfını yaz:

&#x20;   \* `GEMINI\_API\_KEY` okuma, `generateContent` REST isteği, `systemInstruction` ve `responseSchema` JSON yükü, zaman aşımı yönetimi.

&#x20;   \* Sunucu tarafı doğrulama (başlık/metin doluluğu, tam 5 soru, 2 `grammar` + 3 `reading`, 4 benzersiz şık, `0..3` `correctIndex`, Türkçe açıklama) ve geçersiz yanıtta otomatik \*\*1 kez\*\* tekrar deneme.

&#x20;   \* `429`, zaman aşımı, güvenlik filtresi ve diğer hatalar için özel Türkçe hata mesajları.

&#x20;   \* Doğrulanan sorularda şıkları sunucuda karıştırma (Fisher-Yates) ve `CorrectIndex` güncelleme.

&#x20; \* `AdminController.Index` (POST, `\[Authorize]`, `\[ValidateAntiForgeryToken]`) içinde form doğrulaması (`Level` A1–C1, `Topic` 3–100 karakter, `WordCount` 50–600) ve tek EF Core transaction'ı ile kaydetme işlemini tamamla.

\* \*\*Bitti Tanımı (Definition of Done):\*\*

&#x20; \* Geçersiz form girdilerinde AI çağrısı yapılmadan Türkçe doğrulama hatası döner (\*\*KR-09\*\*).

&#x20; \* Geçerli üretimde şıklar karıştırılarak makale ve 5 soru atomik kaydedilir (\*\*KR-10\*\*).

&#x20; \* Geçersiz AI yanıtında 1 kez tekrar denenir; ikinci hata veya `429`/timeout/güvenlik engeli durumunda veritabanına hiçbir kayıt yazılmaz ve Türkçe mesaj gösterilir (\*\*KR-11\*\*, \*\*KR-12\*\*, \*\*KR-14\*\*).



\---



\### Adım 8: Son Kontrol ve `README.md` Kurulum/Test Kılavuzu

\* \*\*Kapsam:\*\* Teslimat ve doğrulama

\* \*\*Yapılacaklar:\*\*

&#x20; \* Tüm proje dosyalarının eksiksizliğini, `Html.Raw` kullanılmadığını, gizli anahtar sızıntısı olmadığını ve dosya başı UC/KR yorumlarını kontrol et.

&#x20; \* Windows PowerShell için veritabanı kurulum, `dotnet user-secrets` / ortam değişkeni tanımlama ve `dotnet run` komutlarını ile tüm `KR-01`–`KR-14` maddelerini kapsayan manuel test kontrol listesini içeren `README.md` dosyasını oluştur.

\* \*\*Bitti Tanımı (Definition of Done):\*\*

&#x20; \* Proje tek komutla derlenir ve çalışır; `README.md` üzerinden tüm `KR-01`–`KR-14` senaryoları doğrulanabilir durumdadır.

