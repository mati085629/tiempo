export type TipoMov = 'gasto' | 'ingreso';

export interface Cuenta { id: string; nombre: string; tipo: string; saldo_inicial: number; color: string; orden: number }
export interface Categoria { id: string; nombre: string; tipo: TipoMov; color: string; protegida: boolean }
export interface Movimiento {
  id: string; fecha: string; descripcion: string; tipo: TipoMov; monto: number;
  categoria_id: string | null; cuenta_id: string | null; gasto_fijo_id: string | null; creado: string;
  /** Cuándo se cambió la categoría por última vez (lo pone la base de datos). */
  categoria_en?: string | null;
}
export interface Presupuesto { id: string; mes: string; categoria_id: string; monto: number }
export interface GastoFijo {
  id: string; nombre: string; monto: number; dia: number; categoria_id: string | null; activo: boolean;
  automatico?: boolean; cuenta_id?: string | null;
}
export interface PagoFijo { id: string; gasto_fijo_id: string; mes: string; movimiento_id: string | null }
export interface Meta {
  id: string; nombre: string; objetivo: number; ahorrado: number; fecha_limite: string | null; color: string;
  categoria_id?: string | null; creado?: string;
}
export interface Transferencia { id: string; fecha: string; monto: number; origen_id: string; destino_id: string; descripcion: string; creado: string }
/** Correo de Bancolombia que mandó el script de Gmail. */
export interface CorreoBanco {
  id: string; user_id?: string; gmail_id: string; recibido: string; texto: string;
  estado: 'nuevo' | 'por_confirmar' | 'listo' | 'ignorado';
  movimiento_id: string | null; transferencia_id: string | null; creado: string;
}
export interface ConexionBanco { id: string; ultima_revision: string | null; creado: string }

export type TipoBloque = 'clase' | 'evento' | 'entreno' | 'tarea' | 'recordatorio' | 'personal';
export interface Bloque {
  id: string; titulo: string; tipo: TipoBloque; dia_semana: number | null; fecha: string | null;
  inicio: string; fin: string; lugar: string | null; color: string; aviso_min: number;
}
export interface Subtarea { texto: string; hecha: boolean }
export interface Tarea {
  id: string; titulo: string; descripcion: string | null; prioridad: 'baja' | 'media' | 'alta';
  fecha: string | null; hora: string | null; estado: 'pendiente' | 'en_progreso' | 'hecha';
  recurrente: boolean; recurrencia: 'diaria' | 'semanal' | 'mensual' | null; subtareas: Subtarea[];
  universidad: boolean; completada_en: string | null; creado: string;
}
export interface Habito {
  id: string; nombre: string; icono: string; color: string; dias: number[];
  momento: 'manana' | 'tarde' | 'noche' | 'cualquiera'; pausado: boolean; orden: number;
}
export interface RegistroHabito { id: string; habito_id: string; fecha: string }
export interface Recordatorio { id: string; titulo: string; fecha: string; hora: string | null; hecho: boolean }
export interface Nota { id: string; contenido: string; orden: number; creado: string }
export interface ItemMercado { id: string; nombre: string; categoria: string; tienda: string | null; comprado: boolean }
export interface MensajeIA { id: string; rol: 'usuario' | 'asistente'; contenido: string; creado: string }
