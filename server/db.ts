// UC-01, UC-02, UC-03, UC-05 | KR-01, KR-02, KR-05, KR-10, KR-11, KR-12

import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export type CefrLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1';
export type QuestionType = 'grammar' | 'reading';

export const VALID_LEVELS: readonly CefrLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1'];

export interface ArticleSummary {
  id: number;
  level: CefrLevel;
  topic: string;
  title: string;
  wordCount: number;
  createdAtUtc: string;
  excerpt: string;
}

export interface QuestionPublic {
  id: number;
  displayOrder: number;
  questionType: QuestionType;
  questionText: string;
  options: [string, string, string, string];
}

export interface QuestionFull extends QuestionPublic {
  correctIndex: number;
  explanationTr: string;
}

export interface ArticleDetail {
  id: number;
  level: CefrLevel;
  topic: string;
  title: string;
  content: string;
  wordCount: number;
  createdAtUtc: string;
  questions: QuestionPublic[];
}

export interface NewQuestionInput {
  displayOrder: number;
  questionType: QuestionType;
  questionText: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanationTr: string;
}

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'german_reading_quiz.sqlite');
export const db = new DatabaseSync(dbPath);

db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

db.exec(`
  CREATE TABLE IF NOT EXISTS articles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    level TEXT NOT NULL CHECK(level IN ('A1','A2','B1','B2','C1')),
    topic TEXT NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    word_count INTEGER NOT NULL,
    created_at_utc TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_articles_level_created
    ON articles(level ASC, created_at_utc DESC, id DESC);

  CREATE TABLE IF NOT EXISTS questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    article_id INTEGER NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
    display_order INTEGER NOT NULL CHECK(display_order BETWEEN 1 AND 5),
    question_type TEXT NOT NULL CHECK(question_type IN ('grammar','reading')),
    question_text TEXT NOT NULL,
    option_a TEXT NOT NULL,
    option_b TEXT NOT NULL,
    option_c TEXT NOT NULL,
    option_d TEXT NOT NULL,
    correct_index INTEGER NOT NULL CHECK(correct_index BETWEEN 0 AND 3),
    explanation_tr TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS admin_config (
    id INTEGER PRIMARY KEY CHECK(id = 1),
    username TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    updated_at_utc TEXT NOT NULL
  );
`);

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function buildExcerpt(content: string): string {
  const normalized = content.replace(/\s+/g, ' ').trim();
  if (normalized.length <= 155) return normalized;
  return normalized.slice(0, 152).trimEnd() + '...';
}

