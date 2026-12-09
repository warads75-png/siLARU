import { LogIn, LogOut, Menu, Shield, X } from 'lucide-react';
import { useState } from 'react';
import { PageRoute } from '../types/bindu';
import { BrandLogo } from './BrandLogo';

interface HeaderProps {
  activeRoute: PageRoute;
  isAdminLoggedIn: boolean;
  isTeacherLoggedIn: boolean;
  onNavigate: (route: PageRoute) => void;
  onLogoutAdmin: () => void;
  onLogoutTeacher: () => void;
}

export function Header({
  activeRoute,
  isAdminLoggedIn,
  isTeacherLoggedIn,
  onNavigate,
  onLogoutAdmin,
  onLogoutTeacher,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: { route: PageRoute; label: string }[] = [
    { route: 'beranda', label: 'Beranda' },
    {
      route: isTeacherLoggedIn ? 'dashboard-guru' : 'login-guru',
      label: isTeacherLoggedIn ? 'Portal Guru' : 'Login Guru',
    },
    ...(isTeacherLoggedIn
      ? [
          { route: 'kirim-laporan' as PageRoute, label: 'Kirim Laporan' },
          { route: 'cek-status' as PageRoute, label: 'Cek Status' },
        ]
      : []),
    ...(!isTeacherLoggedIn
      ? [
          {
            route: (isAdminLoggedIn ? 'admin' : 'login-admin') as PageRoute,
            label: isAdminLoggedIn ? 'Dashboard Admin' : 'Login Admin',
          },
        ]
      : []),
    { route: 'panduan', label: 'Panduan' },
  ];

  const handleGo = (route: PageRoute) => {
    setMobileOpen(false);
    if (route === 'admin' && !isAdminLoggedIn) {
      onNavigate('login-admin');
      return;
    }
    if (
      (route === 'dashboard-guru' ||
        route === 'kirim-laporan' ||
        route === 'cek-status') &&
      !isTeacherLoggedIn
    ) {
      onNavigate('login-guru');
      return;
    }
    onNavigate(route);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#0A2A5E] text-white border-b border-white/10 shadow-[0_2px_14px_rgba(7,30,69,0.22)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[70px] flex items-center justify-between gap-6">
        {/* Zone 1: Brand */}
        <button
          type="button"
          onClick={() => handleGo('beranda')}
          className="flex items-center gap-3 text-left min-w-0 shrink-0 cursor-pointer group"
        >
          <BrandLogo size="md" />
          <div className="min-w-0">
            <span className="block font-display text-[16px] sm:text-[18px] font-bold tracking-tight text-white leading-tight whitespace-nowrap group-hover:text-[#F0D573] transition-colors">
              Si LARU
            </span>
            <span className="hidden xl:block text-[11px] text-white/75 leading-tight truncate max-w-[360px] mt-0.5">
              Aplikasi Pelaporan Guru Kota Kupang · Bimas Hindu Kemenag
            </span>
          </div>
        </button>

        {/* Zone 2: Primary navigation */}
        <nav
          className="hidden lg:flex items-center gap-6 text-[13.5px] font-medium"
          aria-label="Navigasi utama"
        >
          {navItems.map((item) => {
            const isActive =
              activeRoute === item.route ||
              (item.route === 'admin' && activeRoute === 'login-admin') ||
              (item.route === 'login-admin' && activeRoute === 'admin') ||
              (item.route === 'dashboard-guru' && activeRoute === 'login-guru') ||
              (item.route === 'login-guru' && activeRoute === 'dashboard-guru');
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleGo(item.route)}
                className={`relative py-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#F0D573] font-semibold'
                    : 'text-white/85 hover:text-white'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute left-0 right-0 -bottom-[1px] h-[2px] rounded-full bg-[#C9A227]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action + Mobile Hamburger */}
        <div className="flex items-center gap-2.5 shrink-0">
          {isAdminLoggedIn ? (
            <button
              type="button"
              onClick={onLogoutAdmin}
              className="hidden sm:inline-flex items-center gap-2 rounded-lg bg-white/12 hover:bg-white/20 border border-white/20 px-4 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 text-[#F0D573]" />
              Keluar Admin
            </button>
          ) : isTeacherLoggedIn ? (
            <button
              type="button"
              onClick={onLogoutTeacher}
              className="hidden sm:inline-flex items-center gap-2 rounded-lg bg-white/12 hover:bg-white/20 border border-white/20 px-4 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 text-[#F0D573]" />
              Keluar Guru
            </button>
          ) : (
            <div className="hidden sm:flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleGo('login-guru')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#C9A227] hover:bg-[#B8921E] px-3.5 py-2 text-xs font-bold text-[#0A2A5E] transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
              >
                <LogIn className="w-3.5 h-3.5" />
                Login Guru
              </button>
              <button
                type="button"
                onClick={() => handleGo('login-admin')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white/12 hover:bg-white/20 border border-white/25 px-3.5 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5 text-[#F0D573]" />
                Login Admin
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="lg:hidden w-10 h-10 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors cursor-pointer"
            aria-label={mobileOpen ? 'Tutup menu' : 'Buka menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden bg-[#08224D] border-t border-white/10 px-4 py-3 space-y-1 animate-fade-up">
          <p className="px-3 pb-2 text-[11px] text-white/65 border-b border-white/10 mb-2">
            Bimbingan Masyarakat Hindu — Sistem Laporan Sertifikasi Guru (TPG) · Kementerian Agama Kota Kupang, NTT
          </p>
          {navItems.map((item) => {
            const isActive =
              activeRoute === item.route ||
              (item.route === 'admin' && activeRoute === 'login-admin') ||
              (item.route === 'login-admin' && activeRoute === 'admin') ||
              (item.route === 'dashboard-guru' && activeRoute === 'login-guru') ||
              (item.route === 'login-guru' && activeRoute === 'dashboard-guru');
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleGo(item.route)}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#C9A227]/20 text-[#F0D573] font-semibold'
                    : 'text-white/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <div className="pt-2 border-t border-white/10 mt-2 space-y-2">
            {isAdminLoggedIn ? (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onLogoutAdmin();
                }}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-white/10 hover:bg-white/20 px-4 py-2.5 text-sm font-semibold text-white cursor-pointer"
              >
                <Shield className="w-4 h-4 text-[#F0D573]" />
                Keluar Sesi Admin
              </button>
            ) : isTeacherLoggedIn ? (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onLogoutTeacher();
                }}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-white/10 hover:bg-white/20 px-4 py-2.5 text-sm font-semibold text-white cursor-pointer"
              >
                <LogOut className="w-4 h-4 text-[#F0D573]" />
                Keluar Sesi Guru
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleGo('login-guru')}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#C9A227] hover:bg-[#B8921E] px-4 py-2.5 text-sm font-bold text-[#0A2A5E] cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  Login Guru
                </button>
                <button
                  type="button"
                  onClick={() => handleGo('login-admin')}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-white/10 hover:bg-white/20 px-4 py-2.5 text-sm font-semibold text-white cursor-pointer"
                >
                  <Shield className="w-4 h-4 text-[#F0D573]" />
                  Login Admin
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
