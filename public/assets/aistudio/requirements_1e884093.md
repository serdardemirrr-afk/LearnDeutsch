\# Gereksinim Spesifikasyonu (Requirements)



\## 1. Problem Tanımı

Almanca öğrenen Türk öğrencilerin kendi dil seviyelerine (A1–C1) uygun güncel okuma parçalarına, sesli telaffuz desteğine ve anında geri bildirim sunan gramer/okuduğunu anlama testlerine ücretsiz, kayıt gerektirmeyen tek bir platform üzerinden erişememesi.



\---



\## 2. Kullanıcı Profilleri (Aktörler)



| Aktör | Tanım | Kimlik Doğrulama | Temel Amaç |

| :--- | :--- | :--- | :--- |

| \*\*Anonim Öğrenci (Öğrenci)\*\* | Almanca öğrenen, Türkçe arayüz kullanan son kullanıcı. | Yok (giriş yapmadan erişir). | Kendi CEFR seviyesine uygun Almanca makaleleri okumak, sesli dinlemek ve 5 soruluk testi çözerek hatalarını Türkçe açıklamalarla öğrenmek. |

| \*\*İçerik Yöneticisi (Admin)\*\* | Platforma yapay zekâ destekli yeni okuma parçası ve test ekleyen tek yetkili kişi. | Var (Kullanıcı adı ve şifre ile oturum açar). | Seviye, konu ve kelime sayısı belirleyerek yapay zekâya Almanca makale ve 5 adet çoktan seçmeli soru ürettirmek ve kalıcı olarak kaydetmek. |



\---



\## 3. Kullanım Senaryoları (Use Cases)



\### UC-01: Seviyeye Göre Makale Listeleme

\* \*\*Aktör:\*\* Anonim Öğrenci

\* \*\*Hedef:\*\* Seçtiği CEFR seviyesindeki (A1, A2, B1, B2, C1) makaleleri en yeniden en eskiye sıralı görmek.

\* \*\*Ana Akış:\*\*

&#x20; 1. Öğrenci ana sayfaya girer ve hedeflediği dil seviyesini (A1–C1) seçer.

&#x20; 2. Sistem seçilen seviyeye ait makaleleri oluşturulma tarihine göre yeniden eskiye doğru listeler (başlık, seviye etiketi, yaklaşık/gerçek kelime sayısı veya özet bilgisi).

\* \*\*Alternatif / Hata Akışları:\*\*

&#x20; \* \*\*A1 (Kayıt Yok):\*\* Seçilen seviyede sistemde hiç makale yoksa sistem boş liste yerine \*"Bu seviyede henüz makale yok"\* mesajını gösterir.

&#x20; \* \*\*A2 (Geçersiz Seviye Parametresi):\*\* Desteklenmeyen bir seviye kodu talep edilirse sistem varsayılan olarak A1 seviyesini gösterir veya geçerli seviye seçimine yönlendirir \*(Varsayım: Geçersiz veya boş seviye parametresinde varsayılan olarak A1 seçili gelir).\*



\### UC-02: Makale Okuma ve Sesli Dinleme (TTS)

\* \*\*Aktör:\*\* Anonim Öğrenci

\* \*\*Hedef:\*\* Seçtiği makalenin Almanca metnini okumak ve telaffuzunu ücretsiz olarak tarayıcı üzerinden dinlemek.

\* \*\*Ana Akış:\*\*

&#x20; 1. Öğrenci listeden bir makaleye tıklar.

&#x20; 2. Sistem makale başlığını, seviyesini, Almanca gövde metnini, "Dinle" / "Durdur" kontrollerini ve altında 5 soruluk test formunu görüntüler.

&#x20; 3. Öğrenci "Dinle" düğmesine basar; sistem metni cümlelere bölerek Almanca (`de-DE`) ses sentezi ile sırayla seslendirir.

&#x20; 4. Öğrenci dilediği an "Durdur" düğmesine basarak okumayı sonlandırabilir.

\* \*\*Alternatif / Hata Akışları:\*\*

&#x20; \* \*\*A1 (Makale Bulunamadı):\*\* Olmayan bir makale kimliği ile erişim istendiğinde sistem 404 (Bulunamadı) sayfası/mesajı döner.

&#x20; \* \*\*A2 (Tarayıcıda Almanca Ses Yok):\*\* Kullanıcının cihazında/tarayıcısında `de-DE` dilini destekleyen ses motoru bulunamazsa veya Web Speech API desteklenmiyorsa sistem kullanıcıya anlaşılır Türkçe bir uyarı mesajı gösterir ve sayfa çökmeden okuma/test işlevleri çalışmaya devam eder.



