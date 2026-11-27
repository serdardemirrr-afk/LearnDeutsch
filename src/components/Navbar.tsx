// UC-01, UC-04: Uc bolgeli ust navigasyon cubugu

import type { CefrLevel } from '../types';

interface NavbarProps {
  currentView: 'home' | 'detail' | 'admin';
  adminAuthenticated: boolean;
  onNavigateHome: (level?: CefrLevel) => void;
  onNavigateAdmin: () => void;
}

export function Navbar({
  currentView,
  adminAuthenticated,
  onNavigateHome,
  onNavigateAdmin,
}: NavbarProps) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-4 sm:px-6 lg:px-8">
        {/* Bolge 1: Tek satir marka adi */}
        <button
          type="button"
          onClick={() => onNavigateHome()}
          className="font-display text-lg font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer hover:text-blue-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 rounded"
        >
          Almanca Okuma & Test
        </button>

        {/* Bolge 2: Tek satir navigasyon baglantilari */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <button
            type="button"
            onClick={() => onNavigateHome('A1')}
            className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-slate-900 hover:underline underline-offset-4 ${
              currentView === 'home' ? 'text-slate-900 underline' : ''
            }`}
          >
            Okuma Parçaları
          </button>
          <button
            type="button"
            onClick={() => onNavigateHome('A1')}
            className="whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-slate-900 hover:underline underline-offset-4"
          >
            Başlangıç (A1)
          </button>
          <button
            type="button"
            onClick={() => onNavigateHome('B1')}
            className="whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-slate-900 hover:underline underline-offset-4"
          >
            Orta (B1)
          </button>
          <button
            type="button"
            onClick={onNavigateAdmin}
            className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-slate-900 hover:underline underline-offset-4 ${
              currentView === 'admin' ? 'text-slate-900 underline' : ''
            }`}
          >
            Yönetici Paneli
          </button>
        </nav>

        {/* Bolge 3: Tek birincil aksiyon */}
        <div className="flex items-center shrink-0">
          {currentView === 'admin' ? (
            <button
              type="button"
              onClick={() => onNavigateHome()}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
            >
              Öğrenci Görünümü
            </button>
          ) : (
            <button
              type="button"
              onClick={onNavigateAdmin}
              className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
            >
              {adminAuthenticated ? 'İçerik Üret' : 'Admin Girişi'}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
