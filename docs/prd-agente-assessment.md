# PRD: Agente de Assessment (migração Ronda XT → Ronda X)

| Campo | Valor |
| --- | --- |
| Produto | Agente de Assessment |
| Dono do produto | Silvano Barbosa, Head de Produto GRS, Senior Sistemas |
| Versão do documento | 1.0, 04/12/2026 |
| Versão do produto | v0.2 (commit `0c62069`) |
| Catálogo de verificações | 2026.12.0 |
| Produção | https://agente-assessment.vercel.app |
| Código | https://github.com/SilvanoSenior/agentassessment (branch `main`) |
| Especificação navegável | https://claude.ai/artifact/XKCo1jUFYPWa8deAdvwTMk |
| Histórico de decisões | `docs/historico-conversa.md` |

---

## 1. Problema

O diagnóstico atual da migração do Ronda Senior XT para o Ronda Senior X é o relatório SPRD112, do Integrador SAM. Ele lista dados, mas não responde o que importa:
- o cliente pode migrar?
- o que bloqueia?
- como corrigir?
- o que o cliente perde em função?

O consultor interpreta o relatório na mão, cada um de um jeito. Problemas só aparecem na carga do integrador, quando o custo de corrigir é maior.

Exemplos de perdas silenciosas encontradas no código do integrador:
- CPF repetido funde pessoas diferentes;
- leitora de tecnologia desconhecida vira código de barras;
- dispositivos de bloqueio físico e central de incêndio simplesmente não migram.

## 2. Objetivo

Dar ao consultor, antes da carga, um **veredito objetivo e auditável** de prontidão para migrar, com:
- lista de bloqueantes e roteiro de correção de cada um;
- decisões que o cliente precisa tomar sobre diferenças de função, registradas com nome, cargo e data;
- mapeamento das customizações do cliente;
- registro inalterável de quem rodou, onde, quando, quanto tempo levou e quem do cliente autorizou e recebeu;
- visão gerencial do uso da ferramenta para a liderança.

### Métricas de sucesso (propostas, a validar com o dono do produto)
- % de migrações iniciadas com assessment "Apto" ou "Apto com ressalvas" aceito pelo cliente.
- Queda de pendências na carga inicial do integrador (StatusFirstLoad/LogFirstLoad) em clientes com assessment, comparados aos sem assessment.
- Tempo médio do assessment, da criação à conclusão.
- Taxa de aceite do cliente sobre os entregues.

## 3. Usuários

| Papel | O que faz |
| --- | --- |
| Consultor (implantação/serviços) | Cria o assessment, coleta, responde verificações manuais, registra decisões, entrega |
| Administrador | Tudo do consultor + cria usuários, gera links de acesso, desativa, vê a observabilidade, exporta |
| Responsável do cliente | Não tem login. Autoriza a coleta (registrado pelo consultor) e confirma o recebimento por link |
| Coletor | Programa que roda no servidor do cliente e envia contagens com token de uso único |

O papel `aprovador` existe no banco (`perfis.papel`), mas ainda não é usado. Ele foi reservado para as ações N2/N3 da fase do executor.

## 4. Escopo entregue (v0.2)

### 4.1 Acesso
- Só por convite:
  - o administrador cria o usuário (nome, e-mail, papel) e recebe um link de 72 horas, de uso único;
  - a tela mostra assunto e texto do e-mail prontos; o envio é manual, por decisão do dono do produto;
  - a pessoa abre o link, cria a senha (mínimo 10 caracteres; força só informativa) e entra.
- Login por e-mail e senha. Esqueceu a senha: o administrador gera novo link; o anterior é revogado.
- Desativar: perfil `ativo = false` + ban no Supabase Auth + revogação de links abertos. A sessão aberta é cortada no próximo request.
- Perfil criado fora do convite nasce inativo. O cadastro público do Supabase Auth deve ficar desligado (já foi desligado).
- Não há restrição de domínio de e-mail. O convite é o controle, o que permite convidar parceiros.