\### UC-03: Test Çözme ve Anında Geri Bildirim Alma

\* \*\*Aktör:\*\* Anonim Öğrenci

\* \*\*Hedef:\*\* Okuduğu makale ile ilgili 2 gramer ve 3 okuduğunu anlama sorusunu cevaplayıp doğru/yanlış sonuçlarını ve Türkçe açıklamalarını görmek.

\* \*\*Ana Akış:\*\*

&#x20; 1. Öğrenci 5 sorunun tamamı için 4 şıktan birini işaretler ve "Testi Tamamla" (gönder) düğmesine basar.

&#x20; 2. Sistem tüm soruların işaretlendiğini ve güvenlik belirtecini doğrular.

&#x20; 3. Sistem cevapları sunucu tarafında değerlendirir; öğrencinin skorunu (örn. `4 / 5`), her soru için seçtiği şıkkı, doğru şıkkı ve Türkçe açıklamayı ekranda gösterir.

&#x20; 4. Öğrenci "Tekrar Çöz" düğmesine basarak testi sıfırlanmış halde yeniden çözebilir.

\* \*\*Alternatif / Hata Akışları:\*\*

&#x20; \* \*\*A1 (Cevapsız Soru):\*\* Öğrenci 5 sorudan en az birini boş bırakarak formu gönderirse sistem değerlendirme yapmaz; eksik kalan soruları görsel olarak vurgular, seçilmiş mevcut cevapları korur ve uyarı mesajı gösterir.

&#x20; \* \*\*A2 (Skor Saklanmama):\*\* Öğrenci skoru veritabanına kaydedilmez; yalnızca o anki HTTP yanıtında gösterilir.



\### UC-04: Admin Oturum Açma ve Kapatma

\* \*\*Aktör:\*\* İçerik Yöneticisi (Admin)

\* \*\*Hedef:\*\* Yetkisiz erişime kapalı içerik üretim ekranına erişmek için kimlik doğrulaması yapmak.

\* \*\*Ana Akış:\*\*

&#x20; 1. Admin yönetim paneli adresine (`/Admin`) gider.

&#x20; 2. Oturumu yoksa sistem giriş ekranına yönlendirir.

&#x20; 3. Admin geçerli kullanıcı adı ve şifresini girerek formu gönderir.

&#x20; 4. Sistem kimlik bilgilerini doğrular, güvenli (`HttpOnly`) oturum çerezi oluşturur ve Admin içerik üretim paneline yönlendirir.

&#x20; 5. Admin "Çıkış Yap" işlemiyle oturumunu sonlandırabilir.

\* \*\*Alternatif / Hata Akışları:\*\*

&#x20; \* \*\*A1 (Hatalı Kimlik Bilgisi):\*\* Kullanıcı adı veya şifre yanlışsa sistem girişi reddeder ve Türkçe hata mesajı gösterir.

&#x20; \* \*\*A2 (Yetkisiz Erişim):\*\* Oturum açmamış herhangi bir kullanıcı doğrudan üretim uç noktasına GET veya POST isteği gönderirse sistem isteği engeller ve giriş sayfasına yönlendirir.



\### UC-05: Yapay Zekâ ile Makale ve Soru Üretip Kaydetme

\* \*\*Aktör:\*\* İçerik Yöneticisi (Admin)

\* \*\*Hedef:\*\* Belirlediği seviye, konu ve kelime sayısına uygun Almanca makale ile 5 soruyu (2 gramer + 3 okuduğunu anlama) yapay zekâya ürettirip tek işlem bütünlüğünde veritabanına kaydetmek.

\* \*\*Ana Akış:\*\*

&#x20; 1. Oturum açmış Admin; Seviye (`A1`–`C1`), Konu (`3–100` karakter) ve Yaklaşık Kelime Sayısı (`50–600`) alanlarını doldurur ve "Üret ve Kaydet" düğmesine basar.

&#x20; 2. Sistem girdi kurallarını sunucu tarafında doğrular.

&#x20; 3. Sistem yapay zekâ servisine yapılandırılmış JSON şeması beklentisiyle istek gönderir.

&#x20; 4. Dönen yanıtın iş kurallarına uygunluğunu (başlık, metin, tam 5 soru, 2 gramer + 3 okuduğunu anlama, her soruda 4 farklı şık, geçerli doğru şık indeksi ve Türkçe açıklama) sunucuda doğrular.

