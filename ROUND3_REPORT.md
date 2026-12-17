# Metriflux — revisão 3 e publicação segura

## O que esta entrega inclui

- Página pública de vendas reorganizada: problema, fluxo, recursos, grade 2×3 de públicos, planos, FAQ e rodapé; página separada de comparação em `/planos.html`.
- Preços mantidos exatamente como estão no catálogo atual: Individual mensal R$ 50/R$ 75; Equipe até 4 R$ 100/R$ 130; Equipe 5+ R$ 150/R$ 200; anuais R$ 500/R$ 1.000/R$ 2.000.
- Texto público alinhado à regra existente no código do produto: teste de 15 dias para qualquer plano, ativado dentro do aplicativo e sem cobrança durante o teste. A regra de trial não foi alterada nesta entrega.
- Logo de interface otimizada (~72 KB), favicon transparente de 32 px, ícone de 128 px e fontes locais com licenças OFL. O service worker foi atualizado para invalidar o cache e incluir recursos da página pública.
- Checkout: a validação agora aceita apenas os hosts oficiais `metriflux.com.br` e `www.metriflux.com.br` como origens equivalentes quando o domínio oficial está configurado. Outros domínios continuam bloqueados.
- Webhook Asaas: eventos `PAYMENT_*` são reconciliados com a cobrança consultada na API antes de atualizar a assinatura; evento com estado incompatível é reconhecido e ignorado. Nenhuma chave ou configuração remota do Asaas foi trocada.

## Verificação

`npm run build` passou. `npm test`: **89/89** passaram. `git diff --check` passou. A CI do GitHub (`Metriflux CI`, run 62) passou antes da mesclagem. Depois do deploy, `https://metriflux.com.br/` redirecionou para `https://www.metriflux.com.br/` com HTTP 200; `/planos` e `/app.html` também retornaram HTTP 200. Conferi no HTML servido o título, preços e texto de 15 dias; service worker v81; CSS, JS, fonte Manrope, favicon e logo otimizada retornaram HTTP 200. A verificação visual anterior da página pública em 390, 768 e 1440 px não encontrou overflow horizontal; fontes locais carregaram nas seis combinações.

## Itens ainda necessários antes de declarar o lançamento completo

- **Dados legais:** Termos e Privacidade ainda exibem `{{RAZAO_SOCIAL}}`, `{{CNPJ}}`, `{{ENDERECO}}`, `{{EMAIL_CONTATO}}` e `{{EMAIL_DPO}}`. Não foram inventados nem preenchidos com dados pessoais presumidos.
- **Supabase/Auth e isolamento entre contas:** não há conexão Supabase disponível nesta sessão. Não foi possível conferir o histórico remoto de migrações, configurações Auth, CAPTCHA/rate limits nem executar validação A×B com duas contas. Não afirmar que esses controles estão concluídos com base apenas no código local.
- **Uso de trial por pessoa:** não foi implantado bloqueio contra criar outra identidade com outro e-mail. Isso precisa de uma decisão sobre identificador e tratamento de dados antes da implementação.
- **Preço por colaborador:** nenhum preço foi alterado. O modelo proposto para 5+ PINs exige aprovação explícita e uma regra para preservar o preço de assinaturas existentes.
- **Checkout/webhook reais:** a alteração de código não substitui uma confirmação de pagamento em Sandbox e conferência de entrega do webhook no Asaas. Nenhuma cobrança real foi criada.

## Limites desta publicação

Esta publicação contém os ajustes independentes do Supabase e conserva o trial de 15 dias existente. Não inclui a proposta de mudar trial para 14 dias nem migração associada. O projeto permanece no Supabase, sem migração de infraestrutura.
