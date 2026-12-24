/* Músicas no formato antigo (sem compasso, estilo ou frases novas), sorteadas com semente fixa.
   legado.json guarda o que a versão 32f4fa1 tocava com elas. */
function musicasAntigas() {
  let s = 20261224;
  const R = n => { s = (s * 1103515245 + 12345) % 2147483648; return Math.floor(s / 65536) % n; };
  const um = l => l[R(l.length)];
  const fora = [[5, 'min'], [10, 'maj'], [8, 'maj'], [2, 'maj'], [0, 'dom7'], [6, 'dim']];
  return Array.from({ length: 14 }, (_, i) => ({
    nome: 'Antiga ' + i, tom: um(['C', 'G', 'D', 'A', 'E', 'F']), bpm: 60 + R(80),
    ...(i % 4 ? { enche: um(['nada', 'pouco', 'medio', 'bastante']) } : {}),
    partes: Array.from({ length: 1 + R(3) }, (_, k) => ({
      nome: 'P' + k, vezes: 1 + R(2), forca: um(['suave', 'media', 'forte']), peso: um(['so', 'quinta', 'oitava', 'tudo']),
      blocos: Array.from({ length: 1 + R(5) }, () => {
        const f = R(5) === 0 && um(fora);
        const cada = um([.5, 1, 1, 2, 2, 3, 4, 8]);
        return {
          ...(f ? { g: null, fora: f[0], tipo: f[1] } : { g: R(6), ...(R(2) ? { fora: null } : {}), tipo: um([null, null, null, 'add9', 's2', 'sus4']) }),
          baixo: um([0, 0, 0, 4, 7]), vezes: cada > 3 ? 1 : 1 + R(4), cada, jeito: um(['junto', 'dedilhado', 'alternado']),
          ...(R(3) ? {} : { enche: um(['', 'nada', 'passagem', 'acorde', 'baixo', 'brilho']), varia: R(5) })
        };
      })
    }))
  }));
}
module.exports = { musicasAntigas };
