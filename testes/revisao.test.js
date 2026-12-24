/* Revisão geral: choques de notas, inversões e condução de vozes, músicas grandes, celular e uso aleatório. */
const { abrir, gravar, certo, rodar } = require('./app');
const TIPOS = ['passagem', 'acorde', 'baixo', 'brilho', 'arpejo', 'retorno', 'sofisticado', 'bordadura', 'escala', 'cromatica', 'dialogo', 'antecipa'];
const ESTILOS = ['', 'delicado', 'fluido', 'sofisticado', 'crescente', 'expressivo'];
let semente = 11;
const R = n => (semente = semente * 48271 % 2147483647) % n;
const acorde = (enche = '') => ({ ...(R(5) ? { g: R(6), tipo: [null, null, 'add9', 'sus4'][R(4)] } : { g: null, fora: [5, 10, 8, 3, 2][R(5)], tipo: 'maj' }), baixo: [0, 0, 0, 7][R(4)], enche });

rodar(async b => {
  const p = await abrir(b);
  await p.click('#aba-musica');

  // 1. choques: duas teclas vizinhas soando juntas, fora as que já fazem parte do acorde
  let choques = 0, notas = 0;
  const ex = [];
  for (let k = 0; k < 60; k++) {
    const c = ['2/4', '3/4', '4/4', '6/8', '12/8'][k % 5], T = { '2/4': 2, '3/4': 3, '4/4': 4, '6/8': 2, '12/8': 4 }[c], n = T === 2 ? 2 : 1;
    const blocos = Array.from({ length: 6 }, () => ({ ...acorde(TIPOS[R(12)]), vezes: n, cada: T, jeito: ['junto', 'dedilhado', 'alternado'][R(3)], anda: !R(4), varia: R(4) }));
    const m = { nome: 't', tom: ['C', 'G', 'D', 'A', 'E', 'F'][R(6)], bpm: 72, compasso: c, enche: 'bastante', partes: [{ nome: 'V', vezes: 1, forca: 'media', peso: 'quinta', blocos, ...(k % 2 ? { pedal: true } : {}), ...(k % 3 ? {} : { articulacao: 'legato' }) }] };
    const L = await gravar(p, m), acordes = await p.evaluate(() => T.v('caminho').map((x, i) => [...x.acorde.notas.map(n => n.pc), x.esq[0].pc].concat(T.v('encheDe')(0, i)?.cifra ? T.v('encheDe')(0, i).notas.map(n => n.pc) : [])));
    notas += L.length;
    L.forEach((x, i) => { for (let j = i + 1; j < L.length && L[j][0] < x[0] + x[2]; j++) {
      const y = L[j], junto = Math.min(x[0] + x[2], y[0] + y[2]) - y[0], ac = acordes[Math.floor(x[0] / (n * T) + 1e-6)];
      if (Math.abs(x[1] - y[1]) === 1 && junto > .15 && !(ac.includes(x[1] % 12) && ac.includes(y[1] % 12))) { choques++; ex.push([blocos[Math.floor(x[0] / (n * T) + 1e-6)].enche, x, y]); }
    } });
  }
  certo(!choques, `${notas} notas sem choque de teclas vizinhas`, [choques, ex.slice(0, 5)]);

  // 2. a frase respeita a inversão: a direita é a da ponte suave, com as frases ligadas ou não
  const vozes = await p.evaluate(() => {
    const mao = () => T.v('caminho').map(x => x.dir.map(n => n.midi).join()).join('|');
    window.__m = { nome: 't', tom: 'G', bpm: 72, compasso: '4/4', enche: 'nada', partes: [{ nome: 'V', vezes: 1, forca: 'media', peso: 'quinta', blocos: [[0, 4], [4, 4], [5, 0], [3, 0], [0, 7], [1, 0]].map(([g, baixo]) => ({ g, tipo: null, baixo, vezes: 1, cada: 4, jeito: 'junto' })) }] };
    T.v("banco.lista.t = window.__m; abrirMusica('t')");
    const antes = mao();
    T.v("dosar('bastante')"); T.v("estilizar('sofisticado')");
    const c = T.v('caminho');
    const chega = c.slice(0, -1).every((_, i) => { const f = T.v('encheDe')(0, i); return !f?.frase || f.pouso || c[i + 1].dir.some(n => n.midi === f.chegada.midi); });
    return [antes === mao(), chega, c.map(x => x.cifra)];
  });
  certo(vozes[0] && vozes[1], 'inversões e ponte suave não mudam com as frases, e a chegada é uma nota da mão real', vozes);

  // 3. música enorme
  const grande = { nome: 'Grande', tom: 'D', bpm: 72, compasso: '6/8', enche: 'bastante', partes: Array.from({ length: 24 }, (_, i) => ({ nome: 'P' + i, vezes: 2, forca: 'media', peso: 'quinta', ...(ESTILOS[i % 6] ? { estilo: ESTILOS[i % 6] } : {}), blocos: Array.from({ length: 24 }, () => ({ ...acorde(), vezes: 4, cada: 1, jeito: 'junto' })) })) };
  const t = await p.evaluate(async m => {
    const mede = fn => { const t = performance.now(); fn(); return performance.now() - t; };
    window.__m = m;
    const abre = mede(() => T.v("banco.lista.g = window.__m; abrirMusica('g')")), de_novo = mede(() => T.v('desenhar()')), edita = mede(() => T.v("mudar(() => parte().blocos[3].vezes = 2)"));
    // tocar de verdade e medir se algum passo foi agendado depois da hora
    const nota = Som.nota; let pior = Infinity, n = 0;
    Som.nota = (m, o) => { n++; pior = Math.min(pior, o.quando - Som.agora()); return nota(m, o); };
    T.v('musica.bpm = 160'); T.v("iniciar('musica')");
    await new Promise(r => setTimeout(r, 6000));
    T.v('parar()'); Som.nota = nota;
    return { abre, de_novo, edita, folga: pior * 1000, n, kb: JSON.stringify(m).length / 1024 };
  }, grande);
  certo(t.de_novo < 60 && t.edita < 150, `24 partes com 24 acordes: abrir ${t.abre.toFixed(0)} ms, redesenhar ${t.de_novo.toFixed(0)} ms, editar ${t.edita.toFixed(0)} ms (${t.kb.toFixed(0)} KB)`, t);
  certo(t.folga > 0, `a 160 pulsos por minuto, toda nota foi agendada com pelo menos ${t.folga.toFixed(0)} ms de folga (${t.n} notas)`, t);

  // 4. celular, com processador quatro vezes mais lento
  const c = await abrir(b, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), cdp = await c.context().newCDPSession(c);
  await c.tap('#aba-musica');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const cel = await c.evaluate(async m => {
    window.__m = m; T.v("banco.lista.g = window.__m; abrirMusica('g')");
    const nota = Som.nota; let pior = Infinity, atrasadas = 0, n = 0;
    Som.nota = (m, o) => { const f = o.quando - Som.agora(); n++; if (f < 0) atrasadas++; pior = Math.min(pior, f); return nota(m, o); };
    T.v("iniciar('musica')");
    await new Promise(r => setTimeout(r, 7000));
    T.v('parar()'); Som.nota = nota;
    return { pior: pior * 1000, atrasadas, n, vaza: document.documentElement.scrollWidth > innerWidth };
  }, { ...grande, bpm: 100 });
  certo(!cel.atrasadas && cel.n > 20, `celular lento: ${cel.n} notas, nenhuma atrasada (folga mínima ${cel.pior.toFixed(0)} ms)`, cel);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  const pequenos = await c.evaluate(() => { document.querySelector('#blocos .bloco button').click(); if (document.querySelector('#toque').hidden) document.querySelector('#ptToque').click(); return [...document.querySelectorAll('#musica button, #musica select')].filter(e => e.offsetParent && !e.classList.contains('limpar') && e.getBoundingClientRect().height < 36).map(e => e.id || e.textContent); });
  certo(!pequenos.length && !cel.vaza, 'celular: nada passa da largura e todos os botões têm tamanho de dedo', [pequenos, cel.vaza]);

  // 5. cliques ao acaso em tudo, inclusive tocando
  p.on('dialog', d => d.dismiss());
  const cliques = await p.evaluate(async () => {
    T.v("banco.lista.x = exemplo(); abrirMusica('x')");
    let s = 5, n = 0; const R = k => (s = s * 48271 % 2147483647) % k;
    for (let i = 0; i < 700; i++) {
      const l = [...document.querySelectorAll('#musica button, #musica select, #musica input[type=checkbox]')].filter(e => e.offsetParent && !e.disabled && e.id !== 'muApagar' && e.id !== 'muNova');
      const e = l[R(l.length)]; n++;
      if (e.tagName === 'SELECT') { e.selectedIndex = R(e.options.length); e.dispatchEvent(new Event('change')); } else e.click();
      if (i % 25 === 0) await new Promise(r => setTimeout(r, 40));
    }
    T.v('parar()');
    const salvo = JSON.parse(localStorage.getItem('piano-worship-musicas'));
    return [n, Object.values(salvo.lista).every(m => T.v('valida')(m)), T.v('musica').partes.every(p => p.blocos.every(x => Number.isInteger(x.vezes) && x.cada > 0))];
  });
  certo(cliques[1] && cliques[2], `${cliques[0]} cliques ao acaso: a música continua válida`, cliques);
  certo(!p.erros.length && !c.erros.length, 'sem erros no console', [p.erros, c.erros]);
});
