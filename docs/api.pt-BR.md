# Referência da API

[English](api.md) · [Português](api.pt-BR.md)


Todas as 15 funções exportadas são sem dependências e nunca lançam exceção
com entrada string. As 12 funções de string inteira são puras; as 3 de
streaming têm estado por desenho (ADR-004). O pacote traz pontos de entrada CommonJS e ESM com definições
de tipos TypeScript, Node.js >= 18.

```javascript
const {
  extractJson, extractArray, extractAllJson, extractFirstValid,
  extractCodeBlock, extractAllCodeBlocks,
  isJson, safeParse,
  repairJson, recoverTruncatedJson, normalizeJson,
  parseLLMResponse,
  createJsonStreamParser, parseJsonStream, collectJsonStream
} = require('safe-json-extract');
```

## Extração

### `extractJson(text) -> object | null`

Primeiro objeto JSON válido em texto bruto, mesmo cercado por prosa.
Chaves dentro de strings não afetam o aninhamento, e um objeto
candidato inválido não bloqueia um válido posterior.

```javascript
extractJson('Result: {"note":"use {x} here","a":1} done');
// { note: 'use {x} here', a: 1 }
```

### `extractArray(text) -> Array | null`

Primeiro array JSON válido em texto bruto, com o mesmo scanner que
respeita strings e o mesmo salto de candidato inválido do `extractJson`.

### `extractAllJson(text) -> object[]`

Todo objeto JSON válido na entrada, em ordem de aparição.
Objetos aninhados são salvos de pais inválidos.

### `extractFirstValid(text) -> object | null`

Conveniência sobre `extractAllJson`: o primeiro objeto que parseia.

### `extractCodeBlock(text) -> { language, content } | null`

Primeiro bloco de código Markdown cercado. `language` é a etiqueta da cerca
(`''` quando ausente) e `content` vem sem espaços nas pontas.

### `extractAllCodeBlocks(text) -> Array<{ language, content }>`

Todo bloco de código Markdown cercado, em ordem.

## Validação

### `isJson(text) -> boolean`

Validação estrita: verdadeiro somente quando o `JSON.parse` aceita a
string inteira. Sem tentativas de reparo.

### `safeParse(text) -> { ok: true, data } | { ok: false, error }`

`JSON.parse` sem lançar exceção, como resultado estruturado.

## Reparo e normalização

### `repairJson(text) -> string`

Repara erros comuns de JSON de LLM e retorna texto JSON:

- strings com aspas simples viram aspas duplas, sem corromper
  apóstrofos dentro de texto com aspas duplas;
- chaves sem aspas (incluindo as com hífen) ganham aspas;
- comentários `//` e `/* */` fora de strings são removidos;
- vírgulas sobrando e cercas Markdown são removidas;
- literais no estilo Python (`True`, `False`, `None`) são convertidos;
- caracteres de controle brutos dentro de strings são escapados;
- depois rodam a recuperação de truncamento e a reconstrução parcial, então uma
  estrutura cortada ou parcialmente quebrada ainda rende JSON com seus
  campos e elementos completos.

Quando a entrada mistura prosa com uma estrutura, a estrutura
reparada é retornada. Entrada sem estrutura aproveitável é
retornada depois do reparo por tokens e do corte de espaços nas pontas. Entrada que não é string
retorna `''`.

### `recoverTruncatedJson(text) -> string`

Recuperação de truncamento v2. Fecha um valor string cortado, depois arrays
e objetos em ordem de pilha, e descarta um campo ou elemento final incompleto
em vez de emitir JSON inválido. Fechamentos desencontrados
são corrigidos (`{"a":[1,2}` vira `{"a":[1,2]}`) e chaves dentro de
strings não contam. Entrada que não é string é retornada sem alteração.

```javascript
recoverTruncatedJson('{"name":"Elie');   // '{"name":"Elie"}'
recoverTruncatedJson('{"a":1,"b": tru'); // '{"a":1}'
```

### `normalizeJson(value) -> value`

Retorna uma cópia com todas as chaves de objeto em minúsculas, recursivamente,
incluindo objetos dentro de arrays. Quando duas chaves colidem depois de
passar para minúsculas, a primeira fica com o nome normalizado e as posteriores
são preservadas com um sufixo numérico (`name_2`, `name_3`, ...), então
nenhum dado se perde silenciosamente. Valores que não são objetos simples (Date, instâncias de
classe, primitivos) são retornados sem alteração, referências
circulares são preservadas como ciclos, e uma chave `__proto__` não pode
poluir o protótipo do resultado.

## Alto nível

### `parseLLMResponse(text) -> result`

O ponto de entrada recomendado. A estrutura que abrir primeiro
(objeto ou array) é extraída diretamente quando válida; caso contrário, o
pipeline de reparo roda. Retorna:

```javascript
{
  ok: boolean,        // usable data was produced
  repaired: boolean,  // repair was needed
  sourceType: 'json' | 'repaired-json' | 'unknown',
  data: *,            // present when ok is true
  error: string       // present when ok is false
}
```

## Streaming (v2.0.0)

Parseie a resposta enquanto ela ainda está sendo gerada. Os chunks
podem cortar o texto em qualquer lugar — dentro de uma string, de um
número, de um literal ou de uma estrutura aninhada. Os resultados
parciais são **estáveis**: um campo ou elemento só é reportado quando
seu valor está completo, então um parcial nunca precisa ser retirado
quando mais chunks chegam.

### `createJsonStreamParser(options?) -> parser`

Parser incremental. `parser.push(chunk)` aceita chunk string,
`Uint8Array` ou `ArrayBuffer` e retorna um array de eventos;
`parser.end()` descarrega e retorna os eventos finais;
`parser.buffered()` retorna o texto ainda não consumido.

### `parseJsonStream(source, options?) -> AsyncGenerator<event>`

Emite eventos de um `ReadableStream`, de um iterável assíncrono, de
um iterável síncrono de chunks, de uma string única ou de bytes.
Sair do laço cancela o leitor do `ReadableStream`.

```javascript
for await (const event of parseJsonStream(response.body)) {
  if (event.type === 'partial') render(event.data);   // estável até aqui
  if (event.type === 'complete') runTool(event.data); // final
}
```

### `collectJsonStream(source, options?) -> Promise<result>`

Consome o stream inteiro e resolve com o último resultado completo:
`{ ok, repaired, sourceType, data, partials, completes }`.
`options.onEvent` recebe cada evento conforme acontece.

### Eventos e opções

```javascript
{
  type: 'partial' | 'complete' | 'error',
  ok: boolean,
  complete: boolean,   // verdadeiro só em 'complete'
  data: *,             // presente em partial/complete
  text: string,        // texto da estrutura por trás do evento
  repaired: boolean,
  sourceType: 'json' | 'repaired-json' | 'unknown',
  error: string        // presente só em 'error'
}
```

Opções: `emitPartial` (padrão `true`) e `maxBufferSize` (padrão
`Infinity`) limitando o texto em buffer de uma estrutura. Várias
estruturas num stream emitem `complete` cada uma; um stream truncado
é recuperado no `end()` e marcado `repaired: true`. Chunks de bytes
cortados dentro de um caractere UTF-8 são remontados. Chunks e fontes
inválidos produzem eventos `error` em vez de lançar exceção.
