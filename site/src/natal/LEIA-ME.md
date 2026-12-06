# Tema de Natal

Enfeites de Natal no site (luzes, pinheiros, rena, gorro na logo, guirlanda e
mensagem no rodapé), feitos a partir do design "Natal Morabilidade". Aparecem
na Navbar, no rodapé, na home, em Imóveis e na MoraMétrica.

## Quando aparece

Sozinho, de 1º a 31 de dezembro de 2026 (horário de Brasília). As datas ficam
em `config.ts`. As páginas em cache são refeitas de hora em hora, então o tema
some até 1h depois da virada, sem precisar de deploy.

Para ligar ou desligar fora das datas: na Vercel, crie a variável `TEMA_NATAL`
com `ligado` ou `desligado` e faça um novo deploy. Apague a variável para
voltar a seguir as datas.

Para usar de novo no ano que vem, basta trocar as datas em `config.ts`.

## O que tem aqui

| Arquivo | O que faz |
|---|---|
| `config.ts` | Datas e a variável `TEMA_NATAL` |
| `secoes.tsx` | Enfeites de cada seção; cada um confere a data e some fora dela |
| `pecas.tsx` | Peças usadas pelas seções e pela Navbar |
| `contexto.tsx` | Leva a decisão do servidor até a Navbar |
| `natal.css` | Estilos e animações |
| `gerar-svgs.mjs` | Gera os desenhos em `public/natal/` e as medidas em `enfeites.json` |

Os desenhos são gerados por código, com sementes fixas. Para mudar um,
edite `gerar-svgs.mjs` e rode, na pasta `site/`:

```
node src/natal/gerar-svgs.mjs
```

## Como tirar do código de vez

1. Apague esta pasta (`src/natal/`) e `public/natal/`.
2. Rode `npm run typecheck`. Ele aponta cada linha que ainda usa o tema:
   imports de `@/natal/...` e componentes `Natal...` e `GorroLogo`. Apague essas
   linhas em `app/layout.tsx`, `app/page.tsx`, `app/imoveis/page.tsx`,
   `app/morametrica/page.tsx`, `components/layout/Navbar.tsx`,
   `components/layout/Footer.tsx` e `components/home/ChamadaMoraMetrica.tsx`.
3. Em `app/layout.tsx`, apague também `export const revalidate = 3600` e o
   comentário acima dele, e troque `<ProvedorNatal ...>{children}</ProvedorNatal>`
   por `{children}`.

O resto do que mudou nesses arquivos (`position: relative` em alguns blocos e
`overflow-x: clip` na seção da MoraMétrica da home) não muda nada no visual
sem os enfeites e pode ficar.