export function createArticleWithQuestions(
  level: CefrLevel,
  topic: string,
  title: string,
  content: string,
  questions: NewQuestionInput[],
  createdAtUtc?: string,
): number {
  if (questions.length !== 5) {
    throw new Error('Makale tam olarak 5 soru ile kaydedilmelidir.');
  }

  const wordCount = countWords(content);
  const timestamp = createdAtUtc ?? new Date().toISOString();

  db.exec('BEGIN IMMEDIATE;');
  try {
    const insertArticle = db.prepare(`
      INSERT INTO articles (level, topic, title, content, word_count, created_at_utc)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const result = insertArticle.run(level, topic, title, content, wordCount, timestamp);
    const articleId = Number(result.lastInsertRowid);

    const insertQuestion = db.prepare(`
      INSERT INTO questions (
        article_id, display_order, question_type, question_text,
        option_a, option_b, option_c, option_d, correct_index, explanation_tr
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const q of questions) {
      insertQuestion.run(
        articleId,
        q.displayOrder,
        q.questionType,
        q.questionText,
        q.options[0],
        q.options[1],
        q.options[2],
        q.options[3],
        q.correctIndex,
        q.explanationTr,
      );
    }

    db.exec('COMMIT;');
    return articleId;
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

function seedInitialArticles(): void {
  const checkStmt = db.prepare('SELECT id FROM articles WHERE title = ? LIMIT 1');

  const a1Title = 'Mein Morgen in Berlin';
  if (!checkStmt.get(a1Title)) {
    const a1Content = [
      'Ich heiße Lukas und ich wohne in Berlin. Jeden Morgen stehe ich um sieben Uhr auf. Zuerst gehe ich ins Badezimmer und wasche mein Gesicht. Danach trinke ich eine Tasse Kaffee und esse ein Brötchen mit Käse.',
      'Um acht Uhr verlasse ich meine Wohnung. Ich gehe zu Fuß zur U-Bahn-Station, denn sie ist nicht weit entfernt. Im Zug lese ich oft eine kurze Nachricht auf meinem Handy oder höre ruhige Musik.',
      'Am Vormittag arbeite ich in einem kleinen Büro im Zentrum. Meine Kollegen sind sehr freundlich und wir sprechen oft zusammen über unsere Pläne für das Wochenende.',
    ].join('\n\n');

    createArticleWithQuestions(
      'A1',
      'Günlük Yaşam',
      a1Title,
      a1Content,
      [
        {
          displayOrder: 1,
          questionType: 'grammar',
          questionText: 'Welcher Artikel passt richtig? "Ich trinke ___ Tasse Kaffee."',
          options: ['eine', 'einen', 'ein', 'einer'],
          correctIndex: 0,
          explanationTr:
            '"die Tasse" (fincan) dişil (feminin) bir isimdir. "trinken" fiili Akkusativ (-i hali) gerektirir; dişil isimlerde belirsiz artikel Akkusativ hâlde "eine" olur.',
        },
        {
          displayOrder: 2,
          questionType: 'grammar',
          questionText: 'Welche Verbform ist im Text richtig? "Jeden Morgen ___ ich um sieben Uhr auf."',
          options: ['stehe', 'stehst', 'steht', 'stehen'],
          correctIndex: 0,
          explanationTr:
            'Özne "ich" (ben) olduğu için ayrılabilen "aufstehen" fiilinin kökü "stehe" olarak çekimlenir ve ön ek "auf" cümlenin sonuna gider.',
        },
        {
          displayOrder: 3,
          questionType: 'reading',
          questionText: 'Was isst Lukas zum Frühstück?',
          options: [
            'Ein Brötchen mit Käse',
            'Eine Suppe mit Brot',
            'Einen Kuchen mit Obst',
            'Ein Ei mit Schinken',
          ],
          correctIndex: 0,
          explanationTr:
            'Metnin ilk paragrafında "esse ein Brötchen mit Käse" (peynirli bir küçük ekmek yiyorum) ifadesi yer almaktadır.',
        },
        {
          displayOrder: 4,
          questionType: 'reading',
          questionText: 'Wie kommt Lukas zur U-Bahn-Station?',
          options: [
            'Er geht zu Fuß.',
            'Er fährt mit dem Fahrrad.',
            'Er nimmt ein Taxi.',
            'Er fährt mit dem Bus.',
          ],
          correctIndex: 0,
          explanationTr:
            'İkinci paragrafta "Ich gehe zu Fuß zur U-Bahn-Station" (Metro istasyonuna yürüyerek gidiyorum) cümlesi geçmektedir.',
        },
        {
          displayOrder: 5,
          questionType: 'reading',
          questionText: 'Wie sind die Kollegen von Lukas?',
          options: [
            'Sie sind sehr freundlich.',
            'Sie sind immer müde.',
            'Sie sind sehr streng.',
            'Sie sprechen nie miteinander.',
          ],
          correctIndex: 0,
          explanationTr:
            'Son paragrafta meslektaşları için "Meine Kollegen sind sehr freundlich" (Meslektaşlarım çok arkadaş canlısı) denilmektedir.',
        },
      ],
      '2026-11-20T09:00:00.000Z',
    );
  }

  const b1Title = 'Nachhaltiges Leben in deutschen Städten';
  if (!checkStmt.get(b1Title)) {
    const b1Content = [
      'In vielen deutschen Städten spielt das Thema Nachhaltigkeit heute eine immer größere Rolle. Immer mehr Menschen achten im Alltag darauf, weniger Plastik zu verbrauchen und Energie zu sparen. Besonders in Großstädten wie Freiburg, Hamburg oder München entstehen zahlreiche Initiativen, die umweltfreundliches Verhalten fördern.',
      'Ein wichtiger Bereich ist der Stadtverkehr. Viele Bürger lassen ihr Auto stehen und nutzen stattdessen das Fahrrad oder den öffentlichen Nahverkehr. Aus diesem Grund bauen die Gemeinden neue Fahrradwege und bieten günstigere Monatstickets für Busse und Bahnen an. Das reduziert nicht nur die Luftverschmutzung, sondern sorgt auch für ruhigere Wohnviertel.',
      'Darüber hinaus werden lokale Wochenmärkte immer beliebter. Dort kaufen die Bewohner frisches Obst und Gemüse aus der Region, weil Produkte mit kurzen Transportwegen das Klima deutlich weniger belasten. Kleine Veränderungen im Alltag können gemeinsam einen großen Unterschied machen.',
    ].join('\n\n');

    createArticleWithQuestions(
      'B1',
      'Çevre ve Şehir Yaşamı',
      b1Title,
      b1Content,
      [
        {
          displayOrder: 1,
          questionType: 'grammar',
          questionText: 'Welche Konjunktion passt in den Nebensatz? "Sie kaufen regionales Gemüse, ___ kurze Transportwege das Klima schützen."',
          options: ['weil', 'deshalb', 'trotzdem', 'sondern'],
          correctIndex: 0,
          explanationTr:
            'Boşluktan sonra çekimli fiil ("schützen") cümle sonuna gittiği için yan cümle bağlacı gerekir. Sebep bildiren "weil" (çünkü) fiili sona gönderir; "deshalb" ve "trotzdem" ise yan cümle bağlacı değildir.',
        },
        {
          displayOrder: 2,
          questionType: 'grammar',
          questionText: 'Welche Präposition steht im Text mit "achten"? "Viele Menschen achten im Alltag ___, weniger Plastik zu verbrauchen."',
          options: ['darauf', 'damit', 'dafür', 'daran'],
          correctIndex: 0,
          explanationTr:
            'Almancada "achten auf + Akkusativ" (bir şeye dikkat etmek) kalıbı kullanılır. Arkasından "zu + infinitiv" cümlesi geldiğinde "auf" edatı "darauf" zamir-zarfı ile birleştirilir.',
        },
        {
          displayOrder: 3,
          questionType: 'reading',
          questionText: 'Warum bauen viele deutsche Gemeinden neue Fahrradwege?',
          options: [
            'Um umweltfreundliche Mobilität statt des Autos zu unterstützen',
            'Weil öffentliche Busse in den Städten verboten wurden',
            'Damit mehr Touristen mit dem eigenen Auto anreisen',
            'Weil Wochenmärkte nur noch für Radfahrer geöffnet sind',
          ],
          correctIndex: 0,
          explanationTr:
            'İkinci paragrafta vatandaşların araba yerine bisiklet ve toplu taşımayı tercih etmesi nedeniyle belediyelerin yeni bisiklet yolları yaptığı belirtilmektedir.',
        },
        {
          displayOrder: 4,
          questionType: 'reading',
          questionText: 'Welchen Vorteil haben regionale Produkte vom Wochenmarkt laut dem Text?',
          options: [
            'Sie belasten das Klima durch kurze Transportwege weniger.',
            'Sie sind immer länger haltbar als Tiefkühlprodukte.',
            'Sie werden ausschließlich kostenlos abgegeben.',
            'Sie müssen aus anderen Ländern importiert werden.',
          ],
          correctIndex: 0,
          explanationTr:
            'Üçüncü paragrafta kısa taşıma mesafelerine sahip bölgesel ürünlerin iklimi belirgin şekilde daha az yorduğu ("das Klima deutlich weniger belasten") açıklanmaktadır.',
        },
        {
          displayOrder: 5,
          questionType: 'reading',
          questionText: 'Was ist die Hauptaussage des Artikels?',
          options: [
            'Alltägliche nachhaltige Entscheidungen vieler Bürger verbessern das Stadtklima.',
            'Nachhaltigkeit ist nur in kleinen Dörfern ohne Verkehr möglich.',
            'Großstädte können das Plastikproblem überhaupt nicht lösen.',
            'Öffentliche Verkehrsmittel sind teurer als der Unterhalt eines Autos.',
          ],
          correctIndex: 0,
          explanationTr:
            'Metin, şehirlerde yaşayan insanların günlük hayattaki küçük çevre dostu tercihlerinin (bisiklet, toplu taşıma, yerel pazarlar) birleşerek büyük bir fark yarattığını vurgulamaktadır.',
        },
      ],
      '2026-11-21T10:00:00.000Z',
    );
  }
}

seedInitialArticles();

export function normalizeLevel(input?: string | null): CefrLevel {
  const upper = (input ?? '').trim().toUpperCase();
  if ((VALID_LEVELS as readonly string[]).includes(upper)) {
    return upper as CefrLevel;
  }
  return 'A1';
}

export function listArticlesByLevel(level: CefrLevel): ArticleSummary[] {
  const stmt = db.prepare(`
    SELECT id, level, topic, title, content, word_count, created_at_utc
    FROM articles
    WHERE level = ?
    ORDER BY created_at_utc DESC, id DESC
  `);
  const rows = stmt.all(level) as Array<{
    id: number;
    level: CefrLevel;
    topic: string;
    title: string;
    content: string;
    word_count: number;
    created_at_utc: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    level: r.level,
    topic: r.topic,
    title: r.title,
    wordCount: r.word_count,
    createdAtUtc: r.created_at_utc,
    excerpt: buildExcerpt(r.content),
  }));
}

export function getArticleDetailById(id: number): ArticleDetail | null {
  const articleStmt = db.prepare(`
    SELECT id, level, topic, title, content, word_count, created_at_utc
    FROM articles
    WHERE id = ?
  `);
  const row = articleStmt.get(id) as
    | {
        id: number;
        level: CefrLevel;
        topic: string;
        title: string;
        content: string;
        word_count: number;
        created_at_utc: string;
      }
    | undefined;

  if (!row) return null;

  const qStmt = db.prepare(`
    SELECT id, display_order, question_type, question_text, option_a, option_b, option_c, option_d
    FROM questions
    WHERE article_id = ?
    ORDER BY display_order ASC
  `);
  const qRows = qStmt.all(id) as Array<{
    id: number;
    display_order: number;
    question_type: QuestionType;
    question_text: string;
    option_a: string;
    option_b: string;
    option_c: string;
    option_d: string;
  }>;

  return {
    id: row.id,
    level: row.level,
    topic: row.topic,
    title: row.title,
    content: row.content,
    wordCount: row.word_count,
    createdAtUtc: row.created_at_utc,
    questions: qRows.map((q) => ({
      id: q.id,
      displayOrder: q.display_order,
      questionType: q.question_type,
      questionText: q.question_text,
      options: [q.option_a, q.option_b, q.option_c, q.option_d],
    })),
  };
}

export function getQuestionsWithAnswersByArticleId(articleId: number): QuestionFull[] {
  const qStmt = db.prepare(`
    SELECT id, display_order, question_type, question_text,
           option_a, option_b, option_c, option_d, correct_index, explanation_tr
    FROM questions
    WHERE article_id = ?
    ORDER BY display_order ASC
  `);
  const qRows = qStmt.all(articleId) as Array<{
    id: number;
    display_order: number;
    question_type: QuestionType;
    question_text: string;
    option_a: string;
    option_b: string;
    option_c: string;
    option_d: string;
    correct_index: number;
    explanation_tr: string;
  }>;

  return qRows.map((q) => ({
    id: q.id,
    displayOrder: q.display_order,
    questionType: q.question_type,
    questionText: q.question_text,
    options: [q.option_a, q.option_b, q.option_c, q.option_d],
    correctIndex: q.correct_index,
    explanationTr: q.explanation_tr,
  }));
}

export interface AdminConfigRow {
  username: string;
  password_hash: string;
  updated_at_utc: string;
}

export function getAdminConfig(): AdminConfigRow | null {
  const stmt = db.prepare('SELECT username, password_hash, updated_at_utc FROM admin_config WHERE id = 1');
  const row = stmt.get() as AdminConfigRow | undefined;
  return row ?? null;
}

export function saveAdminConfigOnce(username: string, passwordHash: string): boolean {
  const stmt = db.prepare(`
    INSERT OR IGNORE INTO admin_config (id, username, password_hash, updated_at_utc)
    VALUES (1, ?, ?, ?)
  `);
  const res = stmt.run(username, passwordHash, new Date().toISOString());
  return Number(res.changes) === 1;
}
