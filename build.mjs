import { build } from 'esbuild'
import { readFileSync as read, writeFileSync, mkdirSync } from 'node:fs'
const load = (p) => read(p, 'utf8')
const font = (id, n) =>
  `@font-face{font-family:${id};font-weight:100 900;src:url(data:font/woff2;base64,${read('node_modules/@fontsource-variable/' + n + '/files/' + n + '-latin-wght-normal.woff2').toString('base64')}) format('woff2')}`
const js = await build({
  entryPoints: ['app.mjs'],
  write: false,
  bundle: true,
  format: 'iife',
  target: 'es2022',
  loader: { '.wasm': 'binary' },
  logOverride: { 'empty-import-meta': 'silent' },
})
const fonts = font('DM', 'dm-sans') + font('Headline', 'fraunces')
const credits = [
  'CEDAR-LICENSE.txt',
  ...['dm-sans', 'fraunces'].map((n) => 'node_modules/@fontsource-variable/' + n + '/LICENSE'),
]
  .map(load)
  .join('\n')
mkdirSync('dist', { recursive: true })
writeFileSync(
  'dist/index.html',
  load('index.html')
    .replace('/* styles */', () => fonts + load('styles.css'))
    .replace('/* entry */', () => js.outputFiles[0].text.replaceAll('</script', '<\\/script'))
    .replace('<!-- notices -->', () => credits.replaceAll('&', '&amp;').replaceAll('<', '&lt;')),
)
console.log('Built offline app in dist/index.html')
