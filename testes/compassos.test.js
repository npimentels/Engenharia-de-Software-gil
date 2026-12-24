/* Compassos: acentos, agrupamento, padrões de cada jeito, conversão, persistência e sincronia da tela com o som. */
const { abrir, gravar, certo, rodar } = require('./app');
const bloco = (g, vezes, cada, jeito, mais = {}) => ({ g, tipo: null, baixo: 0, vezes, cada, jeito, ...mais });
const musica = (compasso, blocos, mais = {}) => ({ nome: 't', tom: 'C', bpm: 72, ...(compasso ? { compasso } : {}), partes: [{ nome: 'V', vezes: 1, forca: 'media', peso: 'so', blocos }], ...mais });
const PULSOS = { '2/4': 2, '3/4': 3, '4/4': 4, '6/8': 2, '12/8': 4 };
const instantes = (L, mao) => [...new Set(L.filter(e => mao === 'esq' ? e[1] < 60 : e[1] >= 60).map(e => e[0]))];
const igual = (a, b) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < .002);

rodar(async b => {
  const p = await abrir(b);
  await p.click('#aba-musica');

  // 1. duração total e pulsos
  for (const [c, T] of Object.entries(PULSOS)) {
    const L = await gravar(p, musica(c, [bloco(0, 2 * T, 1, 'junto'), bloco(3, 2 * T, 1, 'junto')]));
    const direita = instantes(L, 'dir'), forca = q => Math.max(...L.filter(e => e[1] >= 60 && Math.abs(e[0] - q) < .002).map(e => e[3]));
    certo(igual(direita, Array.from({ length: 4 * T }, (_, i) => i)), `${c}: o acorde bate em cada pulso, ${T} por compasso`, direita);
    const fortes = { '2/4': [1, 0], '3/4': [1, 0, 0], '4/4': [1, 0, .5, 0], '6/8': [1, .5], '12/8': [1, 0, .5, 0] }[c];
    const segundo = Array.from({ length: T }, (_, i) => forca(T + i));                        // 2º compasso: sem o peso extra da troca
    certo(fortes.every((f, i) => fortes.every((g, j) => f <= g || segundo[i] > segundo[j] + .02)), `${c}: tempos fortes soam mais fortes`, segundo);
    const baixo = instantes(L, 'esq').filter(q => q < 2 * T), quer = [0, 1].flatMap(k => fortes.map((f, i) => f ? k * T + i : -1).filter(x => x >= 0));
    certo(igual(baixo, quer), `${c}: o baixo marca os tempos fortes`, baixo);
  }

  // 2. baixo e acorde: valsa e 6/8 fazem tum, tá, tá
  let L = await gravar(p, musica('3/4', [bloco(0, 2, 3, 'alternado')]));
  certo(igual(instantes(L, 'esq'), [0, 3]) && igual(instantes(L, 'dir'), [1, 2, 4, 5]), '3/4: valsa, baixo no 1 e acorde no 2 e no 3', L);
  L = await gravar(p, musica('6/8', [bloco(0, 4, 1, 'alternado')]));
  certo(igual(instantes(L, 'esq'), [0, 1, 2, 3]) && igual(instantes(L, 'dir').slice(0, 4), [1 / 3, 2 / 3, 4 / 3, 5 / 3]), '6/8: dois pulsos, com três partes em cada um', instantes(L, 'dir'));
  L = await gravar(p, musica('4/4', [bloco(0, 2, 2, 'alternado')]));
  certo(igual(instantes(L, 'dir'), [1, 3]), '4/4: o acorde responde no meio', instantes(L, 'dir'));

  // 3. dedilhado: colcheias por pulso e desenho que recomeça no compasso
  for (const [c, porPulso] of [['4/4', 2], ['3/4', 2], ['6/8', 3], ['12/8', 3]]) {
    const T = PULSOS[c];
    L = (await gravar(p, musica(c, [bloco(0, 2, T, 'dedilhado')]))).filter(e => e[1] >= 60);
    const n = T * porPulso;
    certo(L.length === 2 * n && L.every((e, i) => Math.abs(e[0] - i / porPulso) < .002) && L.slice(0, n).every((e, i) => e[1] === L[n + i][1]), `${c}: dedilhado com ${porPulso} notas por pulso, igual em cada compasso`, L.map(e => [e[0], e[1]]));
  }
  // 4. tercina em compasso simples
  L = (await gravar(p, musica('4/4', [bloco(0, 1, 4, 'dedilhado')], { sub: 3 }))).filter(e => e[1] >= 60);
  certo(L.length === 12 && Math.abs(L[1][0] - 1 / 3) < .002, '4/4 com tempo em 3: doze notas no compasso', L.length);

  // 5. cada compasso com frases: nada ultrapassa o acorde e tudo cai na grade
  for (const [c, T] of Object.entries(PULSOS)) for (const tipo of ['passagem', 'acorde', 'baixo', 'brilho', 'arpejo', 'dialogo', 'cromatica']) {
    const n = T === 2 ? 2 : 1, B = [bloco(0, n, T, 'junto', { enche: tipo }), bloco(3, n, T, 'junto', { enche: 'nada' })];
    L = await gravar(p, musica(c, B));
    const fora = L.filter(e => e[0] < n * T - .001 && e[0] + e[2] > n * T + .002);
    const sub = c === '6/8' || c === '12/8' ? 6 : 12, torto = L.filter(e => Math.abs(e[0] * sub - Math.round(e[0] * sub)) > .02 && Math.abs(e[0] * 8 - Math.round(e[0] * 8)) > .02);
    const nota = L.filter(e => e[0] > 0 && e[0] < n * T - .001).length;
    if (fora.length || torto.length || !nota) certo(false, `${c}: ${tipo} cabe no acorde`, { fora, torto, nota });
  }
  certo(true, 'preenchimentos medidos nos cinco compassos');

  // 6. converter não desmonta a música
  const conta = () => p.evaluate(() => T.v('musica').partes.map(q => q.blocos.map(x => [x.vezes, +x.cada.toFixed(3)])));
  const trocar = async (id, v) => { await p.selectOption(id, v); return conta(); };
  await p.evaluate(m => { window.__m = m; T.v("banco.lista.teste = window.__m; abrirMusica('teste')"); }, musica(null, [bloco(0, 2, 2, 'junto'), bloco(3, 8, .5, 'junto'), bloco(4, 1, 2, 'junto'), bloco(5, 2, 1, 'junto')]));
  const antes = await conta();
  certo(JSON.stringify(await trocar('#muCompasso', '4/4')) === JSON.stringify(antes), 'Livre para 4/4 não mexe nas durações');
  const seis = await trocar('#muCompasso', '6/8');
  certo(JSON.stringify(seis[0].map(([v, c]) => Math.round(v * c))) === '[4,4,2,2]' && seis[0][1][1] === .333, '4/4 para 6/8 guarda os pulsos e troca ½ por ⅓', seis);
  const valsa = await trocar('#muCompasso', '3/4');
  certo(JSON.stringify(valsa[0].map(([v, c]) => Math.round(v * c * 100) / 100)) === '[6,6,3,3]', '6/8 para 3/4: compasso inteiro continua inteiro', valsa);
  await p.click('#desfazer'); await p.click('#desfazer');
  const volta = await p.evaluate(() => [T.v('musica.compasso'), T.v('musica').partes[0].blocos.map(x => [x.vezes, x.cada])]);
  certo(volta[0] === '4/4' && JSON.stringify([volta[1]]) === JSON.stringify(antes), 'Desfazer devolve o compasso e o ritmo', volta);
  const quatro = await trocar('#muCompasso', '3/4');
  certo(JSON.stringify(quatro[0].map(([v, c]) => v * c)) === '[3,3,2,1]', '4/4 para 3/4: meio compasso + meio compasso vira 2 + 1', quatro);

  // 7. guardar e abrir de novo; valor estranho não perde a música
  await trocar('#muCompasso', '12/8');
  await p.reload(); await p.click('#aba-musica');
  certo(await p.evaluate(() => T.v('musica.compasso') === '12/8' && document.querySelector('#muCompasso').value === '12/8' && document.querySelector('#muSub').disabled), 'o compasso volta depois de recarregar');
  const q = await abrir(b, { guardado: { atual: 'a', lista: { a: musica('9/16', [bloco(0, 2, 2, 'junto')], { nome: 'Estranha', sub: 7 }), v: musica(null, [bloco(0, 2, 2, 'junto')], { nome: 'Antiga' }) } } });
  await q.click('#aba-musica');
  certo(await q.evaluate(() => T.v('musica.nome') === 'Estranha' && !('compasso' in T.v('musica')) && !('sub' in T.v('musica')) && Object.keys(T.v('banco.lista')).length === 2), 'compasso desconhecido é descartado e a música fica');

  // 8. ao vivo: a tela acende junto com o som, e trocar o compasso no meio não quebra
  for (const c of Object.keys(PULSOS)) {
    const T1 = PULSOS[c], r = await p.evaluate(async m => {
      window.__m = m;
      T.v("banco.lista.teste = window.__m; abrirMusica('teste')");
      const tocadas = [], telas = [], nota = Som.nota;
      window.__nota = (midi, o) => tocadas.push([o.quando, midi]);
      Som.nota = (midi, o) => { window.__nota(midi, o); return nota(midi, o); };
      window.__naTela = T.v('naTela');
      window.__viu = q => { const d = Som.agora() - q; telas.push([q, d, [...document.querySelectorAll('.piano [data-midi]')].filter(e => /\b(esq|dir)\b/.test(e.className)).map(e => +e.dataset.midi)]); };
      T.v('naTela = (q, fn) => window.__naTela(q, () => { fn(); window.__viu(q); })');
      T.v("iniciar('musica')");
      await new Promise(r => setTimeout(r, 3300));
      T.v('parar()');
      T.v('naTela = window.__naTela'); Som.nota = nota;
      const frase = T.v('encheDe(0, 0)').notas.length;
      return { telas: telas.map(([q, d, acesas]) => [d, tocadas.filter(([t]) => Math.abs(t - q) < 1e-6).map(([, m]) => m).filter(m => !acesas.includes(m))]), n: telas.length, frase };
    }, musica(c, [bloco(0, T1 === 2 ? 2 : 1, T1, 'junto', { enche: 'escala' }), bloco(4, 1, T1, 'junto')], { bpm: 100 }));
    const atraso = Math.max(...r.telas.map(t => Math.abs(t[0]))), faltou = r.telas.filter(t => t[1].length);
    certo(r.n >= 4 && atraso < .06 && !faltou.length, `${c}: tela e som juntos em ${r.n} instantes, diferença máxima ${(atraso * 1000).toFixed(0)} ms`, { faltou, n: r.n, atraso });
  }
  const vivo = await p.evaluate(async () => {
    T.v("iniciar('musica')"); document.querySelector('#repetir').click();
    for (const c of ['6/8', '3/4', '', '12/8', '2/4', '4/4']) { const s = document.querySelector('#muCompasso'); s.value = c; s.onchange({ target: s }); await new Promise(r => setTimeout(r, 350)); }
    const vivo = T.v('!!seq'); T.v('parar()'); return vivo;
  });
  certo(vivo, 'trocar de compasso com a música tocando não interrompe');
  certo(!p.erros.length && !q.erros.length, 'sem erros no console', [p.erros, q.erros]);
});
