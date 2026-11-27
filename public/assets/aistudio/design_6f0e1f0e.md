\# Teknik Tasarım Dokümanı (Design)



\## 1. Sistem Mimarisi



Uygulama, tek katmanlı (monolitik) sunucu tarafı render edilen (SSR) bir \*\*ASP.NET Core MVC (.NET 10)\*\* web uygulamasıdır. İstemci tarafında yalnızca Bootstrap 5.3.3 (CDN) ve tarayıcı içi sesli okuma için vanilla JavaScript (Web Speech API) yer alır.



```mermaid

flowchart TB

&#x20;   subgraph Client\["İstemci (Tarayıcı)"]

&#x20;       BrowserUI\["Razor HTML + Bootstrap 5.3.3 CDN"]

&#x20;       TTS\["Web Speech API (de-DE TTS JS)"]

&#x20;   end



&#x20;   subgraph Server\["ASP.NET Core MVC (.NET 10 - http://localhost:5080)"]

&#x20;       Middleware\["Request Logging + Exception Handler + Cookie Auth + Antiforgery"]

&#x20;       HomeCtrl\["HomeController (Anonim Okuma \& Test)"]

&#x20;       AdminCtrl\["AdminController (Giriş \& AI Üretim)"]

&#x20;       GeminiSvc\["GeminiService (IHttpClientFactory + Doğrulama + Karıştırma)"]

&#x20;       AppDb\["AppDbContext (EF Core 10)"]

&#x20;   end



&#x20;   subgraph External\["Harici \& Veri Katmanı"]

&#x20;       MSSQL\[("SQL Server (localhost)")]

&#x20;       GeminiAPI\["Google Gemini REST API (generateContent)"]

&#x20;   end



&#x20;   BrowserUI <-->|"HTTP GET / POST (Form)"| Middleware

&#x20;   BrowserUI <--> TTS

&#x20;   Middleware --> HomeCtrl

&#x20;   Middleware --> AdminCtrl

&#x20;   HomeCtrl --> AppDb

&#x20;   AdminCtrl --> GeminiSvc

&#x20;   AdminCtrl --> AppDb

&#x20;   GeminiSvc <-->|"HTTPS POST JSON (x-goog-api-key)"| GeminiAPI

&#x20;   AppDb <-->|"TCP / TDS"| MSSQL

```



\---



\## 2. Proje Dosya Yapısı



```text

GermanReadingQuiz/

├── GermanReadingQuiz.csproj

├── Program.cs

├── appsettings.json

├── appsettings.Development.json

├── database/

│   └── schema.sql

├── Models/

│   ├── Entities/

│   │   ├── Article.cs

│   │   └── Question.cs

│   └── ViewModels/

│       ├── ArticleListViewModel.cs

│       ├── ArticleDetailViewModel.cs

│       ├── QuestionItemViewModel.cs

│       ├── AdminLoginViewModel.cs

│       └── GenerateArticleViewModel.cs

├── Data/

│   └── AppDbContext.cs

├── Services/

│   ├── IArticleGenerationService.cs

│   ├── GeminiArticleGenerationService.cs

│   └── GeminiDtos.cs

├── Controllers/

│   ├── HomeController.cs

│   └── AdminController.cs

├── Views/

│   ├── \_ViewImports.cshtml

│   ├── \_ViewStart.cshtml

│   ├── Shared/

│   │   ├── \_Layout.cshtml

│   │   └── Error.cshtml

│   ├── Home/

│   │   ├── Index.cshtml

│   │   └── Detail.cshtml

│   └── Admin/

│       ├── Login.cshtml

│       └── Index.cshtml

└── wwwroot/

&#x20;   └── js/

&#x20;       └── tts.js

```



\---



\## 3. Yapılandırma (`appsettings.json` ve Gizli Anahtarlar)



\* \*\*`GEMINI\_API\_KEY`:\*\* `appsettings.json` dosyasına \*\*yazılmaz\*\*. `IConfiguration\["GEMINI\_API\_KEY"]` üzerinden ortam değişkeninden veya `dotnet user-secrets` üzerinden okunur.

