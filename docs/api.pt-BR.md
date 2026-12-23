# Referência da API

[English](api.md) · [Português](api.pt-BR.md)


Todas as 12 funções exportadas são puras, sem dependências e nunca lançam exceção
com entrada string. O pacote traz pontos de entrada CommonJS e ESM com definições
de tipos TypeScript, Node.js >= 18.

```javascript
const {
  extractJson, extractArray, extractAllJson, extractFirstValid,
  extractCodeBlock, extractAllCodeBlocks,
  isJson, safeParse,
  repairJson, recoverTruncatedJson, normalizeJson,
  parseLLMResponse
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
