/* Motor de Frases: cada tipo, em todos os tons, com acordes da família, emprestados, temperados e invertidos.
   Uso: node testes/frases.test.js [compasso]   (sem compasso = Livre) */
const { abrir, certo, rodar } = require('./app');
const compasso = process.argv[2] || '';
rodar(async b => {
  const p = await abrir(b);
  await p.click('#aba-musica');
  const r = await p.evaluate(compasso => {
    const ruins = {}, total = {}, ideias = {}, vazios = {}, notas = {}, custoMs = [];
    const falha = (q, d) => (ruins[q] ||= []).push(d);
    const tipos = Object.keys(T.v('CONTORNOS'));
    const acordes = [[0], [1], [2], [3], [4], [5], [0, 'add9'], [3, 'maj7'], [4, 'dom7'], [4, 'sus4'], [5, 'm7'], [0, null, 4], [4, null, 4], [null, 'min', 0, 5], [null, 'maj', 0, 10], [null, 'maj', 0, 2], [6]]
      .map(([g, tipo = null, baixo = 0, fora = null]) => ({ g, tipo, baixo, fora }));
    const tempos = compasso === '3/4' ? [[1, 3], [3, 1], [2, 3]] : compasso === '6/8' || compasso === '2/4' ? [[2, 1], [2, 2], [1, 2]] : [[2, 2], [4, 1], [1, 8], [1, 2]];
    let semente = 7;
    const R = n => (semente = semente * 48271 % 2147483647) % n;
    for (const tom of ['C', 'G', 'D', 'A', 'E', 'F']) for (const A of acordes) for (let k = 0; k < 3; k++) {
      const B = acordes[R(acordes.length)], [vezes, cada] = tempos[R(tempos.length)], jeito = ['junto', 'dedilhado', 'alternado'][R(3)], bpm = [60, 72, 100, 140][R(4)];
      window.__m = { nome: 'x', tom, bpm, ...(compasso ? { compasso } : {}), partes: [{ nome: 'V', vezes: 1, forca: 'media', peso: 'quinta', blocos: [{ ...A, vezes, cada, jeito }, { ...B, vezes, cada, jeito }] }] };
      T.v('musica = window.__m; pi = 0; alvo = null; familia = GRAUS.map((d, i) => criarAcorde(soletrar(musica.tom, ESCALA[i], i), d.tipo)); caminhos = new Map(); automaticos = new Map(); caminho = caminhoDe(0)');
      const x = { ...T.v('caminho[0]'), ...window.__m.partes[0].blocos[0] }, prox = T.v('caminho[1]'), escala = T.v('escalaDe')(x.acorde);
      const { B: BT, sub } = T.v('medida()'), dura = T.v('tiquesDe')(x), seg = 60 / bpm / BT;
      for (const tipo of tipos) {
        const F = T.v('FAZER'), gerar = F[tipo], t0 = performance.now(), L = gerar(x, prox, dura, 'quinta');
        custoMs.push(performance.now() - t0);
        const cabe = T.v('cabe')(x, prox, tipo, 'quinta');
        if (cabe !== L.length > 0) falha('botão travado não bate com o cálculo', [tom, x.cifra, prox.cifra, tipo, cabe, L.length]);
        if (!L.length) { vazios[tipo] = (vazios[tipo] || 0) + 1; continue; }
        ideias[tipo] = (ideias[tipo] || []).concat(L.length);
        F[tipo] = () => L;                 // o cálculo já foi feito: preencher só precisa escolher
        L.forEach((_, v) => {
          const f = T.v('preencher')(x, prox, tipo, 'quinta', v), c = f.notas, id = [tom, x.cifra, prox.cifra, tipo, v, bpm, c.map(n => n.nome + n.midi).join(' '), '→', f.chegada.nome + f.chegada.midi];
          total[tipo] = (total[tipo] || 0) + 1;
          (notas[c.length] ||= 0); notas[c.length]++;
          if (c.length < 3 || c.length > 12) falha('quantidade de notas', id);
          if (f.inicio < BT) falha('não deixa um tempo livre', id);
          if (c.some((n, i) => n.dur <= 0 || i && n.tique < c[i - 1].tique + c[i - 1].dur - 1e-9) || c.at(-1).tique + c.at(-1).dur > dura + 1e-9) falha('passa do tempo ou se atropela', id);
          if (c.some(n => n.dur * seg < .1099)) falha('rápido demais', id);
          if ((dura - f.inicio) % BT) falha('não começa no tempo', id);
          if (c.some(n => n.midi < 60 || n.midi > 83 || pc(n.nome) !== n.midi % 12)) falha('fora do teclado ou nome errado', id);
          const d = Math.abs(c.at(-1).midi - f.chegada.midi);
          if (!prox.acorde.notas.some(n => n.pc === f.chegada.midi % 12)) falha('chegada fora do próximo acorde', id);
          if (!f.pouso && !prox.dir.some(n => n.midi === f.chegada.midi)) falha('chegada que ninguém toca', id);
          if (d > 5) falha('não resolve', id);
          (notas['passo' + (d <= 2)] ||= 0); notas['passo' + (d <= 2)]++;
          c.forEach((n, i) => { if (i && Math.abs(n.midi - c[i - 1].midi) > 12) falha('salto maior que uma oitava', id); });
          c.forEach((n, i) => {
            const dentro = escala.has(n.midi % 12) || tipo === 'antecipa' && prox.acorde.notas.some(k => k.pc === n.midi % 12);
            if (!dentro && tipo !== 'cromatica') falha('nota fora da escala', id);
            if (n.papel === 'cr' && Math.abs((c[i + 1] || f.chegada).midi - n.midi) > 1 && !(c[i + 1]?.papel === 'cr') && !(i === c.length - 2)) falha('nota de fora sem resolver', id);
          });
          const de = c.map(n => n.midi), sobe = de.some((m, i) => i && m > de[i - 1]), desce = de.some((m, i) => i && m < de[i - 1]);
          if (tipo === 'arpejo' && c.some(n => !x.acorde.notas.some(k => k.pc === n.pc))) falha('arpejo com nota de fora do acorde', id);
          if (tipo === 'retorno' && !(sobe && desce)) falha('retorno que não volta', id);
          if (tipo === 'sofisticado' && !c.some(n => n.extensao)) falha('sofisticado sem 7ª nem 9ª', id);
          if (tipo === 'cromatica' && !c.some(n => n.papel === 'cr' && !escala.has(n.midi % 12))) falha('cromática sem nota de fora', id);
          if (tipo === 'dialogo' && !(f.pausa >= 2 && c.length - f.pausa >= 2 && c[f.pausa].tique > c[f.pausa - 1].tique + c[f.pausa - 1].dur)) falha('diálogo sem pausa', id);
          if (tipo === 'antecipa' && !c.some(n => n.papel === 'an' && !x.acorde.notas.some(k => k.pc === n.pc))) falha('antecipação que não antecipa', id);
          if (tipo === 'bordadura' && !c.some((n, i) => i > 1 && n.midi === c[i - 2].midi && Math.abs(c[i - 1].midi - n.midi) <= 2)) falha('bordado sem vizinha', id);
        });
        F[tipo] = gerar;
        const feitas = L.map(f => f.notas.map(n => n.midi + '@' + n.tique).join()), jeito2 = L.map(f => f.desenho + f.ritmo + f.notas.length);
        if (new Set(feitas).size !== L.length || new Set(jeito2).size !== L.length) falha('ideias repetidas', [tom, x.cifra, prox.cifra, tipo, jeito2]);
      }
    }
    custoMs.sort((a, b) => a - b);
    return { ruins: Object.fromEntries(Object.entries(ruins).map(([k, l]) => [k, [l.length, l.slice(0, 3)]])), total, vazios, notas,
      media: Object.fromEntries(Object.entries(ideias).map(([k, l]) => [k, +(l.reduce((a, b) => a + b) / l.length).toFixed(1)])),
      ms: [custoMs[custoMs.length >> 1], custoMs[Math.floor(custoMs.length * .99)], custoMs.at(-1)].map(x => +x.toFixed(1)) };
  }, compasso);
  const nome = compasso || 'Livre';
  for (const [k, n] of Object.entries(r.total)) certo(!Object.values(r.ruins).some(([, l]) => l.some(d => d[3] === k)), `${nome}: ${k}, ${n} frases, ${r.media[k]} ideias em média`);
  certo(!Object.keys(r.ruins).length, `${nome}: regras musicais`, r.ruins);
  const { passotrue = 0, passofalse = 0, ...porNotas } = r.notas;
  console.log('     resolvem por passo ou nota comum:', (100 * passotrue / (passotrue + passofalse)).toFixed(1) + '%', '| notas por frase:', JSON.stringify(porNotas), '| sem espaço:', JSON.stringify(r.vazios), '| ms mediana/p99/máx:', r.ms.join('/'));
  certo(!p.erros.length, 'sem erros no console', p.erros);
});