\* \*\*Adres:\*\* `Program.cs` içinde `builder.WebHost.UseUrls("http://localhost:5080");` veya `Properties/launchSettings.json` ile sabitlenir.



```json

{

&#x20; "Logging": {

&#x20;   "LogLevel": {

&#x20;     "Default": "Information",

&#x20;     "Microsoft.AspNetCore": "Warning",

&#x20;     "Microsoft.EntityFrameworkCore": "Warning"

&#x20;   }

&#x20; },

&#x20; "AllowedHosts": "\*",

&#x20; "ConnectionStrings": {

&#x20;   "DefaultConnection": "Server=localhost;Database=GermanReadingQuizDb;Trusted\_Connection=True;TrustServerCertificate=True;"

&#x20; },

&#x20; "AdminAuth": {

&#x20;   "Username": "admin",

&#x20;   "Password": "123456"

&#x20; },

&#x20; "Gemini": {

&#x20;   "Model": "gemini-3.5-flash-lite",

&#x20;   "BaseUrl": "\[https://generativelanguage.googleapis.com/v1beta](https://generativelanguage.googleapis.com/v1beta)",

&#x20;   "TimeoutSeconds": 45

&#x20; }

}

```

\*(Varsayım: Yerel Windows SQL Server bağlantısı için `Trusted\_Connection=True` varsayılan olarak tanımlanmıştır; SQL kullanıcı adı/şifresi kullanılıyorsa connection string güncellenebilir.)\*



\---



\## 4. Veri Modeli ve Veritabanı Tasarımı



EF Core Migrations kullanılmaz. Şema ve başlangıç verileri `database/schema.sql` dosyasında idempotent (`IF OBJECT\_ID(...) IS NULL` ve `IF NOT EXISTS`) T-SQL olarak tanımlanır.



```mermaid

erDiagram

&#x20;   ARTICLES ||--|{ QUESTIONS : "has 5"



&#x20;   ARTICLES {

&#x20;       int Id PK "IDENTITY(1,1)"

&#x20;       nvarchar(2) Level "CHECK IN ('A1','A2','B1','B2','C1')"

&#x20;       nvarchar(100) Topic "Admin giriş konusu"

&#x20;       nvarchar(200) Title "Almanca başlık"

&#x20;       nvarchar(max) Content "Almanca makale gövdesi"

&#x20;       int WordCount "Hesaplanan gerçek kelime sayısı"

&#x20;       datetime2 CreatedAtUtc "DEFAULT SYSUTCDATETIME()"

&#x20;   }



&#x20;   QUESTIONS {

&#x20;       int Id PK "IDENTITY(1,1)"

&#x20;       int ArticleId FK "ON DELETE CASCADE"

&#x20;       int DisplayOrder "1..5 (1-2 Grammar, 3-5 Reading)"

&#x20;       nvarchar(20) QuestionType "CHECK IN ('grammar','reading')"

&#x20;       nvarchar(500) QuestionText "Almanca soru metni"

&#x20;       nvarchar(300) OptionA "Karıştırılmış 0. şık"

&#x20;       nvarchar(300) OptionB "Karıştırılmış 1. şık"

&#x20;       nvarchar(300) OptionC "Karıştırılmış 2. şık"

&#x20;       nvarchar(300) OptionD "Karıştırılmış 3. şık"

&#x20;       int CorrectIndex "CHECK BETWEEN 0 AND 3"

&#x20;       nvarchar(1000) ExplanationTr "Türkçe açıklama"

&#x20;   }

```



\### Tablo ve İlişki Kuralları

1\. \*\*`Articles`:\*\*

&#x20;  \* `Level` alanı üzerinde `IX\_Articles\_Level\_CreatedAtUtc (Level ASC, CreatedAtUtc DESC)` bileşik indeksi oluşturulur.

&#x20;  \* `WordCount`, makale kaydedilirken sunucuda `Content` metninin boşluklara göre bölünmesiyle hesaplanır.

2\. \*\*`Questions`:\*\*

