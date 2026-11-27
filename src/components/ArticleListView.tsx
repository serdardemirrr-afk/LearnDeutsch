// UC-01 | KR-01, KR-02: CEFR seviyesine gore makale listeleme ve bos seviye durumu

import { ArrowRight, BookOpen } from 'lucide-react';
import { CEFR_DESCRIPTIONS, CEFR_LEVELS, type ArticleSummary, type CefrLevel } from '../types';

interface ArticleListViewProps {
  selectedLevel: CefrLevel;
  articles: ArticleSummary[];
  loading: boolean;
  error: string | null;
  onSelectLevel: (level: CefrLevel) => void;
  onOpenArticle: (articleId: number) => void;
}

function formatDateTr(isoUtc: string): string {
  try {
    return new Intl.DateTimeFormat('tr-TR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(isoUtc));
  } catch {
    return isoUtc.slice(0, 10);
  }
}

export function ArticleListView({
  selectedLevel,
  articles,
  loading,
  error,
  onSelectLevel,
  onOpenArticle,
}: ArticleListViewProps) {
  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Baslik ve Seviye Secici */}
      <section className="flex flex-col gap-6 border-b border-slate-200 pb-8 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl text-balance">
            Seviyene Göre Almanca Okuma Parçaları
          </h1>
          <p className="mt-3 text-base leading-relaxed text-slate-600">
            CEFR dil seviyene uygun metinleri oku, tarayıcı içi Almanca seslendirme ile telaffuzu dinle ve
            5 soruluk testle bilgini anında ölç.
          </p>
        </div>

        {/* Etkilesimli Seviye Sekmeleri */}
        <div
          role="tablist"
          aria-label="CEFR Seviyeleri"
          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 self-start md:self-auto"
        >
          {CEFR_LEVELS.map((lvl) => {
            const active = lvl === selectedLevel;
            return (
              <button
                key={lvl}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectLevel(lvl)}
                className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 ${
                  active
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lvl}
              </button>
            );
          })}
        </div>
      </section>

      {/* Secili Seviye Ozeti */}
      <div className="mt-6 flex items-center justify-between text-sm text-slate-500">
        <div>
          <span className="font-semibold text-slate-800">{selectedLevel}</span>
          <span className="mx-2" aria-hidden="true">
            ·
          </span>
          <span>{CEFR_DESCRIPTIONS[selectedLevel]} Düzeyi</span>
        </div>
        {!loading && !error && (
          <span className="font-mono tabular-nums text-xs text-slate-500">
            {articles.length} makale
          </span>
        )}
      </div>

      {/* Hata Durumu */}
      {error && (
        <div
          role="alert"
          className="mt-6 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {/* Yukleniyor Durumu */}
      {loading && (
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {[1, 2].map((skeleton) => (
            <div
              key={skeleton}
              className="h-52 animate-pulse rounded-xl border border-slate-200 bg-white p-6"
            >
              <div className="h-4 w-40 rounded bg-slate-200" />
              <div className="mt-4 h-6 w-3/4 rounded bg-slate-200" />
              <div className="mt-4 h-14 w-full rounded bg-slate-100" />
            </div>
          ))}
        </div>
      )}

      {/* Bos Seviye Durumu (KR-02) */}
      {!loading && !error && articles.length === 0 && (
        <div className="mt-8 rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
          <BookOpen className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
          <p className="mt-4 text-base font-medium text-slate-900">
            Bu seviyede henüz makale yok
          </p>
          <p className="mt-1.5 text-sm text-slate-500">
            Diğer CEFR seviyelerini seçebilir veya yönetici panelinden yeni bir {selectedLevel} okuma parçası ekleyebilirsiniz.
          </p>
        </div>
      )}

      {/* Makale Kartlari (KR-01) */}
      {!loading && !error && articles.length > 0 && (
        <section className="mt-8 grid gap-6 md:grid-cols-2">
          {articles.map((article) => (
            <article
              key={article.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 transition-colors hover:border-slate-300"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-semibold text-blue-700">{article.level}</span>
                  <span aria-hidden="true">·</span>
                  <span>{article.topic}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{article.wordCount} kelime</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatDateTr(article.createdAtUtc)}</span>
                </div>

                <h2 className="mt-3 font-display text-xl font-semibold text-slate-900 leading-snug">
                  {article.title}
                </h2>

                <p className="mt-3 text-sm leading-relaxed text-slate-600" lang="de">
                  {article.excerpt}
                </p>
              </div>

              <div className="mt-6 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => onOpenArticle(article.id)}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
                >
                  <span>Oku ve Testi Çöz</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </article>
          ))}
        </section>
      )}
    </main>
  );
}
