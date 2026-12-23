# Vitrine

Loja fictícia de moda e acessórios, criada em etapas para o portfólio de Roberto Felix.

## Etapa atual

A quinta etapa adiciona o painel administrativo à home editorial, ao catálogo, ao carrinho e ao checkout demonstrativo. A coleção tem seis produtos fictícios: camisa, bolsa, calça, vestido, argolas e sandálias.

O catálogo oferece busca, categorias, faixa de preço e ordenação. Os filtros ficam na URL, permitindo recarregar, compartilhar ou voltar do produto mantendo a seleção. Cada produto tem composição, cuidados, seleção de cor e tamanho, disponibilidade ilustrativa, ampliação da foto e peças relacionadas. Camisa e bolsa possuem duas cores fotografadas; roupas e calçados têm guia de medidas.

O carrinho separa combinações de produto, cor e tamanho, permite alterar quantidades, remover uma peça e desfazer a última remoção. O contador do menu e o total acompanham as alterações. Os itens ficam salvos neste navegador e são sincronizados entre abas da mesma origem. Há um limite demonstrativo de dez unidades por combinação.

O checkout permite preencher dados fictícios, validar contato e endereço, escolher entrega padrão ou expressa e simular uma forma de pagamento. O frete padrão custa R$ 19,90 e é grátis a partir de R$ 499 em produtos; o expresso custa R$ 34,90. A confirmação gera um número de demonstração, apresenta as peças e os totais e esvazia a seleção revisada. Alterações no carrinho entre a revisão e a confirmação pedem uma nova conferência.

O painel reúne receita simulada, quantidade de pedidos, ticket médio, produtos visíveis e um gráfico diário com períodos de 7 ou 30 dias. Permite buscar as seis peças existentes e editar nome, preço, descrição e visibilidade. As alterações atualizam a loja e o carrinho entre abas. Peças ocultas saem das seleções ativas; pedidos concluídos mantêm os nomes e valores registrados na simulação.

A área de pedidos começa com 12 exemplos fictícios e recebe as novas simulações do checkout. É possível filtrar, consultar detalhes e avançar o status de novo para preparação, enviado e concluído. O cancelamento fica disponível antes do envio. Pedidos concluídos ou cancelados não permitem novas transições.

Esta versão serve para revisar o fluxo da loja. Produtos, preços, imagens, medidas, disponibilidade, fretes e prazos são ilustrativos. Não há compra real, processamento de pagamento, conta de cliente, envio de e-mail ou de pedidos. O painel é uma demonstração local sem autenticação ou backend.

## Executar localmente

É necessário Node.js 24 ou superior. A página usa HTML, CSS e JavaScript, sem dependências externas de execução ou etapa de compilação.

```sh
npm run dev
```

Abra **http://127.0.0.1:3002**. Recarregue a página após editar os arquivos e use `Ctrl+C` no terminal para encerrar a prévia.

O painel fica em **http://127.0.0.1:3002/admin.html** e também pode ser aberto pelo rodapé da loja.

O servidor é exclusivo para desenvolvimento local, escuta apenas em `127.0.0.1` e entrega a página, seus estilos, seu JavaScript e arquivos públicos da pasta `assets`. Arquivos internos do repositório não são publicados por ele.

## Estrutura

- `index.html`: página inicial.
- `catalogo.html` e `catalog.js`: catálogo e filtros na URL.
- `produto.html` e `product.js`: detalhes e escolhas de cada peça.
- `carrinho.html`, `cart-page.js` e `cart.css`: itens, quantidades, resumo e remoção com desfazer.
- `cart-store.js`: validação das variantes, totais em centavos e persistência local.
- `checkout.html`, `checkout-page.js` e `checkout.css`: formulário, resumo e confirmação demonstrativa.
- `checkout.js`: validação dos campos, regras de frete e recibo da demonstração.
- `products.js`: catálogo editável, validação, busca e sincronização entre abas.
- `product-data.js`: seis produtos base, suas variantes e dados editoriais.
- `admin.html`, `admin.js` e `admin.css`: visão geral, gestão das peças e acompanhamento dos pedidos.
- `order-store.js`: histórico local e transições de status validadas.
- `order-fixtures.js`: pedidos demonstrativos sem dados pessoais.
- `storefront.js`: cartões de produto usados nas três páginas.
- `styles.css`, `catalog.css` e `product.css`: estilos compartilhados e específicos.
- `app.js`: menu, busca global, contador do carrinho e seleção da home.
- `assets/`: imagens e demais arquivos públicos.
- `scripts/dev.mjs`: servidor de prévia local.
- `tests/cart-store.test.js`: testes da lógica e da persistência do carrinho com Node.js.
- `tests/checkout.test.js`: testes de validação, frete e recibos com Node.js.
- `tests/catalog-store.test.js` e `tests/orders.test.js`: edição, sincronização, histórico e status.

## Dados do carrinho

Somente identificadores, tamanho e quantidade são gravados na chave `vitrine:cart:v1` do `localStorage`. Nome, imagem, disponibilidade e preço vêm do catálogo; os totais são recalculados em centavos.

Entradas inválidas ou variantes indisponíveis são descartadas na leitura. Se o armazenamento estiver bloqueado, o carrinho continua em memória na página atual, com aviso de que os itens não serão mantidos ao navegar ou recarregar. O endereço `localhost` tem armazenamento separado de `127.0.0.1`; para manter as escolhas, use sempre o mesmo endereço.

