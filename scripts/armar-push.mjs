// Junta scripts/tiempo-push.ts + src/lib en un solo archivo para pegar en Supabase (Edge Functions → Code).
import { build } from 'esbuild';
const r = await build({
  entryPoints: ['scripts/tiempo-push.ts'], bundle: true, format: 'esm', platform: 'neutral', target: 'es2022',
  external: ['npm:*'], write: false, legalComments: 'none',
});
const encabezado = '// ARCHIVO GENERADO con `npm run armar-push` desde scripts/tiempo-push.ts. Pegar completo en Supabase → Edge Functions → tiempo-push → Code.\n';
const { writeFileSync } = await import('node:fs');
writeFileSync('supabase/functions/tiempo-push/index.ts', encabezado + r.outputFiles[0].text);
console.log('listo: supabase/functions/tiempo-push/index.ts');
