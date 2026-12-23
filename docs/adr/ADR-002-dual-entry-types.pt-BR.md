# ADR-002: Pontos de entrada duplos CommonJS e ESM com definições TypeScript

[English](ADR-002-dual-entry-types.md) · [Português](ADR-002-dual-entry-types.pt-BR.md)


- Status: Aceita
- Data: 2026-12-23

## Contexto

Até a 1.2.0 o pacote era só CommonJS, sem definições
TypeScript. A maioria dos consumidores que constroem agentes de LLM trabalha em TypeScript
e ESM; um pacote sem tipos é descartado na primeira olhada,
independentemente da qualidade.

## Decisão

Manter a implementação CommonJS em `src/index.js`. Adicionar
`src/index.mjs`, um invólucro fino que reexporta as mesmas funções com
exports nomeados, e definições `index.d.ts` escritas à mão com
genéricos para resultados de extração e parsing. O mapa `exports`
declara `types`, `import` e `require`. Nenhuma etapa de build e nenhuma
dependência é introduzida; as definições são mantidas à mão ao lado
da referência da API.

## Consequências

Tanto `require('safe-json-extract')` quanto
`import { extractJson } from 'safe-json-extract'` funcionam, com tipos.
As definições devem ser atualizadas na mesma mudança que qualquer mudança de API.
