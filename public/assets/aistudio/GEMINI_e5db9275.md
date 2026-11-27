\# GEMINI.md — Kodlama Ajanı Kuralları ve Uygulama Yönergeleri



Bu depo için kod üretirken aşağıdaki kurallara \*\*kesinlikle ve istisnasız\*\* uyulmalıdır.



\## 1. Tek Doğruluk Kaynağı ve Çalışma Disiplini

\* `requirements.md`, `design.md` ve `tasks.md` dosyaları \*\*tek doğruluk kaynağıdır (Single Source of Truth)\*\*. Bu spesifikasyonların dışına çıkma, kapsam dışı özellik ekleme.

\* Kod yazmaya başlamadan önce `tasks.md` içindeki adımlara göre kısa bir uygulama planı çıkar ve adımları sırasıyla uygula.

\* Teknoloji yığınını \*\*asla değiştirme\*\*: Projeyi Node.js, React, Angular, Vue veya başka bir dile/framework'e çevirme. Yalnızca \*\*ASP.NET Core MVC (.NET 10, C#)\*\*, \*\*EF Core 10\*\*, \*\*SQL Server\*\*, \*\*Razor Views\*\*, \*\*Bootstrap 5.3.3 CDN\*\* ve \*\*vanilla JS (`wwwroot/js/tts.js`)\*\* dosyalarını üret.



\## 2. Eksiksiz Kod ve API Doğruluğu

\* Tüm dosyaları \*\*eksiksiz\*\* üret; `// TODO`, `// geri kalanını buraya ekle`, `...` gibi yarım bırakılmış yer tutucular kullanma.

\* Var olmayan uydurma NuGet paketleri, metotlar veya sınıf isimleri kullanma. Yalnızca standart .NET 10 ve `Microsoft.EntityFrameworkCore.SqlServer` (10.x) API'lerini kullan.

\* Her kod dosyasının (`.cs`, `.cshtml`, `.js`, `.sql`) en üstüne, o dosyanın hangi kullanım senaryolarını ve kabul kriterlerini karşıladığını belirten kısa bir yorum satırı ekle (Örnek: `// UC-01, UC-02 | KR-01, KR-02, KR-03`).



\## 3. Güvenlik ve Gizlilik Kuralları

\* \*\*API Anahtarı:\*\* `GEMINI\_API\_KEY` değerini hiçbir `.cs`, `.json`, `.cshtml`, `.js`, `.sql` veya `.md` dosyasına yazma. Yalnızca `IConfiguration\["GEMINI\_API\_KEY"]` üzerinden oku.

\* \*\*Log Gizliliği:\*\* `GEMINI\_API\_KEY`, admin şifresi (`AdminAuth:Password`), cookie değerleri ve `Authorization` / `x-goog-api-key` başlıklarını \*\*asla loglama\*\*.

\* \*\*XSS Koruması:\*\* Razor görünümlerinde `@Html.Raw(...)` \*\*kesinlikle kullanma\*\*. Tüm metinleri standart `@Model...` Razor sözdizimi ile otomatik HTML-encode edilmiş şekilde bas.

\* \*\*CSRF Koruması:\*\* Uygulamadaki tüm HTTP `POST` formlarına `@Html.AntiForgeryToken()` ve ilgili tüm `\[HttpPost]` controller action'larına `\[ValidateAntiForgeryToken]` özniteliğini ekle.

\* \*\*Cookie Güvenliği:\*\* Cookie Authentication ayarlarında `Cookie.HttpOnly = true` ve `SameSite = SameSiteMode.Lax` (veya `Strict`) zorunludur.



\## 4. Mimari ve Teknik Kısıtlar

\* \*\*Gemini Entegrasyonu:\*\* Resmi veya üçüncü parti Gemini SDK paketi kurma. Doğrudan `IHttpClientFactory` / `HttpClient` ile `POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` uç noktasına `responseMimeType: "application/json"` ve `responseSchema` gönder.

\* \*\*Sunucu Doğrulaması ve Karıştırma:\*\* Gemini yanıtını kaydetmeden önce sunucuda doğrula (5 soru, `2 grammar` + `3 reading`, 4 benzersiz şık, `correctIndex` 0–3, Türkçe açıklama); geçersizse en fazla \*\*1 kez\*\* tekrar dene. Doğrulanan sorularda şıkları sunucuda karıştır ve `CorrectIndex` değerini güncelle. Hata durumunda veritabanına \*\*hiçbir kayıt yazma\*\*.

\* \*\*Veritabanı:\*\* EF Core Migrations (`Add-Migration`, `Database.Migrate()`) oluşturma. Şema ve seed verileri yalnızca idempotent `database/schema.sql` dosyasında bulunmalıdır.

\* \*\*Arayüz ve Stil:\*\* Özel `.css` dosyası oluşturma; yalnızca Bootstrap 5.3.3 CDN sınıflarını kullan. Tüm kullanıcı arayüzü metinleri ve hata mesajları Türkçe olmalıdır.

\* \*\*Port:\*\* Uygulama varsayılan olarak `http://localhost:5080` adresinde çalışacak şekilde yapılandırılmalıdır.



\## 5. `README.md` Gereksinimi

Proje kök dizininde oluşturacağın `README.md` dosyasında mutlaka şunlar yer almalıdır:

1\. Windows PowerShell için SQL Server'da `database/schema.sql` çalıştırma komutu (`sqlcmd` veya SSMS adımı).

2\. Windows PowerShell için `GEMINI\_API\_KEY` ayarlama komutları (`dotnet user-secrets set "GEMINI\_API\_KEY" "..."` ve `$env:GEMINI\_API\_KEY="..."`).

3\. `dotnet restore` ve `dotnet run` çalıştırma adımları (`http://localhost:5080`) ile varsayılan demo admin giriş bilgileri (`admin` / `123456`).

4\. `KR-01` ile `KR-14` arasındaki tüm kabul kriterlerini adım adım doğrulamayı sağlayan manuel test kontrol listesi.

