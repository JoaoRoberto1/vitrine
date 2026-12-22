# Vitrine

Loja fictícia de moda e acessórios, criada em etapas para o portfólio de Roberto Felix.

## Etapa atual

A primeira etapa apresenta a página inicial: direção visual editorial, coleções, seleção de produtos, navegação por âncoras, busca e prévia de produto para demonstração. A proposta usa fotos grandes, fundo claro e espaço entre os elementos.

Esta versão serve para revisar a identidade visual e a experiência da página inicial. Produtos, preços e imagens são ilustrativos. Não há compra real, pagamento, conta de cliente ou envio de pedidos.

## Executar localmente

É necessário Node.js 24 ou superior. A página usa HTML, CSS e JavaScript, sem dependências externas de execução ou etapa de compilação.

```sh
npm run dev
```

Abra **http://127.0.0.1:3002**. Recarregue a página após editar os arquivos e use `Ctrl+C` no terminal para encerrar a prévia.

O servidor é exclusivo para desenvolvimento local, escuta apenas em `127.0.0.1` e entrega a página, seus estilos, seu JavaScript e arquivos públicos da pasta `assets`. Arquivos internos do repositório não são publicados por ele.

## Estrutura

- `index.html`: página inicial.
- `styles.css`: identidade visual e estilos responsivos.
- `app.js`: interações da demonstração.
- `assets/`: imagens e demais arquivos públicos.
- `scripts/dev.mjs`: servidor de prévia local.

## Imagens e tipografia

As fotografias foram geradas para esta demonstração. Os arquivos, a direção visual e os prompts estão documentados em [campanha Essenciais](docs/campaign-prompt.md) e [fotos dos produtos](docs/product-image-prompts.md).

As fontes DM Sans e Cormorant Garamond são servidas localmente a partir de `assets/fonts/`. Foram obtidas do [repositório oficial Google Fonts](https://github.com/google/fonts), e suas licenças SIL Open Font License estão preservadas junto aos arquivos.

## Verificação da primeira etapa

A página foi conferida no Chromium em larguras de 320 a 1920 pixels, incluindo busca com acentos, estado sem resultados, filtros por categoria, navegação mobile, abertura e fechamento das prévias e retorno do foco pelo teclado. As capturas temporárias ficam em `.preview/`, pasta ignorada pelo Git.

## Próximas etapas

As etapas abaixo estão planejadas e ainda não estão implementadas:

1. Catálogo completo com filtros e páginas individuais dos produtos.
2. Carrinho, checkout de demonstração e confirmação do pedido.
3. Administração de produtos e pedidos.
4. Preparação das capturas finais para o portfólio.

Cada etapa deve ser revisada antes de ampliar o escopo. Commits e pushes são feitos somente quando solicitados.
