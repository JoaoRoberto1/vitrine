const image = (name) => `./assets/images/${name}.png`;

export const categories = [
  { id: "all", label: "Todas as peças" },
  { id: "clothing", label: "Roupas" },
  { id: "accessories", label: "Acessórios" },
  { id: "footwear", label: "Calçados" },
];

export const products = [
  {
    id: "linen-shirt", name: "Camisa Linho Essencial", category: "clothing", label: "Roupas", price: 249,
    image: image("linen-shirt"), alt: "Camisa de linho marfim de manga longa, vista de frente.", tag: "ESSENCIAL",
    description: "Modelagem solta, textura natural e uma silhueta que combina com diferentes momentos. Use aberta sobre uma regata ou com a alfaiataria que já faz parte da sua história.",
    material: "100% linho",
    details: ["Modelagem ampla com caimento leve.", "Mangas longas e fechamento frontal por botões.", "Barra arredondada e gola clássica."],
    care: ["Lavar à mão com água fria e sabão neutro.", "Secar à sombra, sem torcer.", "Passar em temperatura baixa, pelo avesso."],
    sizes: ["PP", "P", "M", "G", "GG"],
    sizeGuide: { columns: ["Tamanho", "Busto (cm)", "Comprimento (cm)"], rows: [["PP", "98", "68"], ["P", "104", "70"], ["M", "110", "72"], ["G", "116", "74"], ["GG", "122", "76"]] },
    colors: [
      { id: "marfim", label: "Marfim", hex: "#e8dfcc", image: image("linen-shirt"), alt: "Camisa de linho na cor marfim, vista de frente.", unavailableSizes: ["GG"] },
      { id: "oliva", label: "Oliva", hex: "#69704c", image: image("linen-shirt-olive"), alt: "Camisa de linho na cor verde oliva, vista de frente.", unavailableSizes: ["PP"] },
    ],
    keywords: "camisa blusa linho manga longa essencial marfim oliva",
  },
  {
    id: "leather-bag", name: "Bolsa Forma", category: "accessories", label: "Acessórios", price: 329,
    image: image("leather-bag"), alt: "Bolsa estruturada marrom chocolate, com alça curta e tiracolo.", tag: "NOSSA ESCOLHA",
    description: "Linhas definidas, um tom acolhedor e espaço para levar o que importa. A alça de mão e a tiracolo permitem compor o look do seu jeito.",
    material: "Couro com forro têxtil",
    details: ["Formato estruturado com fechamento frontal.", "Alça de mão e alça tiracolo ajustável.", "Dimensões ilustrativas: 24 × 18 × 9 cm."],
    care: ["Limpar com pano macio e levemente úmido.", "Evitar exposição prolongada ao sol e à umidade.", "Guardar em local arejado, sem dobrar a estrutura."],
    sizes: ["Único"], sizeGuide: null,
    colors: [
      { id: "chocolate", label: "Chocolate", hex: "#593523", image: image("leather-bag"), alt: "Bolsa Forma em couro marrom chocolate." },
      { id: "preto", label: "Preto", hex: "#262725", image: image("leather-bag-black"), alt: "Bolsa Forma em couro preto." },
    ],
    keywords: "bolsa couro forma chocolate marrom preto tiracolo",
  },
  {
    id: "tailored-trousers", name: "Calça Alfaiataria Livre", category: "clothing", label: "Roupas", price: 289,
    image: image("tailored-trousers"), alt: "Calça de alfaiataria preta, cintura alta e pernas amplas.", tag: "NOVO OLHAR",
    description: "A elegância da alfaiataria com liberdade para se mover. Cintura alta, linhas limpas e pernas amplas para acompanhar os dias que pedem conforto e presença.",
    material: "68% poliéster, 28% viscose e 4% elastano",
    details: ["Cintura alta com cós estruturado.", "Pernas amplas e comprimento longo.", "Bolsos laterais discretos."],
    care: ["Lavar no ciclo delicado com cores semelhantes.", "Secar à sombra e não usar secadora.", "Passar pelo avesso em temperatura baixa."],
    sizes: ["34", "36", "38", "40", "42", "44"],
    sizeGuide: { columns: ["Tamanho", "Cintura (cm)", "Quadril (cm)"], rows: [["34", "64", "90"], ["36", "68", "94"], ["38", "72", "98"], ["40", "76", "102"], ["42", "80", "106"], ["44", "84", "110"]] },
    colors: [{ id: "preto", label: "Preto", hex: "#262725", image: image("tailored-trousers"), alt: "Calça de alfaiataria na cor preta.", unavailableSizes: ["44"] }],
    keywords: "calca alfaiataria livre preta preto cintura alta ampla",
  },
  {
    id: "olive-dress", name: "Vestido Midi Serena", category: "clothing", label: "Roupas", price: 349,
    image: image("olive-dress"), alt: "Vestido midi verde oliva, sem mangas e com alças largas.", tag: "ESSENCIAL",
    description: "Uma peça inteira, muitas possibilidades. O comprimento midi e o tom oliva trazem equilíbrio a uma silhueta leve, que vai do encontro de fim de tarde ao cotidiano.",
    material: "55% linho e 45% viscose",
    details: ["Comprimento midi com caimento fluido.", "Alças largas e decote discreto.", "Silhueta leve, sem mangas."],
    care: ["Lavar à mão em água fria.", "Secar à sombra em superfície plana.", "Passar pelo avesso, em temperatura baixa."],
    sizes: ["PP", "P", "M", "G", "GG"],
    sizeGuide: { columns: ["Tamanho", "Busto (cm)", "Comprimento (cm)"], rows: [["PP", "84", "112"], ["P", "88", "114"], ["M", "92", "116"], ["G", "98", "118"], ["GG", "104", "120"]] },
    colors: [{ id: "oliva", label: "Oliva", hex: "#69704c", image: image("olive-dress"), alt: "Vestido midi na cor verde oliva.", unavailableSizes: ["GG"] }],
    keywords: "vestido midi serena verde oliva linho",
  },
  {
    id: "gold-earrings", name: "Argola Orgânica", category: "accessories", label: "Acessórios", price: 129,
    image: image("gold-earrings"), alt: "Par de brincos de argola dourados com formato orgânico.", tag: "NOS DETALHES",
    description: "Um detalhe pequeno que muda a composição. Curvas orgânicas e acabamento dourado para acompanhar tanto a camisa favorita quanto uma ocasião especial.",
    material: "Liga metálica com acabamento dourado",
    details: ["Par de argolas com desenho orgânico.", "Acabamento polido em tom dourado.", "Altura ilustrativa de cada peça: 2,5 cm."],
    care: ["Evitar contato com perfumes e cosméticos.", "Retirar antes do banho ou de entrar no mar.", "Limpar com pano seco e guardar separadamente."],
    sizes: ["Único"], sizeGuide: null,
    colors: [{ id: "dourado", label: "Dourado", hex: "#b7924d", image: image("gold-earrings"), alt: "Par de argolas orgânicas na cor dourada." }],
    keywords: "brinco brincos argola organica dourado joia bijuteria",
  },
  {
    id: "leather-sandals", name: "Sandália Horizonte", category: "footwear", label: "Calçados", price: 199,
    image: image("leather-sandals"), alt: "Par de sandálias rasteiras caramelo com tiras largas.", tag: "PASSOS LEVES",
    description: "Tiras amplas, desenho simples e um tom que conversa com tudo. Uma rasteira para compor os dias de sol com leveza, do primeiro ao último passo.",
    material: "Cabedal em couro e solado em borracha",
    details: ["Modelo rasteiro com tiras largas.", "Cor caramelo e acabamento minimalista.", "Solado baixo e palmilha revestida."],
    care: ["Limpar com pano macio levemente úmido.", "Não mergulhar em água nem lavar na máquina.", "Secar naturalmente à sombra."],
    sizes: ["34", "35", "36", "37", "38", "39"],
    sizeGuide: { columns: ["Número", "Comprimento do pé (cm)"], rows: [["34", "22,5"], ["35", "23"], ["36", "23,5"], ["37", "24,5"], ["38", "25"], ["39", "25,5"]] },
    colors: [{ id: "caramelo", label: "Caramelo", hex: "#a56c3e", image: image("leather-sandals"), alt: "Par de sandálias rasteiras na cor caramelo.", unavailableSizes: ["34"] }],
    keywords: "sandalia rasteira calcado caramelo couro tiras",
  },
];

export const formatPrice = (price) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(price);
export const normalize = (value) => String(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").trim();
export const getProduct = (id) => products.find((product) => product.id === id);
export function matchesSearch(product, query) {
  const text = normalize([product.name, product.label, product.material, product.keywords, ...product.colors.map((color) => color.label)].join(" "));
  return normalize(query).split(/\s+/).filter(Boolean).every((term) => text.includes(term));
}
