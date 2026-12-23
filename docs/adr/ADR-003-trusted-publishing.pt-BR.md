# ADR-003: Publicação automática no npm via Trusted Publishing

[English](ADR-003-trusted-publishing.md) · [Português](ADR-003-trusted-publishing.pt-BR.md)


- Status: Aceita
- Data: 2026-12-23

## Contexto

A publicação era manual (`npm publish` a partir da máquina do mantenedor),
o que depende de um token do npm de longa duração e da memória. Tokens de
publicação de longa duração são um alvo conhecido de ataque à cadeia de suprimentos.

## Decisão

Publicar uma release do GitHub com a tag `vx.y.z` roda
`.github/workflows/publish.yml`: ele confere a tag contra o
`package.json`, roda a suíte de testes e publica no npm usando
Trusted Publishing (OIDC). Nenhum token do npm fica guardado em lugar nenhum;
a proveniência é gerada automaticamente. Uma configuração de trusted publisher
que não publicou em 48 horas expira, então
a configuração e a primeira release acontecem juntas.

## Consequências

As releases são reproduzíveis e atribuíveis a um commit e a uma
execução de workflow. Criar uma release é o único passo manual de publicação.