### 4.2 Fluxo do assessment (6 etapas)
1. **Cliente e ambiente:** cliente, CNPJ, tenant, servidor, banco, versões.
2. **Autorização:** nome e e-mail do responsável do cliente que autorizou a coleta.
3. **Coleta**, por um de três modos (gravado em `ambiente.modo`):
   - **Coletor online:** o consultor baixa o .zip, gera o comando com token de 24 h e de uso único e roda no servidor do cliente. O resultado volta sozinho; a tela se atualiza a cada 5 s.
   - **Importado:** o coletor roda com `--somente-local` (servidor sem internet); o consultor importa o `pacote-*.json` na tela. O hash do arquivo vai para o log; pacote repetido é recusado.
   - **Demonstração:** números da base de teste do SPRD112, marcados como demonstração.
4. **Verificações manuais:** as 33 verificações que o coletor não mede, mais as do coletor que voltaram nulas.
5. **Veredito e decisões:** veredito calculado, bloqueantes com roteiro, registro das decisões do cliente (alternativa, nome, cargo, data).
6. **Entrega:** gera link de aceite; o cliente confirma o recebimento; o status vai para `aceito`.

### 4.3 Observabilidade (administrador)
- **Filtros na URL:** período (7, 30, 90, 365 dias, tudo), consultor, status, veredito.
- **Indicadores:**
  - assessments iniciados e clientes distintos;
  - concluídos, entregues e taxa de aceite;
  - tempo médio até concluir, de coleta e até o aceite;
  - usuários que usaram no período e logins;
  - coletores baixados e logins recusados.
- **Distribuições:** veredito, status, modo de coleta.
- **Uso por consultor:** logins, assessments, concluídos, aceitos, último assessment, último acesso.
- **Tabela de assessments:** paginação de 20, link para o detalhe.
- **Atividade recente:** mescla a atividade da ferramenta com os eventos dos assessments.
- **Exportação CSV** (`;`, BOM UTF-8, neutraliza fórmulas).

### 4.4 Registro inalterável
- `eventos`: log por assessment. Cada registro tem `seq`, `hash_anterior` e `hash`. Update, delete e truncate são bloqueados por gatilho. `verificar_cadeia(id)` recalcula a cadeia e a tela mostra o resultado.
- `atividades`: log geral da ferramenta, com a mesma técnica. Registra login, login recusado, convite criado ou revogado, senha definida, usuário desativado ou reativado, papel alterado, coletor baixado, pacote importado, exportação.

### 4.5 Catálogo e regras
- Catálogo versionado em `lib/catalog.ts` (gerado a partir da especificação), com 51 verificações (tabela no Anexo A). Campos: `id, nivel, dominio, verificacao, porque, acao, quem, base, automacao, origem, roteiro`.
- Motor de regras determinístico em `lib/rules.ts`, sem IA:
  - B com ocorrência → `nao_apto`;
  - verificação pendente → `incompleto`;
  - D sem decisão → `nao_apto_decisoes`;
  - D decidido → `apto_ressalvas`;
  - senão → `apto`.
- Também no catálogo: 20 itens de gap funcional XT × X, 10 tipos de customização e 10 ações mitigantes catalogadas.

### 4.6 Coletor
- Node.js 22, drivers `mssql`, `oracledb` (modo thin) e `pg`.
- 18 consultas `SELECT COUNT(*)`, sessão só leitura. Nenhum nome, CPF ou documento sai do banco.
- Conexão por `--conexao` ou pela variável `COLETOR_CONEXAO` (recomendado).
- O pacote de evidências fica em `saida/`; só o hash vai para o portal.
- O .zip é montado na hora a partir de `coletor/`. O `scripts/embutir-coletor.mjs` roda no `prebuild` e gera `lib/coletor-arquivos.ts`.
- **As consultas foram testadas só em PostgreSQL com tabelas de exemplo.**

## 5. Fora do escopo atual

| Item | Situação |
| --- | --- |
| Simulação da carga no Integrador SAM (dry-run) | No roadmap. Entrará como `origem = 'simulacao'` em `resultados` |
| Agente LLM que lê o resultado e prepara correções | Especificado (graus N0–N3), não implementado |
| Executor de ações no XT | Especificado, não implementado. Depende de serviços oficiais de escrita do XT |
| Leitura do CFG da instalação Senior | Proposta registrada (seção 9.3), aguarda arquivo de exemplo |
| Envio automático de e-mail | Fora por decisão. Convites e aceite são enviados manualmente |
| Multi-idioma | Só pt-BR |

