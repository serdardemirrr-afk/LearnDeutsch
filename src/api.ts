// UC-01..UC-05 | KR-13: Sunucu API istemcisi (CSRF basligi ve cerez destegi ile)

import type {
  AdminStatus,
  ArticleDetail,
  ArticleSummary,
  CefrLevel,
  GenerateArticleResponse,
  QuizEvaluationResponse,
} from './types';

export class ApiError extends Error {
  public readonly status: number;
  public readonly missingQuestionIds?: number[];

  constructor(message: string, status: number, missingQuestionIds?: number[]) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.missingQuestionIds = missingQuestionIds;
  }
}

async function requestJson<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.method && init.method !== 'GET') {
    headers.set('X-Requested-With', 'XMLHttpRequest');
  }
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(url, {
    ...init,
    headers,
    credentials: 'include',
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const msg = typeof payload?.error === 'string' ? payload.error : 'İstek işlenirken bir hata oluştu.';
    const missing = Array.isArray(payload?.missingQuestionIds) ? payload.missingQuestionIds : undefined;
    throw new ApiError(msg, response.status, missing);
  }

  return payload as T;
}

export function fetchArticlesByLevel(level: CefrLevel): Promise<{ level: CefrLevel; articles: ArticleSummary[] }> {
  return requestJson(`/api/articles?level=${encodeURIComponent(level)}`);
}

export function fetchArticleDetail(id: number): Promise<ArticleDetail> {
  return requestJson(`/api/articles/${id}`);
}

export function evaluateArticleQuiz(
  articleId: number,
  answers: Record<number, number>,
): Promise<QuizEvaluationResponse> {
  return requestJson(`/api/articles/${articleId}/evaluate`, {
    method: 'POST',
    body: JSON.stringify({ answers }),
  });
}

export function fetchAdminStatus(): Promise<AdminStatus> {
  return requestJson('/api/admin/status');
}

export function setupAdminAccount(username: string, password: string): Promise<{ authenticated: boolean; username: string }> {
  return requestJson('/api/admin/setup', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

export function loginAdmin(username: string, password: string): Promise<{ authenticated: boolean; username: string }> {
  return requestJson('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

export function logoutAdmin(): Promise<{ authenticated: boolean }> {
  return requestJson('/api/admin/logout', {
    method: 'POST',
  });
}

export function generateArticle(
  level: CefrLevel,
  topic: string,
  wordCount: number,
): Promise<GenerateArticleResponse> {
  return requestJson('/api/admin/generate', {
    method: 'POST',
    body: JSON.stringify({ level, topic, wordCount }),
  });
}