&#x20;  \* `OptionA`, `OptionB`, `OptionC`, `OptionD` sütunları ayrı kolonlar olarak tutulur; böylece JSON parse maliyeti olmadan tip güvenli ve şema kısıtlı saklama sağlanır.

&#x20;  \* `DisplayOrder` 1'den 5'e kadar sıralanır (1–2: `grammar`, 3–5: `reading`).

&#x20;  \* `AppDbContext` içinde tek `SaveChangesAsync()` çağrısı EF Core'un doğal transaction mekanizmasıyla makale ve 5 soruyu atomik olarak kaydeder.

3\. \*\*Seed Verileri (`database/schema.sql`):\*\*

&#x20;  \* `A1` seviyesi için 1 adet örnek makale ("Mein Morgen in Berlin") ve 5 soru (2 gramer, 3 okuduğunu anlama, Türkçe açıklamalı).

&#x20;  \* `B1` seviyesi için 1 adet örnek makale ("Nachhaltiges Leben in deutschen Städten") ve 5 soru (2 gramer, 3 okuduğunu anlama, Türkçe açıklamalı).

&#x20;  \* Script tekrar çalıştırıldığında aynı seed verileri mükerrer eklenmez.



\---



\## 5. MVC Rotaları, Controller ve Action Haritası



| HTTP | Rota | Controller / Action | Yetki | İlgili UC / KR | Görev |

| :--- | :--- | :--- | :--- | :--- | :--- |

| `GET` | `/` veya `/Home/Index?level=A1` | `HomeController.Index(string level = "A1")` | Anonim | UC-01, KR-01, KR-02 | Seçili seviyedeki makaleleri yeniden eskiye listeler. |

| `GET` | `/Home/Detail/{id}` | `HomeController.Detail(int id)` | Anonim | UC-02, KR-03, KR-04 | Makale metnini, TTS kontrollerini ve boş 5 soruluk testi gösterir. |

| `POST` | `/Home/Detail/{id}` | `HomeController.Detail(int id, DetailPostModel)` | Anonim (`\[ValidateAntiForgeryToken]`) | UC-03, KR-05, KR-06, KR-13 | Eksik soru kontrolü yapar; tamamsa cevapları değerlendirip sonuç ve Türkçe açıklamaları döner. |

| `GET` | `/Admin/Login` | `AdminController.Login()` | Anonim | UC-04, KR-07 | Admin giriş formunu gösterir. |

| `POST` | `/Admin/Login` | `AdminController.Login(AdminLoginViewModel)` | Anonim (`\[ValidateAntiForgeryToken]`) | UC-04, KR-08, KR-13 | `appsettings.json` bilgilerini doğrular, `HttpOnly` cookie verir, `/Admin`'e yönlendirir. |

| `POST` | `/Admin/Logout` | `AdminController.Logout()` | `\[Authorize]` (`\[ValidateAntiForgeryToken]`) | UC-04 | Oturum çerezini siler ve ana sayfaya yönlendirir. |

