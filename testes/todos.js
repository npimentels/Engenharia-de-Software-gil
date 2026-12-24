/* Roda tudo, um arquivo por vez. Uso: node testes/todos.js   (com o piano real: PIANO_LOCAL=pasta node testes/todos.js) */
const { spawnSync } = require('child_process'), path = require('path');
const lista = [['legado'], ['frases'], ...['2/4', '3/4', '4/4', '6/8', '12/8'].map(c => ['frases', c]), ['compassos'], ['interpretacao'], ['revisao'], ['som']];
let ruins = 0, provas = 0;
for (const [nome, ...arg] of lista) {
  const r = spawnSync(process.execPath, [path.join(__dirname, nome + '.test.js'), ...arg], { encoding: 'utf8' });
  provas += (r.stdout.match(/^ok/gm) || []).length;
  if (r.status) ruins++;
  console.log(`\n${r.status ? 'FALHOU' : 'passou'}  ${nome} ${arg.join(' ')}\n${r.stdout.trimEnd()}${r.stderr}`);
}
console.log(`\n${provas} verificações passaram. ${ruins ? ruins + ' arquivo(s) com falha.' : 'Nenhuma falha.'}`);
process.exit(ruins ? 1 : 0);
