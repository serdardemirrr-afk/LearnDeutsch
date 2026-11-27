// UC-02, UC-03 | KR-03, KR-04, KR-05, KR-06, KR-13: Makale okuma, Web Speech API (de-DE) seslendirme ve 5 soruluk test

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  RotateCcw,
  Square,
  Volume2,
  XCircle,
} from 'lucide-react';
import { ApiError, evaluateArticleQuiz } from '../api';
import type { ArticleDetail, CefrLevel, QuizEvaluationResponse } from '../types';

interface ArticleDetailViewProps {
  article: ArticleDetail | null;
  loading: boolean;
  error: string | null;
  onBack: (level?: CefrLevel) => void;
}

function splitIntoSentences(text: string): string[] {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return [];
  const matches = normalized.match(/[^.!?]+[.!?]+|[^.!?]+$/g);
  return matches ? matches.map((s) => s.trim()).filter(Boolean) : [normalized];
}

function findGermanVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const exact = voices.find((v) => v.lang.toLowerCase() === 'de-de');
  if (exact) return exact;
  const anyGerman = voices.find((v) => v.lang.toLowerCase().startsWith('de'));
  return anyGerman ?? null;
}

export function ArticleDetailView({ article, loading, error, onBack }: ArticleDetailViewProps) {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [missingIds, setMissingIds] = useState<number[]>([]);
  const [quizError, setQuizError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [evaluation, setEvaluation] = useState<QuizEvaluationResponse | null>(null);

  // Web Speech API TTS durumu
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [ttsWarning, setTtsWarning] = useState<string | null>(null);
  const [activeSentenceIdx, setActiveSentenceIdx] = useState<number | null>(null);

  const cancelledRef = useRef(false);
  const germanVoiceRef = useRef<SpeechSynthesisVoice | null>(null);
  const voicesLoadedRef = useRef(false);

  const stopSpeech = useCallback(() => {
    cancelledRef.current = true;
    setIsSpeaking(false);
    setActiveSentenceIdx(null);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  // Makale degistiginde test ve TTS durumunu sifirla
  useEffect(() => {
    setAnswers({});
    setMissingIds([]);
    setQuizError(null);
    setEvaluation(null);
    stopSpeech();
  }, [article?.id, stopSpeech]);

  // Tarayici Web Speech API ve Almanca ses paketi kontrolu (KR-04)
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setTtsWarning(
        'Tarayıcınızda Web Speech API desteklenmiyor. Metin okuma ve test özellikleri normal şekilde çalışmaya devam eder.',
      );
      return;
    }

    const synth = window.speechSynthesis;

    const inspectVoices = () => {
      const voices = synth.getVoices();
      if (voices.length === 0) return;
      voicesLoadedRef.current = true;
      const deVoice = findGermanVoice(voices);
      germanVoiceRef.current = deVoice;
      if (!deVoice) {
        setTtsWarning(
          'Tarayıcınızda veya cihazınızda Almanca (de-DE) ses paketi bulunamadı. Okuma ve test işlevlerini kullanmaya devam edebilirsiniz.',
        );
      } else {
        setTtsWarning(null);
      }
    };

    inspectVoices();
    synth.addEventListener('voiceschanged', inspectVoices);

    return () => {
      synth.removeEventListener('voiceschanged', inspectVoices);
      stopSpeech();
    };
  }, [stopSpeech]);

  const sentences = useMemo(() => (article ? splitIntoSentences(article.content) : []), [article]);

  const handlePlaySpeech = () => {
    if (!article) return;

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setTtsWarning(
        'Tarayıcınızda Web Speech API desteklenmiyor. Metin okuma ve test özellikleri normal şekilde çalışmaya devam eder.',
      );
      return;
    }

    const synth = window.speechSynthesis;
    const voices = synth.getVoices();
    const deVoice = findGermanVoice(voices);
    germanVoiceRef.current = deVoice;

    if (voices.length > 0 && !deVoice) {
      setTtsWarning(
        'Tarayıcınızda veya cihazınızda Almanca (de-DE) ses paketi bulunamadı. Okuma ve test işlevlerini kullanmaya devam edebilirsiniz.',
      );
      return;
    }

    if (voices.length === 0 && voicesLoadedRef.current && !deVoice) {
      setTtsWarning(
        'Tarayıcınızda veya cihazınızda Almanca (de-DE) ses paketi bulunamadı. Okuma ve test işlevlerini kullanmaya devam edebilirsiniz.',
      );
      return;
    }

    if (sentences.length === 0) return;

    synth.cancel();
    cancelledRef.current = false;
    setIsSpeaking(true);
    setActiveSentenceIdx(0);

    const speakNext = (index: number) => {
      if (cancelledRef.current || index >= sentences.length) {
        setIsSpeaking(false);
        setActiveSentenceIdx(null);
        return;
      }

      setActiveSentenceIdx(index);
      const utterance = new SpeechSynthesisUtterance(sentences[index]);
      utterance.lang = 'de-DE';
      utterance.rate = 0.95;
      if (germanVoiceRef.current) {
        utterance.voice = germanVoiceRef.current;
      }

      utterance.onend = () => {
        if (!cancelledRef.current) {
          speakNext(index + 1);
        }
      };

      utterance.onerror = () => {
        setIsSpeaking(false);
        setActiveSentenceIdx(null);
        if (!cancelledRef.current) {
          setTtsWarning(
            'Sesli okuma başlatılamadı; cihazınızda Almanca (de-DE) ses motoru kurulu olmayabilir.',
          );
        }
      };

      synth.speak(utterance);
    };

    speakNext(0);
  };

  const handleSelectOption = (questionId: number, optionIndex: number) => {
    if (evaluation) return;
    setAnswers((prev) => ({ ...prev, [questionId]: optionIndex }));
    setMissingIds((prev) => prev.filter((id) => id !== questionId));
    setQuizError(null);
  };

  const handleSubmitQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!article || submitting) return;

    const missing = article.questions
      .filter((q) => typeof answers[q.id] !== 'number')
      .map((q) => q.id);

    if (missing.length > 0) {
      setMissingIds(missing);
      setQuizError('Lütfen testi tamamlamak için tüm 5 soruyu cevaplayın. Eksik sorular işaretlenmiştir.');
      const firstEl = document.getElementById(`question-card-${missing[0]}`);
      firstEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    setSubmitting(true);
    setQuizError(null);
    setMissingIds([]);

    try {
      const result = await evaluateArticleQuiz(article.id, answers);
      setEvaluation(result);
    } catch (err) {
      if (err instanceof ApiError) {
        setQuizError(err.message);
        if (err.missingQuestionIds) {
          setMissingIds(err.missingQuestionIds);
        }
      } else {
        setQuizError('Test değerlendirilirken beklenmeyen bir hata oluştu.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetQuiz = () => {
    setAnswers({});
    setMissingIds([]);
    setQuizError(null);
    setEvaluation(null);
  };

  if (loading) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="h-8 w-44 animate-pulse rounded bg-slate-200" />
        <div className="mt-6 h-80 animate-pulse rounded-xl border border-slate-200 bg-white p-8" />
      </main>
    );
  }

  if (error || !article) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <AlertTriangle className="mx-auto h-8 w-8 text-amber-600" aria-hidden="true" />
          <h1 className="mt-4 font-display text-2xl font-semibold text-slate-900">
            Makale Bulunamadı
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {error || 'İstediğiniz okuma parçası mevcut değil veya kaldırılmış olabilir.'}
          </p>
          <button
            type="button"
            onClick={() => onBack()}
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Makale Listesine Dön</span>
          </button>
        </div>
      </main>
    );
  }

  const paragraphs = article.content.split(/\n\s*\n/).filter((p) => p.trim().length > 0);
  const resultByQuestionId = new Map(evaluation?.results.map((r) => [r.questionId, r]) ?? []);

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Ust geri donus baglantisi */}
      <div>
        <button
          type="button"
          onClick={() => onBack(article.level)}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 rounded"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{article.level} Makalelerine Dön</span>
        </button>
      </div>

      {/* Makale Okuma Alani */}
      <article className="mt-6 rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span className="font-semibold text-blue-700">{article.level}</span>
          <span aria-hidden="true">·</span>
          <span>{article.topic}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{article.wordCount} kelime</span>
        </div>

        <h1 className="mt-3 font-display text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl text-balance" lang="de">
          {article.title}
        </h1>

        {/* TTS Kontrolleri (UC-02) */}
        <div className="mt-6 flex flex-wrap items-center gap-3 border-y border-slate-100 py-4">
          <button
            type="button"
            onClick={handlePlaySpeech}
            disabled={isSpeaking}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
          >
            <Volume2 className="h-4 w-4" aria-hidden="true" />
            <span>{isSpeaking ? 'Okunuyor...' : 'Dinle'}</span>
          </button>

          <button
            type="button"
            onClick={stopSpeech}
            disabled={!isSpeaking}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
          >
            <Square className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Durdur</span>
          </button>

          {isSpeaking && activeSentenceIdx !== null && (
            <span className="text-xs font-mono tabular-nums text-slate-500">
              Cümle {activeSentenceIdx + 1} / {sentences.length}
            </span>
          )}
        </div>

        {/* Almanca TTS Uyarisi (KR-04) */}
        {ttsWarning && (
          <div
            role="status"
            className="mt-4 flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <span>{ttsWarning}</span>
          </div>
        )}

        {/* Almanca Metin Govdesi */}
        <div className="mt-6 space-y-5 text-base leading-[1.75] text-slate-800 sm:text-[17px]" lang="de">
          {paragraphs.map((paragraph, idx) => (
            <p key={idx} className="max-w-[70ch]">
              {paragraph}
            </p>
          ))}
        </div>
      </article>

      {/* 5 Soruluk Test Bolumu (UC-03) */}
      <section className="mt-10" aria-labelledby="quiz-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="quiz-heading" className="font-display text-2xl font-semibold text-slate-900">
            Anlama ve Dilbilgisi Testi
          </h2>
          <span className="text-xs font-medium text-slate-500">
            2 Dilbilgisi · 3 Okuduğunu Anlama
          </span>
        </div>

        {/* Skor Ozeti (KR-05) */}
        {evaluation && (
          <div
            role="status"
            className={`mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border p-5 ${
              evaluation.score >= 4
                ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                : 'border-blue-200 bg-blue-50 text-blue-950'
            }`}
          >
            <div className="flex items-center gap-3">
              <CheckCircle2
                className={`h-5 w-5 shrink-0 ${
                  evaluation.score >= 4 ? 'text-emerald-700' : 'text-blue-700'
                }`}
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-semibold">
                  Test Tamamlandı — Skorunuz:{' '}
                  <span className="font-mono tabular-nums">
                    {evaluation.score} / {evaluation.total}
                  </span>
                </p>
                <p className="mt-0.5 text-xs opacity-85">
                  Aşağıda her soru için doğru cevabı ve Türkçe açıklamasını inceleyebilirsiniz.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleResetQuiz}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tekrar Çöz</span>
            </button>
          </div>
        )}

        {/* Eksik Soru veya Hata Uyarisi (KR-06) */}
        {quizError && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
            <span>{quizError}</span>
          </div>
        )}

        <form onSubmit={handleSubmitQuiz} className="mt-6 space-y-5" noValidate>
          {article.questions.map((question) => {
            const isMissing = missingIds.includes(question.id);
            const evaluated = resultByQuestionId.get(question.id);
            const selectedIdx = answers[question.id];
            const typeLabel =
              question.questionType === 'grammar' ? 'Dilbilgisi' : 'Okuduğunu Anlama';

            return (
              <fieldset
                key={question.id}
                id={`question-card-${question.id}`}
                className={`rounded-xl border bg-white p-6 transition-colors ${
                  isMissing
                    ? 'border-red-400 ring-1 ring-red-400'
                    : 'border-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-slate-500">
                    <span className="font-mono tabular-nums">0{question.displayOrder}</span>
                    <span className="mx-1.5" aria-hidden="true">
                      ·
                    </span>
                    <span>{typeLabel}</span>
                  </span>

                  {isMissing && (
                    <span className="inline-flex items-center gap-1 font-semibold text-red-700">
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Cevaplanmadı</span>
                    </span>
                  )}

                  {evaluated && (
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        evaluated.isCorrect ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {evaluated.isCorrect ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Doğru</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Yanlış</span>
                        </>
                      )}
                    </span>
                  )}
                </div>

                <legend className="mt-2.5 text-base font-semibold leading-snug text-slate-900" lang="de">
                  {question.questionText}
                </legend>

                <div className="mt-4 space-y-2.5">
                  {question.options.map((optionText, optIdx) => {
                    const isChecked = selectedIdx === optIdx;
                    const isCorrectOpt = evaluated?.correctIndex === optIdx;
                    const isWrongSelected =
                      evaluated && !evaluated.isCorrect && evaluated.selectedIndex === optIdx;

                    let optionStyle =
                      'border-slate-200 bg-white text-slate-800 hover:bg-slate-50';
                    if (evaluated) {
                      if (isCorrectOpt) {
                        optionStyle = 'border-emerald-300 bg-emerald-50 text-emerald-950';
                      } else if (isWrongSelected) {
                        optionStyle = 'border-red-300 bg-red-50 text-red-950';
                      } else {
                        optionStyle = 'border-slate-200 bg-slate-50/50 text-slate-500';
                      }
                    } else if (isChecked) {
                      optionStyle = 'border-blue-600 bg-blue-50/60 text-slate-900';
                    }

                    const letter = String.fromCharCode(65 + optIdx);

                    return (
                      <label
                        key={optIdx}
                        className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm transition-colors ${
                          evaluation ? 'cursor-default' : 'cursor-pointer'
                        } ${optionStyle}`}
                      >
                        <div className="flex items-center gap-3">
                          <input
                            type="radio"
                            name={`question-${question.id}`}
                            value={optIdx}
                            checked={isChecked}
                            disabled={Boolean(evaluation)}
                            onChange={() => handleSelectOption(question.id, optIdx)}
                            className="h-4 w-4 accent-blue-700"
                          />
                          <span className="font-mono text-xs font-medium text-slate-500">
                            {letter})
                          </span>
                          <span lang="de">{optionText}</span>
                        </div>

                        {evaluated && isCorrectOpt && (
                          <span className="text-xs font-semibold text-emerald-800 whitespace-nowrap shrink-0">
                            Doğru Cevap
                          </span>
                        )}
                        {evaluated && isWrongSelected && (
                          <span className="text-xs font-semibold text-red-800 whitespace-nowrap shrink-0">
                            Seçiminiz
                          </span>
                        )}
                      </label>
                    );
                  })}
                </div>

                {/* Turkce Aciklama Kutusu */}
                {evaluated && (
                  <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-700">
                    <span className="font-semibold text-slate-900">Türkçe Açıklama: </span>
                    <span>{evaluated.explanationTr}</span>
                  </div>
                )}
              </fieldset>
            );
          })}

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            {!evaluation ? (
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
              >
                {submitting ? 'Değerlendiriliyor...' : 'Testi Tamamla'}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleResetQuiz}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Tekrar Çöz</span>
              </button>
            )}
          </div>
        </form>
      </section>
    </main>
  );
}
