// Genera la nave animada del perfil a partir del calendario de contribuciones.
// Con ACTUALIZAR=1 lee el calendario público, el mismo que muestra el perfil;
// sin esa variable usa datos/contribuciones.json.
import { readFile, writeFile } from 'node:fs/promises';

const USUARIO = 'amaximilianorodri';
const ARCHIVO = 'datos/contribuciones.json';

export function leer(html) {
  const total = html.match(/([\d,.]+)\s+contributions?\s+in\s+the\s+last\s+year/i);
  const dias = [];
  for (const [td] of html.matchAll(/<td\b[^>]*\bdata-date=[^>]*>/g)) {
    const fecha = td.match(/data-date="(\d{4}-\d\d-\d\d)"/)?.[1], nivel = td.match(/data-level="([0-4])"/)?.[1];
    if (fecha && nivel) dias.push([fecha, Number(nivel)]);
  }
  if (!total || dias.length < 360) throw new Error(`Calendario no reconocido (${dias.length} días)`);
  dias.sort((a, b) => a[0].localeCompare(b[0]));
  const semanas = [];
  for (const [fecha, nivel] of dias) {
    const d = new Date(`${fecha}T00:00:00Z`).getUTCDay();
    if (d === 0 || !semanas.length) semanas.push([]);
    semanas.at(-1)[d] = nivel;
  }
  return { total: Number(total[1].replace(/[,.]/g, '')), desde: dias[0][0], semanas: semanas.map((s) => Array.from(s, (x) => x ?? null)) };
}

async function consultar() {
  const r = await fetch(`https://github.com/users/${USUARIO}/contributions`, { headers: { 'Accept-Language': 'en-US' } });
  if (!r.ok) throw new Error(`GitHub respondió ${r.status}`);
  return leer(await r.text());
}

const TEMAS = {
  oscuro: { bg: '#0F172A', borde: '#334155', barra: '#1E293B', tx: '#F8FAFC', mut: '#94A3B8', vio: '#A78BFA', bala: '#22D3EE', nave: '#22D3EE', ala: '#A78BFA', fuego: '#FBBF24', n: ['#1E293B', '#115E50', '#12906F', '#25C795', '#7BF3C8'] },
  claro: { bg: '#EEF6FF', borde: '#A5C8F0', barra: '#FFFFFF', tx: '#0F172A', mut: '#475569', vio: '#6D28D9', bala: '#0E7490', nave: '#0E7490', ala: '#6D28D9', fuego: '#D97706', n: ['#D8E4F3', '#93DEC4', '#45C098', '#149470', '#065F46'] },
};
const MES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const f = (x) => +x.toFixed(4);