&#x20; 5. Sistem her sorunun şıklarını kaydetmeden önce sunucuda rastgele karıştırır (doğru şık indeksini yeni sıraya göre günceller).

&#x20; 6. Sistem makaleyi ve 5 soruyu tek bir veritabanı transaction'ı içinde kaydeder ve Admin'e başarı mesajı (ve oluşturulan makaleye önizleme bağlantısı) gösterir. Aynı konuda tekrar üretim yapılması serbesttir.

\* \*\*Alternatif / Hata Akışları:\*\*

&#x20; \* \*\*A1 (Geçersiz Form Girdisi):\*\* Konu 3 karakterden kısa/100 karakterden uzunsa veya kelime sayısı 50–600 aralığı dışındaysa yapay zekâ çağrısı yapılmadan Türkçe doğrulama hatası gösterilir.

&#x20; \* \*\*A2 (Yapay Zekâ Şema/Kural İhlali):\*\* Yapay zekâdan gelen JSON eksik veya soru dağılımı/şık kuralı hatalıysa sistem otomatik olarak en fazla 1 kez yeniden dener. İkinci deneme de başarısız olursa veritabanına hiçbir kayıt yazılmaz ve Admin'e Türkçe hata mesajı gösterilir.

&#x20; \* \*\*A3 (Kota, Zaman Aşımı veya Güvenlik Filtresi):\*\* Dış servis `429` (kota aşımı), zaman aşımı veya güvenlik filtresi engeli dönerse yeniden deneme yapılmadan/uygun şekilde kesilerek veritabanına hiçbir kayıt yazılmaz ve duruma özel anlaşılır Türkçe hata mesajı gösterilir.



\---



\## 4. Kabul Kriterleri (Acceptance Criteria)



\* \*\*KR-01 (Seviye Filtreleme ve Sıralama - UC-01):\*\*

&#x20; \* \*\*Given\*\* veritabanında farklı seviyelerde ve farklı tarihlerde eklenmiş makaleler varken,

&#x20; \* \*\*When\*\* anonim öğrenci `B1` seviyesini seçtiğinde,

&#x20; \* \*\*Then\*\* yalnızca `B1` seviyesindeki makaleler en yeniden en eskiye doğru listelenir ve diğer seviyelerdeki makaleler gösterilmez.

\* \*\*KR-02 (Boş Seviye Durumu - UC-01):\*\*

&#x20; \* \*\*Given\*\* veritabanında `C1` seviyesinde hiç makale bulunmuyorken,

&#x20; \* \*\*When\*\* anonim öğrenci `C1` seviyesini seçtiğinde,

&#x20; \* \*\*Then\*\* ekranda \*"Bu seviyede henüz makale yok"\* mesajı görüntülenir.

\* \*\*KR-03 (Makale Detay ve Sesli Okuma / Durdurma - UC-02):\*\*

&#x20; \* \*\*Given\*\* öğrenci bir makale detay sayfasındayken ve tarayıcıda Almanca (`de-DE`) ses desteği mevcutken,

&#x20; \* \*\*When\*\* "Dinle" düğmesine tıkladığında,

&#x20; \* \*\*Then\*\* makale metni cümlelere bölünerek `de-DE` diliyle sesli okunmaya başlar ve "Durdur" düğmesine basıldığında seslendirme anında durur.

\* \*\*KR-04 (Almanca Ses Desteği Yokluğu Uyarısı - UC-02):\*\*

&#x20; \* \*\*Given\*\* öğrencinin tarayıcısında `de-DE` ses paketi veya Web Speech API bulunmuyorken,

&#x20; \* \*\*When\*\* öğrenci sayfa yüklendiğinde veya "Dinle" düğmesine tıkladığında,

&#x20; \* \*\*Then\*\* ekranda Almanca ses desteğinin bulunmadığını bildiren Türkçe bir uyarı mesajı gösterilir ve okuma/test alanları çalışmaya devam eder.

\* \*\*KR-05 (Test Değerlendirme ve Geri Bildirim - UC-03):\*\*

&#x20; \* \*\*Given\*\* öğrenci makale sayfasındaki 5 sorunun tamamını işaretlediğinde,

&#x20; \* \*\*When\*\* testi gönderdiğinde,

&#x20; \* \*\*Then\*\* sunucu cevapları değerlendirir; toplam doğru sayısını, her soru için öğrencinin seçimini, doğru cevabı ve Türkçe açıklamayı gösterir, veritabanına skor yazmaz ve "Tekrar Çöz" seçeneği sunar.