O checkout orienta o uso de dados fictícios e oferece preenchimento de exemplo. Nome, e-mail e endereço são usados apenas para validar o formulário, não são enviados nem gravados pela aplicação e são limpos na confirmação. Não há campos de CPF, cartão, senha, código Pix ou pagamento real.

O último recibo fica em `sessionStorage`, na chave `vitrine:receipt:v1`, para poder recarregar a confirmação na mesma aba. Ele contém apenas o identificador, data, peças, quantidades, valores e as opções simuladas de entrega e pagamento. Nomes, preços unitários e frete são preservados como estavam na simulação; totais são recalculados a partir desses valores. Dados de contato e endereço não integram o recibo. Se o armazenamento da sessão falhar, a confirmação funciona na página atual e avisa sobre a limitação. Um link de recibo sem a sessão correspondente apresenta um estado de indisponibilidade.

## Dados do painel

A chave `vitrine:catalog:v1` do `localStorage` guarda somente as alterações de nome, preço em centavos, descrição e visibilidade dos produtos conhecidos. Fotos, categorias, cores e tamanhos continuam definidos na coleção base. As edições são validadas antes de salvar. Não há criação ou exclusão de produtos, upload de fotos ou controle de estoque nesta etapa.

A chave `vitrine:orders:v1` guarda até 200 pedidos recentes, incluindo os exemplos iniciais e as simulações do checkout. Cada registro contém o recibo, status, origem e data de atualização, sem dados pessoais. Os exemplos são criados apenas na inicialização de um armazenamento novo. Os dados são sanitizados na leitura, e alterações de status precisam respeitar o fluxo permitido.

Se o armazenamento falhar, o painel mantém alterações apenas na página atual e exibe um aviso. Elas não são compartilhadas com outras abas nem sobrevivem à navegação. Os dados dependem da origem usada no navegador; para acompanhar um pedido do checkout, abra o painel no mesmo endereço.

Execute os testes da lógica com:

```sh
npm test
```

## Imagens e tipografia

As fotografias foram geradas para esta demonstração com a ferramenta nativa de geração de imagens. Os arquivos, a direção visual e os prompts estão documentados em [campanha Essenciais](docs/campaign-prompt.md), [primeiros produtos](docs/product-image-prompts.md), [roupas e variação oliva](docs/catalog-apparel-prompts.md) e [acessórios e variação preta](docs/catalog-accessories-prompts.md).

As fontes DM Sans e Cormorant Garamond são servidas localmente a partir de `assets/fonts/`. Foram obtidas do [repositório oficial Google Fonts](https://github.com/google/fonts), e suas licenças SIL Open Font License estão preservadas junto aos arquivos.

## Verificação

A interface foi conferida no Chromium em larguras de 320 a 1920 pixels. Foram verificados filtros combinados, busca por nome/cor/material com acentos, ordenação, preços inválidos, busca sem resultados, limpeza dos filtros, restauração pela URL e histórico, navegação entre as páginas e menu mobile.

Nas seis páginas de produto foram conferidos carregamento das fotos, escolha de cores e tamanhos, tamanhos indisponíveis, recarregamento, links inválidos, guia de medidas, ampliação da imagem e retorno do foco após fechar os diálogos. A busca global também foi conferida nas três páginas. Não foram encontrados erros de JavaScript, requisições de arquivos com falha ou rolagem horizontal nas larguras testadas.

Catálogo, carrinho, checkout e pedidos passaram por 67 testes automatizados da lógica e da persistência. No Chromium, foram conferidos adição por variante, tamanho obrigatório, quantidades e limites, totais, remoção e desfazer, estado vazio, recarregamento, sincronização entre abas, histórico, recuperação de dados inválidos e armazenamento bloqueado. A página do carrinho foi revisada de 320 a 1920 pixels, incluindo menu, busca e preservação do foco ao alterar ou remover itens, sem erros de JavaScript ou rolagem horizontal.

No checkout foram conferidos campos obrigatórios, preenchimento fictício, CEP, opções de entrega e pagamento, frete grátis, cálculo dos totais, atualização entre abas e confirmação de uma seleção modificada. A confirmação foi testada com recarregamento, envio repetido do formulário, recibos ausentes ou corrompidos e armazenamento local ou de sessão bloqueado. Foram verificadas a limpeza do carrinho e dos campos pessoais, a ausência de dados pessoais no recibo, a preservação dos avisos no histórico e a apresentação em larguras de 320 a 1920 pixels, sem erros de JavaScript ou rolagem horizontal.

No painel foram conferidos filtros, edição de produtos, ocultação, sincronização com as abas da loja, gráfico e períodos, transições de status e novos pedidos do checkout. O histórico preservou nomes e valores após editar ou ocultar peças. Foram verificados links diretos para pedidos, navegação pelo histórico, retorno de foco dos diálogos, armazenamento bloqueado e falha de gravação durante a confirmação. As três áreas e os diálogos foram revisados de 320 a 1920 pixels, sem rolagem horizontal do documento; tabelas largas têm rolagem própria. A revisão no navegador não apresentou erros de JavaScript ou requisições com falha.

As capturas e os scripts temporários de revisão ficam em `.preview/`, pasta ignorada pelo Git. A verificação foi feita com Chromium; outros navegadores e dispositivos físicos ainda não foram testados.

## Próximas etapas

A próxima etapa é a preparação das capturas finais para o portfólio, após a revisão do painel.

Cada etapa deve ser revisada antes de ampliar o escopo. Commits e pushes são feitos somente quando solicitados.
