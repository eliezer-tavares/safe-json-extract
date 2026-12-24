# Roadmap

[English](roadmap.md) · [Português](roadmap.pt-BR.md)


> **Esta é a única fonte da verdade para as versões do projeto.**
> O README mostra apenas uma tabela resumida e aponta para cá. Quando os planos mudarem,
> atualize este arquivo primeiro — nunca bifurque o roadmap em outros documentos.

Legenda de status:

| Ícone | Significado |
| --- | --- |
| ✅ | Lançada e publicada no npm |
| 🔜 | Próxima release — ativamente planejada |
| 🔭 | Planejada — fase de design |
| 💭 | Explorando — pode mudar ou ser reescopada |

---

## v1.0.0 — Funcionalidade central ✅

**Lançada:** 2026-06-25 · publicada no npm como `safe-json-extract@1.0.0`

O núcleo determinístico: parsing seguro de saída de LLM sem exceções.

- [x] `extractJson` — primeira estrutura JSON em texto bruto
- [x] `extractArray` — primeiro array JSON
- [x] `safeParse` — `JSON.parse` sem lançar exceção
- [x] `repairJson` — aspas, vírgulas sobrando, cercas
- [x] `isJson` — validação estrita

## v1.1.0 — Suporte a markdown ✅

**Lançada:** 2026-06-25 · publicada no npm como `safe-json-extract@1.1.0`

Resiliência aos formatos que os LLMs realmente produzem.

- [x] `extractCodeBlock` — blocos markdown cercados
- [x] `extractAllCodeBlocks` — todos os blocos cercados
- [x] `extractAllJson` / `extractFirstValid` — múltiplas estruturas JSON em uma entrada
- [x] `recoverTruncatedJson` — chaves de fechamento que faltam
- [x] `normalizeJson` — chaves de objeto consistentes em caixa
- [x] `parseLLMResponse` — pipeline de alto nível (extrair primeiro, reparar como alternativa)
- [x] Cobertura de testes expandida para saídas de LLM em casos extremos

As notas de planejamento desta release estão preservadas em
[`docs/releases/v1.1-plan.md`](releases/v1.1-plan.md).

## v1.2.0 — Recuperação avançada de JSON ✅

**Lançada:** 2026-12-23 · publicada no npm como `safe-json-extract@1.2.0`

**Tema:** ir de "repara sintaxe" para "reconstrói estrutura".
Release incremental — constrói sobre o pipeline existente, sem mudanças que quebram compatibilidade.

- [x] Recuperação aninhada — reparar objetos quebrados aninhados dentro de arrays e vice-versa
- [x] Recuperação de objeto malformado — chaves sem aspas, strings com aspas simples e aspas
      escapadas, comentários injetados pelo modelo
- [x] Reconstrução parcial — salvar campos completos de um objeto de resto não parseável
      em vez de falhar o resultado inteiro
- [x] Recuperação de truncamento v2 — lidar com strings e arrays cortados (a versão atual
      só balanceia chaves de objeto)
- [x] Corpus público de casos extremos — uma suíte de fixtures compartilhada de saídas de LLM
      realmente quebradas, usada como teste de aceitação de toda release daqui em diante
- [x] Referência da API das 12 funções (JSDoc + docs geradas)

## v1.3.0 — TypeScript e ESM ✅

**Lançada:** 2026-12-23 · publicada no npm como `safe-json-extract@1.3.0`

Release de adoção — sem mudanças no núcleo, sem mudanças que quebram compatibilidade.

- [x] Definições de tipos TypeScript para as 12 funções
- [x] Ponto de entrada ES module com exports nomeados, CommonJS mantido
- [x] Publicação automática no npm a partir de releases do GitHub via Trusted Publishing

## v2.0.0 — Suporte a streaming 🔜

**Tema:** parsear a resposta enquanto ela ainda está sendo gerada.
Isso muda o pipeline central (máquina de estados incremental em vez de parsing
da string inteira), e é por isso que é uma versão maior.

- [x] Extração em streaming — consumir um `ReadableStream`/iterador assíncrono de chunks
- [x] Parsing de chunks — emitir resultados parciais estáveis conforme o stream chega
- [x] Processamento de agentes em tempo real — pensado para tool-calls que não podem esperar
      a resposta completa
- [x] Paridade navegador + Bun + Deno para a API de streaming — construída só sobre
      iteradores assíncronos, leitores de `ReadableStream` e `TextDecoder`;
      Node.js >= 18 provado pelo CI, demais runtimes por construção

## v3.0.0 — Ecossistema de provedores 💭

**Tema:** pontos de extensão em vez de suposições embutidas no código.
O escopo e a forma ainda estão sendo explorados; nada aqui é final.

- [ ] Sistema de plugins para provedores de LLM
- [ ] Adaptadores estruturados para OpenAI, Grok, Qwen, Claude
- [ ] Integração opcional com schema (ex.: validar/moldar resultados contra um schema
      fornecido pelo usuário) — mantida fora do núcleo para preservar zero dependências

---

## Não-objetivos

Para manter a biblioteca pequena, determinística e sem dependências, ela **não** vai:

- Validar contra schemas (use `zod`/`ajv` sobre o resultado parseado)
- Chamar nenhuma API de LLM nem adicionar código de rede
- Substituir o `JSON.parse` para entrada confiável
- Adicionar telemetria, arquivos de configuração ou opções de runtime que mudem o formato da saída

## Processo de release

1. O trabalho entra contra `[Unreleased]` no [`CHANGELOG.md`](../CHANGELOG.md)
2. No dia da release: suba a versão no `package.json`, renomeie `[Unreleased]` → `[x.y.z] - data`,
   atualize os ícones de status deste arquivo, faça o merge e depois publique uma release do GitHub
   com a tag `vx.y.z`. O workflow `publish.yml` confere a tag contra o
   `package.json`, roda os testes e publica no npm via Trusted
   Publishing (OIDC, proveniência, nenhum token guardado)
3. Todo PR de funcionalidade deve referenciar o item do roadmap que ele implementa
