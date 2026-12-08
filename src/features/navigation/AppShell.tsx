import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  IconChevronRight,
  IconClock,
  IconClose,
  IconContent,
  IconHome,
  IconMore,
  IconSettings,
  IconStudy,
} from '../../components/ui/Icons';
import { TextButton } from '../../components/ui/TextButton';
import { useAuth } from '../auth/AuthProvider';
import {
  MORE_SHEET_ITEMS,
  PRIMARY_NAV_ITEMS,
  SETTINGS_NAV_ITEM,
} from './navItems';

export function AppShell() {
  const { signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  // Fecha a folha "Mais" sempre que mudar de tela
  useEffect(() => {
    setMoreSheetOpen(false);
  }, [location.pathname]);

  // Fecha a folha "Mais" ao apertar Escape
  useEffect(() => {
    if (!moreSheetOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMoreSheetOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [moreSheetOpen]);

  async function handleSignOut() {
    setSigningOut(true);
    await signOut();
    setSigningOut(false);
  }

  const isMoreRouteActive = MORE_SHEET_ITEMS.some(
    (item) =>
      location.pathname === item.path ||
      location.pathname.startsWith(`${item.path}/`),
  );

  return (
    <div className="min-h-dvh bg-canvas text-ink md:flex">
      {/* Menu lateral (desktop) */}
      <aside
        aria-label="Navegação principal"
        className="hidden md:sticky md:top-0 md:flex md:h-dvh md:w-60 md:shrink-0 md:flex-col md:border-r-[0.5px] md:border-hairline md:bg-surface"
      >
        <div className="px-5 pt-7 pb-5">
          <p className="text-[22px] font-light tracking-tight text-ink">
            OmniStudy
          </p>
          <p className="mt-0.5 text-[12px] font-normal text-secondary">
            Guia ENEM 2027
          </p>
        </div>

        <div aria-hidden="true" className="h-[0.5px] bg-hairline" />

        <nav className="flex-1 overflow-y-auto px-3 py-3">
          <ul className="space-y-0.5">
            {PRIMARY_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.path}>
                  <NavLink
                    to={item.path}
                    end={item.path === '/'}
                    className={({ isActive }) =>
                      `flex min-h-[44px] items-center gap-3 rounded-group px-3 text-[15px] font-normal transition-colors ${
                        isActive
                          ? 'bg-canvas font-medium text-accent'
                          : 'text-ink hover:bg-pressed'
                      }`
                    }
                  >
                    <Icon className="h-5 w-5 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </nav>

        <div aria-hidden="true" className="h-[0.5px] bg-hairline" />

        <div className="px-3 py-3">
          <NavLink
            to={SETTINGS_NAV_ITEM.path}
            className={({ isActive }) =>
              `flex min-h-[44px] items-center gap-3 rounded-group px-3 text-[15px] font-normal transition-colors ${
                isActive
                  ? 'bg-canvas font-medium text-accent'
                  : 'text-ink hover:bg-pressed'
              }`
            }
          >
            <IconSettings className="h-5 w-5 shrink-0" />
            <span>{SETTINGS_NAV_ITEM.label}</span>
          </NavLink>

          <div className="mt-1 px-3 py-2">
            <TextButton
              variant="secondary"
              disabled={signingOut}
              onClick={handleSignOut}
              className="text-[14px]"
            >
              {signingOut ? 'Saindo...' : 'Sair'}
            </TextButton>
          </div>
        </div>
      </aside>

      {/* Coluna principal */}
      <div className="flex min-h-dvh flex-1 flex-col">
        {/* Barra superior translúcida (celular) */}
        <header className="ios-bar sticky top-0 z-20 flex h-12 items-center justify-center border-b-[0.5px] border-hairline px-4 md:hidden">
          <span className="text-[16px] font-medium tracking-tight text-ink">
            OmniStudy
          </span>
        </header>

        {/* Conteúdo da rota ativa */}
        <main
          className={`mx-auto w-full flex-1 px-4 pt-6 pb-28 md:px-10 md:py-10 ${
            location.pathname === '/planejamento' ? 'max-w-5xl' : 'max-w-2xl'
          }`}
        >
          <Outlet />
        </main>
      </div>

      {/* Folha inferior "Mais" no celular */}
      {moreSheetOpen ? (
        <div
          className="fixed inset-0 z-40 flex flex-col justify-end md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mais opções"
        >
          <button
            type="button"
            aria-label="Fechar menu Mais"
            onClick={() => setMoreSheetOpen(false)}
            className="absolute inset-0 bg-black/40"
          />

          <div className="pb-safe relative z-10 rounded-t-[14px] border-t-[0.5px] border-hairline bg-canvas px-4 pt-4 pb-6">
            <div className="mb-3 flex items-center justify-between px-1">
              <h2 className="text-[20px] font-light tracking-tight text-ink">
                Mais
              </h2>
              <button
                type="button"
                aria-label="Fechar"
                onClick={() => setMoreSheetOpen(false)}
                className="flex h-8 w-8 items-center justify-center text-secondary hover:text-ink"
              >
                <IconClose className="h-5 w-5" />
              </button>
            </div>

            <div className="overflow-hidden rounded-group bg-surface">
              {MORE_SHEET_ITEMS.map((item, index) => {
                const Icon = item.icon;
                const isLast = index === MORE_SHEET_ITEMS.length - 1;
                const isActive =
                  location.pathname === item.path ||
                  location.pathname.startsWith(`${item.path}/`);

                return (
                  <div key={item.path}>
                    <button
                      type="button"
                      onClick={() => {
                        setMoreSheetOpen(false);
                        navigate(item.path);
                      }}
                      className={`flex min-h-[48px] w-full items-center justify-between px-4 text-left text-[16px] font-normal transition-colors active:bg-pressed ${
                        isActive ? 'text-accent' : 'text-ink'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon className="h-5 w-5 shrink-0" />
                        <span>{item.label}</span>
                      </span>
                      <IconChevronRight className="h-4 w-4 text-secondary" />
                    </button>
                    {!isLast ? (
                      <div
                        aria-hidden="true"
                        className="ml-12 h-[0.5px] bg-hairline"
                      />
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}

      {/* Barra fixa inferior translúcida (celular) com botão central "Estudar" */}
      <nav
        aria-label="Navegação inferior"
        className="ios-bar pb-safe fixed inset-x-0 bottom-0 z-30 border-t-[0.5px] border-hairline md:hidden"
      >
        <div className="mx-auto grid h-[56px] max-w-lg grid-cols-5 items-center px-1">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-normal ${
                isActive ? 'text-accent' : 'text-secondary'
              }`
            }
          >
            <IconHome className="h-5 w-5" />
            <span>Início</span>
          </NavLink>

          <NavLink
            to="/conteudo"
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-normal ${
                isActive ? 'text-accent' : 'text-secondary'
              }`
            }
          >
            <IconContent className="h-5 w-5" />
            <span>Conteúdo</span>
          </NavLink>

          <NavLink
            to="/estudar"
            aria-label="Estudar"
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium ${
                isActive ? 'text-accent' : 'text-accent'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`flex h-7 w-12 items-center justify-center rounded-full bg-accent text-white transition-opacity ${
                    isActive ? 'opacity-100' : 'opacity-90'
                  }`}
                >
                  <IconStudy className="h-4 w-4" />
                </span>
                <span>Estudar</span>
              </>
            )}
          </NavLink>

          <NavLink
            to="/tempo"
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-normal ${
                isActive ? 'text-accent' : 'text-secondary'
              }`
            }
          >
            <IconClock className="h-5 w-5" />
            <span>Tempo</span>
          </NavLink>

          <button
            type="button"
            onClick={() => setMoreSheetOpen((open) => !open)}
            aria-expanded={moreSheetOpen}
            aria-label="Mais"
            className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-normal ${
              moreSheetOpen || isMoreRouteActive
                ? 'text-accent'
                : 'text-secondary'
            }`}
          >
            <IconMore className="h-5 w-5" />
            <span>Mais</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