## 6. Arquitetura

```
Navegador (consultor/admin) ──► Next.js 15 na Vercel (gru1) ──► Supabase (sa-east-1)
                                   │  Server Components / Server Actions        Postgres + Auth
                                   │  service role só no servidor               RLS: usuário só lê
Coletor (servidor do cliente) ─HTTPS─► /api/coletor (token Bearer de uso único)
Cliente (sem login) ──────────────► /aceite/<token>
Convidado ────────────────────────► /convite/<token>
```

- **Stack:**
  - Next.js 15.5 (App Router), React 19.1, TypeScript;
  - `@supabase/ssr` 0.12, `@supabase/supabase-js` 2.120, `zod` 3.25;
  - Font Awesome Free 6.7.2; tokens do SDS em `app/sds-tokens.css`.
- **Princípio de segurança:**
  - todo acesso ao banco que grava passa pelo servidor com `SUPABASE_SERVICE_ROLE_KEY`, depois de checar o usuário (`lib/acesso.ts`);
  - o papel `authenticated` só tem `SELECT` com RLS; insert/update/delete foram revogados de `anon` e `authenticated`;
  - tokens (convite, coletor, aceite) são gerados com 32 bytes aleatórios; no banco fica só o SHA-256.
- **UI:**
  - Senior Design System: tema claro, Open Sans (Inter só em títulos), azul `#428BCA`, painéis sem raio e sem sombra;
  - Navbar de 64 px `#454545` com marca `#009999`, Topbar de 64 px;
  - botões em sentence case, Cancelar à esquerda, um primário por área.

### 6.1 Mapa do código

| Caminho | Responsabilidade |
| --- | --- |
| `app/page.tsx` | Landing page |
| `app/login/` | Login por e-mail e senha |
| `app/convite/[token]/` | Criação/redefinição de senha pelo link |
| `app/aceite/[token]/` | Confirmação de recebimento pelo cliente |
| `app/(app)/layout.tsx` | Casca (Navbar/Topbar); exige usuário ativo |
| `app/(app)/assessments/` | Lista, novo, detalhe e server actions do fluxo |
| `app/(app)/catalogo/` | Catálogo com filtros |
| `app/(app)/admin/usuarios/` | Gestão de usuários e links |
| `app/(app)/admin/observabilidade/` | Painel de uso |
| `app/(app)/admin/actions.ts` | Server actions de administração |
| `app/api/coletor/route.ts` | API do coletor (iniciar, resultados, erro) |
| `app/api/coletor/pacote/route.ts` | Download do .zip do coletor |
| `app/api/admin/exportar/route.ts` | CSV da observabilidade |
| `middleware.ts` | Renova sessão; protege `/assessments`, `/catalogo`, `/admin` |
| `lib/acesso.ts` | `usuarioAtivo`, `exigirUsuario`, `exigirAdmin`, `usuarioOuErro`, `adminOuErro` |
| `lib/catalog.ts` | Catálogo (gerado; não editar à mão sem atualizar a especificação) |
| `lib/rules.ts` | Motor de veredito |
| `lib/servico.ts` | Carregar, recalcular, gravar resultados, etapas |
| `lib/coleta.ts` | Validação do pacote e `finalizarColeta` (usado pela API e pela importação) |
| `lib/convites.ts` | Criar e ler convites (72 h) |
| `lib/eventos.ts` / `lib/atividades.ts` | Escrita nos logs encadeados |
| `lib/observabilidade.ts` | Filtros e consulta da observabilidade |
| `lib/zip.ts` | Gerador de .zip sem dependência |
| `coletor/` | Coletor (CLI Node) |
| `supabase/migrations/` | 0001 schema/RLS/log, 0002 perfil automático, 0003 convites/atividades/perfil ativo |
| `tests/` | `rules.test.ts` (5 testes), `zip.test.ts` (2 testes) |

### 6.2 Modelo de dados

