# ADR-001: Zero dependências de runtime

[English](ADR-001-zero-dependencies.md) · [Português](ADR-001-zero-dependencies.pt-BR.md)


- Status: Aceita
- Data: 2026-06-25

## Contexto

A biblioteca parseia saída de LLM não confiável dentro de pipelines de produção.
Toda dependência é superfície de cadeia de suprimentos e carga de auditoria para um
componente cujo trabalho inteiro é lidar com texto hostil.

## Decisão

Nenhuma dependência de runtime, nunca. Todas as 12 funções exportadas são puras,
determinísticas e nunca lançam exceção com entrada string; a falha é relatada
por valores de retorno (`null`, arrays vazios, `{ ok: false, error }`).
Validação de schema, adaptadores de provedores e código de rede ficam fora do
núcleo.

## Consequências

A biblioteca inteira é pequena o bastante para auditar linha por linha. Funcionalidades
que precisariam de uma dependência são não-objetivos ou camadas opcionais por cima.
