# Agente de Assessment

Diagnóstico de prontidão para migrar do Ronda Senior XT para o Ronda Senior X. Substitui o relatório SPRD112.

O consultor inicia um assessment, o responsável do cliente autoriza, o coletor roda na rede do cliente e envia só contagens, o motor de regras dá o veredito, o consultor registra as decisões do cliente e entrega; o cliente confirma o recebimento. Tudo fica num log só-acréscimo, encadeado por hash.

## Peças

| Peça | Onde | O que faz |
| --- | --- | --- |
| Portal (`app/`) | Vercel | Landing, login, assessments, catálogo, aceite do cliente |
| Motor de regras (`lib/rules.ts`) | Portal | Veredito determinístico a partir do catálogo, sem IA |
| Catálogo (`lib/catalog.ts`) | Portal | 51 verificações, nível, ação, grau de automação, origem |
| Coletor (`coletor/`) | Servidor do cliente | Conta, com usuário só leitura, e envia as contagens |
| Banco (`supabase/migrations/`) | Supabase | Dados, RLS e log encadeado |

## Veredito

1. Bloqueante com ocorrência → **Não apto**
2. Verificação sem resposta → **Incompleto**
3. Decisão do cliente sem registro → **Não apto**
4. Decisões registradas → **Apto com ressalvas**
5. Só atenção e informativo → **Apto**

## Log

`public.eventos` só aceita inserção. Um gatilho calcula `seq`, `hash_anterior` e `hash = sha256(anterior | assessment | seq | quando | ator | tipo | dados)`. Update, delete e truncate são recusados pelo banco. `public.verificar_cadeia(id)` recalcula a cadeia; a tela do assessment mostra o resultado.

Registrado por rodada: quem (consultor pelo login, responsável do cliente que autorizou e que recebeu), onde (cliente, tenant, servidor, banco, versões do XT, do integrador, do coletor e do catálogo), quando (cada etapa com início, fim e duração), o quê (contagens, hash do pacote de evidências, veredito, decisões) e a entrega (entregue, aceito, por quem).

Atividade da ferramenta (`public.atividades`): login, login recusado, link de acesso criado ou revogado, senha definida, usuário desativado ou reativado, papel alterado, coletor baixado, pacote importado e exportação. Mesma regra: só inserção, encadeada por hash.

## Acesso

Só por convite. O administrador cria o usuário em **Usuários**; a ferramenta gera um link de 72 horas e uso único (`/convite/<token>`, só o hash fica no banco) e mostra o texto do e-mail pronto. A pessoa cria a senha e entra; depois, e-mail e senha. Esqueceu a senha: o administrador gera um novo link. Desativar marca o perfil como inativo e bane o usuário no Supabase Auth.

Perfis criados fora do convite nascem inativos. Mantenha desligado o cadastro público no Supabase (Authentication › Sign In / Providers › Allow new users to sign up).

## Observabilidade

Tela **Observabilidade** (administrador): filtros por período, consultor, status e veredito; indicadores de uso, tempos médios, aceite, logins e downloads; distribuição por veredito, status e modo de coleta; uso por consultor; assessments; atividade recente; exportação CSV (`/api/admin/exportar`).

## Configuração

Variáveis (Vercel):

| Variável | Uso |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL do projeto Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Chave pública |
| `SUPABASE_SERVICE_ROLE_KEY` | Só no servidor. Todas as gravações passam por aqui depois de checar o usuário |
| `NEXT_PUBLIC_APP_URL` | Opcional. URL pública usada nos links; sem ela, vale o endereço da requisição |

## Coletor

O consultor baixa o coletor em .zip na tela do assessment (`/api/coletor/pacote`, exige login e fica registrado). O .zip é montado a partir de `coletor/` pelo `scripts/embutir-coletor.mjs`, que roda no `prebuild`.

Requisitos no servidor do cliente: Node.js 22, acesso ao banco do Ronda XT, usuário de banco só leitura.

```bash
cd coletor
npm install            # instala os drivers (mssql, oracledb, pg)
export COLETOR_CONEXAO="Server=host,1433;Database=ronda;User Id=leitor;Password=...;Encrypt=true;TrustServerCertificate=true;ApplicationIntent=ReadOnly"
node coletor.mjs --app https://<app> --assessment <id> --token <token> --banco sqlserver --versao-xt 6.10.4.90
```

O comando com assessment e token sai pronto na tela do assessment. O token vale 24 horas e é invalidado ao fim da coleta. O pacote de evidências fica em `saida/` e só o hash dele vai para o portal. Sem internet: `--somente-local --assessment <id>` e depois **Importar resultado do coletor** na tela (o hash do arquivo vai para o log; pacote repetido é recusado).

As 18 consultas do coletor são `SELECT COUNT(*)` sobre tabelas usadas pelo próprio Integrador SAM. Foram testadas em PostgreSQL com tabelas de exemplo; **ainda precisam ser validadas numa base real de cada banco** (SQL Server, Oracle). Consulta que falha volta como pendente e o consultor responde na tela.

## Desenvolvimento

```bash
npm install
cp .env.example .env.local   # preencha
npm run dev
npm test                     # motor de regras e .zip do coletor
```

## Pendências conhecidas

- Simulação da carga no integrador (dry-run): não existe ainda; quando existir, entra como nova origem `simulacao`.
- Agente com LLM e executor de ações: fases 3 e 4 da especificação.
- Consultas do coletor a validar em base real; L05 depende do significado de `TIPSIT` a confirmar.
- Envio de e-mail do link de aceite: hoje o consultor copia e envia.