| Tabela | Conteúdo | Escrita |
| --- | --- | --- |
| `perfis` | id (auth.users), email, nome, papel (consultor/aprovador/admin), ativo, ativado_em, desativado_em, ultimo_acesso_em, convidado_por_email | Gatilho em `auth.users` (nasce inativo) + servidor |
| `convites` | email, nome, papel, motivo (novo/redefinir), token_hash, criado_por(_email), expira_em, usado_em, revogado_em, usuario_id | Servidor |
| `assessments` | codigo, cliente_nome/cnpj, tenant, status, catalogo_versao, ambiente (jsonb, inclui `modo`), responsavel_*, datas de cada marco, veredito, contagens, pacote_hash, coletor_token_hash/expira, aceite_token_hash | Servidor |
| `etapas` | etapa, status, início, fim, duracao_ms, detalhe | Servidor |
| `resultados` | (assessment_id, verificacao_id) PK, contagem, origem (coletor/manual/simulacao), detalhe | Servidor (upsert: o histórico fica nos eventos) |
| `decisoes` | verificacao_id, alternativa, decidido_por_nome/cargo, decidido_em | Servidor |
| `eventos` | seq, ator_tipo (consultor/coletor/cliente/sistema/agente), ator_email, tipo, dados, hash_anterior, hash | Só inserção, encadeado |
| `atividades` | ator_email, tipo, assessment_id, dados, hash_anterior, hash | Só inserção, encadeado |

Funções:
- `eh_admin()`, usada pela RLS;
- `verificar_cadeia(uuid)`;
- `evento_hash(...)`;
- gatilhos `eventos_antes_inserir`, `atividades_antes_inserir`, `bloquear_alteracao`, `criar_perfil`.

**Status do assessment:** `rascunho → autorizado → coletando → concluido → entregue → aceito` (e `cancelado`, ainda sem tela).

### 6.3 API do coletor (`POST /api/coletor`, `Authorization: Bearer <token>`)

| Ação | Corpo | Efeito |
| --- | --- | --- |
| `iniciar` | `assessment_id`, `ambiente` | status `coletando`, abre etapa `coleta`, devolve `etapa_id` e a lista de verificações |
| `resultados` | `assessment_id`, `etapa_id`, `resultados[]`, `pacote_hash` | Grava só ids de origem `coletor`, fecha a etapa, roda as regras, status `concluido`, invalida o token |
| `erro` | `assessment_id`, `etapa_id?`, `mensagem` | Fecha a etapa com erro e registra o evento |

O token vale 24 horas. A rota confere se a `etapa_id` pertence ao assessment.

## 7. Operação

### 7.1 Ambientes e contas
- **Vercel:** projeto `agente-assessment`, time `silvanobarbosa-2966` (conta silvano.barbosa@senior.com.br), região `gru1`, ligado ao GitHub. Push na `main` publica em produção.
- **Supabase:** projeto `agente-assessment` (ref `zelxpbutbqhsfofwemvx`, `sa-east-1`).
- **GitHub:** `SilvanoSenior/agentassessment`. Têm acesso os apps do Claude e da Vercel.

### 7.2 Variáveis (Vercel)

| Variável | Uso |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL do Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Chave pública (hoje a anon legada em JWT) |
| `SUPABASE_SERVICE_ROLE_KEY` | Sensitive, **só Production**. Deploys de Preview gravam com erro sem ela |
| `NEXT_PUBLIC_APP_URL` | Opcional; sem ela, os links usam o host da requisição |

### 7.3 Rodar local

```bash
npm install
cp .env.example .env.local      # preencher as 3 variáveis do Supabase
npm run dev
npm run lint                    # tsc --noEmit
npm test                        # node --test (regras e zip)
npm run build                   # roda embutir-coletor no prebuild
```

Migrações: aplicar em ordem os arquivos de `supabase/migrations/`, pelo SQL Editor do Supabase ou pela CLI. Não há seed. O primeiro administrador nasce de um convite inserido direto no banco (`convites` com `papel = 'admin'` e o SHA-256 do token).

### 7.4 Testes existentes e lacunas
- Existem 7 testes unitários: motor de regras e .zip.
- Foi verificado manualmente:
  - páginas públicas em produção;
  - convite de administrador funcionando;
  - bloqueio de update nos logs;
  - cadeia de hash.
- **Não há teste automatizado de ponta a ponta** (login, fluxo completo, observabilidade, importação).

## 8. Requisitos não funcionais

