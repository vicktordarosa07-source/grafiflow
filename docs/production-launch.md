# Estado do beta e checklist de lançamento do Metriflux

Atualizado em 29/11/2026. Este documento separa o que foi verificado no site, no código e nos projetos Supabase, e o que ainda depende de Asaas ou de uma decisão externa.

## Estado atual sem custo

- `https://metriflux.com.br` responde HTTP 200 e serve a marca Metriflux. `https://metriflux.com.br/api/config` também responde HTTP 200 e aponta para o Supabase de produção `ytlcxazmktomawdpssgl`.
- Produção está deliberadamente sem cobrança: `billingEnabled=false` e `billingCheckoutEnabled=false`. A configuração do banco de produção tem `enforcement_enabled=false`; o beta não bloqueia usuários por assinatura.
- O banco de produção tem seis planos ativos com os valores da tabela abaixo. Ter planos cadastrados não significa que checkout ou cobranças estejam ativos.
- O último deployment Preview consultado na Vercel está `Ready` e atende pelo alias do branch `asaas-sandbox`. A rota `/api/config` do Preview confirma `billingEnabled=true`, `billingCheckoutEnabled=true` e Supabase `wysgdwrlnfyrqlfuahuk` (`metriflux-sandbox`).
- As variáveis de integração estão presentes no Preview e vinculadas ao branch `asaas-sandbox`. Um POST de verificação sem workspace foi rejeitado com HTTP 400 por workspace inválido (em vez de erro de configuração); a rota do webhook rejeitou um token inválido com HTTP 401. Esses testes confirmam as proteções e a configuração estrutural, mas não comprovam a validade da chave Asaas nem a entrega de um evento verdadeiro.
- O Sandbox não tem checkouts nem eventos de webhook registrados. Portanto, ainda não há evidência de uma entrega real Asaas → Vercel → Supabase. O estado habilitado/interrompido e a URL do webhook `grafiflow` no painel Asaas permanecem pendentes de confirmação.
- `npm test`: 80 testes passaram, 0 falharam. `npm run build` concluiu sem erro. Os testes cobrem regras e contratos locais; não substituem uma cobrança de homologação no Sandbox.
- Não houve alteração nas variáveis de Production, criação de checkout ou cobrança real nesta validação.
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
- [ ] **Webhook Sandbox:** conferir no Asaas que o webhook `grafiflow` está ativo, não interrompido, aponta para o alias Preview correto com bypass de proteção e usa o mesmo token de autenticação do Preview. Depois gerar um evento Sandbox e confirmar que ele foi persistido e processado no projeto `metriflux-sandbox`. O banco está vazio de eventos neste momento.
- [ ] **Asaas de produção:** confirmar que existe conta de produção liberada, cadastrar chave de produção e token exclusivo do webhook diretamente nos painéis, instalar endpoint `https://metriflux.com.br/api/asaas/webhook` e testar pagamento, atraso, cancelamento, estorno e reentrega de eventos. Não reutilizar chave/token Sandbox em produção.
- [ ] **Termos e privacidade:** completar os campos pendentes com razão social/responsável, contato, finalidade e retenção de dados, cancelamento, exclusão/exportação e condições de cobrança. Os dados legais precisam vir do proprietário e devem ser revisados antes de venda.
- [ ] **Backups e continuidade:** criar e testar uma exportação/restauração do banco e dos arquivos. O Supabase Free não oferece backup diário para download e pode pausar projetos inativos. Consulte [backups](https://supabase.com/docs/guides/platform/backups) e [limites do Free](https://supabase.com/docs/guides/platform/going-into-prod#understand-your-project).
- [ ] **Sincronização de repositórios:** dar permissão de escrita da identidade GitHub usada no ambiente ao repositório `hprvisual-stack/grafiflow` ou configurar um token de espelhamento de escopo mínimo. Até então, os dois `main` não estão iguais.
- [ ] **Homologação autenticada:** testar cadastro, confirmação, login em dois dispositivos, recuperação de senha, rascunho, gravação final, catálogo, sincronização offline/online, orçamento de equipe, exportação e restauração. Não use dados de clientes reais nos testes.
- [ ] **Uso comercial da hospedagem:** antes de cobrar assinantes, migrar para hospedagem que permita uso comercial ou para um plano compatível. A Vercel Hobby não pode hospedar o SaaS vendido.
- [ ] **Marca:** consultar disponibilidade de “Metriflux” no INPI e nomes/domínios similares antes de investir em divulgação. Consulte o [buscador do INPI](https://servicos.busca.inpi.gov.br/marcas/).

## Ações seguras para manter o beta gratuito

1. Mantenha `GRAFIFLOW_BILLING_ENABLED=false` em Production e confirme periodicamente `/api/config`. Isso foi verificado em 29/11/2026.
2. Mantenha `enforcement_enabled=false` no projeto `ytlcxazmktomawdpssgl`. O valor foi verificado em 29/11/2026; não é necessário reaplicar o diagnóstico agora.
3. Use o site para testes internos, sem cobrar nem anunciar assinatura.
4. Não altere o plano da Vercel ou Supabase enquanto o objetivo for custo zero.
5. Faça exportações manuais antes de testes que possam alterar dados importantes.
6. Habilite cadastro externo somente depois de configurar e testar o envio de e-mail.

## Referência para a futura configuração

O endereço canônico do app é `https://metriflux.com.br`; o webhook Asaas futuro deve apontar para `https://metriflux.com.br/api/asaas/webhook`. Valores secretos devem ser inseridos apenas nos painéis apropriados, nunca no repositório, em tickets ou nesta conversa.

Depois de implementar e homologar o novo catálogo de planos, atualizar as variáveis de ambiente da Vercel exige um novo deployment. A URL de retorno do Asaas não comprova pagamento: o acesso só pode ser atualizado após validar o evento financeiro recebido pelo webhook.