function dibujar(datos, t, cuantas, W) {
  const c = TEMAS[t], total = datos.semanas.length, ini = Math.max(0, total - cuantas), sem = datos.semanas.slice(ini);
  const paso = (W - 44) / sem.length, lado = paso * 0.8, X = (i) => 22 + i * paso, Y = (r) => 74 + r * paso;
  const suelo = Y(7) + 34, H = Math.round(suelo + 30), cx = (i) => X(i) + lado / 2;
  const inicio = new Date(`${datos.desde}T00:00:00Z`);
  const mesDe = (i) => new Date(+inicio + (ini + i) * 6048e5).getUTCMonth();
  let meses = '', previo = -1, ultimoX = -99, celdas = '', extra = '';
  sem.forEach((_, i) => {
    const m = mesDe(i);
    if (m !== previo && mesDe(i + 1) === m && X(i) - ultimoX > 34 && X(i) < W - 40) { meses += `<text x="${f(X(i))}" y="64">${MES[m]}</text>`; ultimoX = X(i); }
    previo = m;
  });
  const metas = [];
  sem.forEach((s, i) => s.forEach((n, r) => { if (n) metas.push({ i, r, n }); }));
  metas.sort((a, b) => a.i - b.i || b.r - a.r);
  const hueco = Math.min(0.75, 34 / Math.max(1, metas.length)), D = f(1.2 + metas.length * hueco + 3), pct = (s) => f(Math.min(1, s / D));
  const px = [[0, W / 2]];
  metas.forEach((m, k) => {
    const tiro = 1.2 + k * hueco, vuelo = hueco * 0.5, imp = tiro + vuelo, x = cx(m.i), y = Y(m.r) + lado / 2;
    px.push([tiro - hueco * 0.25, x], [tiro, x]);
    m.k = `<animate attributeName="fill" calcMode="discrete" dur="${D}s" repeatCount="indefinite" values="${c.n[m.n]};${c.n[0]};${c.n[m.n]}" keyTimes="0;${pct(imp)};${pct(D - 0.8)}"/>`;
    extra += `<rect x="${f(x - 1.5)}" y="${f(suelo - 16)}" width="3" height="9" rx="1.5" fill="${c.bala}" opacity="0"><animate attributeName="y" dur="${D}s" repeatCount="indefinite" values="${f(suelo - 16)};${f(suelo - 16)};${f(y)};${f(y)}" keyTimes="0;${pct(tiro)};${pct(imp)};1"/><animate attributeName="opacity" calcMode="discrete" dur="${D}s" repeatCount="indefinite" values="0;1;0" keyTimes="0;${pct(tiro)};${pct(imp)}"/></rect>`
      + `<circle cx="${f(x)}" cy="${f(y)}" r="0" fill="none" stroke="${c.n[m.n]}" stroke-width="2" opacity="0"><animate attributeName="r" dur="${D}s" repeatCount="indefinite" values="0;2;${f(lado * 1.5)};${f(lado * 1.5)}" keyTimes="0;${pct(imp)};${pct(imp + 0.45)};1"/><animate attributeName="opacity" dur="${D}s" repeatCount="indefinite" values="0;0;1;0;0" keyTimes="0;${pct(imp - 0.01)};${pct(imp)};${pct(imp + 0.45)};1"/></circle>`;
  });
  const fin = 1.2 + metas.length * hueco;
  if (metas.length) px.push([fin, cx(metas.at(-1).i)]);
  px.push([D - 0.3, W / 2], [D, W / 2]);
  const porCelda = new Map(metas.map((m) => [`${m.i},${m.r}`, m]));
  sem.forEach((s, i) => s.forEach((n, r) => {
    if (n === null) return;
    celdas += `<rect x="${f(X(i))}" y="${f(Y(r))}" width="${f(lado)}" height="${f(lado)}" rx="${f(lado * 0.22)}" fill="${c.n[n]}">${porCelda.get(`${i},${r}`)?.k ?? ''}</rect>`;
  }));
  const dias = metas.length, etiqueta = `${datos.total} contribuciones en el último año. Una nave recorre el calendario y dispara a los días con actividad.`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${etiqueta}" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,'Liberation Mono',monospace">
<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="14" fill="${c.bg}" stroke="${c.borde}" stroke-width="1.5"/><path d="M2 38V15Q2 2 15 2H${W - 15}Q${W - 2} 2 ${W - 2} 15V38Z" fill="${c.barra}"/>
<text x="20" y="25" font-size="13" font-weight="700" letter-spacing="1.2" fill="${c.vio}">CONTRIBUCIONES</text><text x="${W - 20}" y="25" font-size="13" text-anchor="end" fill="${c.mut}">${datos.total} en el último año</text>
<g font-size="11" fill="${c.mut}">${meses}</g>
${celdas}
${extra}
<g transform="translate(${W / 2} ${f(suelo)})"><animateTransform attributeName="transform" type="translate" dur="${D}s" repeatCount="indefinite" values="${px.map(([, x]) => `${f(x)} ${f(suelo)}`).join(';')}" keyTimes="${px.map(([s]) => pct(s)).join(';')}"/>
<path d="M-3.5 9L0 19L3.5 9Z" fill="${c.fuego}"><animate attributeName="d" dur=".35s" repeatCount="indefinite" values="M-3.5 9L0 19L3.5 9Z;M-3.5 9L0 14L3.5 9Z;M-3.5 9L0 19L3.5 9Z"/></path><path d="M0 -15L14 11L0 5Z" fill="${c.ala}"/><path d="M0 -15L-14 11L0 5Z" fill="${c.nave}"/></g>
</svg>\n`;
}

const actualizar = process.env.ACTUALIZAR === '1';
const datos = actualizar ? await consultar() : JSON.parse(await readFile(ARCHIVO, 'utf8'));
if (actualizar) await writeFile(ARCHIVO, JSON.stringify(datos));
for (const t of Object.keys(TEMAS)) {
  await writeFile(`assets/nave-${t}.svg`, dibujar(datos, t, 53, 840));
}
console.log(`${datos.total} contribuciones, ${datos.semanas.flat().filter(Boolean).length} días activos`);
