// UC-01..UC-05 | KR-01..KR-14: Express sunucusu, API rotalari, guvenlik katmanlari ve Vite servis entegrasyonu

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  claimFirstRunAdmin,
  clearAdminSessionCookie,
  getAuthenticatedAdmin,
  getDefaultAdminUsername,
  isFirstRunSetupRequired,
  requireAdmin,
  requireCsrfHeader,
  setAdminSessionCookie,
  verifyAdminCredentials,
} from './server/auth.ts';
import {
  VALID_LEVELS,
  type CefrLevel,
  createArticleWithQuestions,
  getArticleDetailById,
  getQuestionsWithAnswersByArticleId,
  listArticlesByLevel,
  normalizeLevel,
} from './server/db.ts';
import { GEMINI_MODEL, GeminiGenerationError, generateArticleWithGemini } from './server/gemini.ts';
import { logEvent } from './server/logger.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  // KR-14: Tek satir HTTP istek loglama middleware'i
  app.use((req: Request, res: Response, next: NextFunction) => {
    const start = Date.now();
    res.on('finish', () => {
      if (req.path.startsWith('/api')) {
        logEvent('INFO', 'HttpRequest', {
          Method: req.method,
          Path: req.path,
          StatusCode: res.statusCode,
          ElapsedMs: Date.now() - start,
        });
      }
    });
    next();
  });

  // UC-01 | KR-01, KR-02: Seviyeye gore makale listeleme
  app.get('/api/articles', (req: Request, res: Response) => {
    const levelParam = typeof req.query.level === 'string' ? req.query.level : 'A1';
    const level = normalizeLevel(levelParam);
    const articles = listArticlesByLevel(level);
    res.json({ level, articles });
  });

  // UC-02 | KR-03: Makale detayi (cevap anahtari gizli)
  app.get('/api/articles/:id', (req: Request, res: Response) => {
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(404).json({ error: 'Aradığınız makale bulunamadı.' });
      return;
    }

    const article = getArticleDetailById(id);
    if (!article) {
      res.status(404).json({ error: 'Aradığınız makale bulunamadı.' });
      return;
    }

    res.json(article);
  });

  // UC-03 | KR-05, KR-06: Sunucu tarafi test degerlendirme (skor veritabanina yazilmaz)
  app.post('/api/articles/:id/evaluate', requireCsrfHeader, (req: Request, res: Response) => {
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(404).json({ error: 'Değerlendirilecek makale bulunamadı.' });
      return;
    }

    const questions = getQuestionsWithAnswersByArticleId(id);
    if (questions.length === 0) {
      res.status(404).json({ error: 'Değerlendirilecek makale bulunamadı.' });
      return;
    }

    const rawAnswers = req.body?.answers;
    if (!rawAnswers || typeof rawAnswers !== 'object') {
      logEvent('WARN', 'ValidationFailed', { Context: 'EvaluateQuiz', Reason: 'MissingAnswersPayload' });
      res.status(400).json({
        error: 'Lütfen testi tamamlamak için tüm 5 soruyu cevaplayın.',
        missingQuestionIds: questions.map((q) => q.id),
      });
      return;
    }

    const missingQuestionIds: number[] = [];
    const selectedMap = new Map<number, number>();

    for (const q of questions) {
      const val = (rawAnswers as Record<string, unknown>)[String(q.id)];
      if (typeof val !== 'number' || !Number.isInteger(val) || val < 0 || val > 3) {
        missingQuestionIds.push(q.id);
      } else {
        selectedMap.set(q.id, val);
      }
    }

    if (missingQuestionIds.length > 0) {
      logEvent('WARN', 'ValidationFailed', {
        Context: 'EvaluateQuiz',
        Reason: `MissingQuestions:${missingQuestionIds.length}`,
      });
      res.status(400).json({
        error: 'Lütfen tüm soruları yanıtladıktan sonra testi gönderin.',
        missingQuestionIds,
      });
      return;
    }

    let score = 0;
    const results = questions.map((q) => {
      const selectedIndex = selectedMap.get(q.id)!;
      const isCorrect = selectedIndex === q.correctIndex;
      if (isCorrect) score++;
      return {
        questionId: q.id,
        selectedIndex,
        correctIndex: q.correctIndex,
        isCorrect,
        explanationTr: q.explanationTr,
      };
    });

    res.json({
      articleId: id,
      score,
      total: questions.length,
      results,
    });
  });

  // UC-04 | KR-07, KR-08: Admin oturum ve ilk kurulum durumu
  app.get('/api/admin/status', (req: Request, res: Response) => {
    const session = getAuthenticatedAdmin(req);
    const setupRequired = isFirstRunSetupRequired();
    res.json({
      authenticated: Boolean(session),
      username: session?.username ?? null,
      setupRequired,
      defaultUsername: getDefaultAdminUsername(),
    });
  });

  // Ilk kullanimda env sifresi yoksa tek seferlik guvenli admin sifresi tanimlama
  app.post('/api/admin/setup', requireCsrfHeader, (req: Request, res: Response) => {
    if (!isFirstRunSetupRequired()) {
      res.status(409).json({ error: 'Admin hesabı zaten yapılandırılmış.' });
      return;
    }

    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (username.length < 3 || username.length > 50) {
      res.status(400).json({ error: 'Kullanıcı adı 3 ile 50 karakter arasında olmalıdır.' });
      return;
    }
    if (password.length < 6 || password.length > 100) {
      res.status(400).json({ error: 'Şifre en az 6 karakter olmalıdır.' });
      return;
    }

    const claimed = claimFirstRunAdmin(username, password);
    if (!claimed) {
      res.status(409).json({ error: 'Admin hesabı zaten yapılandırılmış.' });
      return;
    }

    setAdminSessionCookie(req, res, username);
    logEvent('INFO', 'AdminSetup', { Username: username, Success: true });
    res.status(201).json({ authenticated: true, username });
  });

  // UC-04 | KR-08: Admin girisi
  app.post('/api/admin/login', requireCsrfHeader, (req: Request, res: Response) => {
    if (isFirstRunSetupRequired()) {
      res.status(400).json({ error: 'Lütfen önce ilk kurulum admin şifresini belirleyin.' });
      return;
    }

    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!verifyAdminCredentials(username, password)) {
      logEvent('WARN', 'AdminLogin', { Username: username || 'empty', Success: false });
      res.status(401).json({ error: 'Kullanıcı adı veya şifre hatalı.' });
      return;
    }

    setAdminSessionCookie(req, res, username);
    logEvent('INFO', 'AdminLogin', { Username: username, Success: true });
    res.json({ authenticated: true, username });
  });

  // UC-04: Admin cikisi
  app.post('/api/admin/logout', requireCsrfHeader, (req: Request, res: Response) => {
    clearAdminSessionCookie(req, res);
    res.json({ authenticated: false });
  });

  // UC-05 | KR-09..KR-12: Yapay zeka ile makale ve 5 soru uretme
  app.post('/api/admin/generate', requireCsrfHeader, requireAdmin, async (req: Request, res: Response) => {
    const rawLevel = typeof req.body?.level === 'string' ? req.body.level.trim().toUpperCase() : '';
    const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim() : '';
    const wordCountRaw = Number(req.body?.wordCount);

    if (!(VALID_LEVELS as readonly string[]).includes(rawLevel)) {
      logEvent('WARN', 'ValidationFailed', { Context: 'AdminGenerate', Reason: 'InvalidLevel' });
      res.status(400).json({ error: 'Lütfen geçerli bir CEFR seviyesi seçin (A1–C1).' });
      return;
    }

    if (topic.length < 3 || topic.length > 100) {
      logEvent('WARN', 'ValidationFailed', { Context: 'AdminGenerate', Reason: 'InvalidTopicLength' });
      res.status(400).json({ error: 'Konu alanı 3 ile 100 karakter arasında olmalıdır.' });
      return;
    }

    if (!Number.isInteger(wordCountRaw) || wordCountRaw < 50 || wordCountRaw > 600) {
      logEvent('WARN', 'ValidationFailed', { Context: 'AdminGenerate', Reason: 'InvalidWordCount' });
      res.status(400).json({ error: 'Yaklaşık kelime sayısı 50 ile 600 arasında bir tam sayı olmalıdır.' });
      return;
    }

    const level = rawLevel as CefrLevel;

    try {
      const generated = await generateArticleWithGemini(level, topic, wordCountRaw);
      const articleId = createArticleWithQuestions(
        level,
        topic,
        generated.title,
        generated.content,
        generated.questions,
      );

      const saved = getArticleDetailById(articleId);
      logEvent('INFO', 'ArticleSaved', {
        ArticleId: articleId,
        Level: level,
        WordCount: saved?.wordCount ?? 0,
      });

      res.status(201).json({
        articleId,
        level,
        title: generated.title,
        wordCount: saved?.wordCount ?? 0,
      });
    } catch (err) {
      if (err instanceof GeminiGenerationError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }

      const traceId = crypto.randomUUID();
      logEvent('ERROR', 'UnhandledException', {
        TraceIdentifier: traceId,
        Path: req.path,
        ExceptionType: err instanceof Error ? err.name : 'UnknownError',
        Message: err instanceof Error ? err.message : String(err),
      });
      res.status(500).json({
        error: `Beklenmeyen bir sunucu hatası oluştu (Takip Kodu: ${traceId}).`,
      });
    }
  });

  // Bilinmeyen /api rotalari
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'İstenen API uç noktası bulunamadı.' });
  });

  // Global hata yakalayici
  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    const traceId = crypto.randomUUID();
    logEvent('ERROR', 'UnhandledException', {
      TraceIdentifier: traceId,
      Path: req.path,
      ExceptionType: err instanceof Error ? err.name : 'UnknownError',
      Message: err instanceof Error ? err.message : String(err),
    });
    res.status(500).json({
      error: `Beklenmeyen bir hata oluştu (Takip Kodu: ${traceId}).`,
    });
  });

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build bulunamadi.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    const hasGeminiKey = Boolean(
      process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim() !== '' && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY',
    );
    logEvent('INFO', 'AppStartup', {
      HasGeminiApiKey: hasGeminiKey,
      GeminiModel: GEMINI_MODEL,
      Port: PORT,
    });
  });
}

startServer().catch((err) => {
  logEvent('ERROR', 'StartupFailure', {
    ExceptionType: err instanceof Error ? err.name : 'UnknownError',
    Message: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
