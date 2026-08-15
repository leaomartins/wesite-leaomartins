/**
 * O leão da marca, o mesmo desenho do site.
 *
 * No site ele e um <symbol> reaproveitado com <use>, e as cores entram como
 * custom properties porque seletor CSS nao atravessa a shadow tree do <use>
 * (está documentado no README). Aqui o componente e inline, entao nao ha shadow
 * tree — mas as cores continuam vindo de var(), para as duas marcas mudarem
 * juntas quando a paleta mudar.
 */
export function Marca ({ tamanho = 38, rosto = 'var(--superficie)', className }) {
  return (
    <svg
      viewBox="0 0 64 64" width={tamanho} height={tamanho} className={className}
      aria-hidden="true" focusable="false"
      style={{ '--acento-marca': 'var(--acento)', flex: `0 0 ${tamanho}px` }}
    >
      <g fill="var(--acento)">
        <circle cx="53" cy="32" r="8" /><circle cx="50.19" cy="42.5" r="8" />
        <circle cx="42.5" cy="50.19" r="8" /><circle cx="32" cy="53" r="8" />
        <circle cx="21.5" cy="50.19" r="8" /><circle cx="13.81" cy="42.5" r="8" />
        <circle cx="11" cy="32" r="8" /><circle cx="13.81" cy="21.5" r="8" />
        <circle cx="21.5" cy="13.81" r="8" /><circle cx="32" cy="11" r="8" />
        <circle cx="42.5" cy="13.81" r="8" /><circle cx="50.19" cy="21.5" r="8" />
        <circle cx="32" cy="32" r="21" />
      </g>
      <circle cx="32" cy="32" r="15" fill={rosto} />
      <g stroke="var(--acento)" strokeWidth="2.4" strokeLinecap="round" fill="none">
        <path d="M23.5 26.5 29 28.2" /><path d="M40.5 26.5 35 28.2" />
        <path d="M27.5 40.2c1.3 2.2 3.3 2.2 4.5 0" /><path d="M32 40.2c1.2 2.2 3.2 2.2 4.5 0" />
        <path d="M32 34.6v3.4" />
      </g>
      <circle cx="26.8" cy="31.5" r="1.9" fill="var(--acento)" />
      <circle cx="37.2" cy="31.5" r="1.9" fill="var(--acento)" />
      <path d="M28.9 32.9h6.2L32 36.2z" fill="var(--acento)" />
    </svg>
  )
}

export function NomeMarca () {
  return <span className="nome">LEÃO <span>MARTINS</span></span>
}
