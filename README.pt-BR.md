# safe-json-extract

![safe-json-extract — extrai e repara JSON de saídas de LLM / extracts and repairs JSON from LLM outputs](docs/assets/safe-json-extract-banner.jpg)


[English](README.md) · [Português](README.pt-BR.md)


[![CI](https://github.com/eliezer-tavares/safe-json-extract/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/eliezer-tavares/safe-json-extract/actions/workflows/ci.yml)
[![versão no npm](https://img.shields.io/npm/v/safe-json-extract.svg)](https://www.npmjs.com/package/safe-json-extract)
[![Licença: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node](https://img.shields.io/node/v/safe-json-extract.svg)](https://www.npmjs.com/package/safe-json-extract)

Uma biblioteca JavaScript de nível de produção, sem dependências, para extrair, reparar e parsear JSON de saídas geradas por LLM com segurança.

**v2.0.0 · 15 funções · Node.js >= 18 · CommonJS e ESM · tipos TypeScript incluídos · streaming**

---

## Sumário

- [Por que esta biblioteca existe](#por-que-esta-biblioteca-existe)
- [Princípios fundamentais](#princípios-fundamentais)
- [Instalação](#instalação)
- [Início rápido](#início-rápido)
- [API](#api)
- [Modelo de tratamento de erros](#modelo-de-tratamento-de-erros)
- [O que torna esta biblioteca diferente](#o-que-torna-esta-biblioteca-diferente)
- [Casos de uso](#casos-de-uso)
- [Filosofia de design](#filosofia-de-design)
- [Compatibilidade](#compatibilidade)
- [Desempenho](#desempenho)
- [Documentação](#documentação)
- [Projeto](#projeto)
- [Roadmap](#roadmap)
- [Nota final](#nota-final)

---

## Por que esta biblioteca existe

LLMs modernos frequentemente produzem dados estruturados que não são parseáveis com segurança.

Ao trabalhar com LLMs em produção, as respostas em JSON frequentemente vêm:

- misturadas com linguagem natural
- envolvidas em markdown
- truncadas no meio da resposta
- usando sintaxe inválida (aspas simples, vírgulas sobrando)
- parcialmente estruturadas, mas não seguras para a máquina

Isso cria um problema recorrente:

> A saída parece JSON, mas não pode ser parseada com segurança.

O safe-json-extract resolve isso fornecendo uma camada determinística de extração e reparo.

Ele foi projetado para lidar com saídas de:

- OpenAI
- Anthropic Claude
- Google Gemini
- xAI Grok
- Alibaba Qwen
- DeepSeek
- Ollama

---

## Princípios fundamentais

- Zero dependências
- Saída determinística
- Funções puras
- Sem efeitos colaterais
- Sem telemetria ou coleta de dados

---

## Instalação

```bash
npm install safe-json-extract
```

---

## Início rápido

```javascript
const { parseLLMResponse } = require('safe-json-extract');

const input = `
Here is the response:

{"name":"Eliezer", "age":42}
`;

const result = parseLLMResponse(input);

console.log(result);
```

Saída:

```javascript
{
  ok: true,
  repaired: false,
  sourceType: 'json',
  data: { name: 'Eliezer', age: 42 }
}
```

---

## API

Todas as 15 funções exportadas são sem dependências e nunca lançam exceção. As 12 funções de string inteira são puras; as 3 de streaming têm estado por desenho.

### Extração

| Função | Descrição |
| --- | --- |
| `extractJson(text)` | Retorna a primeira estrutura JSON encontrada em texto bruto, mesmo quando cercada por prosa. |
| `extractArray(text)` | Retorna o primeiro array JSON encontrado na entrada. |
| `extractAllJson(text)` | Retorna toda estrutura JSON presente na entrada, em ordem de aparição. |
| `extractFirstValid(text)` | Conveniência sobre `extractAllJson`: retorna a primeira estrutura que parseia, ou `null`. |
| `extractCodeBlock(text)` | Extrai JSON do primeiro bloco de código markdown cercado (` ```json `). |
| `extractAllCodeBlocks(text)` | Retorna o conteúdo de todos os blocos de código markdown cercados na entrada. |

### Validação

| Função | Descrição |
| --- | --- |
| `isJson(text)` | Retorna `true`/`false` — validação estrita de uma string JSON, sem tentativas de reparo. |
| `safeParse(text)` | `JSON.parse` sem lançar exceção. Retorna um resultado estruturado (veja [Modelo de tratamento de erros](#modelo-de-tratamento-de-erros)). |

### Reparo e normalização

| Função | Descrição |
| --- | --- |
| `repairJson(text)` | Reparo por tokens: strings com aspas simples (apóstrofos no texto sobrevivem), chaves sem aspas, comentários, vírgulas sobrando, cercas markdown, literais no estilo Python, depois recuperação de truncamento e reconstrução parcial. |
| `recoverTruncatedJson(text)` | Balanceia chaves não fechadas acrescentando os caracteres `}` que faltam — para saídas cortadas no meio do objeto. |
| `normalizeJson(obj)` | Cópia recursiva com todas as chaves em minúsculas; chaves que colidem são preservadas com um sufixo numérico em vez de sobrescrever. |

### Alto nível

| Função | Descrição |
| --- | --- |
| `parseLLMResponse(text)` | O ponto de entrada recomendado. Executa o pipeline completo: extração direta primeiro, fluxo de reparo como alternativa. Retorna `{ ok, repaired, sourceType, data }`. |

### Streaming (v2.0.0)

Parseie a resposta enquanto ela ainda está sendo gerada. Os chunks podem cortar em qualquer lugar; os resultados parciais são estáveis — um campo só é reportado quando seu valor está completo, então parciais nunca precisam ser retirados.

| Função | Descrição |
| --- | --- |
| `createJsonStreamParser(options?)` | Parser incremental: `push(chunk)` / `end()` retornam eventos `partial` / `complete` / `error`. |
| `parseJsonStream(source, options?)` | Gerador assíncrono sobre `ReadableStream`, iterável assíncrono/síncrono, string ou bytes. |
| `collectJsonStream(source, options?)` | Consome o stream, resolve com o último resultado completo e a contagem de eventos. |

```javascript
for await (const event of parseJsonStream(response.body)) {
  if (event.type === 'partial') render(event.data);
  if (event.type === 'complete') runTool(event.data);
}
```

---

## Modelo de tratamento de erros

Em vez de lançar erros, a biblioteca sempre retorna resultados estruturados:

```javascript
{
  ok: true | false,        // whether usable data was produced
  repaired: true | false,  // whether repair was needed
  sourceType: 'json' | 'unknown',  // where the data came from (parseLLMResponse)
  data: object | null,     // the parsed payload
  error?: string           // present only when ok is false
}
```

Isso garante um fluxo de controle previsível — sem ginástica de `try/catch` em volta da saída do LLM.

---

## O que torna esta biblioteca diferente

A maioria dos parsers de JSON pressupõe entrada válida.

Esta biblioteca pressupõe o contrário:

> A saída de IA no mundo real é bagunçada, inconsistente e parcialmente inválida.

Em vez de falhar, ela:

- extrai estruturas válidas
- repara problemas comuns de formatação
- retorna resultados estruturados com segurança
- evita lançar exceções em tempo de execução

---

## Casos de uso

- Desenvolvimento de agentes de IA
- Integrações com APIs de LLM
- Pipelines de dados de backend
- Sistemas de parsing de logs
- Extração de respostas estruturadas
- Sistemas de automação usando modelos no estilo GPT

---

## Filosofia de design

Esta biblioteca não é um substituto do `JSON.parse`.

Ela é uma **camada de confiabilidade entre as saídas do LLM e a lógica da sua aplicação**.

Seu objetivo é tornar saídas imprevisíveis utilizáveis em sistemas de produção.

---

## Compatibilidade

- Node.js >= 18 (LTS), provado pelo CI em Node 18, 20 e 22
- Pontos de entrada CommonJS e ESM, definições TypeScript incluídas
- API de streaming construída só sobre iteradores assíncronos, leitores de `ReadableStream` e `TextDecoder`, então o mesmo código roda em navegadores, Bun e Deno; Node.js provado pelo CI, os demais por construção

---

## Desempenho

- Sem dependências — a biblioteca inteira tem ~600 linhas de JavaScript auditável
- Execução leve
- Projetada para parsing de alta frequência
- Segura para pipelines de backend e ambientes serverless/edge

---

## Documentação

| Documento | Descrição |
| --- | --- |
| [Roadmap](docs/roadmap.pt-BR.md) | Única fonte da verdade para as versões atuais e futuras |
| [Referência da API](docs/api.pt-BR.md) | Referência completa das 15 funções exportadas |
| [Arquitetura](docs/architecture.md) | Especificação da arquitetura e visão de design |
| [Changelog](CHANGELOG.md) | Mudanças notáveis por release |
| [Decisões de arquitetura](docs/adr/README.pt-BR.md) | ADRs: por que a arquitetura é do jeito que é |
| [Contribuindo](CONTRIBUTING.md) | Como contribuir |
| [Segurança](SECURITY.md) | Política de segurança |

---

## Projeto

**Autor** — Eliezer Tavares de Oliveira
Estudante de Engenharia de Computação — UNIVESP

- GitHub: https://github.com/eliezer-tavares
- E-mail: contact@eliezertavaresdeoliveira.com

**Licença** — MIT. Este projeto é livre para usar, modificar e distribuir.

**Contribuindo** — contribuições são bem-vindas. Você pode ajudar:

- relatando casos extremos de saídas de LLM
- melhorando a robustez do parsing
- sugerindo novos utilitários de extração
- otimizando o desempenho

Veja [CONTRIBUTING.md](CONTRIBUTING.md) para as diretrizes.

---

## Roadmap

| Versão | Status | Tema |
| --- | --- | --- |
| 1.1.0 | ✅ Lançada | Suporte a markdown, extração de múltiplos JSON, recuperação de truncamento, normalização |
| 1.2.0 | Lançada | Recuperação avançada de JSON: scanner que respeita strings, reparo por tokens, truncamento v2, reconstrução parcial, corpus de casos extremos |
| 1.3.0 | Lançada | Definições TypeScript, ponto de entrada ESM, publicação automática no npm |
| 2.0.0 | Próxima | Suporte a streaming: resultados parciais estáveis e processamento de agentes em tempo real |
| 3.0.0 | 💭 Explorando | Sistema de plugins de provedores e adaptadores estruturados (OpenAI, Grok, Qwen, Claude) |

➡️ **Roadmap completo com detalhes:** [docs/roadmap.pt-BR.md](docs/roadmap.pt-BR.md)

---

## Nota final

Se você já recebeu uma resposta de LLM que é "quase JSON, mas não exatamente válida", esta biblioteca foi feita para esse problema exato.

## Patrocínio

Se este projeto ajuda você, considere apoiar o desenvolvimento:

- GitHub Sponsors: https://github.com/sponsors/eliezer-tavares
- Pix: pix@eliezertavaresdeoliveira.com


## Sponsorship

If this project helps you, consider supporting its development:

- GitHub Sponsors: https://github.com/sponsors/eliezer-tavares
- Pix: pix@eliezertavaresdeoliveira.com
