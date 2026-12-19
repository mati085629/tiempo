/** @type {import('tailwindcss').Config} */
// Colores por variables CSS (src/index.css) para que funcionen el modo oscuro y el modo claro.
const v = (n) => `rgb(var(--${n}) / <alpha-value>)`;
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        fondo: v('fondo'),
        tarjeta: v('tarjeta'),
        tarjeta2: v('tarjeta2'),
        borde: v('borde'),
        texto: v('texto'),
        suave: v('suave'),
        tenue: v('tenue'),
        sobre: v('sobre'),
        acento: { 300: v('acento-300'), 400: v('acento-400'), 500: v('acento-500'), 600: v('acento-600'), 700: v('acento-700') },
        cielo: v('cielo'),
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        titulo: ['Sora', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      keyframes: {
        entrar: { '0%': { opacity: '0', transform: 'translateY(6px)' }, '100%': { opacity: '1', transform: 'none' } },
        subir: { '0%': { transform: 'translateY(100%)' }, '100%': { transform: 'none' } },
      },
      animation: { entrar: 'entrar 260ms cubic-bezier(0.22, 1, 0.36, 1) both', subir: 'subir 260ms cubic-bezier(0.22, 1, 0.36, 1) both' },
    },
  },
  plugins: [],
};
