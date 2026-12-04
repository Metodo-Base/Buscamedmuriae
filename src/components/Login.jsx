import { useState } from 'react';

// Tela de entrada (só aparece quando o app está ligado ao Supabase).
export default function Login({ auth }) {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [entrando, setEntrando] = useState(false);

  async function entrar(e) {
    e.preventDefault();
    setErro('');
    setEntrando(true);
    const { error } = await auth.signInWithPassword({ email, password: senha });
    setEntrando(false);
    if (error) setErro(error.message === 'Invalid login credentials' ? 'E-mail ou senha incorretos.' : error.message);
  }

  return (
    <div className="login">
      <form className="cartao login-caixa" onSubmit={entrar}>
        <h1>Prospecção Saúde</h1>
        <p className="muted">Entre com a conta da equipe.</p>
        <label className="campo-rotulado largo">
          <span>E-mail</span>
          <input className="campo" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="campo-rotulado largo">
          <span>Senha</span>
          <input className="campo" type="password" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} />
        </label>
        {erro && <p className="erro">{erro}</p>}
        <button type="submit" className="btn primario" disabled={entrando}>{entrando ? 'Entrando…' : 'Entrar'}</button>
      </form>
    </div>
  );
}
