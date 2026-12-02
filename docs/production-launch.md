# Estado do beta e checklist de lançamento do Metriflux

Snapshot externo registrado em 29/11/2026; os itens abaixo não confirmam a configuração atual dos provedores. Revisão local em 01/12/2026: 90 testes passaram, o build concluiu, `npm audit --omit=dev` encontrou zero vulnerabilidades e o smoke test local não registrou erros de JavaScript. Esta revisão não consultou Vercel, Supabase ou Asaas.

## Estado atual sem custo

- `https://metriflux.com.br` responde HTTP 200 e serve a marca Metriflux. `https://metriflux.com.br/api/config` também responde HTTP 200 e aponta para o Supabase de produção `ytlcxazmktomawdpssgl`.
- Produção está deliberadamente sem cobrança: `billingEnabled=false` e `billingCheckoutEnabled=false`. A configuração do banco de produção tem `enforcement_enabled=false`; o beta não bloqueia usuários por assinatura.
- O banco de produção tem seis planos ativos com os valores da tabela abaixo. Ter planos cadastrados não significa que checkout ou cobranças estejam ativos.
- O deployment Preview do branch `asaas-sandbox` ficou `Ready`; `/api/config` confirma billing e checkout habilitados somente no Preview, usando `wysgdwrlnfyrqlfuahuk` (`metriflux-sandbox`).
- O bypass de proteção da Vercel foi selecionado como `VERCEL_AUTOMATION_BYPASS_SECRET` do projeto. Como a Vercel permite esse segredo em todos os deployments do projeto, mantenha-o restrito; a URL do Asaas usa-o apenas no alias Preview do Sandbox. Não registrar o valor em documentação ou logs.
- O webhook Sandbox `grafiflow` foi atualizado pela API do Asaas: habilitado, não interrompido, alias e caminho corretos. Antes do ajuste, o callback retornava HTTP 302 da proteção da Vercel; após o ajuste, a validação do alias retornou HTTP 405, que é a resposta esperada para GET na rota POST-only.
- Foi enviado um evento sintético `CHECKOUT_CREATED` com o token de Preview. O endpoint respondeu HTTP 200; o evento foi persistido e processado no Sandbox. O banco ficou com 0 checkouts, 0 assinaturas e 1 evento sintético. Isso valida a cadeia de ingestão sem criar cobrança, checkout ou assinatura; não equivale a um pagamento de ponta a ponta originado pelo Asaas.
- Asaas não retorna o token de autenticação ao consultar um webhook. A atualização enviou o token já configurado no Preview e o evento sintético foi aceito pelo endpoint com esse mesmo valor, mas a igualdade não pode ser relida da API do Asaas.
- As tabelas de checkout, assinatura, webhook e pagamentos têm RLS ativo, sem permissões de leitura/escrita para `anon` ou `authenticated`; somente `service_role` tem acesso direto. As RPCs de billing consultadas também são executáveis apenas por `service_role`.
- `npm test`: 80 testes passaram, 0 falharam após remover a rota temporária. `npm run build` concluiu sem erro. O endpoint normal do webhook permanece.
- O alerta do Supabase sobre `public.rls_auto_enable()` foi corrigido nos dois bancos: as permissões de execução foram revogadas de `PUBLIC`, `anon`, `authenticated` e `service_role`. O event trigger `ensure_rls` permanece habilitado e pertence a `postgres`.
- Não alterei variáveis, planos, flags de cobrança ou deployments de Production, nem criei checkout real ou cobrança. A migration condicional não encontrou `public.rls_auto_enable()` no banco de Production; não mudou permissões nesse banco.
- O botão para salvar materiais do cálculo e a biblioteca de medidas de vidro estão no código publicado. A biblioteca ainda precisa receber medidas com origem e direito de uso.
- A marca Metriflux foi padronizada no produto; identificadores técnicos `grafiflow` foram mantidos para compatibilidade com instalações e dados existentes.

Os itens desta seção registram apenas o estado observado naquela data. Reconfira cada ambiente antes de usar ou alterar a cobrança.

## Catálogos conferidos naquele snapshot

| Plano | Mensal nos 3 primeiros meses | Mensal a partir do 4º | Anual à vista |
| --- | ---: | ---: | ---: |
| Individual | R$ 50,00 | R$ 75,00 | R$ 500,00 |
| Equipe até 4 PINs (inclui ADM) | R$ 100,00 | R$ 130,00 | R$ 1.000,00 |
| Equipe 5+ PINs, sem limite | R$ 150,00 | R$ 200,00 | R$ 2.000,00 |

No snapshot de 29/11/2026, os seis planos estavam ativos nos dois catálogos Supabase e previam trial de 15 dias. Nos planos mensais, o preço promocional durava três ciclos; o preço normal se aplicava a partir do quarto. O checkout aparecia desligado em Production e ligado no Preview Sandbox naquela data; isso precisa ser verificado novamente antes de operar.

## Pendências para abrir cadastro externo

