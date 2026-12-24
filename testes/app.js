/* Abre o piano-worship.html em um Chromium e dá aos testes acesso ao interior do módulo Musica.
   O arquivo do site não é alterado: o acesso é injetado só na cópia que vai para o navegador. */
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const SITE = path.join(__dirname, '..', 'piano-worship.html');

const ANCORA = "  return {\n    entrar() { $('aoVivo').textContent = ''; atualizar(); },";
function comAcesso(html) {
  if (html.split(ANCORA).length !== 2) throw new Error('âncora dos testes não encontrada em Musica');
  return html.replace(ANCORA, "  window.T = { v: s => eval(s) };\n" + ANCORA);     // T.v('nome') lê ou chama qualquer coisa do módulo
}

/* som: 'off' = sem internet (sintetizador reserva) | 'piano' = Tone.js e amostras reais, se existirem em PIANO_LOCAL
   | 'sem amostras' = o Tone.js carrega e as amostras não */
async function abrir(navegador, { arquivo = SITE, som = 'off', guardado, ...contexto } = {}) {
  const c = await navegador.newContext({ viewport: { width: 1440, height: 900 }, ...contexto });
  const p = await c.newPage();
  p.erros = [];
  p.on('pageerror', e => p.erros.push(e.message));
  p.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|Failed to load resource/.test(m.text())) p.erros.push(m.text()); });
  const local = process.env.PIANO_LOCAL;
  await p.route('**/*', r => {
    const u = r.request().url();
    if (u.startsWith('http://site.teste/')) return r.fulfill({ body: comAcesso(fs.readFileSync(arquivo, 'utf8')), contentType: 'text/html; charset=utf-8' });
    if (som !== 'off' && local && u.includes('jsdelivr') && u.includes('Tone.js')) return r.fulfill({ path: path.join(local, 'Tone.js'), contentType: 'text/javascript' });
    if (som === 'piano' && local && u.includes('salamander')) return r.fulfill({ path: path.join(local, 'samples', u.split('/').pop()), contentType: 'audio/mpeg', headers: { 'access-control-allow-origin': '*' } });
    return r.abort();
  });
  if (guardado) await p.addInitScript(g => { if (!sessionStorage.ja) { sessionStorage.ja = 1; localStorage.setItem('piano-worship-musicas', g); } }, JSON.stringify(guardado));
  await p.goto('http://site.teste/');
  return p;
}

/* Toca a música inteira em um relógio de mentira e devolve as notas agendadas em tempos (não em segundos):
   [tempo, midi, duração, força]. Passa pelo agendador real, só que sem esperar. */
const gravar = (p, musica, { modo = 'musica', max = 4000 } = {}) => p.evaluate(async ({ musica, modo, max }) => {
  const nota = Som.nota, agora = Som.agora, L = [];
  if (musica) { window.__m = musica; T.v("banco.lista.teste = window.__m; abrirMusica('teste')"); }
  T.v('treino = 6000 / musica.bpm');      // acelera só o relógio: o andamento da música continua o mesmo para as frases
  Som.nota = (m, o = {}) => { if (L.length < max) L.push([o.quando, m, o.dur, o.forca, o.solta]); };
  Som.agora = () => T.v('seq ? seq.proximo : 100');
  T.v(`iniciar('${modo}')`);
  const zero = T.v('seq.proximo'), fim = Date.now() + 8000;
  while (T.v('!!seq && !seq.fim') && L.length < max && Date.now() < fim) await new Promise(r => setTimeout(r, 5));
  T.v('parar()');
  Som.nota = nota; Som.agora = agora;
  T.v('treino = 1');
  const red = x => Math.round(x * 1000) / 1000;
  return L.map(([q, m, d, f, s]) => [red((q - zero) / .01), m, red(d / .01), red(f), ...(s === undefined ? [] : [s])]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}, { musica, modo, max });

let falhas = 0;
const certo = (ok, nome, detalhe) => {
  if (!ok) falhas++;
  console.log(ok ? 'ok   ' : 'FALHA', nome, ok || detalhe === undefined ? '' : JSON.stringify(detalhe).slice(0, 900));
};
function rodar(fn) {
  (async () => {
    const b = await chromium.launch();
    try { await fn(b); } finally { await b.close(); }
  })().catch(e => { falhas++; console.log('FALHA', e.message); }).finally(() => process.exit(falhas ? 1 : 0));
}
module.exports = { abrir, gravar, certo, rodar, SITE };
