// UC-04, UC-05 | KR-07..KR-13: Admin ilk kurulum/giris, cikis ve Gemini destekli icerik uretim paneli

import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Lock,
  LogOut,
  Sparkles,
} from 'lucide-react';
import {
  ApiError,
  generateArticle,
  loginAdmin,
  logoutAdmin,
  setupAdminAccount,
} from '../api';
import {
  CEFR_DESCRIPTIONS,
  CEFR_LEVELS,
  type AdminStatus,
  type CefrLevel,
  type GenerateArticleResponse,
} from '../types';

interface AdminViewProps {
  status: AdminStatus | null;
  statusLoading: boolean;
  onStatusRefresh: () => Promise<void>;
  onOpenArticle: (articleId: number) => void;
}

export function AdminView({
  status,
  statusLoading,
  onStatusRefresh,
  onOpenArticle,
}: AdminViewProps) {
  // Giris / Ilk kurulum form state
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Icerik uretim form state
  const [level, setLevel] = useState<CefrLevel>('A2');
  const [topic, setTopic] = useState('');
  const [wordCount, setWordCount] = useState<string>('150');
  const [genError, setGenError] = useState<string | null>(null);
  const [genSubmitting, setGenSubmitting] = useState(false);
  const [generatedResult, setGeneratedResult] = useState<GenerateArticleResponse | null>(null);

  useEffect(() => {
    if (status?.defaultUsername) {
      setUsername(status.defaultUsername);
    }
  }, [status?.defaultUsername]);

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authSubmitting) return;
    setAuthError(null);

    const cleanUser = username.trim();
    if (cleanUser.length < 3 || cleanUser.length > 50) {
      setAuthError('Kullanıcı adı 3 ile 50 karakter arasında olmalıdır.');
      return;
    }
    if (password.length < 6) {
      setAuthError('Admin şifresi en az 6 karakter olmalıdır.');
      return;
    }
    if (password !== confirmPassword) {
      setAuthError('Girilen şifreler birbiriyle eşleşmiyor.');
      return;
    }

    setAuthSubmitting(true);
    try {
      await setupAdminAccount(cleanUser, password);
      setPassword('');
      setConfirmPassword('');
      await onStatusRefresh();
    } catch (err) {
      setAuthError(err instanceof ApiError ? err.message : 'Kurulum sırasında bir hata oluştu.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authSubmitting) return;
    setAuthError(null);

    if (!username.trim() || !password) {
      setAuthError('Lütfen kullanıcı adı ve şifre alanlarını doldurun.');
      return;
    }

    setAuthSubmitting(true);
    try {
      await loginAdmin(username.trim(), password);
      setPassword('');
      await onStatusRefresh();
    } catch (err) {
      setAuthError(err instanceof ApiError ? err.message : 'Giriş yapılırken bir hata oluştu.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await logoutAdmin();
    setGeneratedResult(null);
    setGenError(null);
    await onStatusRefresh();
  };

  const handleGenerateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (genSubmitting) return;

    setGenError(null);
    setGeneratedResult(null);

    const cleanTopic = topic.trim();
    const parsedCount = Number(wordCount);

    // KR-09: Istemci tarafi on dogrulama (gecersizse dis API cagrisi yapilmaz)
    if (cleanTopic.length < 3 || cleanTopic.length > 100) {
      setGenError('Konu alanı 3 ile 100 karakter arasında olmalıdır.');
      return;
    }
    if (!Number.isInteger(parsedCount) || parsedCount < 50 || parsedCount > 600) {
      setGenError('Yaklaşık kelime sayısı 50 ile 600 arasında bir tam sayı olmalıdır.');
      return;
    }

    setGenSubmitting(true);
    try {
      const res = await generateArticle(level, cleanTopic, parsedCount);
      setGeneratedResult(res);
      setTopic('');
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          await onStatusRefresh();
        }
        setGenError(err.message);
      } else {
        setGenError('İçerik üretilirken beklenmeyen bir hata oluştu.');
      }
    } finally {
      setGenSubmitting(false);
    }
  };

  if (statusLoading) {
    return (
      <main className="mx-auto max-w-xl px-4 py-12 sm:px-6">
        <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white p-8" />
      </main>
    );
  }

  // Oturumsuz gorunum: Ilk kurulum veya Admin Girisi
  if (!status?.authenticated) {
    const isSetup = Boolean(status?.setupRequired);

    return (
      <main className="mx-auto max-w-md px-4 py-12 sm:px-6">
        <div className="rounded-xl border border-slate-200 bg-white p-7">
          <div className="flex items-center gap-2.5 text-slate-900">
            <Lock className="h-5 w-5 text-blue-700" aria-hidden="true" />
            <h1 className="font-display text-2xl font-semibold">
              {isSetup ? 'İlk Admin Hesabını Oluştur' : 'Admin Girişi'}
            </h1>
          </div>

          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            {isSetup
              ? 'Ortam değişkeninde yönetici şifresi tanımlanmadığı için ilk kullanıma özel bir yönetici şifresi belirleyin.'
              : 'Yeni Almanca okuma parçası ve test üretmek için yönetici hesabınızla oturum açın.'}
          </p>

          {authError && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-900"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
              <span>{authError}</span>
            </div>
          )}

          <form
            onSubmit={isSetup ? handleSetupSubmit : handleLoginSubmit}
            className="mt-6 space-y-4"
            noValidate
          >
            <div>
              <label htmlFor="admin-username" className="block text-sm font-medium text-slate-700">
                Kullanıcı Adı
              </label>
              <input
                id="admin-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="block text-sm font-medium text-slate-700">
                Şifre
              </label>
              <input
                id="admin-password"
                type="password"
                autoComplete={isSetup ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
              />
            </div>

            {isSetup && (
              <div>
                <label
                  htmlFor="admin-password-confirm"
                  className="block text-sm font-medium text-slate-700"
                >
                  Şifre (Tekrar)
                </label>
                <input
                  id="admin-password-confirm"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
            >
              {authSubmitting
                ? 'İşleniyor...'
                : isSetup
                  ? 'Şifreyi Kaydet ve Giriş Yap'
                  : 'Giriş Yap'}
            </button>
          </form>
        </div>
      </main>
    );
  }

  // Oturum acik: Icerik Uretim Paneli (UC-05)
  return (
    <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900 sm:text-3xl">
            Yapay Zekâ ile İçerik Üret
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Oturum açık: <span className="font-semibold text-slate-900">{status.username}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Çıkış Yap</span>
        </button>
      </div>

      {/* Basarili uretim mesaji (KR-10) */}
      {generatedResult && (
        <div
          role="status"
          className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
            <div className="flex-1">
              <p className="text-sm font-semibold">
                Makale ve 5 soruluk test başarıyla üretilip kaydedildi!
              </p>
              <p className="mt-1 text-sm text-emerald-900" lang="de">
                <span className="font-semibold">{generatedResult.level}</span> · {generatedResult.title} ·{' '}
                <span className="font-mono tabular-nums">{generatedResult.wordCount}</span> kelime
              </p>
              <button
                type="button"
                onClick={() => onOpenArticle(generatedResult.articleId)}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors cursor-pointer"
              >
                <span>Oluşturulan Makaleyi Görüntüle</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dogrulama / API Hata Uyarisi (KR-09, KR-11, KR-12) */}
      {genError && (
        <div
          role="alert"
          className="mt-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
          <span>{genError}</span>
        </div>
      )}

      <form
        onSubmit={handleGenerateSubmit}
        className="mt-6 space-y-5 rounded-xl border border-slate-200 bg-white p-6 sm:p-7"
        noValidate
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="gen-level" className="block text-sm font-medium text-slate-700">
              CEFR Seviyesi
            </label>
            <select
              id="gen-level"
              value={level}
              onChange={(e) => setLevel(e.target.value as CefrLevel)}
              disabled={genSubmitting}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
            >
              {CEFR_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl} — {CEFR_DESCRIPTIONS[lvl]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="gen-word-count" className="block text-sm font-medium text-slate-700">
              Yaklaşık Kelime Sayısı (50–600)
            </label>
            <input
              id="gen-word-count"
              type="number"
              min={50}
              max={600}
              value={wordCount}
              onChange={(e) => setWordCount(e.target.value)}
              disabled={genSubmitting}
              required
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
            />
          </div>
        </div>

        <div>
          <label htmlFor="gen-topic" className="block text-sm font-medium text-slate-700">
            Konu (3–100 karakter)
          </label>
          <input
            id="gen-topic"
            type="text"
            minLength={3}
            maxLength={100}
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            disabled={genSubmitting}
            placeholder="Örn: Im Supermarkt, Öffentlicher Nahverkehr in Deutschland"
            required
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
          />
          <p className="mt-1.5 text-xs text-slate-500">
            Sistem otomatik olarak 1 Almanca makale ve 5 soru (2 dilbilgisi, 3 okuduğunu anlama)
            üretir, şıkları sunucuda karıştırır ve Türkçe açıklamalarla kaydeder.
          </p>
        </div>

        <button
          type="submit"
          disabled={genSubmitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
        >
          {genSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Üretiliyor, lütfen bekleyin...</span>
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>Üret ve Kaydet</span>
            </>
          )}
        </button>
      </form>
    </main>
  );
}
