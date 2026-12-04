# Agente de Assessment: histórico da conversa de criação

Registro da conversa entre Silvano Barbosa (Head de Produto GRS, Senior Sistemas) e Claude, de 03/12/2026 a 04/12/2026, que transformou o diagnóstico SPRD112 no produto **Agente de Assessment**. Serve para quem continuar o trabalho entender o que foi pedido, o que foi decidido e por quê.

Documentos relacionados:
- PRD para continuidade: `docs/prd-agente-assessment.md`
- Código: https://github.com/SilvanoSenior/agentassessment (branch `main`)
- Produto no ar: https://agente-assessment.vercel.app
- Página de especificação (catálogo, mitigações, arquitetura, log): https://claude.ai/artifact/XKCo1jUFYPWa8deAdvwTMk

---

## 1. Ponto de partida: análise do SPRD112

**Pedido:** analisar os arquivos SPRD112.GER e SPRD112.PDF, relatório do "Integrador SAM" usado como diagnóstico de migração do Ronda Senior XT para o Ronda Senior X.

**O que se constatou:**
- O SPRD112 é uma listagem de dados, não um diagnóstico. Mostra contagens e registros, mas não diz se o cliente pode migrar, o que bloqueia nem como corrigir.
- O comportamento real da migração está no código do Integrador SAM (repositório `senior-sistemas/snr-s-secure-integrador`, branch `develop`): carga inicial (FirstLoad, 37 serviços), StatusFirstLoad/LogFirstLoad, PendencyProcessor.

**Achados no código do integrador** que viraram verificações do catálogo:
- CPF duplicado não gera erro: o integrador liga o cadastro à pessoa do SAM que já tem o documento, ou seja, funde pessoas diferentes.
- Só migram dispositivos das categorias (CATMOD) 1, 3, 4, 5, 6 e 7. Bloqueio físico, central de incêndio, partição de alarmes e terminal de autoatendimento (2, 8, 9, 10, 11) ficam de fora.
- Fabricante biométrico GeoMock, LG, FaceId e "Outros" (FABBIO 2, 4, 10, 99) vira "sem fabricante".
- Tecnologia de leitora desconhecida vira código de barras.
- Nome de leitora limitado a 50 caracteres.
- Gerenciador Telemática cria leitora "fake".
- REP precisa de empresa, filial e CNPJ/CPF.
- Crachá sem número físico (R038HCH sem R069FIS) recebe a tecnologia padrão da configuração.
- Visitantes só migram com crachá ou autorização vigente (R090HCH/R097AIN).
- ASO e Treinamento de Segurança migram (R034DAC, R034PLA).
- Permissões R058PRM viram papéis com dispositivos; faixa horária depende de R034DAC.CONFAI.
- Situação de afastamento que bloqueia acesso (R038AFA/R010SIT.BLOACE), bloqueios temporários (R070BLO) e fluxo de marcações X → XT (R070ACC).

## 2. De relatório a facilitador

**Pedido do Silvano:** o relatório deveria dizer se o cliente pode ou não migrar, orientar ajustes, mostrar bloqueantes; ser um facilitador.

**Proposta:** veredito objetivo, catálogo versionado de verificações com severidade, roteiro de correção por item, separação entre bloqueio técnico e diferença de função.

## 3. "O mais robusto possível"

**Pedido:** análise completa do que existe no XT e não existe no X e está em uso pelo cliente, mais o mapeamento das customizações do cliente, independente do esforço.

**Decisões do Silvano:**
1. O catálogo vira uma página com abas; uma aba é o catálogo e é lá que se define o que é bloqueante.
2. Diferença de função é decisão do cliente, não bloqueio.
3. A simulação da carga no integrador (dry-run) cabe no roadmap.

**Entregue:** página de especificação com abas (visão, catálogo, gap funcional, customizações, mitigações, como roda, execução, log, distribuição, saída, plano, fontes).

**Catálogo 2026.12.0:** 51 verificações:
- por nível: 14 bloqueantes (B), 12 decisão do cliente (D), 17 atenção (A) e 8 informativas (I);
- por origem: 18 medidas pelo coletor e 33 respondidas pelo consultor;
- 20 itens de gap funcional XT × X e 10 tipos de customização mapeados.

