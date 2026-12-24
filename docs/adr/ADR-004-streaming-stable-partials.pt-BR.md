# ADR-004: API de streaming com resultados parciais estáveis

[English](ADR-004-streaming-stable-partials.md) · [Português](ADR-004-streaming-stable-partials.pt-BR.md)


- Status: Aceita
- Data: 2026-12-24

## Contexto

O roadmap define a v2.0.0 como suporte a streaming: parsear a
resposta enquanto ela ainda está sendo gerada, para tool-calls que
não podem esperar a resposta completa. Os chunks de uma API de LLM
podem cortar o texto em qualquer lugar, inclusive dentro de uma
string, de um número ou de um literal.

A abordagem ingênua — reparar e parsear o que já chegou — produz
parciais instáveis: `{"age":4` reportaria idade 4 e depois retiraria
isso quando o próximo chunk fizesse 42. Um consumidor agindo sobre
um parcial (renderizar, pré-buscar, preparar uma tool-call) não
consegue desfazer a ação.

## Decisão

Acrescentar três funções em `src/stream.js`, sem tocar nas 12
funções de string inteira:

- `createJsonStreamParser(options?)` — parser incremental com
  `push(chunk)` / `end()` retornando arrays de eventos;
- `parseJsonStream(source, options?)` — gerador assíncrono sobre
  `ReadableStream`, iterável assíncrono, iterável síncrono, string
  ou bytes;
- `collectJsonStream(source, options?)` — consome o stream e
  resolve com o último resultado completo.

Os resultados parciais são estáveis por construção. O scanner
acompanha a última fronteira onde o valor de um campo ou elemento
está comprovadamente completo: uma string de valor fechada, uma
estrutura aninhada fechada, uma vírgula depois de um valor, ou
espaço depois de um número/literal completo. Só o prefixo até essa
fronteira é fechado e parseado, pelo mesmo pipeline
`parseLLMResponse` da entrada de string inteira, então o
comportamento de reparo é idêntico. Um valor ainda sendo digitado
nunca é reportado.

Os eventos são `{ type: 'partial' | 'complete' | 'error', ok,
complete, data?, text, repaired, sourceType, error? }`. Várias
estruturas num stream emitem `complete` cada uma; um stream
truncado é recuperado no `end()` e marcado como reparado. Chunks e
fontes inválidos emitem eventos `error` em vez de lançar exceção,
mantendo a regra de nunca lançar. Chunks de bytes são decodificados
com `TextDecoder` em modo streaming, então um caractere multibyte
cortado entre chunks sobrevive.

Só recursos da linguagem são usados — iteradores assíncronos,
leitores de `ReadableStream`, `TextDecoder` — então o mesmo código
roda em Node.js >= 18, navegadores, Bun e Deno com zero dependências
(ADR-001). O Node.js é provado pelo CI; os demais runtimes decorrem
da construção e não são afirmados como provados pelo CI.

## Consequências

A biblioteca ganha estado: uma instância do parser de streaming
segura um buffer. Isso fica confinado ao módulo novo; a API original
segue pura. O crescimento do buffer é limitado por estrutura pela
opção `maxBufferSize`, quando ativada. A latência do parcial fica um
delimitador atrás do stream — um campo é reportado quando a vírgula
ou o fechamento depois dele chega —, que é o preço de nunca retirar
um parcial.
