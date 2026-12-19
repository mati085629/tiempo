import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const configurado = !!url && !!key && !url.includes('PENDIENTE');

export const supabase = createClient(configurado ? url! : 'https://pendiente.supabase.co', configurado ? key! : 'pendiente', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});
