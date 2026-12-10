# Estado do beta e checklist de lançamento do Metriflux

Atualizado em 10/12/2026. Este documento separa o que foi verificado no site, no código e nos projetos Supabase, e o que ainda depende de Asaas ou de uma decisão externa.

## Estado atual

- `https://metriflux.com.br` responde e serve a marca Metriflux. Em 10/12/2026, `https://www.metriflux.com.br/api/config` apontou para o Supabase de produção `ytlcxazmktomawdpssgl`.
- Em 10/12/2026, a configuração pública de Production retornou `billingEnabled=true` e `billingCheckoutEnabled=true`. Isso habilita o fluxo de checkout no app, mas não comprova pagamento ponta a ponta. Nenhuma cobrança real foi iniciada nesta revisão.
- O painel Supabase mostrou o banco de Production como `Healthy`, compute Nano, região `us-west-2`. Não foi necessário reativar o projeto e nenhum dado/configuração do banco foi alterado nesta revisão.
- A Vercel mostrou o deployment Production no estado `READY`, commit `e6542c0` (`Restrict vehicle glass library to DEV accounts`), com alias `www.metriflux.com.br`.
- O catálogo de produção contém seis planos com os valores da tabela abaixo; o catálogo é independente do estado do checkout descrito acima.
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

Este modo é adequado para testes fechados e uso interno sem custo adicional. A Vercel Hobby restringe o serviço a uso pessoal e não comercial; manter o plano gratuito significa adiar venda e divulgação comercial. Consulte [Vercel Hobby](https://vercel.com/docs/plans/hobby) e os [termos da Vercel](https://vercel.com/legal/terms).

## Planos ativos no banco de produção e no Sandbox

| Plano | Mensal nos 3 primeiros meses | Mensal a partir do 4º | Anual à vista |
| --- | ---: | ---: | ---: |
| Individual | R$ 50,00 | R$ 75,00 | R$ 500,00 |
| Equipe até 4 PINs (inclui ADM) | R$ 100,00 | R$ 130,00 | R$ 1.000,00 |
| Equipe 5+ PINs, sem limite | R$ 150,00 | R$ 200,00 | R$ 2.000,00 |

Todos os seis planos estão ativos nos dois catálogos Supabase e preveem trial de 15 dias. Nos planos mensais, o preço promocional dura três ciclos; o preço normal se aplica a partir do quarto. O checkout segue desligado em produção e ligado apenas no Preview Sandbox. A Vercel Hobby não permite uso comercial; portanto, mantenha vendas adiadas até migrar para hospedagem comercialmente permitida ou contratar um plano adequado.

## Pendências para abrir cadastro externo

- [ ] **E-mail de confirmação e recuperação:** confirmar o estado de Auth no projeto Supabase. O SMTP padrão da Supabase só envia para membros da equipe do projeto e limita o envio; para usuários externos é necessário configurar um SMTP próprio e testar confirmação e redefinição de senha. O domínio do site já está ativo, mas os registros de e-mail (SPF/DKIM/DMARC) e as credenciais SMTP não foram verificados. A documentação da Supabase descreve as limitações do [SMTP padrão](https://supabase.com/docs/guides/auth/auth-smtp).
- [ ] **Limite de cinco senhas erradas:** o hook `Password Verification Attempt`, usado para aplicar exatamente esse comportamento, está disponível apenas em planos Supabase Teams e Enterprise. No Free não se deve anunciar esse limite como ativo. Fonte: [Auth Hooks](https://supabase.com/docs/guides/auth/auth-hooks).
- [x] **Catálogo Supabase:** seis planos ativos conferidos na produção e no Sandbox; preços, trial de 15 dias e limite de quatro membros estão corretos. O plano ilimitado atende equipes com cinco ou mais membros.
- [x] **Webhook Sandbox:** alias corrigido; webhook ativo e fila não interrompida; evento sintético aceito, persistido e processado no projeto `metriflux-sandbox`, sem checkout ou cobrança.
- [ ] **Pagamento ponta a ponta:** a flag de checkout de Production está habilitada, mas esta revisão não inspecionou credenciais/webhook do Asaas nem criou checkout. Validar em Sandbox os estados de pagamento, atraso, cancelamento, estorno e reentrega antes de tratar o fluxo como homologado. Não reutilizar chave/token Sandbox em produção.
- [ ] **Termos e privacidade:** completar os campos pendentes com razão social/responsável, contato, finalidade e retenção de dados, cancelamento, exclusão/exportação e condições de cobrança. Os dados legais precisam vir do proprietário e devem ser revisados antes de venda.
- [ ] **Backups e continuidade:** criar e testar uma exportação/restauração do banco e dos arquivos. O Supabase Free não oferece backup diário para download e pode pausar projetos inativos. Consulte [backups](https://supabase.com/docs/guides/platform/backups) e [limites do Free](https://supabase.com/docs/guides/platform/going-into-prod#understand-your-project).
- [ ] **Sincronização de repositórios:** dar permissão de escrita da identidade GitHub usada no ambiente ao repositório `hprvisual-stack/grafiflow` ou configurar um token de espelhamento de escopo mínimo. Até então, os dois `main` não estão iguais.
- [ ] **Homologação autenticada:** testar cadastro, confirmação, login em dois dispositivos, recuperação de senha, rascunho, gravação final, catálogo, sincronização offline/online, orçamento de equipe, exportação e restauração. Não use dados de clientes reais nos testes.
- [ ] **Uso comercial da hospedagem:** antes de cobrar assinantes, migrar para hospedagem que permita uso comercial ou para um plano compatível. A Vercel Hobby não pode hospedar o SaaS vendido.
- [ ] **Marca:** consultar disponibilidade de “Metriflux” no INPI e nomes/domínios similares antes de investir em divulgação. Consulte o [buscador do INPI](https://servicos.busca.inpi.gov.br/marcas/).

## Limites desta validação

- O checkout foi validado pelo conjunto de testes, configuração do Preview e validação de entrada; não foi criado um checkout Sandbox associado a um usuário real, nem concluído pagamento.
- A configuração pública de Production informa checkout habilitado, mas não há evidência nesta revisão de pagamento ponta a ponta nem de SMTP externo para cadastro/recuperação. A flag ativa não deve ser confundida com homologação do Asaas.
- O Supabase Security Advisor também lista RPCs `SECURITY DEFINER` de outros módulos; elas não foram revogadas em massa porque várias são endpoints autenticados usados pelo app. A superfície específica de billing foi verificada separadamente e está restrita a `service_role`.
- O Security Advisor de Production ainda aponta proteção contra senhas vazadas e opções de MFA desativadas. Também há alertas sobre RPCs autenticadas de outros módulos; isso requer uma revisão de segurança do produto antes de declarar o sistema inteiro pronto para venda.

## Próximas validações

1. Corrija os campos pendentes nos Termos de Uso e na Política de Privacidade antes de cobrar usuários.
2. Confirme e teste SMTP de confirmação e recuperação de senha com um endereço externo.
3. Homologue os estados de checkout e webhook no Sandbox sem criar cobrança em Production.
4. Faça exportação e restauração de dados de teste; não use dados de clientes reais durante a homologação.
5. Complete a homologação autenticada de login, sincronização, equipe, catálogo, orçamento e PDF em desktop e celular.

## Referência para a futura configuração

O endereço canônico do app é `https://metriflux.com.br`; o webhook Asaas futuro deve apontar para `https://metriflux.com.br/api/asaas/webhook`. Valores secretos devem ser inseridos apenas nos painéis apropriados, nunca no repositório, em tickets ou nesta conversa.

Depois de implementar e homologar o novo catálogo de planos, atualizar as variáveis de ambiente da Vercel exige um novo deployment. A URL de retorno do Asaas não comprova pagamento: o acesso só pode ser atualizado após validar o evento financeiro recebido pelo webhook.
