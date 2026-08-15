import { NavLink, Outlet } from 'react-router-dom'
import { Marca } from './Marca.jsx'

/* Icones de traco em currentColor, no mesmo espirito do site — nenhum emoji
   como elemento de interface. */
const I = (d) => () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
)

const icones = {
  visao: I(<><rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /></>),
  projetos: I(<><path d="M3 7.5A1.5 1.5 0 0 1 4.5 6h4l2 2.5h9A1.5 1.5 0 0 1 21 10v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18Z" /></>),
  conteudo: I(<><path d="M4 5h16" /><path d="M4 10h10" /><path d="M4 15h16" /><path d="M4 20h7" /></>),
  leads: I(<><path d="M16 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 17.5V19" /><circle cx="10" cy="8" r="3.5" /><path d="M19 11h-3" /><path d="M17.5 9.5v3" /></>),
  analytics: I(<><path d="M4 19V9" /><path d="M10 19V5" /><path d="M16 19v-7" /><path d="M3 21h18" /></>),
  seo: I(<><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.2-4.2" /></>),
  config: I(<><circle cx="12" cy="12" r="3.2" /><path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6" /></>),
  seguranca: I(<><path d="M12 3l7 3v5.5c0 4.3-2.9 8.1-7 9.5-4.1-1.4-7-5.2-7-9.5V6z" /><path d="M9.5 12l1.8 1.8 3.4-3.6" /></>),
  logs: I(<><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 1.8" /></>),
  sair: I(<><path d="M15 17l4-5-4-5" /><path d="M19 12H9" /><path d="M12 3H6a1.5 1.5 0 0 0-1.5 1.5v15A1.5 1.5 0 0 0 6 21h6" /></>),
}

const MENU = [
  { grupo: 'Presença', itens: [
    { para: '/', rotulo: 'Visão geral', icone: 'visao', fim: true },
    { para: '/analytics', rotulo: 'Analytics', icone: 'analytics' },
    { para: '/seo', rotulo: 'SEO', icone: 'seo' },
  ] },
  { grupo: 'Conteúdo', itens: [
    { para: '/projetos', rotulo: 'Projetos', icone: 'projetos' },
    { para: '/conteudo', rotulo: 'Conteúdo do site', icone: 'conteudo' },
  ] },
  { grupo: 'Negócio', itens: [
    { para: '/leads', rotulo: 'Leads', icone: 'leads', contador: 'leads' },
  ] },
  { grupo: 'Painel', itens: [
    { para: '/configuracoes', rotulo: 'Configurações', icone: 'config' },
    { para: '/seguranca', rotulo: 'Segurança', icone: 'seguranca' },
    { para: '/atividades', rotulo: 'Atividades', icone: 'logs' },
  ] },
]

export function Layout ({ usuario, contadores = {}, aoSair }) {
  return (
    <div className="app">
      <aside className="lateral">
        <div className="marca">
          <Marca tamanho={34} rosto="var(--superficie)" />
          <strong>LEÃO <span>MARTINS</span></strong>
        </div>

        <nav className="menu">
          {MENU.map(({ grupo, itens }) => (
            <div key={grupo}>
              <div className="menu-grupo">{grupo}</div>
              {itens.map(({ para, rotulo, icone, fim, contador }) => {
                const Icone = icones[icone]
                const total = contador ? contadores[contador] : 0
                return (
                  <NavLink
                    key={para} to={para} end={fim}
                    className={({ isActive }) => (isActive ? 'ativo' : undefined)}
                  >
                    <Icone />
                    {rotulo}
                    {total > 0 && <span className="bolha">{total}</span>}
                  </NavLink>
                )
              })}
            </div>
          ))}
        </nav>

        <div style={{ marginTop: 'auto', paddingTop: 16, borderTop: '1px solid var(--linha)' }}>
          <div style={{ padding: '0 10px 10px', fontSize: '.85rem' }}>
            <div style={{ color: 'var(--titulo)', fontWeight: 600 }}>{usuario?.nome}</div>
            <div style={{ color: 'var(--fraco)', fontSize: '.8rem' }}>{usuario?.email}</div>
          </div>
          <nav className="menu">
            <a href="#sair" onClick={(e) => { e.preventDefault(); aoSair() }}>
              <icones.sair />Sair
            </a>
          </nav>
        </div>
      </aside>

      <main className="conteudo">
        <Outlet />
      </main>
    </div>
  )
}

export function Topo ({ titulo, sub, children }) {
  return (
    <header className="topo">
      <div>
        <h1>{titulo}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {children && <div className="barra-acoes">{children}</div>}
    </header>
  )
}
