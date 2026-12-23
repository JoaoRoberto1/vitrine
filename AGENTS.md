# Fluxo de trabalho

- Trabalhar em etapas pequenas e parar para o usuário revisar antes de ampliar o escopo.
- A etapa atual inclui a loja, carrinho, checkout e painel administrativo demonstrativo: visão geral, edição das peças existentes e acompanhamento de pedidos locais. Não implementar pagamentos reais, autenticação, backend ou novas etapas sem autorização.
- Executar commits e pushes somente quando o usuário pedir explicitamente.
- Quando autorizados, seguir a sequência: um commit, seu push, próximo commit, seu push. Confirmar o sucesso de cada push antes de criar outro commit.
- Separar alterações independentes em commits pequenos, com mensagens descritivas.
- Trabalhar somente neste repositório. Não alterar outros projetos ou seus dados.
- Preservar licenças e atribuições aplicáveis a qualquer material utilizado.
- Manter os arquivos públicos em `assets/` e arquivos temporários de revisão em `.preview/`.
- A prévia local usa `http://127.0.0.1:3002`; não interromper servidores de outros projetos.
