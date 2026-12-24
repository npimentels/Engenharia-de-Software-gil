# Motor de Frases Musicais: análise e plano técnico

Base: `piano-worship.html` na versão `32f4fa1`. As linhas citadas são dessa versão. Este documento foi escrito antes de qualquer mudança no código do site.

## 1. Como os preenchimentos funcionam hoje

**Cálculo.** `encheDe(parte, acorde, volta)` (1536) descobre o tipo (escolhido no acorde ou por `tiposAutomaticos`, 1512) e o próximo acorde (`proximoDe`, 1528). Depois chama `preencher` (1504), que consulta `FAZER[tipo]` (1417). Cada gerador devolve até quatro ideias em ordem de custo, e o campo `varia` do acorde escolhe uma delas.

Uma ideia é um objeto simples:

| Campo | Conteúdo |
|---|---|
| `inicio` | subdivisão em que o preenchimento começa |
| `notas` | lista de `{midi, nome, mao, tique, dur}` |
| `corta` | quem dá lugar a ele: `topo`, `esq`, `tudo` ou `nada` |
| `porque` | texto do Professor |

**Reprodução.** `pulsar` (1963) anexa a ideia ao acorde no primeiro passo. `batida` (1981) toca as notas cujo `tique` é igual ao passo atual e silencia a voz que foi cortada.

**Limites encontrados no código**

- Todas as notas duram o mesmo (`dur: 2`, meio tempo). Não existem pausas nem figuras diferentes.
- `caminhosAte` (1404) lista todas as sequências. Com 4 notas são poucas centenas; com 12 seriam milhões.
- A condição `n.tique === passo` só aceita posições inteiras, então não cabe tercina em tempo binário.
- `variados` (1400) só garante que duas ideias não sejam idênticas. Elas podem diferir em uma única nota.
- Uma frase que sobe não tem onde pousar: o próximo acorde só toca as notas dele, na região média.

## 2. Condução de vozes e programação dinâmica

`calcular` (1313) lista de 3 a 8 posições da mão direita por acorde e mede a distância entre posições com `ligar` (1287), que casa cada nota com a mais próxima e trata a nota extra como “entra” ou “sai”. Para cada posição inicial, guarda só o caminho mais barato até cada posição seguinte e fecha o ciclo voltando ao começo. O trabalho cresce em proporção ao número de acordes.

**Consequência para as frases:** `caminhoDe(i)[k].dir` já dá a inversão real de cada acorde. O motor novo parte da mão onde ela está e pousa em uma nota que o próximo acorde toca de fato. A condução de vozes não precisa mudar.

## 3. Tempo, subdivisão e sincronização

- `PASSOS = 4` (1917): cada tempo tem 4 subdivisões. É uma constante, usada em 6 funções.
- `pulsar` roda a cada 25 ms e agenda 120 ms à frente no relógio do áudio. A tela é marcada para o mesmo instante por `naTela` (1959).
- `cada` e `vezes` são gravados **em tempos**, nunca em subdivisões. Isso permite mudar a subdivisão sem converter músicas salvas.
- Não existe noção de compasso: nenhum tempo é mais forte que outro. O baixo se repete “a cada 2 tempos”, o que fica errado em 3/4.
- No Tone.js 14.8.49, o Sampler lê `release` no instante em que cada nota é criada. Dá para ter staccato mudando esse valor nota a nota, sem trocar o motor de som.

**Medidas na versão atual:** repintar o teclado leva 1,4 ms; calcular um preenchimento, até 0,2 ms; redesenhar a aba, 3,4 ms. A folga de 120 ms do agendador comporta frases mais caras, desde que o resultado seja guardado.

## 4. Arquitetura proposta

```
calcular ──► encheDe ──► preencher ──► FAZER (4 atuais, sem alteração de resultado)
(posições)   (guarda)                  FRASES (8 novos)
                                          ritmo × contorno → custoFrase → 4 ideias diferentes
                │
                ▼
            roteiro(acorde) ──► interpretar ──► batida ──► Som.nota
            lista de eventos    força, duração,  só agenda   motor atual
            do acorde           pedal            o que vence
                ▲
             medida(): compasso, subdivisão, acentos
```

**Motor de Frases.** Uma frase é a combinação de três partes independentes:

