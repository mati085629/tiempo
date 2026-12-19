import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';

interface Ctx {
  sesion: Session | null;
  cargando: boolean;
  nombre: string;
  salir: () => Promise<void>;
}

const SesionCtx = createContext<Ctx>({ sesion: null, cargando: true, nombre: '', salir: async () => {} });

export function SesionProvider({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<Session | null>(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSesion(data.session);
      setCargando(false);
    }, () => setCargando(false));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSesion(s));
    return () => data.subscription.unsubscribe();
  }, []);

  // Al entrar por primera vez crea las categorías y cuentas de fábrica.
  useEffect(() => {
    if (sesion) supabase.rpc('tiempo_preparar_usuario').then(() => {});
  }, [sesion?.user.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const nombre = (sesion?.user.user_metadata?.nombre as string | undefined) ?? sesion?.user.email?.split('@')[0] ?? '';

  return (
    <SesionCtx.Provider value={{ sesion, cargando, nombre, salir: async () => { await supabase.auth.signOut(); } }}>
      {children}
    </SesionCtx.Provider>
  );
}

export const useSesion = () => useContext(SesionCtx);

export function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  return ((partes[0]?.[0] ?? '') + (partes[1]?.[0] ?? '')).toUpperCase() || 'T';
}
