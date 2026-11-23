// Moldura do painel (etapa6 §3, "Responsivo"):
//   ≥ 1024 px  menu lateral de 240 px com os nomes (canvas, computador);
//   640–1023   o mesmo menu recolhido, só com ícones;
//   < 640      barra do topo com o título + barra inferior com 4 itens e
//              "Mais" (canvas, celular).
// Tudo com CSS (classes sm:/lg: do Tailwind): nada de "medir a tela" em JS.
import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router';
import { useSessao } from '../../compartilhado/sessao';
import { IconeLogo, IconeSair } from '../../compartilhado/ui/Icones';
import { Modal } from '../../compartilhado/ui/Modal';
import { AREAS, caminhoDoItem, type Area, type ConfigArea } from './menus';
import { ContextoTitulo } from './titulo';

export function LayoutPainel({ area }: { area: Area }) {
  const cfg = AREAS[area];
  const [titulo, setTitulo] = useState('');

  return (
    <ContextoTitulo.Provider value={setTitulo}>
      <div className="painel flex h-full">
        <MenuLateral cfg={cfg} />
        <div className="flex min-w-0 grow flex-col">
          <header className="flex h-[60px] shrink-0 items-center gap-2.5 border-b border-borda bg-superficie px-4 sm:hidden">
            <LogoArea cfg={cfg} tamanho={30} />
            <h1 className="m-0 truncate text-[17px] font-extrabold">{titulo}</h1>
          </header>
          <main className="min-w-0 grow overflow-y-auto">
            <div className="flex max-w-[1100px] flex-col gap-5 px-4 py-4 sm:px-8 sm:py-7">
              <Outlet />
            </div>
          </main>
          <BarraInferior cfg={cfg} area={area} />
        </div>
      </div>
    </ContextoTitulo.Provider>
  );
}

function LogoArea({ cfg, tamanho }: { cfg: ConfigArea; tamanho: number }) {
  return (
    <span
      className={`flex shrink-0 items-center justify-center text-white ${cfg.corLogo}`}
      style={{ width: tamanho, height: tamanho, borderRadius: tamanho * 0.29 }}
    >
      <cfg.Logo tamanho={Math.round(tamanho * 0.56)} />
    </span>
  );
}

function MenuLateral({ cfg }: { cfg: ConfigArea }) {
  const { usuario, sair } = useSessao();
  const navegar = useNavigate();
  const item = 'flex h-11 shrink-0 items-center gap-3 rounded-[10px] text-[15px] font-semibold no-underline max-lg:justify-center lg:px-3';

  return (
    <nav
      aria-label={`Menu da ${cfg.nome.toLowerCase()}`}
      className="hidden w-[76px] shrink-0 flex-col gap-1 overflow-y-auto border-r border-borda bg-superficie px-3.5 py-5 sm:flex lg:w-[240px]"
    >
      <div className="flex items-center gap-2.5 pb-[18px] max-lg:justify-center lg:px-2">
        <LogoArea cfg={cfg} tamanho={34} />
        <div className="hidden flex-col lg:flex">
          <span className="text-lg font-extrabold tracking-[-0.02em]">Lanchei</span>
          <span className="text-xs font-semibold text-texto-3">{cfg.nome}</span>
        </div>
      </div>

      {cfg.itens.map((i) => (
        <NavLink
          key={i.caminho}
          to={caminhoDoItem(cfg, i)}
          end={i.caminho === ''}
          aria-label={i.nome}
          title={i.nome}
          className={({ isActive }) => `${item} ${isActive ? 'bg-texto text-white' : 'text-texto-2 hover:bg-neutro'}`}
        >
          {/* Recolhido: só o ícone. Aberto: só o nome (como no canvas). */}
          <span className="lg:hidden">
            <i.Icone tamanho={22} />
          </span>
          <span className="hidden lg:inline">{i.nome}</span>
        </NavLink>
      ))}

      <div className="grow" />

      {usuario && (
        <div className="flex items-center gap-2 border-t border-borda pt-3 pb-2 max-lg:justify-center lg:px-2">
          <span className="hidden min-w-0 grow truncate text-sm font-semibold text-texto-2 lg:block">{usuario.nome}</span>
          <button
            type="button"
            onClick={() => void sair().then(() => navegar('/login', { replace: true }))}
            aria-label="Sair"
            title="Sair"
            className="flex size-11 shrink-0 items-center justify-center rounded-[10px] text-texto-2 hover:bg-neutro"
          >
            <IconeSair />
          </button>
        </div>
      )}

      {cfg.raiz === '/painel/cantina' && (
        <Link
          to="/caixa"
          aria-label="Abrir caixa"
          className="flex h-12 shrink-0 items-center justify-center rounded-xl bg-texto text-[15px] font-bold text-white no-underline"
        >
          <span className="lg:hidden">
            <IconeLogo />
          </span>
          <span className="hidden lg:inline">Abrir caixa</span>
        </Link>
      )}
    </nav>
  );
}

