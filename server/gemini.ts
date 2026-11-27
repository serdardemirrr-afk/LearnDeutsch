// UC-05 | KR-10, KR-11, KR-12, KR-14: Gemini API ile Almanca makale ve 5 soru uretimi, dogrulama, retry ve Fisher-Yates karistirma

import crypto from 'node:crypto';
import { GoogleGenAI, Type } from '@google/genai';
import type { CefrLevel, NewQuestionInput } from './db.ts';
import { logEvent } from './logger.ts';

export const GEMINI_MODEL = 'gemini-4-hydrogen';
const GEMINI_TIMEOUT_MS = 45_000;

const SYSTEM_INSTRUCTION = `Sen Türk öğrencilere Almanca öğreten uzman bir dil eğitmeni ve ölçme-değerlendirme uzmanısın.
Görevin, verilen CEFR seviyesine (A1, A2, B1, B2 veya C1), konuya ve hedef kelime sayısına uygun özgün bir Almanca okuma parçası ve bu parçaya dayalı tam 5 adet çoktan seçmeli soru üretmektir.

Kesin Kurallar:
1. Makale başlığı (title) ve metni (content) tamamen doğal, dilbilgisi açısından kusursuz Almanca olmalıdır. Metni okunaklı olması için paragraflara (\\n\\n ile) ayır. Kelime sayısı istenen yaklaşık hedefe yakın olmalıdır.
2. Tam olarak 5 soru üretmelisin:
   - İlk 2 sorunun "type" alanı "grammar" olmalıdır (makalede geçen dilbilgisi yapıları, artikel, fiil çekimi, edat veya zamanlar üzerine).
   - Son 3 sorunun "type" alanı "reading" olmalıdır (doğrudan okuduğunu anlama, çıkarım veya ana fikir üzerine).
3. Her sorunun soru metni (text) ve 4 şıkkı (options) Almanca olmalıdır.
4. "options" dizisi tam olarak 4 adet birbirinden tamamen farklı şık içermelidir.
5. "correctIndex" alanı 0, 1, 2 veya 3 tam sayılarından biri olmalıdır.
6. Her sorunun "explanation" alanı, doğru cevabın neden doğru olduğunu Türk bir öğrenciye net ve öğretici şekilde açıklayan TÜRKÇE bir metin olmalıdır.
7. Yanıtı yalnızca tanımlanan JSON şemasına uygun olarak üret; markdown kod bloğu veya ek açıklama ekleme.`;

interface RawGeminiQuestion {
  type?: unknown;
  text?: unknown;
  options?: unknown;
  correctIndex?: unknown;
  explanation?: unknown;
}

interface RawGeminiArticle {
  title?: unknown;
  content?: unknown;
  questions?: unknown;
}

export interface GeneratedArticlePayload {
  title: string;
  content: string;
  questions: NewQuestionInput[];
}

export class GeminiGenerationError extends Error {
  public readonly statusCode: number;
  constructor(message: string, statusCode: number) {
    super(message);
    this.name = 'GeminiGenerationError';
    this.statusCode = statusCode;
  }
}

function shuffleQuestionOptions(
  options: [string, string, string, string],
  correctIndex: number,
): { options: [string, string, string, string]; correctIndex: number } {
  const correctText = options[correctIndex];
  const arr = [...options];

  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }

  const newIndex = arr.indexOf(correctText);
  return {
    options: [arr[0], arr[1], arr[2], arr[3]],
    correctIndex: newIndex >= 0 ? newIndex : 0,
  };
}