| Tema | Requisito atual |
| --- | --- |
| Privacidade (LGPD) | Coletor envia só contagens. No portal ficam nome e e-mail do responsável do cliente, nomes de quem decidiu e e-mails dos consultores |
| Integridade | Logs só-acréscimo encadeados por hash; a verificação da cadeia aparece na tela do assessment |
| Disponibilidade | Vercel + Supabase gerenciados; sem SLA definido |
| Segurança | Service role só no servidor; RLS só leitura; tokens com hash; cabeçalhos de segurança em `next.config.mjs`; CSV protegido contra injeção de fórmula |
| Volume | A observabilidade lê até 5.000 assessments e 3.000 atividades por consulta e agrega em memória |

## 9. Backlog priorizado para o próximo dev

### P0: antes de abrir para todos os consultores

**1. Validar as 18 consultas do coletor em base real**
- Onde: SQL Server e Oracle de homologação do Ronda XT.
- Critério de aceite:
  - cada consulta roda sem erro nas versões em campo;
  - os números batem com uma conferência manual em pelo menos 1 base por banco;
  - L05 tem o significado de `TIPSIT` confirmado.

**2. Teste ponta a ponta com um consultor convidado**
- Caminho: convite → senha → assessment → download → coleta (online e importada) → manuais → decisões → entrega → aceite → observabilidade → CSV.
- Critério de aceite: o caminho completo sem erro nos logs da Vercel; os indicadores refletem a rodada.

**3. Testes automatizados de fluxo**
- Playwright contra um Supabase de teste, cobrindo login, convite, criação de assessment, demonstração, importação e permissões (consultor não vê admin; usuário inativo é barrado).

**4. Retenção e LGPD do log**
- Definir com o jurídico: prazo de guarda, exclusão de dados pessoais do responsável do cliente, base legal.
- Atenção: o log é só-acréscimo. A exclusão de dados pessoais precisa de desenho próprio (por exemplo, pseudonimizar em tabela separada).

### P1: valor imediato

**5. Leitura do CFG da instalação**
- Ler só dados não secretos (servidor, porta, base, tipo, versão do XT) e montar a conexão.
- Usuário e senha só leitura continuam pedidos ao consultor.
- Fallback: modo atual.
- Bloqueado por: CFG de exemplo, caminho padrão, confirmação do formato pelo time técnico do Ronda XT.

**6. Versão do XT obrigatória**
- Hoje é opcional e pode ficar vazia.
- Vem do CFG (item 5) ou é exigida na etapa 1.

**7. Relatório final exportável**
- PDF ou documento do veredito, com bloqueantes, roteiros, decisões e hash do log, para anexar ao projeto de implantação.

**8. Cancelar assessment**
- O status `cancelado` existe, mas não há ação nem tela.

**9. Papel somente leitura**
- Para liderança ou PMO verem tudo sem operar. Hoje o administrador opera qualquer assessment.

### P2: roadmap do produto

**10. Simulação da carga no Integrador SAM**
- Rodar o FirstLoad em modo dry-run e gravar resultados com `origem = 'simulacao'`.
- Dono técnico: time do `snr-s-secure-integrador`.

**11. Agente LLM (fase 3)**
- Lê o assessment e prepara roteiros e lotes de correção (N1).
- Não decide veredito.

**12. Executor de ações (fase 4)**
- Ações N2/N3 com aprovação simples/dupla (papel `aprovador`), prévia, lote pequeno, reversão e registro em `eventos` com `ator_tipo = 'agente'`.
- Depende de serviços oficiais de escrita do XT.

**13. Versionamento do catálogo pela tela**
- Hoje mudar o catálogo é mudar código. Definir o responsável pelo catálogo antes.

### Dívida técnica conhecida
- `verificar_cadeia()` é `SECURITY DEFINER` e qualquer usuário logado pode chamá-la para qualquer assessment. Expõe só íntegro/posição, sem conteúdo. Restringir ao dono ou admin se necessário.
- `resultados` é sobrescrito por upsert; a trilha completa só existe nos `eventos`.
- Observabilidade agrega em memória: migrar para views/RPCs agregadas no Postgres quando passar de alguns milhares de assessments.
- `login_recusado` registra qualquer tentativa: considerar rate limit próprio para não inflar `atividades`.
- Chave anon legada (JWT): migrar para a publishable key do Supabase.
- Servidor do cliente sem internet precisa dos drivers de banco copiados (`node_modules`), porque `npm install` não roda offline. Avaliar empacotar binário único (Node SEA ou pkg) com os drivers.

