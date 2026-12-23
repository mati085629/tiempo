import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import Shell from './components/Shell';
import { Cargando } from './components/ui';
import { useSesion } from './lib/sesion';
import { configurado } from './lib/supabase';
import Login from './pages/Login';
import Inicio from './pages/Inicio';

const Agenda = lazy(() => import('./pages/Agenda'));
const Tareas = lazy(() => import('./pages/Tareas'));
const Habitos = lazy(() => import('./pages/Habitos'));
const Evolucion = lazy(() => import('./pages/Evolucion'));
const IA = lazy(() => import('./pages/IA'));
const Mercado = lazy(() => import('./pages/Mercado'));
const Notas = lazy(() => import('./pages/Notas'));
const Recordatorios = lazy(() => import('./pages/Recordatorios'));
const Revision = lazy(() => import('./pages/Revision'));
const Config = lazy(() => import('./pages/Config'));
const Buscar = lazy(() => import('./pages/Buscar'));
const Finanzas = lazy(() => import('./pages/finanzas/Resumen'));
const Movimientos = lazy(() => import('./pages/finanzas/Movimientos'));
const Banco = lazy(() => import('./pages/finanzas/Banco'));
const Presupuesto = lazy(() => import('./pages/finanzas/Presupuesto'));
const GastosFijos = lazy(() => import('./pages/finanzas/GastosFijos'));
const Historial = lazy(() => import('./pages/finanzas/Historial'));
const Metas = lazy(() => import('./pages/finanzas/Metas'));
const Cuentas = lazy(() => import('./pages/finanzas/Cuentas'));
const Categorias = lazy(() => import('./pages/finanzas/Categorias'));
const Reporte = lazy(() => import('./pages/finanzas/Reporte'));

export default function App() {
  const { sesion, cargando } = useSesion();
  if (!configurado) {
    return (
      <div className="mx-auto max-w-md p-8 text-center">
        <h1 className="text-2xl font-bold">Falta conectar Supabase</h1>
        <p className="mt-3 text-suave">Pon VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY en el archivo .env.production.</p>
      </div>
    );
  }
  if (cargando) return <Cargando />;
  if (!sesion) return <Login />;
  return (
    <Shell>
      <Suspense fallback={<Cargando />}>
        <Routes>
          <Route path="/" element={<Inicio />} />
          <Route path="/agenda" element={<Agenda />} />
          <Route path="/tareas" element={<Tareas />} />
          <Route path="/habitos" element={<Habitos />} />
          <Route path="/evolucion" element={<Evolucion />} />
          <Route path="/ia" element={<IA />} />
          <Route path="/mercado" element={<Mercado />} />
          <Route path="/notas" element={<Notas />} />
          <Route path="/recordatorios" element={<Recordatorios />} />
          <Route path="/revision" element={<Revision />} />
          <Route path="/config" element={<Config />} />
          <Route path="/buscar" element={<Buscar />} />
          <Route path="/finanzas" element={<Finanzas />} />
          <Route path="/finanzas/movimientos" element={<Movimientos />} />
          <Route path="/finanzas/banco" element={<Banco />} />
          <Route path="/finanzas/presupuesto" element={<Presupuesto />} />
          <Route path="/finanzas/fijos" element={<GastosFijos />} />
          <Route path="/finanzas/historial" element={<Historial />} />
          <Route path="/finanzas/metas" element={<Metas />} />
          <Route path="/finanzas/cuentas" element={<Cuentas />} />
          <Route path="/finanzas/categorias" element={<Categorias />} />
          <Route path="/finanzas/reporte" element={<Reporte />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </Shell>
  );
}
