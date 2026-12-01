import React, { useEffect } from 'react';
import { Building2, Info, Power, Settings } from 'lucide-react';
import type { ActiveTab, AuthUser } from '../types/gyankosh';

interface HeaderProps {
  setActiveTab: (tab: ActiveTab) => void;
  authUser: AuthUser;
  showSettingsModal: boolean;
  setShowSettingsModal: React.Dispatch<React.SetStateAction<boolean>>;
  onSignOut: () => void;
  onOpenBetaInfo: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  setActiveTab,
  authUser,
  showSettingsModal,
  setShowSettingsModal,
  onSignOut,
  onOpenBetaInfo
}) => {
  useEffect(() => {
    if (!showSettingsModal || !authUser.loggedIn) return;
    const handleOutsideClick = (event: MouseEvent | TouchEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && !target.closest('[data-gear-account-menu]')) {
        setShowSettingsModal(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowSettingsModal(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('touchstart', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('touchstart', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showSettingsModal, authUser.loggedIn, setShowSettingsModal]);

  const userInitials = (authUser.name || 'U')
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() || '')
    .join('');

  return (
    <header className="no-print sticky top-0 z-30 bg-[#0B2545] text-white border-b border-[#19537d] shadow-sm">
      <div className="h-1 w-full bg-gradient-to-r from-[#D97706] via-amber-500 to-[#0D9488]" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
        {/* Zone 1: Brand Title + Beta Badge */}
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-2 sm:gap-2.5 text-left cursor-pointer group whitespace-nowrap shrink-0"
          >
            <span className="w-8 h-8 rounded-lg bg-white/10 border border-white/20 flex items-center justify-center shrink-0">
              <Building2 className="w-4 h-4 text-amber-400" />
            </span>
            <span className="text-sm sm:text-lg font-bold tracking-tight text-white group-hover:text-amber-200 transition whitespace-nowrap">
              SPM NIWAS <span className="text-amber-400 font-normal">|</span> Gyankosh
            </span>
          </button>
          <span className="inline-flex items-center gap-1 shrink-0">
            <span className="px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-400/40 text-amber-300 text-[10px] font-bold uppercase tracking-wider leading-none">
              Beta
            </span>
            <button
              type="button"
              onClick={onOpenBetaInfo}
              aria-label="Gyankosh Beta information and disclaimer"
              title="Beta information & disclaimer"
              className="p-1 rounded-full text-amber-300/90 hover:text-white hover:bg-white/15 transition cursor-pointer inline-flex items-center justify-center"
            >
              <Info className="w-3.5 h-3.5" />
            </button>
          </span>
        </div>

        {/* Zone 2: Primary Account Action */}
        <div className="flex items-center shrink-0">
          {authUser.loggedIn ? (
            <div className="relative" data-gear-account-menu>
              <button
                type="button"
                onClick={() => setShowSettingsModal((prev) => !prev)}
                className={`relative p-2 rounded-lg border text-white transition cursor-pointer flex items-center justify-center shrink-0 ${
                  showSettingsModal
                    ? 'bg-white/20 border-white/40 ring-2 ring-amber-300/40'
                    : 'bg-white/10 hover:bg-white/20 border-white/20'
                }`}
                title="Account & Settings"
                aria-label="Account & Settings"
                aria-expanded={showSettingsModal}
              >
                <Settings className="w-4 h-4 text-amber-300" />
              </button>

              {showSettingsModal && (
                <div className="absolute right-0 mt-2.5 w-72 rounded-2xl bg-white text-slate-900 shadow-2xl border border-slate-200/90 z-50">
                  <div
                    className="absolute -top-2 right-3.5 w-4 h-4 bg-white border-t border-l border-slate-200/90 rotate-45"
                    aria-hidden="true"
                  />
                  <div className="relative p-4 space-y-3">
                    <div className="flex items-center gap-3">
                      {authUser.avatarUrl ? (
                        <img
                          src={authUser.avatarUrl}
                          alt={authUser.name}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-full object-cover border border-slate-200 shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-full bg-[#0F3D5E] text-white flex items-center justify-center text-sm font-bold shrink-0">
                          {userInitials}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <h4 className="text-sm font-bold text-slate-900 truncate">
                          {authUser.name}
                        </h4>
                        <p className="text-xs text-slate-500 truncate">{authUser.email}</p>
                        <p className="text-[11px] font-semibold text-[#0F3D5E] mt-0.5 truncate">
                          {authUser.role === 'Logged In User' ||
                          authUser.role === 'In-House Staff (SPM-NIWAS)'
                            ? 'User login'
                            : authUser.role === 'Portal Admin'
                            ? 'Admin'
                            : authUser.role}
                        </p>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-end">
                      <button
                        type="button"
                        onClick={onSignOut}
                        className="p-2 rounded-lg text-rose-700 hover:bg-rose-50 inline-flex items-center justify-center transition cursor-pointer"
                        title="Log out"
                        aria-label="Log out"
                      >
                        <Power className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowSettingsModal(true)}
              className="px-4 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold text-xs sm:text-sm transition cursor-pointer whitespace-nowrap shrink-0"
            >
              Login
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
