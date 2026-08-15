import { useState, useRef, useEffect } from 'react'
import { api } from '../lib/api.js'
import { Marca } from '../componentes/Marca.jsx'
import { Leaozinho, usarPonteiro } from '../componentes/Leaozinho.jsx'

/**
 * Máquina de estados do mascote.
 *
 * A ordem é a hierarquia, e ela existe para as animações não brigarem: mexer o
 * mouse durante `senha` não pode fazer ele espiar, e nada que aconteça no
 * formulário muda o personagem durante `carregando`.
 *
 *   sucesso > erro > carregando > senha > digitando > seguindo > neutro
 *
 * Uma exceção deliberada: com "mostrar senha" ligado, ele sai de trás da pata e
 * usa a pose de olhar de lado — se você decidiu expor a senha na tela, o gesto
 * de proteger virou mentira.
 */
function resolverPose ({ fase, campoFoco, verSenha, ponteiroAtivo }) {
  if (fase === 'sucesso') return 'sucesso'
  if (fase === 'erro') return 'erro'
  if (fase === 'carregando') return 'carregando'
  if (campoFoco === 'senha') return verSenha ? 'seguindo' : 'senha'
  if (campoFoco === 'email') return 'digitando'
  if (ponteiroAtivo) return 'seguindo'
  return 'neutro'
}

const LEGENDA = {
  neutro: 'Leãozinho, o mascote, sentado e atento',
  seguindo: 'Leãozinho acompanhando o cursor',
  digitando: 'Leãozinho acompanhando o preenchimento',
  senha: 'Leãozinho cobrindo os olhos para não ver sua senha',
  erro: 'Leãozinho com expressão de erro',
  carregando: 'Leãozinho aguardando, de olhos fechados',
  sucesso: 'Leãozinho comemorando o login',
}

export function Login ({ aoEntrar }) {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [verSenha, setVerSenha] = useState(false)
  const [campoFoco, setCampoFoco] = useState(null)
  const [fase, setFase] = useState('ocioso')
  const [erro, setErro] = useState(null)
  const [ponteiroAtivo, setPonteiroAtivo] = useState(false)
  const [tremendo, setTremendo] = useState(false)
  const campoSenha = useRef(null)

  // O hook avisa só quando o ponteiro entra ou sai de atividade — o movimento em
  // si não passa pelo React.
  const ponteiro = usarPonteiro(setPonteiroAtivo)

  const pose = resolverPose({ fase, campoFoco, verSenha, ponteiroAtivo })

  // A cara de bravo dura ~3,4s e ele volta ao normal; a mensagem de erro fica na
  // tela até a próxima tentativa, porque quem precisa dela é quem vai reler.
  useEffect(() => {
    if (fase !== 'erro') return
    const t = setTimeout(() => setFase('ocioso'), 3400)
    return () => clearTimeout(t)
  }, [fase])

  async function enviar (ev) {
    ev.preventDefault()
    if (fase === 'carregando') return
    setErro(null)
    setFase('carregando')

    try {
      const { usuario } = await api.post('/api/auth/login', { email, senha })
      setFase('sucesso')
      // 1,3s: a fusão entre poses leva ~0,5s, então uma pausa mais curta
      // navegaria antes de a comemoração terminar de aparecer. O que sobra é
      // tempo de vê-la — sem chegar a fazer o login parecer lento.
      setTimeout(() => aoEntrar(usuario, { recemEntrou: true }), 1300)
    } catch (ex) {
      setErro(ex.message)
      setFase('erro')
      setSenha('')
      setTremendo(true)
      setTimeout(() => setTremendo(false), 500)
      // Devolve o foco para a senha: é o campo que a pessoa vai refazer.
      campoSenha.current?.focus()
    }
  }

  const carregando = fase === 'carregando' || fase === 'sucesso'

  return (
    <div className="login">
      <div className="login-arte">
        <div className="login-palco">
          <Leaozinho estado={pose} tamanho={360} ponteiro={ponteiro} alt={LEGENDA[pose]} />
        </div>
        <div className="risco" />
        <h2>Bem-vindo <span>de volta!</span></h2>
        <p>Acesse seu painel e gerencie tudo com inteligência e praticidade.</p>
      </div>

      <form className={`login-caixa ${tremendo ? 'treme' : ''}`} onSubmit={enviar}>
        <div className="cabeca">
          <Marca tamanho={56} rosto="var(--superficie)" />
          <div className="nome">LEÃO <span>MARTINS</span></div>
          <h1>Bem-vindo de volta</h1>
          <p>Entre para acessar seu painel.</p>
        </div>

        {/* O mascote em versão pequena, acima do formulário, é o que aparece no
            celular — lá a coluna de arte some, e sem isso o login perderia o
            personagem justamente onde a maioria acessa. */}
        <div className="login-mascote-movel">
          <Leaozinho estado={pose} tamanho={132} ponteiro={ponteiro} alt={LEGENDA[pose]} />
        </div>

        {erro && <div className="aviso erro" role="alert">{erro}</div>}
        {fase === 'sucesso' && <div className="aviso ok" role="status">Login realizado! Abrindo seu painel…</div>}

        <div className="campo">
          <label htmlFor="email">E-mail</label>
          <input
            id="email" type="email" autoComplete="username" required
            placeholder="Digite seu e-mail"
            value={email} disabled={carregando}
            onChange={(e) => setEmail(e.target.value)}
            onFocus={() => setCampoFoco('email')}
            onBlur={() => setCampoFoco((c) => (c === 'email' ? null : c))}
          />
        </div>

        <div className="campo">
          <label htmlFor="senha">Senha</label>
          <div className="com-botao">
            <input
              id="senha" ref={campoSenha}
              type={verSenha ? 'text' : 'password'}
              autoComplete="current-password" required
              placeholder="Digite sua senha"
              value={senha} disabled={carregando}
              onChange={(e) => setSenha(e.target.value)}
              onFocus={() => setCampoFoco('senha')}
              onBlur={() => setCampoFoco((c) => (c === 'senha' ? null : c))}
            />
            <button
              type="button" className="olho"
              aria-label={verSenha ? 'Ocultar senha' : 'Mostrar senha'}
              aria-pressed={verSenha}
              // onMouseDown preventDefault: sem isso o clique tira o foco do
              // campo, o mascote volta para neutro e a brincadeira de espiar
              // nunca chega a aparecer.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setVerSenha((v) => !v)}
            >
              <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.7">
                <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z" />
                <circle cx="12" cy="12" r="3" />
                {verSenha && <path d="M4 20 20 4" />}
              </svg>
            </button>
          </div>
          {campoFoco === 'senha' && (
            <span className="dica-mascote">
              {verSenha
                ? 'Ele está espiando — sua senha está visível na tela.'
                : 'O leãozinho tapou os olhos. Sua senha é sua.'}
            </span>
          )}
        </div>

        <button className="btn btn-primario" style={{ width: '100%' }} disabled={carregando}>
          {fase === 'carregando' ? 'Entrando…' : fase === 'sucesso' ? 'Tudo certo!' : 'Entrar'}
          {fase === 'carregando' && <span className="girando" aria-hidden="true" />}
        </button>

        <div className="rodape">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
            <rect x="4" y="10" width="16" height="10" rx="2" />
            <path d="M8 10V7.5a4 4 0 0 1 8 0V10" />
          </svg>
          <span>A sessão dura 14 dias e fica registrada em Segurança, com IP e dispositivo.</span>
        </div>
      </form>
    </div>
  )
}
