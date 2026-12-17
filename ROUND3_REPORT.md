# Metriflux — revisão 3 (17/12/2026)

## Pronto localmente

- Página inicial: corrigida a numeração repetida na abertura, reorganizadas as seções de problema, três passos, recursos e público, com grade 2 × 3 para segmentos. Rodapé escuro com marca grande e ano automático.
- Página `/planos.html`: comparação dos recursos e dos **preços vigentes**, sem alteração de valores no checkout.
- Identidade: ícone novo 128 px e favicon PNG transparente de 32 px derivados da logo original; logo de 320 px para a interface, reduzindo a transferência de 1,5 MB para cerca de 72 KB. Fontes Manrope e DM Sans hospedadas localmente para respeitar a CSP atual; licenças OFL incluídas.
- Trial: código e migração preparados para 14 dias somente no Individual mensal, uma ativação por `auth.uid()` entre workspaces. Trials existentes preservam o fim já registrado. **A migração ainda não foi aplicada na produção.**
- Webhook: em eventos de pagamento, busca a cobrança pelo ID na API do Asaas e usa valor, referência e estado atuais antes de chamar a RPC. Eventos obsoletos são ignorados. A comparação de token em tempo constante e a unicidade de `provider_event_id` já existiam.

## Evidência local

- `npm run build`: passou.
- `npm test`: 88 testes, 88 passaram. Novos testes verificam que o webhook ignora valor adulterado e evento de estado obsoleto.
- Inspeção com Edge via CDP: página inicial e planos renderizados em 390, 768 e 1440 px; `scrollWidth` não excedeu a largura da viewport. As duas fontes locais carregaram nas seis combinações. Capturas em `qa-screenshots/`.
- `git diff --check`: sem erro de whitespace.

## Dependências e limites

- **Supabase:** o conector não está disponível nesta conversa. Não foram executados `apply_migration`, consultas A×B nem verificação das configurações de Auth. A regra nova de trial não deve ser publicada antes da aplicação e da validação da migração.
- **Trial por pessoa:** a restrição implementada é por usuário autenticado (`auth.uid()`). Outra identidade criada com outro e-mail ainda pode iniciar um teste. Impedir isso por pessoa exige um identificador verificável, com decisão sobre coleta/validação de CPF e política de privacidade correspondente.
- **Preço por PIN:** aguarda aprovação de Victor. Proposta: manter Individual e Equipe até 4 com valores vigentes; para Equipe 5+, R$ 40 por PIN/mês nos três primeiros pagamentos, depois R$ 50 por PIN/mês, mínimo de 5; anual R$ 540 por PIN, desconto de 10% ante doze mensalidades padrão. Assinaturas existentes exigem regra explícita de preservação do preço contratado. **Nenhum preço foi trocado.** O plano atual 5+ segue sem limite fixo de colaboradores.
- **Segurança F1/F2/F3/F4/F6/F7:** a revisão de código encontrou RLS e leitura por membro nas tabelas centrais, PIN com `crypt()` e bloqueio fixo de 15 minutos, CSP sem `unsafe-inline` em `script-src` e respostas de API com `no-store`. Falta evidência da configuração viva do Supabase e teste A×B real. A RPC pública `reset_grafiflow_password_failures()` ainda permite limpar o próprio contador; o bloqueio de login por hook está documentado no código como indisponível no plano Free. Não declarar essas exigências concluídas sem teste no serviço.
- **CAPTCHA e rate limits:** exigem configuração no projeto Supabase e chaves do provedor de CAPTCHA. Nenhuma alteração desses controles foi aplicada.
- **Dados legais:** o material da página Termos/Privacidade continua dependente dos dados reais do responsável e contatos; não foram inventados.
- **Produção:** não houve deploy nesta rodada. Publicar agora faria a página prometer 14 dias enquanto o banco ainda pode conceder 15.

## Próximo gate

Conectar o Supabase de produção a esta conversa, comparar o histórico de migrações, executar a migração do trial em ambiente de teste, validar com duas contas, aplicar em produção e só então publicar. A mudança de preço aguarda aprovação explícita.
