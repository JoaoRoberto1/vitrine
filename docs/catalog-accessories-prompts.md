# Imagens dos acessórios do catálogo

Assets fictícios criados para a demonstração da Vitrine, sem marcas ou produtos comerciais identificáveis. Modo: ferramenta nativa `image_gen` (sem CLI), uma chamada por imagem. Todos os outputs são PNG opaco, 1024 × 1536 px, formato vertical 2:3. Inspeção visual concluída: produtos completos, sombras suaves, fundo quente consistente e nenhum texto ou logo.

## Argolas douradas

Arquivo: `assets/images/gold-earrings.png`

Intenção: gerar fotografia de produto nova (`product-mockup`).

```text
Use case: product-mockup. Asset type: fictional fashion ecommerce catalog photograph. Create one premium photorealistic studio product image, portrait aspect ratio 2:3, 1024 x 1536 composition. A complete matching pair of small sculptural organic gold hoop earrings on a low matte warm beige pedestal. The two hoops have elegant softly irregular rounded forms, polished warm gold metal, realistic subtle reflections, believable miniature jewelry proportions. Center the pair together, filling about 50 percent of image width, generous clear margins on all sides including top and bottom, ready for a gentle card crop. Warm taupe beige seamless studio background and floor, very soft natural lateral lighting and understated shadows, tactile photographic realism, quiet editorial fashion photography. Camera at a gentle three-quarter view so both pieces are clearly visible. No people, no hands, no other objects except pedestal, no logos, no text, no watermark.
```

## Sandálias de couro caramelo

Arquivo: `assets/images/leather-sandals.png`

Intenção: gerar fotografia de produto nova (`product-mockup`).

```text
Use case: product-mockup. Asset type: fictional fashion ecommerce catalog photograph. Create one premium photorealistic studio product image, portrait aspect ratio 2:3, 1024 x 1536 composition. A complete matching pair of minimalist women's flat leather slide sandals in warm caramel tan, broad clean leather straps crossing over each sandal, flat subtly cushioned tan leather footbeds, slim soles and no heels. Place the pair in an understated parallel slightly staggered composition on a warm beige studio floor, both complete sandals fully visible with generous margins all around, occupying central 60 percent of the frame. Camera gently elevated three-quarter view so straps, toe shape, insoles and both soles are readable. Warm taupe beige seamless studio backdrop matching quiet luxury fashion product photography; soft natural lateral lighting, grounded subtle shadows, fine realistic leather grain and neat stitching. No feet, no people, no pedestal, no other props, no logos, no text, no watermark.
```

## Bolsa preta

Arquivo: `assets/images/leather-bag-black.png`

Intenção: editar a cor do produto (`precise-object-edit`). Entrada: `assets/images/leather-bag.png`, previamente inspecionada. Original preservado. O resultado mantém enquadramento, fundo, ferragens douradas, formato e posição das alças, com o couro e as costuras em preto.

```text
Use case: precise-object-edit. Asset type: fictional fashion ecommerce color variant product photograph. Input image: the brown leather bag photo is the edit target. Change ONLY the bag's leather color from chocolate brown to rich natural black, including body, top handle, long shoulder strap and strap edges. Change stitching to subtle matching black. Keep the exact handbag shape, seams, realistic grain, proportions, curved flap, all gold hardware and attachments, strap position, camera angle, lighting, shadows, beige background and floor, framing and dimensions unchanged. Preserve warm gold hardware without recoloring. The black leather must retain detailed softly illuminated grain and edges, not look like a flat dark silhouette. No logos, no text, no watermark. Portrait 2:3 output matching the original.
```