**Regra do veredito:**
- bloqueante com ocorrência → **Não apto**;
- verificação sem resposta → **Incompleto**;
- decisão do cliente sem registro → **Não apto (decisões)**;
- decisões registradas → **Apto com ressalvas**;
- só atenção ou informativo → **Apto**.

Exceção à regra "diferença de função não bloqueia": obrigação legal (ex.: recinto alfandegado, G02) é bloqueante.

## 4. Ações mitigantes, LLM e log seguro

**Perguntas do Silvano:** dá para indicar ações mitigantes? Como o usuário roda o produto? Uma LLM poderia rodar e executar as sugestões? É preciso guardar log em segurança do assessment e do que for executado. Nome: **Agente de Assessment**.

**Respostas e decisões:**
- Cada verificação ganhou ação mitigante, responsável, base (fonte) e roteiro.
- **Graus de automação:**

  | Grau | O que significa | Itens |
  | --- | --- | --- |
  | N0 | Só humano | 10 |
  | N1 | O agente prepara | 23 |
  | N2 | Executa com 1 aprovação | 10 |
  | N3 | Executa com dupla aprovação | 4 |

- **Guardrails da LLM:**
  - a LLM não decide veredito, que é regra determinística do catálogo;
  - não escreve direto no banco do XT;
  - só executa ações do catálogo, com aprovação, em lote pequeno, com prévia e com reversão.
- **Log:** só-acréscimo, encadeado por hash (cada registro leva o hash do anterior); o banco recusa update, delete e truncate.

## 5. Como levar aos consultores

**Pedido:** a melhor forma de levar aos consultores; landing page explicativa, botão para iniciar o assessment, coleta de dados, registro de quem rodou, onde, data, hora, duração e finalização da entrega.

**Desenho adotado:**
- Portal web: landing page explicativa, login, fluxo em 6 etapas:
  1. cliente e ambiente;
  2. autorização do responsável do cliente;
  3. coleta;
  4. verificações manuais;
  5. veredito e decisões;
  6. entrega.
- Coletor que roda na rede do cliente e envia só contagens (nome, CPF e documento não saem).
- Aceite do cliente por link: só então a rodada fica "aceita".

## 6. Construção e publicação

**Pedido:** usar o SDS web Senior, código no GitHub, Vercel e Supabase na conta silvano.barbosa@senior.com.br.

