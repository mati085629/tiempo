import { useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { Logo } from '../components/Shell';
import { Campo } from '../components/ui';

export default function Login() {
  const [modo, setModo] = useState<'entrar' | 'crear'>('entrar');
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [clave, setClave] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setEnviando(true); setMsg(null);
    if (modo === 'entrar') {
      const { error } = await supabase.auth.signInWithPassword({ email, password: clave });
      if (error) setMsg({ ok: false, t: error.message === 'Invalid login credentials' ? 'Correo o contraseña incorrectos.' : error.message });
    } else {
      const { data, error } = await supabase.auth.signUp({ email, password: clave, options: { data: { nombre: nombre.trim() }, emailRedirectTo: window.location.origin } });
      if (error) setMsg({ ok: false, t: error.message });
      else if (!data.session) setMsg({ ok: true, t: 'Te enviamos un correo para confirmar la cuenta. Ábrelo y vuelve aquí.' });
    }
    setEnviando(false);
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[radial-gradient(ellipse_at_top,rgb(var(--acento-400)/0.18),transparent_60%)] p-6">
      <div className="w-full max-w-sm animate-entrar">
        <div className="mb-10 flex justify-center"><Logo grande /></div>
        <form onSubmit={enviar} className="card space-y-4 p-6">
          <h1 className="text-xl font-semibold">{modo === 'entrar' ? 'Entra a tu cuenta' : 'Crea tu cuenta'}</h1>
          {modo === 'crear' && <Campo etiqueta="Nombre"><input className="input" required value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Tu nombre completo" /></Campo>}
          <Campo etiqueta="Correo"><input className="input" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Campo>
          <Campo etiqueta="Contraseña"><input className="input" type="password" required minLength={6} autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'} value={clave} onChange={(e) => setClave(e.target.value)} /></Campo>
          {msg && <p className={`text-sm ${msg.ok ? 'text-emerald-400' : 'text-red-400'}`}>{msg.t}</p>}
          <button disabled={enviando} className="btn-primario w-full py-3">{enviando ? 'Un momento…' : modo === 'entrar' ? 'Entrar' : 'Crear cuenta'}</button>
          <button type="button" onClick={() => { setModo(modo === 'entrar' ? 'crear' : 'entrar'); setMsg(null); }} className="w-full text-sm text-suave hover:text-texto">
            {modo === 'entrar' ? '¿No tienes cuenta? Créala' : 'Ya tengo cuenta'}
          </button>
        </form>
      </div>
    </div>
  );
}