function BarraInferior({ cfg, area }: { cfg: ConfigArea; area: Area }) {
  const [mais, setMais] = useState(false);
  const { usuario, sair } = useSessao();
  const navegar = useNavigate();
  const principais = cfg.itens.filter((i) => i.principal);
  const outros = cfg.itens.filter((i) => !i.principal);

  const marca = (ativa: boolean) => <span className={`h-1 w-6 rounded-full ${ativa ? cfg.corMarca : 'bg-transparent'}`} />;
  const aba = 'flex flex-col items-center justify-center gap-1 text-xs font-bold no-underline';

  return (
    <>
      <nav
        aria-label="Menu"
        className="grid shrink-0 border-t border-borda bg-superficie pb-[env(safe-area-inset-bottom)] sm:hidden"
        style={{ gridTemplateColumns: `repeat(${principais.length + 1}, minmax(0, 1fr))` }}
      >
        {principais.map((i) => (
          <NavLink key={i.caminho} to={caminhoDoItem(cfg, i)} end={i.caminho === ''} className={`${aba} h-[72px]`}>
            {({ isActive }) => (
              <>
                {marca(isActive)}
                <span className={isActive ? 'text-texto' : 'text-texto-3'}>{i.nome}</span>
              </>
            )}
          </NavLink>
        ))}
        <button type="button" onClick={() => setMais(true)} className={`${aba} h-[72px] text-texto-3`} aria-haspopup="dialog">
          {marca(false)}
          Mais
        </button>
      </nav>

      <Modal aberto={mais} aoFechar={() => setMais(false)} rotulo="Mais opções" className="w-[420px]">
        <div className="flex flex-col gap-1 p-4">
          <p className="m-0 px-2 pb-2 text-base font-extrabold">{usuario?.nome}</p>
          {outros.map((i) => (
            <NavLink
              key={i.caminho}
              to={caminhoDoItem(cfg, i)}
              onClick={() => setMais(false)}
              className={({ isActive }) =>
                `flex h-12 items-center gap-3 rounded-xl px-3 text-base font-semibold no-underline ${isActive ? 'bg-texto text-white' : 'text-texto'}`
              }
            >
              <i.Icone tamanho={22} />
              {i.nome}
            </NavLink>
          ))}
          {area === 'cantina' && (
            <Link to="/caixa" className="mt-2 flex h-12 items-center justify-center rounded-xl bg-texto text-base font-bold text-white no-underline">
              Abrir caixa
            </Link>
          )}
          <button
            type="button"
            onClick={() => void sair().then(() => navegar('/login', { replace: true }))}
            className="mt-1 flex h-12 items-center justify-center gap-2 rounded-xl border border-borda-2 text-base font-bold"
          >
            <IconeSair />
            Sair
          </button>
          <button type="button" onClick={() => setMais(false)} className="h-12 text-base font-bold text-texto-3">
            Fechar
          </button>
        </div>
      </Modal>
    </>
  );
}