## 10. Questões em aberto (decisão do dono do produto)
1. Quem é o responsável pelo catálogo e pelo processo de mudança de versão?
2. Onde o agente LLM roda: nuvem Senior, tenant do cliente ou Claude?
3. Quais serviços oficiais de escrita do XT o executor pode usar?
4. Quem aprova ações N2 e N3?
5. Retenção do log (jurídico).
6. Relação com o agente on-premises da Central Operacional (telemetria XT): o coletor pode virar módulo dele?
7. Casos de regra a confirmar com o produto Ronda X:
   - leitora com direção nula;
   - faixa horária da permissão;
   - visitante sem documento.

## 11. Riscos

| Risco | Impacto | Mitigação |
| --- | --- | --- |
| Consultas do coletor erradas em base real | Veredito errado; perda de confiança | P0 item 1; consulta que falha volta como pendente e vira resposta manual |
| Catálogo desatualizado frente a novas versões do integrador ou do Ronda X | Bloqueantes falsos ou não detectados | Versão do catálogo gravada em cada assessment; definir responsável (questão 1) |
| Consultor usa o modo demonstração como se fosse real | Relatório sem valor | Modo gravado e visível na observabilidade; considerar bloquear entrega de demonstração |
| Chave service role exposta | Reescrita de dados | Só no servidor e na Vercel como Sensitive; trocar a chave se houver suspeita |
| Dependência de contas pessoais (Vercel/Supabase/GitHub do dono do produto) | Continuidade | Transferir para conta/organização corporativa antes de escalar |

---

## Anexo A: Catálogo 2026.12.0

Níveis: **B** bloqueante, **D** decisão do cliente, **A** atenção, **I** informativo. Origem: coletor ou manual. Automação: N0–N3 (— = não se aplica).