function validateAndNormalizePayload(raw: RawGeminiArticle): GeneratedArticlePayload {
  if (!raw || typeof raw !== 'object') {
    throw new Error('JSON nesnesi bekleniyordu.');
  }

  const title = typeof raw.title === 'string' ? raw.title.trim() : '';
  const content = typeof raw.content === 'string' ? raw.content.trim() : '';
  if (!title || !content) {
    throw new Error('Makale başlığı veya metni boş olamaz.');
  }

  if (!Array.isArray(raw.questions) || raw.questions.length !== 5) {
    throw new Error('Tam olarak 5 soru üretilmelidir.');
  }

  const grammarItems: Omit<NewQuestionInput, 'displayOrder'>[] = [];
  const readingItems: Omit<NewQuestionInput, 'displayOrder'>[] = [];

  for (const item of raw.questions as RawGeminiQuestion[]) {
    if (!item || typeof item !== 'object') {
      throw new Error('Geçersiz soru nesnesi.');
    }

    const qType = item.type;
    if (qType !== 'grammar' && qType !== 'reading') {
      throw new Error('Geçersiz soru tipi.');
    }

    const qText = typeof item.text === 'string' ? item.text.trim() : '';
    const explanationTr = typeof item.explanation === 'string' ? item.explanation.trim() : '';
    if (!qText || !explanationTr) {
      throw new Error('Soru metni veya Türkçe açıklama boş olamaz.');
    }

    if (!Array.isArray(item.options) || item.options.length !== 4) {
      throw new Error('Her soruda tam olarak 4 şık bulunmalıdır.');
    }

    const cleanOptions = item.options.map((opt) => (typeof opt === 'string' ? opt.trim() : ''));
    if (cleanOptions.some((o) => !o)) {
      throw new Error('Boş şık bulunamaz.');
    }

    const distinctCount = new Set(cleanOptions.map((o) => o.toLowerCase())).size;
    if (distinctCount !== 4) {
      throw new Error('Tüm 4 şık birbirinden farklı olmalıdır.');
    }

    const correctIdx = item.correctIndex;
    if (typeof correctIdx !== 'number' || !Number.isInteger(correctIdx) || correctIdx < 0 || correctIdx > 3) {
      throw new Error('correctIndex 0 ile 3 arasında tam sayı olmalıdır.');
    }

    const shuffled = shuffleQuestionOptions(
      [cleanOptions[0], cleanOptions[1], cleanOptions[2], cleanOptions[3]],
      correctIdx,
    );

    const normalized: Omit<NewQuestionInput, 'displayOrder'> = {
      questionType: qType,
      questionText: qText,
      options: shuffled.options,
      correctIndex: shuffled.correctIndex,
      explanationTr,
    };

    if (qType === 'grammar') {
      grammarItems.push(normalized);
    } else {
      readingItems.push(normalized);
    }
  }

  if (grammarItems.length !== 2 || readingItems.length !== 3) {
    throw new Error('Soru dağılımı tam 2 gramer ve 3 okuduğunu anlama sorusu olmalıdır.');
  }

  const ordered: NewQuestionInput[] = [...grammarItems, ...readingItems].map((q, index) => ({
    ...q,
    displayOrder: index + 1,
  }));

  return { title, content, questions: ordered };
}

function isTimeoutError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  return err.name === 'AbortError' || err.message.includes('GEMINI_TIMEOUT');
}

function extractHttpStatus(err: unknown): number | null {
  if (!err || typeof err !== 'object') return null;
  const anyErr = err as { status?: unknown; statusCode?: unknown; code?: unknown; message?: unknown };
  if (typeof anyErr.status === 'number') return anyErr.status;
  if (typeof anyErr.statusCode === 'number') return anyErr.statusCode;
  const msg = typeof anyErr.message === 'string' ? anyErr.message : '';
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) return 429;
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED')) return 403;
  if (msg.includes('401') || msg.includes('API_KEY_INVALID')) return 401;
  if (msg.includes('400')) return 400;
  return null;
}

