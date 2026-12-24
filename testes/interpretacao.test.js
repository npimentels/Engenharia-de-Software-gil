/* Dinâmica, articulação, pedal, equilíbrio das mãos e estilos: medidos nas notas que chegam ao motor de som. */
const { abrir, gravar, certo, rodar } = require('./app');
const bloco = (g, vezes = 1, cada = 4, jeito = 'junto', mais = {}) => ({ g, tipo: null, baixo: 0, vezes, cada, jeito, enche: 'nada', ...mais });
const parte = (blocos, mais = {}) => ({ nome: 'V', vezes: 1, forca: 'media', peso: 'so', blocos, ...mais });
const musica = (partes, mais = {}) => ({ nome: 't', tom: 'C', bpm: 72, compasso: '4/4', partes: [].concat(partes), ...mais });
const media = l => l.reduce((a, b) => a + b, 0) / l.length;
const dir = L => L.filter(e => e[1] >= 60), esq = L => L.filter(e => e[1] < 60);
const ESTILOS = ['delicado', 'fluido', 'sofisticado', 'crescente', 'expressivo'];
const livres = [0, 4, 5, 3, 0, 4, 3, 0].map(g => ({ ...bloco(g, 2, 2), enche: '' }));

rodar(async b => {
  const p = await abrir(b);
  await p.click('#aba-musica');
  const toca = (m, o) => gravar(p, m, o);

  // 1. força
  const F = {};
  for (const [d, forca] of [['p', 'suave'], ['mp', 'media'], ['mf', 'media'], ['f', 'forte']]) F[d] = media((await toca(musica(parte([bloco(0, 4, 1)], { dinamica: d, forca })))).map(e => e[3]));
  certo(F.p < F.mp && F.mp < F.mf && F.mf < F.f, 'p < mp < mf < f', F);
  const antiga = await toca(musica(parte([bloco(0, 4, 1)], { forca: 'suave' }))), nova = await toca(musica(parte([bloco(0, 4, 1)], { forca: 'suave', dinamica: 'p' })));
  certo(JSON.stringify(antiga) === JSON.stringify(nova), 'o “Suave” antigo é o p de hoje, sem mudar nada');
  let L = await toca(musica(parte([bloco(0, 1, 4, 'junto', { enche: 'escala' }), bloco(4)])));
  const frase = dir(L).filter(e => e[0] >= 1 && e[0] < 4);
  certo(new Set(frase.map(e => e[3])).size > 2, 'a força varia dentro da frase', frase.map(e => e[3]));
  const troca = dir(L).filter(e => e[0] === 4), chegada = await p.evaluate(() => T.v('encheDe(0, 0)').chegada.midi);
  certo(troca.find(e => e[1] === chegada)[3] > Math.max(0, ...troca.filter(e => e[1] !== chegada).map(e => e[3])), 'a nota de chegada soa mais que as outras', [chegada, troca]);

  // 2. articulação
  const com = async (articulacao, mais = {}, jeito = 'dedilhado') => toca(musica(parte([bloco(0, 1, 4, jeito), bloco(3, 1, 4, jeito)], { articulacao, ...mais })));
  const natural = dir(await com('natural')), curto = dir(await com('staccato'));
  const comArpejo = a => toca(musica(parte([bloco(0, 1, 4, 'junto', { enche: 'arpejo' }), bloco(3)], { articulacao: a })));
  const solto = dir(await comArpejo('natural')), segura = dir(await comArpejo('sustentado')), arpejo = l => media(l.filter(e => e[0] > 0 && e[0] < 4).map(e => e[2]));
  certo(media(curto.map(e => e[2])) < media(natural.map(e => e[2])) * .5 && curto.every(e => e[4] < .3), 'curto: notas com menos da metade da duração e soltura rápida', [media(curto.map(e => e[2])), media(natural.map(e => e[2]))]);
  certo(arpejo(segura) > arpejo(solto) * 1.5, 'sustentado: os dedos seguram o arpejo');
  certo([[curto, natural], [segura, solto]].every(l => new Set(l.map(m => JSON.stringify(m.map(e => [e[0], e[1]])))).size === 1), 'a articulação não muda notas nem a hora delas');
  const base = { enche: 'escala' }, f1 = dir(await toca(musica(parte([bloco(0, 1, 4, 'junto', base), bloco(4)])))), f2 = dir(await toca(musica(parte([bloco(0, 1, 4, 'junto', base), bloco(4)], { articulacao: 'legato' }))));
  const seguidas = l => l.filter(e => e[0] >= 1 && e[0] < 4).slice(0, -1);
  certo(seguidas(f2).some((e, i) => e[2] > seguidas(f1)[i][2] + .05) && seguidas(f2).every((e, i) => e[2] >= seguidas(f1)[i][2] - .001), 'ligado: cada nota passa um pouco da entrada da próxima');

  // 3. pedal
  L = await toca(musica(parte([bloco(0, 1, 4, 'dedilhado'), bloco(3, 1, 4, 'dedilhado')], { pedal: true })));
  const presas = L.filter(e => e[0] < 4), reatacada = e => presas.some(o => o[1] === e[1] && o[0] > e[0] && Math.abs(o[0] - e[0] - e[2]) < .002);
  certo(presas.every(e => Math.abs(e[0] + e[2] - 4) < .002 || reatacada(e)), 'pedal: tudo soa até a troca de acorde, ou até a tecla ser tocada de novo', presas);
  L = await toca(musica(parte([bloco(0, 1, 4, 'junto', { enche: 'baixo' }), bloco(3)], { pedal: true })));
  const passeio = esq(L).filter(e => e[0] < 4);
  certo(passeio.every((e, i) => !passeio[i + 1] || e[0] + e[2] <= passeio[i + 1][0] + .002), 'pedal: levanta a cada nota do baixo que caminha', passeio);

  // 4. mãos
  const [ig, d1, e1] = [await com('natural', { maos: 'igual' }), await com('natural', { maos: 'dir' }), await com('natural', { maos: 'esq' })];
  const razao = l => media(dir(l).map(e => e[3])) / media(esq(l).map(e => e[3]));
  certo(razao(d1) > razao(ig) * 1.2 && razao(e1) < razao(ig) * .85, 'equilíbrio: cada mão aparece quando pedida', [razao(d1), razao(ig), razao(e1)]);

  // 5. estilos
  const retrato = {};
  for (const e of ESTILOS) {
    L = await toca(musica(parte(livres, { estilo: e }), { enche: 'medio' }));
    const f = await p.evaluate(() => T.v('parte()').blocos.map((_, k) => { const f = T.v('encheDe')(0, k); return f && [f.tipo, f.notas.length, f.notas.map(n => n.midi + '@' + n.tique).join()]; }));
    const feitas = f.filter(Boolean), forcas = L.map(x => x[3]), n = L.length;
    retrato[e] = { tipos: feitas.map(x => x[0]), onde: f.map((x, i) => x ? i : -1).filter(i => i >= 0), notas: media(feitas.map(x => x[1])), forca: media(forcas), comeco: media(forcas.slice(0, n / 4)), fim: media(forcas.slice(-n / 4)), meio: media(forcas.slice(n * .4, n * .6)) };
    certo(feitas.length && feitas.length < 8, `${e}: ${feitas.length} de 8 acordes ganham frase (${retrato[e].tipos.join(', ')}), ${retrato[e].notas.toFixed(1)} notas cada`);
    certo(feitas.every((x, i) => !i || x[0] !== feitas[i - 1][0]), `${e}: duas frases seguidas nunca são do mesmo tipo`, retrato[e].tipos);
  }
  const R = retrato;
  certo(new Set(ESTILOS.map(e => R[e].tipos.join() + R[e].onde)).size === 5, 'cada estilo escolhe frases e lugares diferentes');
  certo(R.delicado.notas < R.fluido.notas && R.delicado.forca < R.fluido.forca, 'delicado: menos notas e menos força que o fluido', [R.delicado, R.fluido]);
  certo(R.crescente.fim > R.crescente.comeco * 1.25 && Math.min(...R.crescente.onde) >= 4, 'crescente: a força sobe e as frases só entram na segunda metade', R.crescente);
  certo(R.expressivo.meio > R.expressivo.comeco && R.expressivo.meio > R.expressivo.fim, 'expressivo: a força faz um arco', R.expressivo);
  certo(R.sofisticado.tipos.includes('sofisticado') || R.sofisticado.tipos.includes('cromatica'), 'sofisticado: usa cores fora da tríade', R.sofisticado);
  const mesmo = {};
  for (const e of ['', 'delicado', 'crescente', 'sofisticado']) {
    await toca(musica(parte([bloco(0, 1, 8, 'junto', { enche: 'escala' }), bloco(4, 1, 8)], e ? { estilo: e } : {})));
    mesmo[e] = await p.evaluate(() => { const f = T.v('encheDe(0, 0)'); return f.notas.map(n => n.midi + '@' + n.tique).join(' '); });
  }
  certo(new Set(Object.values(mesmo)).size >= 3, 'o mesmo tipo escolhido à mão muda conforme o estilo', mesmo);
  L = await toca(musica(parte(livres, { estilo: 'fluido' }), { enche: 'nada' }));
  certo(L.every(e => Number.isInteger(e[0])), 'dose “Sem” é respeitada mesmo com estilo');

  // 6. nada embola: qualquer estilo, compasso, jeito e tipo
  const ruins = { passa: 0, dobra: 0, forca: 0 }, exemplos = [];
  let notas = 0, casos = 0;
  for (const e of ['', ...ESTILOS]) for (const [c, T] of [['2/4', 2], ['3/4', 3], ['4/4', 4], ['6/8', 2], ['12/8', 4]]) for (const jeito of ['junto', 'dedilhado', 'alternado']) {
    const artes = ['', 'legato', 'staccato', 'sustentado'], art = artes[casos % 4], n = T === 2 ? 2 : 1;
    const extra = { ...(e ? { estilo: e } : {}), ...(art ? { articulacao: art } : {}), pedal: casos % 3 !== 0, forca: 'forte', dinamica: 'f', peso: ['so', 'quinta', 'oitava', 'tudo'][casos % 4] };
    casos++;
    const blocos = [0, 5, 3, 4].map((g, i) => ({ ...bloco(g, n * 2, T / 2 % 1 ? T : T / 2, jeito), vezes: T / 2 % 1 ? n : n * 2, enche: casos % 2 ? '' : ['arpejo', 'dialogo', 'cromatica', 'antecipa'][i], anda: casos % 5 === 0 }));
    L = await toca(musica(parte(blocos, extra), { compasso: c, enche: 'bastante' }));
    notas += L.length;
    const dura = n * T;
    L.forEach((x, i) => {
      const fim = (Math.floor(x[0] / dura + 1e-6) + 1) * dura;
      if (x[0] + x[2] > fim + .003) { ruins.passa++; exemplos.push(['passa', e, c, jeito, art, x]); }
      if (!(x[3] > .05 && x[3] <= 1) || !(x[2] > .01)) { ruins.forca++; exemplos.push(['forca', e, c, x]); }
      if (L.some((y, j) => j > i && y[1] === x[1] && y[0] < x[0] + x[2] - .003)) { ruins.dobra++; exemplos.push(['dobra', e, c, jeito, art, x]); }
    });
  }
  certo(!ruins.passa, `${notas} notas em ${casos} combinações: nenhuma passa da troca de acorde`, [ruins, exemplos.slice(0, 4)]);
  certo(!ruins.dobra, 'nenhuma tecla é tocada de novo enquanto ainda soa', [ruins, exemplos.slice(0, 4)]);
  certo(!ruins.forca, 'força e duração sempre dentro do limite', [ruins, exemplos.slice(0, 4)]);

  // 7. tela, Professor, desfazer e gravação
  await p.evaluate(m => { window.__m = m; T.v("banco.lista.teste = window.__m; abrirMusica('teste')"); }, musica(parte(livres), { enche: 'nada' }));
  await p.click('#ptEstilo >> text=Expressivo');
  let tela = await p.evaluate(() => [T.v('musica.enche'), T.v('parte()').estilo, document.querySelector('#prof').innerText]);
  certo(tela[0] === 'medio' && tela[1] === 'expressivo' && /Liguei os preenchimentos/.test(tela[2]) && /respira/.test(tela[2]) && /pedal/i.test(tela[2]), 'escolher um estilo liga os preenchimentos e o Professor explica', tela);
  await p.click('#ptToque'); await p.click('#ptArt >> text=Curto'); await p.click('#ptMaos >> text=Esquerda firma'); await p.click('#ptPedal >> text=Sem'); await p.click('#ptForca >> text=mp');
  const parteSalva = await p.evaluate(() => { const { blocos, ...p } = JSON.parse(localStorage.getItem('piano-worship-musicas')).lista.teste.partes[0]; return p; });
  certo(JSON.stringify([parteSalva.estilo, parteSalva.articulacao, parteSalva.maos, parteSalva.pedal, parteSalva.dinamica, parteSalva.forca]) === '["expressivo","staccato","esq",false,"mp","media"]', 'as escolhas ficam gravadas, com a força também no formato antigo', parteSalva);
  await p.reload(); await p.click('#aba-musica');
  certo(await p.evaluate(() => T.v('toqueDe(parte())').art === 'staccato' && T.v('dinamicaDe(parte())') === 'mp'), 'e voltam ao recarregar');
  await p.click('#ptEstilo >> text=Natural');
  await p.click('#desfazer');
  certo(await p.evaluate(() => T.v('parte()').estilo === 'expressivo' && T.v('parte()').articulacao === 'staccato'), 'desfazer devolve estilo e toque');
  const q = await abrir(b, { guardado: { atual: 'a', lista: { a: musica(parte([bloco(0, 1, 4, 'junto', { enche: 'futuro' })], { estilo: 'jazz', articulacao: 'x', maos: 'constructor', pedal: 'sim', dinamica: 'fff' })) } } });
  await q.click('#aba-musica');
  certo(await q.evaluate(() => { const { blocos, ...p } = T.v('parte()'); return T.v('musica.nome') === 't' && Object.keys(p).join() === 'nome,vezes,forca,peso' && blocos[0].enche === ''; }), 'valores desconhecidos são descartados e a música fica');
  certo(!p.erros.length && !q.erros.length, 'sem erros no console', [p.erros, q.erros]);
});
