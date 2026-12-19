// Fechas en hora local como texto AAAA-MM-DD (así se guardan en Supabase).

export const pad = (n: number) => String(n).padStart(2, '0');

export function iso(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function deIso(s: string): Date {
  const [a, m, d] = s.slice(0, 10).split('-').map(Number);
  return new Date(a, m - 1, d);
}

export const hoyIso = () => iso(new Date());

export function sumarDias(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

export function inicioMes(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

export function finMes(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0);
}

export function diasDelMes(d: Date): number {
  return finMes(d).getDate();
}

/** Lunes de la semana de `d` (semanas de lunes a domingo). */
export function lunes(d: Date): Date {
  const r = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dia = (r.getDay() + 6) % 7; // lunes=0
  return sumarDias(r, -dia);
}

export interface Semana { inicio: Date; fin: Date }

/** Semanas de lunes a domingo, recortadas al mes. Diciembre 2026 tiene 5: 1–6, 7–13, 14–20, 21–27, 28–31. */
export function semanasDelMes(d: Date): Semana[] {
  const primero = inicioMes(d);
  const ultimo = finMes(d);
  const semanas: Semana[] = [];
  let ini = primero;
  while (ini <= ultimo) {
    const finSemana = sumarDias(lunes(ini), 6);
    const fin = finSemana > ultimo ? ultimo : finSemana;
    semanas.push({ inicio: ini, fin });
    ini = sumarDias(fin, 1);
  }
  return semanas;
}

export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const DIAS_CORTOS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
export const DIAS_LETRA = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];

export const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function nombreMes(d: Date): string {
  return `${capital(MESES[d.getMonth()])} ${d.getFullYear()}`;
}

/** "14 dic – 20 dic" */
export function rango(a: Date, b: Date): string {
  return `${a.getDate()} ${MESES_CORTOS[a.getMonth()]} – ${b.getDate()} ${MESES_CORTOS[b.getMonth()]}`;
}

/** "26/11/2026" */
export function fechaCorta(s: string): string {
  const d = deIso(s);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/** "18 de diciembre de 2026" */
export function fechaLarga(d: Date): string {
  return `${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`;
}

/** "07:00" desde "07:00:00" */
export const hora = (t?: string | null) => (t ? t.slice(0, 5) : '');

export function minutos(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

export function saludo(d = new Date()): string {
  const h = d.getHours();
  return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
}