export async function generateArticleWithGemini(
  level: CefrLevel,
  topic: string,
  targetWordCount: number,
): Promise<GeneratedArticlePayload> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new GeminiGenerationError(
      'Yapay zekâ API anahtarı yapılandırılmamış. Lütfen sistem yöneticisi ayarlarını kontrol edin.',
      503,
    );
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const userPrompt = `CEFR Seviyesi: ${level}\nKonu: ${topic}\nYaklaşık Kelime Sayısı: ${targetWordCount}`;

  for (let attempt = 1; attempt <= 2; attempt++) {
    const started = Date.now();
    let timerId: ReturnType<typeof setTimeout> | undefined;

    try {
      const apiPromise = ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: userPrompt,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              content: { type: Type.STRING },
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    type: { type: Type.STRING },
                    text: { type: Type.STRING },
                    options: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    correctIndex: { type: Type.INTEGER },
                    explanation: { type: Type.STRING },
                  },
                  required: ['type', 'text', 'options', 'correctIndex', 'explanation'],
                },
              },
            },
            required: ['title', 'content', 'questions'],
          },
        },
      });

      const timeoutPromise = new Promise<never>((_, reject) => {
        timerId = setTimeout(() => {
          reject(new Error('GEMINI_TIMEOUT'));
        }, GEMINI_TIMEOUT_MS);
      });

      const response = await Promise.race([apiPromise, timeoutPromise]);
      if (timerId) clearTimeout(timerId);

      const candidate = response.candidates?.[0];
      const finishReason = candidate?.finishReason ? String(candidate.finishReason) : '';
      if (finishReason === 'SAFETY' || finishReason === 'PROHIBITED_CONTENT' || finishReason === 'BLOCKLIST') {
        logEvent('WARN', 'GeminiCall', {
          Attempt: attempt,
          ElapsedMs: Date.now() - started,
          Outcome: 'SafetyBlock',
        });
        throw new GeminiGenerationError(
          'Girilen konu güvenlik filtrelerine takıldığı için içerik üretilemedi. Lütfen farklı bir konu deneyin.',
          422,
        );
      }

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        logEvent('WARN', 'GeminiCall', {
          Attempt: attempt,
          ElapsedMs: Date.now() - started,
          Outcome: 'ValidationFailed',
          Reason: 'EmptyResponseText',
        });
        if (attempt === 1) continue;
        throw new GeminiGenerationError(
          'Yapay zekâ beklenen formatta geçerli soru seti üretemedi. Lütfen tekrar deneyin.',
          502,
        );
      }

      let parsed: RawGeminiArticle;
      try {
        parsed = JSON.parse(rawText) as RawGeminiArticle;
      } catch {
        logEvent('WARN', 'GeminiCall', {
          Attempt: attempt,
          ElapsedMs: Date.now() - started,
          Outcome: 'ValidationFailed',
          Reason: 'InvalidJson',
        });
        if (attempt === 1) continue;
        throw new GeminiGenerationError(
          'Yapay zekâ beklenen formatta geçerli soru seti üretemedi. Lütfen tekrar deneyin.',
          502,
        );
      }

      try {
        const validated = validateAndNormalizePayload(parsed);
        logEvent('INFO', 'GeminiCall', {
          Attempt: attempt,
          ElapsedMs: Date.now() - started,
          Outcome: 'Success',
        });
        return validated;
      } catch (valErr) {
        const reason = valErr instanceof Error ? valErr.message : 'ValidationError';
        logEvent('WARN', 'GeminiCall', {
          Attempt: attempt,
          ElapsedMs: Date.now() - started,
          Outcome: 'ValidationFailed',
          Reason: reason,
        });
        if (attempt === 1) continue;
        throw new GeminiGenerationError(
          'Yapay zekâ beklenen formatta geçerli soru seti üretemedi. Lütfen tekrar deneyin.',
          502,
        );
      }
    } catch (err) {
      if (timerId) clearTimeout(timerId);
      if (err instanceof GeminiGenerationError) {
        throw err;
      }

      const elapsed = Date.now() - started;
      if (isTimeoutError(err)) {
        logEvent('WARN', 'GeminiCall', { Attempt: attempt, ElapsedMs: elapsed, Outcome: 'Timeout' });
        throw new GeminiGenerationError(
          'Yapay zekâ servisi belirlenen süre içinde yanıt vermedi (Zaman aşımı). Lütfen tekrar deneyin.',
          504,
        );
      }

      const httpStatus = extractHttpStatus(err);
      if (httpStatus === 429) {
        logEvent('WARN', 'GeminiCall', {
          Attempt: attempt,
          ElapsedMs: elapsed,
          HttpStatus: 429,
          Outcome: 'RateLimit',
        });
        throw new GeminiGenerationError(
          'Yapay zekâ servisi istek kotası doldu (429). Lütfen kısa bir süre bekleyip tekrar deneyin.',
          429,
        );
      }

      logEvent('ERROR', 'GeminiCall', {
        Attempt: attempt,
        ElapsedMs: elapsed,
        HttpStatus: httpStatus ?? 'unknown',
        Outcome: 'ApiError',
      });
      throw new GeminiGenerationError(
        'Yapay zekâ servisiyle iletişim kurulurken bir hata oluştu. Lütfen daha sonra tekrar deneyin.',
        502,
      );
    }
  }

  throw new GeminiGenerationError(
    'Yapay zekâ beklenen formatta geçerli soru seti üretemedi. Lütfen tekrar deneyin.',
    502,
  );
}
