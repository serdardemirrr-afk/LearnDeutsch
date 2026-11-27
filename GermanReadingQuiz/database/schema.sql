-- UC-01, UC-02, UC-03, UC-05 | KR-01, KR-02, KR-10, KR-11, KR-12
-- Idempotent SQL Server semasi ve baslangic (seed) verileri (A1 ve B1 ornek makaleler + 5'er soru)

IF DB_ID(N'GermanReadingQuizDb') IS NULL
BEGIN
    CREATE DATABASE [GermanReadingQuizDb];
END
GO

USE [GermanReadingQuizDb];
GO

IF OBJECT_ID(N'dbo.Articles', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Articles (
        Id INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_Articles PRIMARY KEY,
        [Level] NVARCHAR(2) NOT NULL,
        Topic NVARCHAR(100) NOT NULL,
        Title NVARCHAR(200) NOT NULL,
        Content NVARCHAR(MAX) NOT NULL,
        WordCount INT NOT NULL,
        CreatedAtUtc DATETIME2 NOT NULL CONSTRAINT DF_Articles_CreatedAtUtc DEFAULT SYSUTCDATETIME(),
        CONSTRAINT CK_Articles_Level CHECK ([Level] IN (N'A1', N'A2', N'B1', N'B2', N'C1')),
        CONSTRAINT CK_Articles_WordCount CHECK (WordCount > 0)
    );
END
GO

IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = N'IX_Articles_Level_CreatedAtUtc'
      AND object_id = OBJECT_ID(N'dbo.Articles')
)
BEGIN
    CREATE INDEX IX_Articles_Level_CreatedAtUtc
        ON dbo.Articles ([Level] ASC, CreatedAtUtc DESC);
END
GO

IF OBJECT_ID(N'dbo.Questions', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Questions (
        Id INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_Questions PRIMARY KEY,
        ArticleId INT NOT NULL,
        DisplayOrder INT NOT NULL,
        QuestionType NVARCHAR(20) NOT NULL,
        QuestionText NVARCHAR(500) NOT NULL,
        OptionA NVARCHAR(300) NOT NULL,
        OptionB NVARCHAR(300) NOT NULL,
        OptionC NVARCHAR(300) NOT NULL,
        OptionD NVARCHAR(300) NOT NULL,
        CorrectIndex INT NOT NULL,
        ExplanationTr NVARCHAR(1000) NOT NULL,
        CONSTRAINT FK_Questions_Articles FOREIGN KEY (ArticleId)
            REFERENCES dbo.Articles(Id) ON DELETE CASCADE,
        CONSTRAINT CK_Questions_DisplayOrder CHECK (DisplayOrder BETWEEN 1 AND 5),
        CONSTRAINT CK_Questions_QuestionType CHECK (QuestionType IN (N'grammar', N'reading')),
        CONSTRAINT CK_Questions_CorrectIndex CHECK (CorrectIndex BETWEEN 0 AND 3)
    );
END
GO

IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = N'IX_Questions_ArticleId_DisplayOrder'
      AND object_id = OBJECT_ID(N'dbo.Questions')
)
BEGIN
    CREATE INDEX IX_Questions_ArticleId_DisplayOrder
        ON dbo.Questions (ArticleId ASC, DisplayOrder ASC);
END
GO

-- Seed 1: A1 Ornek Makale ve 5 Soru
IF NOT EXISTS (SELECT 1 FROM dbo.Articles WHERE Title = N'Mein Morgen in Berlin' AND [Level] = N'A1')
BEGIN
    DECLARE @A1ArticleId INT;

    INSERT INTO dbo.Articles ([Level], Topic, Title, Content, WordCount, CreatedAtUtc)
    VALUES (
        N'A1',
        N'Günlük Yaşam',
        N'Mein Morgen in Berlin',
        N'Ich heiße Lukas und ich wohne in Berlin. Jeden Morgen stehe ich um sieben Uhr auf. Zuerst gehe ich ins Badezimmer und wasche mein Gesicht. Danach trinke ich eine Tasse Kaffee und esse ein Brötchen mit Käse.' + CHAR(13) + CHAR(10) + CHAR(13) + CHAR(10) +
        N'Um acht Uhr verlasse ich meine Wohnung. Ich gehe zu Fuß zur U-Bahn-Station, denn sie ist nicht weit entfernt. Im Zug lese ich oft eine kurze Nachricht auf meinem Handy oder höre ruhige Musik.' + CHAR(13) + CHAR(10) + CHAR(13) + CHAR(10) +
        N'Am Vormittag arbeite ich in einem kleinen Büro im Zentrum. Meine Kollegen sind sehr freundlich und wir sprechen oft zusammen über unsere Pläne für das Wochenende.',
        97,
        '2026-11-20T09:00:00'
    );

    SET @A1ArticleId = SCOPE_IDENTITY();

    INSERT INTO dbo.Questions (ArticleId, DisplayOrder, QuestionType, QuestionText, OptionA, OptionB, OptionC, OptionD, CorrectIndex, ExplanationTr)
    VALUES
    (@A1ArticleId, 1, N'grammar', N'Welcher Artikel passt richtig? "Ich trinke ___ Tasse Kaffee."',
        N'eine', N'einen', N'ein', N'einer', 0,
        N'"die Tasse" (fincan) dişil (feminin) bir isimdir. "trinken" fiili Akkusativ (-i hali) gerektirir; dişil isimlerde belirsiz artikel Akkusativ hâlde "eine" olur.'),
    (@A1ArticleId, 2, N'grammar', N'Welche Verbform ist im Text richtig? "Jeden Morgen ___ ich um sieben Uhr auf."',
        N'stehst', N'stehe', N'steht', N'stehen', 1,
        N'Özne "ich" (ben) olduğu için ayrılabilen "aufstehen" fiilinin kökü "stehe" olarak çekimlenir ve ön ek "auf" cümlenin sonuna gider.'),
    (@A1ArticleId, 3, N'reading', N'Was isst Lukas zum Frühstück?',
        N'Eine Suppe mit Brot', N'Einen Kuchen mit Obst', N'Ein Brötchen mit Käse', N'Ein Ei mit Schinken', 2,
        N'Metnin ilk paragrafında "esse ein Brötchen mit Käse" (peynirli bir küçük ekmek yiyorum) ifadesi yer almaktadır.'),
    (@A1ArticleId, 4, N'reading', N'Wie kommt Lukas zur U-Bahn-Station?',
        N'Er fährt mit dem Fahrrad.', N'Er geht zu Fuß.', N'Er nimmt ein Taxi.', N'Er fährt mit dem Bus.', 1,
        N'İkinci paragrafta "Ich gehe zu Fuß zur U-Bahn-Station" (Metro istasyonuna yürüyerek gidiyorum) cümlesi geçmektedir.'),
    (@A1ArticleId, 5, N'reading', N'Wie sind die Kollegen von Lukas?',
        N'Sie sind immer müde.', N'Sie sind sehr streng.', N'Sie sprechen nie miteinander.', N'Sie sind sehr freundlich.', 3,
        N'Son paragrafta meslektaşları için "Meine Kollegen sind sehr freundlich" (Meslektaşlarım çok arkadaş canlısı) denilmektedir.');
END
GO

-- Seed 2: B1 Ornek Makale ve 5 Soru
IF NOT EXISTS (SELECT 1 FROM dbo.Articles WHERE Title = N'Nachhaltiges Leben in deutschen Städten' AND [Level] = N'B1')
BEGIN
    DECLARE @B1ArticleId INT;

    INSERT INTO dbo.Articles ([Level], Topic, Title, Content, WordCount, CreatedAtUtc)
    VALUES (
        N'B1',
        N'Çevre ve Şehir Yaşamı',
        N'Nachhaltiges Leben in deutschen Städten',
        N'In vielen deutschen Städten spielt das Thema Nachhaltigkeit heute eine immer größere Rolle. Immer mehr Menschen achten im Alltag darauf, weniger Plastik zu verbrauchen und Energie zu sparen. Besonders in Großstädten wie Freiburg, Hamburg oder München entstehen zahlreiche Initiativen, die umweltfreundliches Verhalten fördern.' + CHAR(13) + CHAR(10) + CHAR(13) + CHAR(10) +
        N'Ein wichtiger Bereich ist der Stadtverkehr. Viele Bürger lassen ihr Auto stehen und nutzen stattdessen das Fahrrad oder den öffentlichen Nahverkehr. Aus diesem Grund bauen die Gemeinden neue Fahrradwege und bieten günstigere Monatstickets für Busse und Bahnen an. Das reduziert nicht nur die Luftverschmutzung, sondern sorgt auch für ruhigere Wohnviertel.' + CHAR(13) + CHAR(10) + CHAR(13) + CHAR(10) +
        N'Darüber hinaus werden lokale Wochenmärkte immer beliebter. Dort kaufen die Bewohner frisches Obst und Gemüse aus der Region, weil Produkte mit kurzen Transportwegen das Klima deutlich weniger belasten. Kleine Veränderungen im Alltag können gemeinsam einen großen Unterschied machen.',
        131,
        '2026-11-21T10:00:00'
    );

    SET @B1ArticleId = SCOPE_IDENTITY();

    INSERT INTO dbo.Questions (ArticleId, DisplayOrder, QuestionType, QuestionText, OptionA, OptionB, OptionC, OptionD, CorrectIndex, ExplanationTr)
    VALUES
    (@B1ArticleId, 1, N'grammar', N'Welche Konjunktion passt in den Nebensatz? "Sie kaufen regionales Gemüse, ___ kurze Transportwege das Klima schützen."',
        N'deshalb', N'weil', N'trotzdem', N'sondern', 1,
        N'Boşluktan sonra çekimli fiil ("schützen") cümle sonuna gittiği için yan cümle bağlacı gerekir. Sebep bildiren "weil" (çünkü) fiili sona gönderir.'),
    (@B1ArticleId, 2, N'grammar', N'Welche Präposition steht im Text mit "achten"? "Viele Menschen achten im Alltag ___, weniger Plastik zu verbrauchen."',
        N'darauf', N'damit', N'dafür', N'daran', 0,
        N'Almancada "achten auf + Akkusativ" (bir şeye dikkat etmek) kalıbı kullanılır. Arkasından "zu + infinitiv" cümlesi geldiğinde "auf" edatı "darauf" zamir-zarfı ile birleştirilir.'),
    (@B1ArticleId, 3, N'reading', N'Warum bauen viele deutsche Gemeinden neue Fahrradwege?',
        N'Weil öffentliche Busse in den Städten verboten wurden', N'Damit mehr Touristen mit dem eigenen Auto anreisen', N'Um umweltfreundliche Mobilität statt des Autos zu unterstützen', N'Weil Wochenmärkte nur noch für Radfahrer geöffnet sind', 2,
        N'İkinci paragrafta vatandaşların araba yerine bisiklet ve toplu taşımayı tercih etmesi nedeniyle belediyelerin yeni bisiklet yolları yaptığı belirtilmektedir.'),
    (@B1ArticleId, 4, N'reading', N'Welchen Vorteil haben regionale Produkte vom Wochenmarkt laut dem Text?',
        N'Sie sind immer länger haltbar als Tiefkühlprodukte.', N'Sie werden ausschließlich kostenlos abgegeben.', N'Sie müssen aus anderen Ländern importiert werden.', N'Sie belasten das Klima durch kurze Transportwege weniger.', 3,
        N'Üçüncü paragrafta kısa taşıma mesafelerine sahip bölgesel ürünlerin iklimi belirgin şekilde daha az yorduğu açıklanmaktadır.'),
    (@B1ArticleId, 5, N'reading', N'Was ist die Hauptaussage des Artikels?',
        N'Alltägliche nachhaltige Entscheidungen vieler Bürger verbessern das Stadtklima.', N'Nachhaltigkeit ist nur in kleinen Dörfern ohne Verkehr möglich.', N'Großstädte können das Plastikproblem überhaupt nicht lösen.', N'Öffentliche Verkehrsmittel sind teurer als der Unterhalt eines Autos.', 0,
        N'Metin, şehirlerde yaşayan insanların günlük hayattaki küçük çevre dostu tercihlerinin birleşerek büyük bir fark yarattığını vurgulamaktadır.');
END
GO