1. **Ritmo:** células por tempo (curta-curta-longa, pausa e entrada, tercina). Por serem montadas tempo a tempo, respeitam o compasso, inclusive os dois pulsos do 6/8.
2. **Contorno:** cada tipo gera desenhos melódicos a partir de notas do acorde, da escala, das extensões ou do próximo acorde.
3. **Chegada:** uma nota do próximo acorde. Se a frase termina no agudo, essa nota é tocada como *pouso* na entrada do próximo acorde.

`custoFrase` dá a nota de cada candidata (tempo forte, saltos, repetição mecânica, resolução, densidade, região). A escolha das quatro ideias penaliza a semelhança de desenho, ritmo e região.

**Roteiro.** `batida` hoje decide na hora o que tocar. Passa a existir uma função pura que devolve a lista completa de eventos do acorde, e `batida` só agenda os que vencem. Sem isso não há como fazer pedal ou legato, que dependem de saber quando a mesma tecla será tocada de novo.

**Medida.** `PASSOS` vira `medida().B`, com 4 subdivisões por tempo na divisão binária e 6 na ternária. Nas duas, a metade ou o terço do tempo vale sempre 2 subdivisões. Em 6/8 e 12/8, um “tempo” é o pulso inteiro.

### O que muda e o que se reaproveita

| Peça | Situação |
|---|---|
| `Som`, `pulsar`, `naTela`, `achar`, `iniciar`, `parar` | Mantidos. `Som.nota` ganha um parâmetro opcional para staccato |
| `calcular`, `ligar`, `distancia`, `proximoDe`, `caminhoDe` | Reutilizados sem mudança |
| `escalaDe`, `notasEntre`, `soletrar`, `maoDireita`, `cifraDe` | Reutilizados pelo motor novo |
| `FAZER` (4 geradores) | Mantidos. Só as constantes de tempo passam a vir de `medida()` |
| `preencher`, `encheDe`, `tiposAutomaticos` | Estendidos |
| `batida` | Dividida em `roteiro` (o que toca) e `batida` (quando toca) |
| `explicarEnche`, `desenharEditor`, `escolhas`, `professor` | Estendidos, com os mesmos componentes visuais |
| `FRASES`, `ritmosDe`, `custoFrase`, `escolherDiferentes`, `roteiro`, `interpretar`, `medida`, `COMPASSOS`, `ESTILOS`, `DINAMICAS` | Criados |

### Dados novos, todos opcionais

| Onde | Campo | Ausente significa |
|---|---|---|
| música | `compasso`, `sub` | Livre: sem compasso e sem acentos, como hoje |
| parte | `estilo`, `dinamica`, `articulacao`, `pedal`, `maos` | Interpretação de hoje |
| acorde | novos valores em `enche`, e `anda` | Preenchimento de hoje |

## 5. Compatibilidade

- **Regra:** uma música salva antes desta evolução precisa tocar exatamente as mesmas notas, nos mesmos instantes, com a mesma força e duração.
- **Prova:** 14 músicas no formato antigo foram tocadas pela versão `32f4fa1`, e os 1.593 eventos ficaram gravados em `testes/legado.json`. A nova versão é comparada com esse arquivo.
- Os quatro geradores atuais não mudam de resultado, porque `varia` aponta para a posição na lista de ideias.
- Valor desconhecido em campo novo é descartado sozinho; a música não é perdida.
- Uma versão antiga do arquivo também precisa abrir as músicas novas. Por isso `dinamica` é um campo à parte e `forca` continua com os três valores conhecidos.

## 6. Etapas e critério de aceite

| Etapa | Entrega | Aceite |
|---|---|---|
| 1 | `roteiro` e os 8 tipos de frase | Legado idêntico; frases dentro do tempo, com resolução e ideias distintas |
| 2 | Compassos e subdivisões | Eventos conferidos nos 5 compassos; legado idêntico |
| 3 | Dinâmica, articulação, pedal e estilos | Nenhuma tecla sobreposta a si mesma; pedal solto na troca; legado idêntico |
| 4 | Revisão, testes no repositório e documentação | Tudo o que for dado como aprovado tem um teste executado |

## 7. Riscos

- **Notas demais.** O padrão continua sem preenchimento novo em músicas antigas, e toda frase deixa ao menos um tempo livre no acorde.
- **Andamento rápido.** Figuras com menos de 110 ms por nota são descartadas.
- **Gosto musical.** Os testes provam regras, não beleza. A melodia cantada continua desconhecida pelo site.