**O que aconteceu:**
- Código feito em Next.js 15 com tokens do Senior Design System (tema claro, Open Sans/Inter, azul #428BCA, painéis sem raio e sem sombra, Font Awesome Free 6.7.2).
- Supabase criado (projeto `agente-assessment`, São Paulo) com schema, RLS e log encadeado. Testado no banco: alterar ou apagar evento é recusado; verificação da cadeia confere.
- Vercel criada (projeto `agente-assessment`, região gru1). Proteção de login da Vercel desligada, porque o coletor e o link de aceite precisam de acesso público.

**Obstáculos e como foram resolvidos:**
- O push para o GitHub foi recusado até o Silvano instalar o app do Claude na conta SilvanoSenior. Repositório final: `SilvanoSenior/agentassessment`.
- A Vercel não enxergava o GitHub até o Silvano instalar o app da Vercel.
- Depois, o projeto da Vercel foi ligado ao repositório em Settings › Git; o deploy automático foi confirmado com um push.
- A chave `service_role` do Supabase foi cadastrada pelo próprio Silvano na Vercel como Sensitive, só para produção. Ela nunca passou pelo chat.

**Alerta registrado:** a chave `service_role` estava em texto puro num arquivo local (`acessos.txt`). Recomendado apagar dali e, se tiver circulado, gerar outra.

## 7. Usuários por convite, observabilidade e coletor para download

**Pedido:**
- tela de observabilidade do uso da ferramenta;
- criação dos usuários pelo administrador;
- o usuário baixa, roda e salva os resultados do assessment na ferramenta, com tudo registrado (cliente, dia, hora etc.), e o administrador vê tudo na observabilidade;
- e-mails de acesso enviados manualmente, com link válido por 72 horas para a pessoa criar a senha.

**Entregue (v0.2):**
- Acesso só por convite:
  - link de 72 horas, de uso único (só o hash do token fica no banco);
  - a pessoa cria a senha e entra; depois, e-mail e senha;
  - perfil criado fora do convite nasce inativo.
- Tela **Usuários**:
  - criar usuário (nome, e-mail, papel consultor/administrador);
  - texto do e-mail pronto para copiar ou abrir no cliente de e-mail;
  - gerar link de senha (esqueceu a senha), revogar links;
  - desativar/reativar (corta na hora: perfil inativo + ban no Supabase Auth), alterar papel.
- Tela **Observabilidade**:
  - filtros: período, consultor, status e veredito;
  - indicadores: iniciados, clientes, concluídos, entregues, taxa de aceite, tempos médios, usuários que usaram, logins, coletores baixados, logins recusados;
  - distribuição por veredito, status e modo de coleta; uso por consultor; tabela de assessments; atividade recente;
  - exportação CSV.
- **Registro de atividade da ferramenta**, só-acréscimo e encadeado por hash: login, login recusado, convites, senha definida, desativação, papel, download do coletor, importação, exportação.
- **Coletor:**
  - download em .zip pela tela (registrado);
  - comando pronto para Windows/Linux;
  - modo sem internet com importação do arquivo na tela (hash no log; pacote repetido é recusado).
- Login por link mágico de e-mail foi removido. Com isso, a ferramenta não depende mais do envio de e-mail do Supabase.
- A regra de domínio de e-mail deixou de valer: o controle passou a ser o convite.

**Primeiro uso real (03/12/2026, 12:14–12:15):** Silvano criou a senha pelo convite de administrador, entrou e gerou o primeiro convite para outra pessoa. Sem erros nos logs.

**Ajustes feitos pelo Silvano:**
- desligou o cadastro público no Supabase Auth;
- ligou o deploy automático do repositório na Vercel.

## 8. O produto lê o CFG da instalação Senior?

**Resposta:** não. O coletor recebe pela linha de comando a conexão com o banco, o tipo de banco e a versão do XT; nome da máquina e sistema operacional ele pega sozinho.

**Proposta registrada (não implementada):**
- ler do CFG só o que não é segredo (servidor, porta, base, tipo de banco, versão);
- pedir usuário e senha só leitura ao consultor;
- se não entender o CFG, cair no modo atual.

**Por que não ler a senha do CFG:**
- normalmente é criptografada pela Senior;
- é credencial da aplicação, que escreve no banco;
- decifrá-la numa ferramenta distribuída é risco de segurança;
- quebraria a garantia de usuário só leitura.

**Pré-requisito:** um CFG de exemplo (com senha apagada), o caminho padrão do arquivo e a confirmação do time técnico do Ronda XT sobre o formato entre versões.

---

## Linha do tempo das versões

| Data | Commit | O que entrou |
| --- | --- | --- |
| 03/12/2026 | a985dcd | Portal, motor de regras, coletor (18 consultas), schema Supabase com log encadeado |
| 03/12/2026 | 05d3358 | Usuários por convite, observabilidade, atividade encadeada, coletor para download, importação offline |
| 03/12/2026 | 0c62069 | Documentação de acesso e observabilidade; remoção da regra de domínio |

## Preferências de trabalho do Silvano observadas na conversa

- Respostas diretas, críticas, sem concordância automática; apontar riscos e propor correção concreta.
- Fontes oficiais com referência.
- pt-BR.
- Padrão visual SDS Senior.
- Robustez acima de velocidade quando ele pede ("independente do esforço").

## Pendências no fim da conversa

Ver seção "Backlog" do PRD. Em resumo:
- validar as 18 consultas do coletor numa base real do Ronda XT (SQL Server e Oracle);
- teste ponta a ponta com um consultor convidado;
- leitura do CFG (aguarda arquivo de exemplo);
- simulação da carga no Integrador SAM;
- agente LLM e executor de ações (fases 3 e 4);
- questões em aberto de governança: responsável pelo catálogo, retenção do log, papéis de aprovação.