- [ ] **E-mail de confirmação e recuperação:** confirmar o estado de Auth no projeto Supabase. O SMTP padrão da Supabase só envia para membros da equipe do projeto e limita o envio; para usuários externos é necessário configurar um SMTP próprio e testar confirmação e redefinição de senha. O domínio do site já está ativo, mas os registros de e-mail (SPF/DKIM/DMARC) e as credenciais SMTP não foram verificados. A documentação da Supabase descreve as limitações do [SMTP padrão](https://supabase.com/docs/guides/auth/auth-smtp).
- [ ] **Limite de cinco senhas erradas:** o hook `Password Verification Attempt`, usado para aplicar exatamente esse comportamento, está disponível apenas em planos Supabase Teams e Enterprise. No Free não se deve anunciar esse limite como ativo. Fonte: [Auth Hooks](https://supabase.com/docs/guides/auth/auth-hooks).
- [x] **Catálogo Supabase:** seis planos ativos conferidos na produção e no Sandbox; preços, trial de 15 dias e limite de quatro membros estão corretos. O plano ilimitado atende equipes com cinco ou mais membros.
- [x] **Webhook Sandbox:** alias corrigido; webhook ativo e fila não interrompida; evento sintético aceito, persistido e processado no projeto `metriflux-sandbox`, sem checkout ou cobrança.
- [ ] **Asaas de produção:** confirmar que existe conta de produção liberada, cadastrar chave de produção e token exclusivo do webhook diretamente nos painéis, instalar endpoint `https://metriflux.com.br/api/asaas/webhook` e testar pagamento, atraso, cancelamento, estorno e reentrega de eventos. Não reutilizar chave/token Sandbox em produção.
- [ ] **Termos e privacidade:** completar os campos pendentes com razão social/responsável, contato, finalidade e retenção de dados, cancelamento, exclusão/exportação e condições de cobrança. Os dados legais precisam vir do proprietário e devem ser revisados antes de venda.
- [ ] **Backups e continuidade:** criar e testar uma exportação/restauração do banco e dos arquivos. O Supabase Free não oferece backup diário para download e pode pausar projetos inativos. Consulte [backups](https://supabase.com/docs/guides/platform/backups) e [limites do Free](https://supabase.com/docs/guides/platform/going-into-prod#understand-your-project).
- [ ] **Sincronização de repositórios:** dar permissão de escrita da identidade GitHub usada no ambiente ao repositório `hprvisual-stack/grafiflow` ou configurar um token de espelhamento de escopo mínimo. Até então, os dois `main` não estão iguais.
- [ ] **Homologação autenticada:** testar cadastro, confirmação, login em dois dispositivos, recuperação de senha, rascunho, gravação final, catálogo, sincronização offline/online, orçamento de equipe, exportação e restauração. Não use dados de clientes reais nos testes.
- [ ] **Marca:** consultar disponibilidade de “Metriflux” no INPI e nomes/domínios similares antes de investir em divulgação. Consulte o [buscador do INPI](https://servicos.busca.inpi.gov.br/marcas/).

## Limites desta validação

- O checkout foi validado pelo conjunto de testes, configuração do Preview e validação de entrada; não foi criado um checkout Sandbox associado a um usuário real, nem concluído pagamento.
- A produção segue intencionalmente desligada. Ainda não há evidência de credenciais Asaas Production, teste de pagamento real, SMTP para cadastro externo ou autorização comercial da hospedagem gratuita.
- O Supabase Security Advisor também lista RPCs `SECURITY DEFINER` de outros módulos; elas não foram revogadas em massa porque várias são endpoints autenticados usados pelo app. A superfície específica de billing foi verificada separadamente e está restrita a `service_role`.
- O Security Advisor de Production ainda aponta proteção contra senhas vazadas e opções de MFA desativadas. Também há alertas sobre RPCs autenticadas de outros módulos; isso requer uma revisão de segurança do produto antes de declarar o sistema inteiro pronto para venda.

## Revalidar antes de alterar a cobrança

1. Confira `/api/config` no ambiente escolhido para saber se o billing e o checkout estão habilitados naquele deployment.
2. Confira `enforcement_enabled` no projeto Supabase usado pelo mesmo ambiente; esse sinal não deve ser inferido pela interface.
3. Verifique que Production usa credenciais/endpoint de Production e Preview usa credenciais/endpoint Sandbox.
4. Faça exportações manuais antes de alterações que possam afetar dados importantes.
5. Teste confirmação e recuperação de e-mail antes de abrir novos cadastros.

## Referência para a futura configuração

O endereço canônico do app é `https://metriflux.com.br`; o webhook Asaas futuro deve apontar para `https://metriflux.com.br/api/asaas/webhook`. Valores secretos devem ser inseridos apenas nos painéis apropriados, nunca no repositório, em tickets ou nesta conversa.

Depois de implementar e homologar o novo catálogo de planos, atualizar as variáveis de ambiente da Vercel exige um novo deployment. A URL de retorno do Asaas não comprova pagamento: o acesso só pode ser atualizado após validar o evento financeiro recebido pelo webhook.
