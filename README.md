# Vitrine

Loja fictícia de moda e acessórios, criada em etapas para o portfólio de Roberto Felix.

## Etapa atual

A segunda etapa adiciona o catálogo e páginas individuais à home editorial. A coleção tem seis produtos fictícios: camisa, bolsa, calça, vestido, argolas e sandálias.

O catálogo oferece busca, categorias, faixa de preço e ordenação. Os filtros ficam na URL, permitindo recarregar, compartilhar ou voltar do produto mantendo a seleção. Cada produto tem composição, cuidados, seleção de cor e tamanho, disponibilidade ilustrativa, ampliação da foto e peças relacionadas. Camisa e bolsa possuem duas cores fotografadas; roupas e calçados têm guia de medidas.

Esta versão serve para revisar a navegação e a escolha das peças. Produtos, preços, imagens, medidas e disponibilidade são ilustrativos. Não há compra real, pagamento, conta de cliente ou envio de pedidos.

## Executar localmente

É necessário Node.js 24 ou superior. A página usa HTML, CSS e JavaScript, sem dependências externas de execução ou etapa de compilação.

```sh
npm run dev
```

Abra **http://127.0.0.1:3002**. Recarregue a página após editar os arquivos e use `Ctrl+C` no terminal para encerrar a prévia.

O servidor é exclusivo para desenvolvimento local, escuta apenas em `127.0.0.1` e entrega a página, seus estilos, seu JavaScript e arquivos públicos da pasta `assets`. Arquivos internos do repositório não são publicados por ele.

## Estrutura

- `index.html`: página inicial.
- `catalogo.html` e `catalog.js`: catálogo e filtros na URL.
- `produto.html` e `product.js`: detalhes e escolhas de cada peça.
- `products.js`: dados compartilhados da coleção, variantes e busca.
- `storefront.js`: cartões de produto usados nas três páginas.
- `styles.css`, `catalog.css` e `product.css`: estilos compartilhados e específicos.
- `app.js`: menu, busca global e seleção da home.
- `assets/`: imagens e demais arquivos públicos.
- `scripts/dev.mjs`: servidor de prévia local.

## Imagens e tipografia

As fotografias foram geradas para esta demonstração com a ferramenta nativa de geração de imagens. Os arquivos, a direção visual e os prompts estão documentados em [campanha Essenciais](docs/campaign-prompt.md), [primeiros produtos](docs/product-image-prompts.md), [roupas e variação oliva](docs/catalog-apparel-prompts.md) e [acessórios e variação preta](docs/catalog-accessories-prompts.md).

As fontes DM Sans e Cormorant Garamond são servidas localmente a partir de `assets/fonts/`. Foram obtidas do [repositório oficial Google Fonts](https://github.com/google/fonts), e suas licenças SIL Open Font License estão preservadas junto aos arquivos.

## Verificação

A interface foi conferida no Chromium em larguras de 320 a 1920 pixels. Foram verificados filtros combinados, busca por nome/cor/material com acentos, ordenação, preços inválidos, busca sem resultados, limpeza dos filtros, restauração pela URL e histórico, navegação entre as páginas e menu mobile.

Nas seis páginas de produto foram conferidos carregamento das fotos, escolha de cores e tamanhos, tamanhos indisponíveis, recarregamento, links inválidos, guia de medidas, ampliação da imagem e retorno do foco após fechar os diálogos. A busca global também foi conferida nas três páginas. Não foram encontrados erros de JavaScript, requisições de arquivos com falha ou rolagem horizontal nas larguras testadas.

As capturas e os scripts temporários de revisão ficam em `.preview/`, pasta ignorada pelo Git. A verificação foi feita com Chromium; outros navegadores e dispositivos físicos ainda não foram testados.

## Próximas etapas

As etapas abaixo estão planejadas e ainda não estão implementadas:

1. Carrinho, checkout de demonstração e confirmação do pedido.
2. Administração de produtos e pedidos.
3. Preparação das capturas finais para o portfólio.

Cada etapa deve ser revisada antes de ampliar o escopo. Commits e pushes são feitos somente quando solicitados.