| `GET` | `/Admin` veya `/Admin/Index` | `AdminController.Index()` | `\[Authorize]` | UC-04, UC-05, KR-07 | İçerik üretim formunu gösterir (oturumsuzsa `/Admin/Login`'e yönlenir). |

| `POST` | `/Admin` veya `/Admin/Index` | `AdminController.Index(GenerateArticleViewModel)` | `\[Authorize]` (`\[ValidateAntiForgeryToken]`) | UC-05, KR-09..KR-13 | Girdileri doğrular, Gemini'den içerik üretir, şıkları karıştırır ve veritabanına kaydeder. |



\---



\## 6. Gemini API Sözleşmesi



\### İstek Yapısı

\* \*\*Endpoint:\*\* `POST {BaseUrl}/models/{Model}:generateContent`

\* \*\*Header:\*\* `x-goog-api-key: {GEMINI\_API\_KEY}`, `Content-Type: application/json`

\* \*\*SDK Kullanımı:\*\* Yok; yerleşik `HttpClient` (`IHttpClientFactory`) ve `System.Text.Json` kullanılır.



\### System Instruction Metni

```text

Sen Türk öğrencilere Almanca öğreten uzman bir dil eğitmeni ve ölçme-değerlendirme uzmanısın.

Görevin, verilen CEFR seviyesine (A1, A2, B1, B2 veya C1), konuya ve hedef kelime sayısına uygun özgün bir Almanca okuma parçası ve bu parçaya dayalı tam 5 adet çoktan seçmeli soru üretmektir.



Kesin Kurallar:

1\. Makale başlığı (title) ve metni (content) tamamen doğal, dilbilgisi açısından kusursuz Almanca olmalıdır. Kelime sayısı istenen yaklaşık hedefe yakın olmalıdır.

2\. Tam olarak 5 soru üretmelisin:

&#x20;  - İlk 2 sorunun "type" alanı "grammar" olmalıdır (makalede geçen dilbilgisi yapıları, artikel, fiil çekimi, edat veya zamanlar üzerine).

&#x20;  - Son 3 sorunun "type" alanı "reading" olmalıdır (doğrudan okuduğunu anlama, çıkarım veya ana fikir üzerine).

3\. Her sorunun soru metni (text) ve 4 şıkkı (options) Almanca olmalıdır.

4\. "options" dizisi tam olarak 4 adet birbirinden tamamen farklı şık içermelidir.

5\. "correctIndex" alanı 0, 1, 2 veya 3 tam sayılarından biri olmalıdır.

6\. Her sorunun "explanation" alanı, doğru cevabın neden doğru olduğunu Türk bir öğrenciye net ve öğretici şekilde açıklayan TÜRKÇE bir metin olmalıdır.

7\. Yanıtı yalnızca tanımlanan JSON şemasına uygun olarak üret; markdown kod bloğu veya ek açıklama ekleme.

```



\### User Prompt Şablonu

```text

CEFR Seviyesi: {Level}

Konu: {Topic}

Yaklaşık Kelime Sayısı: {TargetWordCount}

```



\### `generationConfig` ve `responseSchema` JSON'u

```json

{

&#x20; "systemInstruction": {

&#x20;   "parts": \[

&#x20;     { "text": "<Yukarıdaki Instruction Metni System>" }

&#x20;   ]

&#x20; },

&#x20; "contents": \[

&#x20;   {

&#x20;     "role": "user",

&#x20;     "parts": \[

&#x20;       { "text": "CEFR Seviyesi: B1\\nKonu: Öffentlicher Nahverkehr in Deutschland\\nYaklaşık Kelime Sayısı: 180" }

&#x20;     ]

&#x20;   }

&#x20; ],

&#x20; "generationConfig": {

&#x20;   "temperature": 0.7,

&#x20;   "responseMimeType": "application/json",

&#x20;   "responseSchema": {

&#x20;     "type": "OBJECT",

&#x20;     "properties": {

&#x20;       "title": { "type": "STRING" },

&#x20;       "content": { "type": "STRING" },

&#x20;       "questions": {

&#x20;         "type": "ARRAY",

&#x20;         "items": {

&#x20;           "type": "OBJECT",

&#x20;           "properties": {

&#x20;             "type": {

&#x20;               "type": "STRING",

&#x20;               "enum": \["grammar", "reading"]

&#x20;             },

&#x20;             "text": { "type": "STRING" },

&#x20;             "options": {

&#x20;               "type": "ARRAY",

&#x20;               "items": { "type": "STRING" }

&#x20;             },

&#x20;             "correctIndex": { "type": "INTEGER" },

&#x20;             "explanation": { "type": "STRING" }

&#x20;           },

&#x20;           "required": \["type", "text", "options", "correctIndex", "explanation"]

&#x20;         }

&#x20;       }

&#x20;     },

&#x20;     "required": \["title", "content", "questions"]

&#x20;   }

&#x20; }

}

```



\### Sunucu Tarafı Doğrulama ve Karıştırma Kuralları

1\. \*\*Yapısal ve İş Kuralı Doğrulaması:\*\*

&#x20;  \* `title` ve `content` boş/whitespace olmamalı.

&#x20;  \* `questions` dizisi tam `5` elemanlı olmalı.

&#x20;  \* `questions.Count(q => q.Type == "grammar") == 2` ve `questions.Count(q => q.Type == "reading") == 3` olmalı.

&#x20;  \* Her soruda `options` tam `4` elemanlı olmalı, hiçbir şık boş olmamalı ve `options.Select(o => o.Trim()).Distinct(StringComparer.OrdinalIgnoreCase).Count() == 4` koşulu sağlanmalı.

&#x20;  \* `correctIndex` değeri `0 <= correctIndex <= 3` aralığında olmalı.

&#x20;  \* `explanation` alanı boş/whitespace olmamalı.

2\. \*\*Yeniden Deneme (Retry) Politikası:\*\*

&#x20;  \* JSON parse hatası veya yukarıdaki iş kuralı doğrulamalarından biri başarısız olursa sistem otomatik olarak \*\*1 kez\*\* tekrar çağrı yapar (toplam en fazla 2 deneme). İkinci deneme de geçersizse işlem iptal edilir.

3\. \*\*Şık Karıştırma (Fisher-Yates Shuffle):\*\*

&#x20;  \* Doğrulamadan geçen her soru için doğru şıkkın metni (`correctText = options\[correctIndex]`) saklanır.

&#x20;  \* `Random.Shared` kullanılarak 4 elemanlı dizi Fisher-Yates algoritmasıyla sunucuda karıştırılır.

&#x20;  \* `newCorrectIndex = Array.IndexOf(shuffledOptions, correctText)` ile yeni doğru indeks hesaplanıp entity'ye yazılır.



\### Hata Durumları ve Kullanıcıya Gösterilecek Türkçe Mesajlar



| Hata Kaynağı / Koşul | Tekrar Denenir mi? | Admin Ekranında Gösterilecek Türkçe Mesaj |

| :--- | :--- | :--- |

| `GEMINI\_API\_KEY` tanımlı değil | Hayır | \*"Yapay zekâ API anahtarı yapılandırılmamış. Lütfen sistem yöneticisi ayarlarını kontrol edin."\* |

| HTTP `429` (Too Many Requests / Kota) | Hayır | \*"Yapay zekâ servisi istek kotası doldu (429). Lütfen kısa bir süre bekleyip tekrar deneyin."\* |

| `TaskCanceledException` / Zaman Aşımı | Hayır | \*"Yapay zekâ servisi belirlenen süre içinde yanıt vermedi (Zaman aşımı). Lütfen tekrar deneyin."\* |

| `finishReason == "SAFETY"` veya boş `candidates` | Hayır | \*"Girilen konu güvenlik filtrelerine takıldığı için içerik üretilemedi. Lütfen farklı bir konu deneyin."\* |

| HTTP `4xx` / `5xx` (429 hariç) | Hayır | \*"Yapay zekâ servisiyle iletişim kurulurken bir hata oluştu. Lütfen daha sonra tekrar deneyin."\* |

| Geçersiz JSON veya İş Kuralı İhlali (2. deneme sonrası) | Evet (1 kez) | \*"Yapay zekâ beklenen formatta geçerli soru seti üretemedi. Lütfen tekrar deneyin."\* |



\---



\## 7. Loglama Tasarımı



\* \*\*Altyapı:\*\* Yerleşik `ILogger` + `AddSimpleConsole` (`SingleLine = true`, `TimestampFormat = "yyyy-MM-dd HH:mm:ss.fff "`).

\* \*\*Asla Loglanmayan Veriler:\*\* `GEMINI\_API\_KEY` (tamamı veya parçası), `AdminAuth:Password`, `.AspNetCore.Cookies` değeri veya ham HTTP header'ları.



| Olay | Log Seviyesi | Kaynak / Bileşen | Loglanan Alanlar |

| :--- | :--- | :--- | :--- |

| Uygulama Açılışı | `Information` | `Program.cs` | `Event=AppStartup`, `HasGeminiApiKey=true/false`, `GeminiModel=...`, `Urls=http://localhost:5080` |

| HTTP İsteği | `Information` | Özel Request Logging Middleware | `Event=HttpRequest`, `Method`, `Path`, `StatusCode`, `ElapsedMs` |

| Admin Giriş Denemesi | `Information` / `Warning` | `AdminController` | `Event=AdminLogin`, `Username`, `Success=true/false` |

| Gemini API Çağrısı | `Information` / `Warning` | `GeminiArticleGenerationService` | `Event=GeminiCall`, `Attempt=1/2`, `ElapsedMs`, `HttpStatus`, `Outcome=Success/ValidationFailed/Timeout/RateLimit/SafetyBlock/ApiError` |

| Doğrulama Hatası | `Warning` | `AdminController` / `HomeController` / `GeminiService` | `Event=ValidationFailed`, `Context`, `Reason` |

| Makale Kaydı | `Information` | `AdminController` | `Event=ArticleSaved`, `ArticleId`, `Level`, `WordCount` |

| Beklenmeyen Hata | `Error` | Global Exception Middleware (`/Home/Error`) | `Event=UnhandledException`, `TraceIdentifier`, `Path`, `ExceptionType`, `Message` |



\---



\## 8. Ekran Tasarımı ve İstemci Davranışı



\### 8.1. Ortak Yerleşim (`\_Layout.cshtml`)

\* Bootstrap 5.3.3 CSS \& JS Bundle CDN üzerinden yüklenir; özel `.css` dosyası oluşturulmaz.

\* Üst menüde (Navbar): Sol tarafta marka adı (\*\*Almanca Okuma \& Test\*\*), sağ tarafta Anonim görünümde \*\*"Admin Paneli"\*\* bağlantısı; Admin oturumu açıksa \*\*"İçerik Üret"\*\* ve \*\*"Çıkış Yap"\*\* (POST formu) butonları yer alır.



\### 8.2. Ana Sayfa (`Home/Index.cshtml`)

\* Üstte `A1`, `A2`, `B1`, `B2`, `C1` seviyeleri için Bootstrap `btn-group` veya `nav-pills` sekmeleri (aktif seviye vurgulu).

\* Altında makale kartları (`card`): Başlık, seviye rozeti (`badge`), konu bilgisi, kelime sayısı, oluşturulma tarihi ve \*\*"Oku ve Testi Çöz"\*\* butonu.

\* Liste boşsa `alert-info` içinde: \*"Bu seviyede henüz makale yok"\*.



\### 8.3. Makale Okuma ve Test Ekranı (`Home/Detail.cshtml`)

\* \*\*Makale Kartı:\*\* Başlık, seviye rozeti, kelime sayısı, \*\*"Dinle"\*\* (`btn-primary`) ve \*\*"Durdur"\*\* (`btn-outline-secondary`) butonları, TTS uyarı alanı (`alert-warning`, başlangıçta `d-none`), paragraflar halinde Almanca metin (`<p>` etiketleri ile otomatik Razor encode).

\* \*\*Web Speech API (`wwwroot/js/tts.js`):\*\*

&#x20; \* Sayfa yüklendiğinde `window.speechSynthesis` ve `getVoices()` kontrol edilir (`voiceschanged` olayı da dinlenir).

&#x20; \* Metin nokta/ünlem/soru işareti sınırlarından cümle dizisine bölünür (`match(/\[^.!?]+\[.!?]+|\[^.!?]+$/g)`).

&#x20; \* Her cümle için `SpeechSynthesisUtterance` oluşturulur, `lang = 'de-DE'` ve varsa `de-DE` sesi atanır; `onend` olayıyla bir sonraki cümle tetiklenir (uzun metinlerde tarayıcı kesintisini önler).

&#x20; \* "Durdur" tıklandığında kuyruk temizlenir ve `speechSynthesis.cancel()` çağrılır.

&#x20; \* `speechSynthesis` yoksa veya `de` / `de-DE` sesi bulunamazsa uyarı kutusu görünür yapılır.

\* \*\*Test Formu:\*\*

&#x20; \* POST `/Home/Detail/{id}` + `@Html.AntiForgeryToken()`.

&#x20; \* 5 soru sırayla listelenir (soru tipi rozeti: \*Dilbilgisi\* / \*Okuduğunu Anlama\*).

&#x20; \* Cevapsız soru varsa üstte `alert-danger` uyarısı ve eksik soru kartında `border-danger` vurgusu gösterilir; seçilmiş şıklar `checked` olarak korunur.

&#x20; \* Değerlendirme modunda: Üstte skor özeti (`alert-success` veya `alert-info`), her soruda doğru şık yeşil (`list-group-item-success`), yanlış seçilen şık kırmızı (`list-group-item-danger`), altında Türkçe açıklama kutusu ve en altta `GET /Home/Detail/{id}` bağlantısı olan \*\*"Tekrar Çöz"\*\* butonu yer alır.



\### 8.4. Admin Giriş (`Admin/Login.cshtml`) ve Üretim Ekranı (`Admin/Index.cshtml`)

\* \*\*Login:\*\* Kullanıcı adı ve şifre inputları, hata varsa `alert-danger`, antiforgery token.

\* \*\*Index:\*\* Seviye (`select`: A1–C1), Konu (`input`, `minlength="3"`, `maxlength="100"`), Yaklaşık Kelime Sayısı (`input type="number"`, `min="50"`, `max="600"`), \*\*"Üret ve Kaydet"\*\* submit butonu (tıklandığında çift gönderimi önlemek için JS ile buton metni \*"Üretiliyor, lütfen bekleyin..."\* yapılarak pasifize edilir). Başarı durumunda yeşil uyarı kutusu ve ilgili makaleye doğrudan link gösterilir.



\---



\## 9. Mimari Kararlar ve Gerekçeleri



1\. \*\*EF Core Migrations Yerine `database/schema.sql`:\*\* Hackathon/demo ortamında sıfırdan kurulumu tek bir SQL betiğiyle idempotent ve şeffaf hale getirmek, seed verilerini doğrudan SQL seviyesinde garanti altına almak.

2\. \*\*Gemini SDK Yerine `HttpClient` + `responseSchema`:\*\* Harici SDK sürüm uyumsuzluklarını önlemek ve Gemini REST API'nin `responseMimeType: "application/json"` + `responseSchema` özelliğini doğrudan kullanarak deterministik JSON çıktısı almak.

3\. \*\*Cümle Bazlı Web Speech API:\*\* Tarayıcıların uzun tek parça metinlerde `speechSynthesis` akışını 15 saniye sonra kesme davranışını aşmak için metni cümlelere bölüp zincirleme (`onend`) okutmak.

4\. \*\*Sunucu Tarafı Şık Karıştırma:\*\* LLM'lerin doğru cevabı ağırlıklı olarak ilk şıklara (`A` veya `B`) yerleştirme eğilimini ortadan kaldırmak.



\---



\## 10. Riskler ve Azaltma Önlemleri



| Risk | Etki | Azaltma Önlemi |

| :--- | :--- | :--- |

| Gemini API'nin istenen soru dağılımını (`2 grammar + 3 reading`) veya 4 benzersiz şık kuralını bozması | Bozuk test oluşması | Sıkı `responseSchema` tanımı + sunucu tarafı doğrulama + otomatik 1 kez retry + atomik kayıt (hatada kayıt yok). |

| Kullanıcının Windows/tarayıcı ortamında Almanca TTS ses paketinin yüklü olmaması | "Dinle" butonunun sessiz kalması | `getVoices()` kontrolü ile kullanıcıya Almanca ses paketinin eksik olduğunu açıklayan Türkçe uyarı gösterilmesi. |

| Yapay zekâ üretim süresinin uzaması nedeniyle Admin'in butona art arda basması | Mükerrer API çağrısı ve kota tüketimi | Form submit anında butonun istemci tarafında devre dışı bırakılması ve 45 saniyelik `HttpClient` zaman aşımı. |

| SQL Server bağlantı veya şema eksikliği | Uygulama çalışma zamanı hatası | Global exception handler ile kullanıcı dostu hata sayfası + `TraceIdentifier` loglaması ve idempotent `schema.sql`. |

