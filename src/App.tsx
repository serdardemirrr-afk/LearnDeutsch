// UC-01..UC-05: Uygulama kok bileseni ve istemci yonlendirmesi

import { useCallback, useEffect, useState } from 'react';
import {
  ApiError,
  fetchAdminStatus,
  fetchArticleDetail,
  fetchArticlesByLevel,
} from './api';
import { AdminView } from './components/AdminView';
import { ArticleDetailView } from './components/ArticleDetailView';
import { ArticleListView } from './components/ArticleListView';
import { Navbar } from './components/Navbar';
import {
  CEFR_LEVELS,
  type AdminStatus,
  type ArticleDetail,
  type ArticleSummary,
  type CefrLevel,
} from './types';

type RouteState =
  | { view: 'home'; level: CefrLevel }
  | { view: 'detail'; articleId: number }
  | { view: 'admin' };

function normalizeClientLevel(raw: string | null): CefrLevel {
  const upper = (raw ?? '').trim().toUpperCase();
  if ((CEFR_LEVELS as readonly string[]).includes(upper)) {
    return upper as CefrLevel;
  }
  return 'A1';
}

function parseRouteFromLocation(): RouteState {
  if (typeof window === 'undefined') return { view: 'home', level: 'A1' };
  const path = window.location.pathname;
  const params = new URLSearchParams(window.location.search);

  if (path.startsWith('/admin') || path.startsWith('/Admin')) {
    return { view: 'admin' };
  }

  const detailMatch = path.match(/^\/(?:articles|Home\/Detail)\/(\d+)$/i);
  if (detailMatch) {
    return { view: 'detail', articleId: Number.parseInt(detailMatch[1], 10) };
  }

  return { view: 'home', level: normalizeClientLevel(params.get('level')) };
}

export default function App() {
  const [route, setRoute] = useState<RouteState>(() => parseRouteFromLocation());

  // Liste state
  const [articles, setArticles] = useState<ArticleSummary[]>([]);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  // Detay state
  const [articleDetail, setArticleDetail] = useState<ArticleDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  // Admin state
  const [adminStatus, setAdminStatus] = useState<AdminStatus | null>(null);
  const [adminStatusLoading, setAdminStatusLoading] = useState(false);

  const navigateTo = useCallback((next: RouteState) => {
    setRoute(next);
    let url = '/';
    if (next.view === 'home') {
      url = next.level === 'A1' ? '/' : `/?level=${next.level}`;
    } else if (next.view === 'detail') {
      url = `/articles/${next.articleId}`;
    } else {
      url = '/admin';
    }
    window.history.pushState({}, '', url);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(parseRouteFromLocation());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const refreshAdminStatus = useCallback(async () => {
    setAdminStatusLoading(true);
    try {
      const status = await fetchAdminStatus();
      setAdminStatus(status);
    } catch {
      setAdminStatus(null);
    } finally {
      setAdminStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAdminStatus();
  }, [refreshAdminStatus]);

  useEffect(() => {
    if (route.view !== 'home') return;
    let cancelled = false;
    setListLoading(true);
    setListError(null);

    fetchArticlesByLevel(route.level)
      .then((res) => {
        if (!cancelled) {
          setArticles(res.articles);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setListError(err instanceof ApiError ? err.message : 'Makaleler yüklenemedi.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setListLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [route]);

  useEffect(() => {
    if (route.view !== 'detail') return;
    let cancelled = false;
    setDetailLoading(true);
    setDetailError(null);
    setArticleDetail(null);

    fetchArticleDetail(route.articleId)
      .then((data) => {
        if (!cancelled) {
          setArticleDetail(data);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setDetailError(err instanceof ApiError ? err.message : 'Makale yüklenemedi.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setDetailLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [route]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar
        currentView={route.view}
        adminAuthenticated={Boolean(adminStatus?.authenticated)}
        onNavigateHome={(lvl) => navigateTo({ view: 'home', level: lvl ?? 'A1' })}
        onNavigateAdmin={() => navigateTo({ view: 'admin' })}
      />

      <div className="flex-1">
        {route.view === 'home' && (
          <ArticleListView
            selectedLevel={route.level}
            articles={articles}
            loading={listLoading}
            error={listError}
            onSelectLevel={(lvl) => navigateTo({ view: 'home', level: lvl })}
            onOpenArticle={(id) => navigateTo({ view: 'detail', articleId: id })}
          />
        )}

        {route.view === 'detail' && (
          <ArticleDetailView
            article={articleDetail}
            loading={detailLoading}
            error={detailError}
            onBack={(lvl) => navigateTo({ view: 'home', level: lvl ?? 'A1' })}
          />
        )}

        {route.view === 'admin' && (
          <AdminView
            status={adminStatus}
            statusLoading={adminStatusLoading}
            onStatusRefresh={refreshAdminStatus}
            onOpenArticle={(id) => navigateTo({ view: 'detail', articleId: id })}
          />
        )}
      </div>

      <footer className="border-t border-slate-200 bg-white py-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-slate-500 sm:px-6 lg:px-8">
          <span>Almanca Okuma & Test · A1–C1 CEFR Okuma ve Anlama Platformu</span>
          <button
            type="button"
            onClick={() => navigateTo({ view: 'admin' })}
            className="hover:text-slate-800 hover:underline underline-offset-4 cursor-pointer"
          >
            Yönetici Paneli
          </button>
        </div>
      </footer>
    </div>
  );
}