| Id | Nível | Domínio | Verificação | Origem | Automação |
| --- | --- | --- | --- | --- | --- |
| P01 | B | Pessoas | Pessoas ativas sem CPF ou documento | coletor | N1 |
| P02 | B | Pessoas | CPF repetido em cadastros ativos. Separar: mesma pessoa em dois vínculos (normal) × pessoas diferentes (erro). | coletor | N1 |
| P03 | B | Pessoas | Visitantes com crachá ou autorização vigente e sem documento (R090VIS, R090HCH, R097AIN) | manual | N1 |
| P04 | I | Pessoas | Visitantes sem crachá ou autorização vigente | manual | N1 |
| P05 | A | Pessoas | Nomes genéricos ou de teste em cadastros ativos (ex.: "Admissão 01/04/2005") | manual | N3 |
| P06 | A | Pessoas | Alunos, responsáveis, pacientes e pessoas não gratas ativos (contagem por tipo) | manual | N1 |
| P07 | I | Pessoas | Pessoas com foto (contagem e tamanho total) | manual | N1 |
| C01 | B | Credenciais | Crachás ativos sem número físico vigente (R038HCH sem R069FIS), quando o cliente usa mais de uma tecnologia | coletor | N3 |
| C02 | A | Credenciais | Tecnologias de crachá em uso (distintos R069FIS.TECCRA) | coletor | N2 |
| C03 | I | Credenciais | Crachás de colaboradores demitidos | coletor | — |
| C04 | A | Credenciais | Crachás provisórios em uso | manual | N2 |
| C05 | D | Credenciais | Crachá mestre em uso | manual | N0 |
| C06 | A | Credenciais | Credenciais de veículo ativas | manual | N1 |
| C07 | B | Credenciais | Leitoras biométricas de fabricante GeoMock, LG, FaceId ou "Outros" | coletor | N0 |
| C08 | A | Credenciais | Pessoas com biometria por fabricante de template | manual | N1 |
| D01 | D | Dispositivos | Dispositivos ativos de bloqueio físico, central de incêndio, partição de alarmes ou terminal de autoatendimento | coletor | N0 |
| D02 | B | Dispositivos | Dispositivo cujo pai está inativo ou não integrável | coletor | N2 |
| D03 | B | Dispositivos | Dispositivo sem local físico, ou com local físico sem associação no integrador | coletor | N2 |
| D04 | B | Dispositivos | Leitora sem direção: sem ambiente sensível, sem direção e sem local de entrada/saída | coletor | N2 |
| D05 | B | Dispositivos | Leitora com tecnologia fora de barras, proximidade, smart card, biométrico ou teclado | coletor | N2 |
| D06 | B | Dispositivos | Modelo ou fabricante fora da lista de homologação do Ronda X | manual | N0 |
| D07 | B | Dispositivos | REP sem empresa, filial ou CNPJ/CPF no local físico | manual | N1 |
| D08 | A | Dispositivos | Nome de leitora com mais de 50 caracteres | coletor | N2 |
| D09 | I | Dispositivos | Gerenciadores Telemática | coletor | — |
| D10 | I | Dispositivos | Dispositivos inativos ou fora do modo de comunicação suportado | coletor | N1 |
| D11 | A | Dispositivos | Câmeras e servidores de CFTV | manual | N1 |
| L01 | B | Locais e regras | Locais físicos sem associação no integrador | manual | N2 |
| L02 | A | Locais e regras | Permissões sem dispositivo | manual | N1 |
| L03 | B | Locais e regras | Permissões com faixa horária | manual | N3 |
| L04 | A | Locais e regras | Colaboradores com controle de faixa (R034DAC.CONFAI > 0) | coletor | N1 |
| L05 | A | Locais e regras | Situações de afastamento que bloqueiam acesso (R010SIT.BLOACE) | coletor | N1 |
| L06 | I | Locais e regras | Bloqueios temporários abertos (R070BLO) | coletor | — |
| L07 | I | Locais e regras | Validade de ASO e Treinamento de Segurança (R034DAC, R034PLA) | coletor | — |
| L08 | A | Locais e regras | Tipos de visita com procedimentos fora dos 8 padrão | manual | N2 |
| L09 | A | Locais e regras | Usuários do XT que operam o sistema | manual | N3 |
| K01 | A | Coexistência | Ponto e HCM que leem marcações do XT | manual | N0 |
| K02 | D | Coexistência | Histórico de acessos do XT (volume e período) | manual | N0 |
| K03 | I | Coexistência | Plano de corte por dispositivo | manual | N1 |
| K04 | A | Coexistência | Versão do Ronda XT | manual | N1 |
| G01 | D | Gap funcional | Bloqueio por falta em uso (dias de falta configurados e pessoas controladas) | manual | N0 |
| G02 | B | Gap funcional | Recinto alfandegado (ADE Coana, Portaria RFB 143, BDCC) em uso | manual | N0 |
| G03 | D | Gap funcional | Outras funções sem equivalente encontrado (ver aba Gap) | manual | N0 |
| G04 | A | Gap funcional | E-mail por tipo de incidente configurado | manual | N2 |
| X01 | D | Customização | Regras LSP por processo | manual | N1 |
| X02 | D | Customização | Regras LSP por evento de tela | manual | N1 |
| X03 | D | Customização | Processos automáticos de regra ou SQL | manual | N1 |
| X04 | A | Customização | Validação de acesso customizada (REST/SOAP) na Concentradora | manual | N1 |
| X05 | D | Customização | Relatórios customizados (sem contar SPRD*) | manual | N1 |
| X06 | D | Customização | Layouts de importação/exportação customizados | manual | N1 |
| X07 | D | Customização | Telas do Gerador de Telas (SGI) e campos de usuário | manual | N1 |
| X08 | D | Customização | Integrações de terceiros que leem ou gravam direto na base do XT | manual | N0 |

Detalhe completo de cada verificação (por que importa, ação, responsável, base, roteiro): `lib/catalog.ts` e a especificação navegável.

## Anexo B: Fontes
- Código do Integrador SAM: `senior-sistemas/snr-s-secure-integrador`, branch `develop` (FirstLoad, StatusFirstLoad, LogFirstLoad, PendencyProcessor).
- Documentação de implantação do Ronda X, seção de acesso (validações, créditos de acesso, notificação de acesso, validação customizada por URL).
- Relatório SPRD112 (.GER e .PDF) fornecido pelo dono do produto.