\* \*\*KR-06 (Cevapsız Soru Kontrolü - UC-03):\*\*

&#x20; \* \*\*Given\*\* öğrenci 5 sorudan en az birini boş bıraktığında,

&#x20; \* \*\*When\*\* formu göndermeye çalıştığında,

&#x20; \* \*\*Then\*\* test puanlanmaz, boş bırakılan sorular görsel olarak vurgulanır, dolu soruların seçimleri korunur ve Türkçe uyarı mesajı gösterilir.

\* \*\*KR-07 (Yetkisiz Admin Erişimi Engeli - UC-04):\*\*

&#x20; \* \*\*Given\*\* oturum açmamış bir kullanıcı varken,

&#x20; \* \*\*When\*\* `/Admin` veya içerik üretim yollarına doğrudan istek gönderdiğinde,

&#x20; \* \*\*Then\*\* sistem isteği reddeder ve kullanıcıyı Admin giriş sayfasına yönlendirir.

\* \*\*KR-08 (Admin Girişi ve Çerez Güvenliği - UC-04):\*\*

&#x20; \* \*\*Given\*\* Admin giriş sayfasında doğru kullanıcı adı ve şifre girildiğinde,

&#x20; \* \*\*When\*\* giriş formu gönderildiğinde,

&#x20; \* \*\*Then\*\* `HttpOnly` bayraklı oturum çerezi oluşturulur ve kullanıcı içerik üretim paneline yönlendirilir; hatalı bilgide ise giriş reddedilip Türkçe hata mesajı gösterilir.

\* \*\*KR-09 (Admin Girdi Doğrulama - UC-05):\*\*

&#x20; \* \*\*Given\*\* oturum açmış Admin içerik üretim formundayken,

&#x20; \* \*\*When\*\* konu 3 karakterden kısa/100 karakterden uzun veya kelime sayısı 50'den küçük/600'den büyük girilip gönderildiğinde,

&#x20; \* \*\*Then\*\* dış yapay zekâ servisine istek atılmaz ve ekranda Türkçe doğrulama hatası gösterilir.

\* \*\*KR-10 (Başarılı Üretim, Şık Karıştırma ve Atomik Kayıt - UC-05):\*\*

&#x20; \* \*\*Given\*\* oturum açmış Admin geçerli parametrelerle (örn. seviye `A2`, konu `"Im Supermarkt"`, kelime `150`) "Üret ve Kaydet" dediğinde,

&#x20; \* \*\*When\*\* yapay zekâ şemaya uygun 1 makale ve 5 soru (2 gramer, 3 okuduğunu anlama, her biri 4 farklı şıklı) döndürdüğünde,

&#x20; \* \*\*Then\*\* sunucu her sorunun şıklarını karıştırıp doğru şık indeksini günceller, makale ve 5 soruyu tek transaction içinde veritabanına kaydeder ve başarı mesajı gösterir.

\* \*\*KR-11 (Geçersiz AI Yanıtında 1 Kez Tekrar ve Atomik Geri Alma - UC-05):\*\*

&#x20; \* \*\*Given\*\* yapay zekâ ilk denemede iş kurallarına aykırı (örneğin 4 soru veya aynı metinli iki şık içeren) yanıt döndürdüğünde,

&#x20; \* \*\*When\*\* sunucu doğrulaması başarısız olduğunda,

&#x20; \* \*\*Then\*\* sistem otomatik olarak 1 kez daha yapay zekâ çağrısı yapar; ikinci deneme de geçersizse veritabanına hiçbir kayıt eklemez ve Türkçe hata mesajı gösterir.

\* \*\*KR-12 (Dış Servis Hatalarında Güvenli Hata Yönetimi - UC-05):\*\*

&#x20; \* \*\*Given\*\* yapay zekâ servisi kota aşımı (`429`), zaman aşımı veya güvenlik filtresi engeli döndürdüğünde,

&#x20; \* \*\*When\*\* üretim işlemi kesildiğinde,

&#x20; \* \*\*Then\*\* veritabanına kısmi veya boş kayıt yazılmaz ve Admin'e hatanın nedenini açıklayan Türkçe mesaj gösterilir.

\* \*\*KR-13 (XSS ve CSRF Güvenliği - UC-03, UC-04, UC-05):\*\*

&#x20; \* \*\*Given\*\* yapay zekâdan dönen metinlerde veya kullanıcı girdilerinde `<script>` gibi HTML/JS etiketleri bulunduğunda,

&#x20; \* \*\*When\*\* içerik ekranda render edildiğinde veya form POST edildiğinde,

