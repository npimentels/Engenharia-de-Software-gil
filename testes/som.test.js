/* Som de verdade: mede o volume que sai do navegador, com o sintetizador reserva e, se houver, com o piano real.
   PIANO_LOCAL=pasta com Tone.js 14.8.49 e samples/ (as 17 amostras Salamander) */
const { abrir, certo, rodar } = require('./app');
const bloco = (g, mais = {}) => ({ g, tipo: null, baixo: 0, vezes: 1, cada: 8, jeito: 'junto', enche: 'nada', ...mais });
const musica = (parte, mais = {}) => ({ nome: 't', tom: 'C', bpm: 60, compasso: '4/4', partes: [{ nome: 'V', vezes: 1, forca: 'media', peso: 'so', blocos: [bloco(0)], ...parte }], ...mais });

rodar(async b => {
  if (process.env.PIANO_LOCAL) {
    const p = await abrir(b, { som: 'sem amostras' });
    await p.waitForFunction(() => /sem o piano real/.test(document.querySelector('#estadoSom').textContent), null, { timeout: 20000 });
    await p.click('#aba-musica'); await p.click('#tocarMusica'); await p.waitForTimeout(600); await p.click('#tocarMusica');
    certo(!p.erros.length, 'sem as amostras, segue com o som reserva', p.erros);
  }
  for (const som of ['off', ...(process.env.PIANO_LOCAL ? ['piano'] : [])]) {
    const p = await abrir(b, { som }), nome = som === 'piano' ? 'piano real' : 'som reserva';
    await p.evaluate(() => {
      // escuta tudo o que chega à saída
      const ligar = AudioNode.prototype.connect;
      window.__medidores = [];
      AudioNode.prototype.connect = function (d, ...r) {
        if (d instanceof AudioDestinationNode) { const a = d.context.createAnalyser(); a.fftSize = 4096; ligar.call(this, a); window.__medidores.push(a); }
        return ligar.call(this, d, ...r);
      };
      window.volumeAgora = () => Math.max(0, ...window.__medidores.map(a => { const v = new Float32Array(4096); a.getFloatTimeDomainData(v); return Math.sqrt(v.reduce((s, x) => s + x * x, 0) / 4096); }));
    });
    if (som === 'piano') await p.waitForFunction(() => document.querySelector('#estadoSom').textContent === 'Piano pronto', null, { timeout: 20000 });
    await p.click('#aba-musica');
    if (som === 'piano') await p.evaluate(() => { const c = Tone.getContext().rawContext, a = c.createAnalyser(); a.fftSize = 4096; Tone.getDestination().connect(a); window.__medidores = [{ getFloatTimeDomainData: v => a.getFloatTimeDomainData(v) }]; });
    const espera = t => p.waitForTimeout(t), vol = () => p.evaluate(() => window.volumeAgora());
    const tocar = m => p.evaluate(m => { window.__m = m; T.v("banco.lista.t = window.__m; abrirMusica('t')"); T.v("iniciar('musica')"); }, m);
    const pico = async t => { let v = 0; const fim = Date.now() + t; while (Date.now() < fim) { v = Math.max(v, await vol()); await espera(30); } return v; };

    const v = {};
    for (const [d, forca] of [['p', 'suave'], ['f', 'forte']]) { await tocar(musica({ dinamica: d, forca })); v[d] = await pico(700); await p.evaluate(() => T.v('parar()')); await espera(1500); }
    certo(v.p > .001 && v.f > v.p * 1.4, `${nome}: f soa mais alto que p`, v);

    await tocar(musica({}));
    await espera(900);
    const antes = await vol();
    await p.evaluate(() => T.v('parar()'));
    await espera(1300);
    const depois = await vol();
    certo(depois < antes * .12, `${nome}: Parar cala o acorde longo`, { antes, depois });

    const cauda = {};
    for (const articulacao of ['natural', 'staccato']) {
      await tocar(musica({ articulacao, blocos: [bloco(0, { cada: 2 }), bloco(3, { cada: 2 })] }));
      await espera(1500);
      cauda[articulacao] = await vol();
      await p.evaluate(() => T.v('parar()')); await espera(1300);
    }
    certo(cauda.staccato < cauda.natural * .4, `${nome}: no toque curto sobra silêncio entre os acordes`, cauda);

    await tocar(musica({ blocos: [bloco(0, { cada: 1 })] }));
    await p.waitForFunction(() => !T.v('seq'), null, { timeout: 5000 });
    const fim = await vol();
    await espera(500);
    certo(fim > .0005 && await vol() > fim * .02, `${nome}: no fim da música o último acorde se apaga aos poucos`, [fim, await vol()]);
    await espera(1200);

    // muita coisa ao mesmo tempo: pedal, frase longa, baixo andando, forte
    await tocar(musica({ dinamica: 'f', forca: 'forte', estilo: 'fluido', peso: 'tudo', blocos: [0, 4, 5, 3].map(g => bloco(g, { cada: 1, vezes: 4, enche: 'retorno', anda: true })) }, { bpm: 90 }));
    const cheio = await pico(6000);
    await p.evaluate(() => T.v('parar()'));
    certo(cheio < .9 && cheio > .01, `${nome}: o trecho mais cheio não estoura (${cheio.toFixed(2)})`, cheio);
    certo(!p.erros.length, `${nome}: sem erros no console`, p.erros);
  }
});
