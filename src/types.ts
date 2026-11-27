// UC-01..UC-05 | KR-01..KR-12: Ortak istemci tip tanimlari

export type CefrLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1';
export type QuestionType = 'grammar' | 'reading';

export const CEFR_LEVELS: readonly CefrLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1'];

export const CEFR_DESCRIPTIONS: Record<CefrLevel, string> = {
  A1: 'Başlangıç',
  A2: 'Temel',
  B1: 'Orta',
  B2: 'Orta Üstü',
  C1: 'İleri',
};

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

export interface EvaluatedQuestionResult {
  questionId: number;
  selectedIndex: number;
  correctIndex: number;
  isCorrect: boolean;
  explanationTr: string;
}

export interface QuizEvaluationResponse {
  articleId: number;
  score: number;
  total: number;
  results: EvaluatedQuestionResult[];
}

export interface AdminStatus {
  authenticated: boolean;
  username: string | null;
  setupRequired: boolean;
  defaultUsername: string;
}

export interface GenerateArticleResponse {
  articleId: number;
  level: CefrLevel;
  title: string;
  wordCount: number;
}
