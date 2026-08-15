import { useState } from 'react'
import { api } from '../lib/api.js'
import { Marca } from '../componentes/Marca.jsx'
import { Leaozinho } from '../componentes/Leaozinho.jsx'
import { Aviso } from '../componentes/ui.jsx'

/**
 * O mascote reage ao formulario, nos estados do sheet: acompanha enquanto voce
 * digita o usuario, tapa os olhos no campo de senha, fica bravo quando a senha
 * erra, espera enquanto envia. E o unico enfeite do painel — e ainda assim ele
 * comunica estado real, nao decora.
 */
function estadoDoMascote ({ campo, enviando, erro }) {
  if (enviando) return 'carregando'
  if (erro) return 'erro'
  if (campo === 'senha') return 'senha'
  if (campo === 'email') return 'digitando'
  return 'neutro'
}

export function Login ({ aoEntrar }) {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [verSenha, setVerSenha] = useState(false)
  const [campo, setCampo] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState(null)

  async function enviar (e) {
    e.preventDefault()
    setErro(null)
    setEnviando(true)
    try {
      const { usuario } = await api.post('/api/auth/login', { email, senha })
      aoEntrar(usuario)
    } catch (ex) {
      setErro(ex.message)
      setSenha('')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="login">
      <div className="login-arte">
        <Leaozinho estado={estadoDoMascote({ campo, enviando, erro })} tamanho={430} />
        <div className="risco" />
        <h2>Bem-vindo <span>de volta!</span></h2>
        <p>Acesse seu painel e gerencie tudo com inteligência e praticidade.</p>
      </div>

      <form className="login-caixa" onSubmit={enviar}>
        <div className="cabeca">
          <Marca tamanho={56} rosto="var(--superficie)" />
          <div className="nome">LEÃO <span>MARTINS</span></div>
          <h1>Bem-vindo de volta</h1>
          <p>Entre para acessar seu painel.</p>
        </div>

        <Aviso tipo="erro">{erro}</Aviso>

        <div className="campo">
          <label htmlFor="email">E-mail</label>
          <input
            id="email" type="email" autoComplete="username" required
            placeholder="Digite seu e-mail"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onFocus={() => setCampo('email')}
            onBlur={() => setCampo(null)}
          />
        </div>

        <div className="campo">
          <label htmlFor="senha">Senha</label>
          <div className="com-botao">
            <input
              id="senha" type={verSenha ? 'text' : 'password'}
              autoComplete="current-password" required
              placeholder="Digite sua senha"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              onFocus={() => setCampo('senha')}
              onBlur={() => setCampo(null)}
            />
            <button
              type="button" className="olho"
              aria-label={verSenha ? 'Ocultar senha' : 'Mostrar senha'}
              onClick={() => setVerSenha((v) => !v)}
            >
              <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.7">
                <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z" />
                <circle cx="12" cy="12" r="3" />
                {verSenha && <path d="M4 20 20 4" />}
              </svg>
            </button>
          </div>
        </div>

        <button className="btn btn-primario" style={{ width: '100%' }} disabled={enviando}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </button>

        <div className="rodape">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
            <rect x="4" y="10" width="16" height="10" rx="2" />
            <path d="M8 10V7.5a4 4 0 0 1 8 0V10" />
          </svg>
          <span>
            A sessão dura 14 dias e fica registrada em Segurança, com IP e dispositivo.
          </span>
        </div>
      </form>
    </div>
  )
}
