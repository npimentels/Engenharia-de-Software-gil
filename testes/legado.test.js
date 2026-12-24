/* Uma música salva antes do Motor de Frases precisa tocar igual: mesmas notas, instantes, durações e forças. */
const { abrir, gravar, certo, rodar } = require('./app');
const { musicasAntigas } = require('./legado-musicas');
const esperado = require('./legado.json');
rodar(async b => {
  const p = await abrir(b);
  await p.click('#aba-musica');
  let n = 0;
  for (const [i, m] of musicasAntigas().entries()) {
    const tocou = await gravar(p, m), k = tocou.findIndex((e, j) => JSON.stringify(e) !== JSON.stringify(esperado[i][j]));
    n += tocou.length;
    if (k >= 0 || tocou.length !== esperado[i].length) certo(false, m.nome, { posicao: k, agora: tocou.slice(k, k + 3), antes: esperado[i].slice(k, k + 3), total: [tocou.length, esperado[i].length] });
  }
  certo(n === esperado.flat().length, `músicas antigas: ${n} notas idênticas às da versão anterior`, n);
  certo(!p.erros.length, 'sem erros no console', p.erros);
});