&#x20; \* \*\*Then\*\* tüm çıktılar otomatik HTML-encode edilir (ham HTML çalıştırılmaz) ve tüm POST istekleri geçerli antiforgery token olmadan reddedilir.

\* \*\*KR-14 (Yapılandırılmış ve Güvenli Loglama - Sistem Geneli):\*\*

&#x20; \* \*\*Given\*\* uygulama çalışırken başlangıç, HTTP istekleri, admin girişi, AI çağrıları, doğrulama/kayıt işlemleri ve beklenmeyen hatalar gerçekleştiğinde,

&#x20; \* \*\*When\*\* log kayıtları incelendiğinde,

&#x20; \* \*\*Then\*\* tüm kayıtlar zaman damgalı ve tek satır formatında yazılır; beklenmeyen hatalar `TraceIdentifier` içerir ve API anahtarı, admin şifresi veya oturum çerezi hiçbir log satırında yer almaz.



\---



\## 5. Fonksiyonel Olmayan Gereksinimler (NFR)



\* \*\*NFR-01 (Dil ve Yerelleştirme):\*\* Tüm kullanıcı arayüzü metinleri, uyarılar, butonlar ve soru açıklamaları akıcı ve doğru Türkçe olmalıdır. Okuma parçaları ve soru kökleri/şıkları hedef Almanca dilinde (`de-DE`) olmalıdır.

\* \*\*NFR-02 (Maliyet Etkinliği):\*\* Sesli okuma özelliği sıfır API maliyetiyle istemci tarafında (tarayıcı yerleşik motoru) çalışmalıdır.

\* \*\*NFR-03 (Veri Bütünlüğü):\*\* Makale ve ona bağlı 5 soru birbirinden ayrılmaz bir bütündür; kısmi kayıt (sorusuz makale veya 5'ten az sorulu makale) veritabanında asla oluşmamalıdır.

\* \*\*NFR-04 (Güvenlik ve Gizlilik):\*\* Üçüncü parti AI API anahtarı kaynak kodda, versiyon kontrolünde, istemci tarafında ve uygulama loglarında kesinlikle bulunmamalıdır.

\* \*\*NFR-05 (Kurulum ve Çalıştırılabilirlik):\*\* Proje harici kompleks bağımlılıklar (Node.js build araçları, harici CSS derleyicileri, Docker zorunluluğu vb.) gerektirmeden Windows ortamında doğrudan .NET CLI ve yerel SQL Server ile ayağa kalkabilmelidir.

\* \*\*NFR-06 (Performans ve Zaman Aşımı):\*\* Yapay zekâ içerik üretim istekleri sonsuz beklemeye girmemeli, makul bir üst süre sınırıyla (örn. 45 saniye) korunmalıdır \*(Varsayım: Ağ gecikmeleri ve LLM üretim süresi dikkate alınarak istek başına 45 saniye zaman aşımı belirlenmiştir).\*



\---



\## 6. Kapsam ve Kapsam Dışı



\### Kapsam Dahilinde

\* Anonim öğrenciler için A1–C1 seviye seçimi ve yeniden eskiye makale listeleme.

\* Almanca makale okuma ve tarayıcı tabanlı cümle bazlı sesli dinleme / durdurma.

\* 5 soruluk (2 gramer + 3 okuduğunu anlama) test çözme, sunucu tarafı değerlendirme, Türkçe açıklamalı sonuç gösterimi ve "Tekrar Çöz" akışı.

\* Tek admin için kullanıcı adı/şifre ile cookie tabanlı giriş ve çıkış.

\* Admin için seviye, konu ve kelime sayısı girerek Gemini API üzerinden yapılandırılmış içerik üretme, şık karıştırma ve veritabanına kaydetme.

\* İdempotent veritabanı kurulum betiği ve başlangıç (seed) verileri (A1 ve B1 örnek makaleleri).



\### Kapsam Dışı

\* Öğrenci üyeliği, kayıt olma, profil yönetimi veya öğrenci girişi.

\* Öğrenci test skorlarının, ilerlemesinin veya geçmişinin veritabanında saklanması.

\* Admin panelinde mevcut makaleleri listeleme, düzenleme, silme veya yeniden üretme ekranları.

\* Makaleler için taslak/yayın onayı iş akışı (üretilen makale anında yayındadır).

\* Çoklu admin hesabı veya rol/yetki matrisi.

\* Kelime üzerine tıklayınca açılan sözlük, satır içi çeviri veya kelime defteri özellikleri.

