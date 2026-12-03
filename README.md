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

## Configuração

Variáveis (Vercel):

| Variável | Uso |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL do projeto Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Chave pública |
| `SUPABASE_SERVICE_ROLE_KEY` | Só no servidor. Todas as gravações passam por aqui depois de checar o usuário |
| `ALLOWED_EMAIL_DOMAINS` | Domínios que podem entrar, ex. `senior.com.br` |
| `NEXT_PUBLIC_APP_URL` | URL pública, usada no link de aceite e no comando do coletor |

No Supabase (Authentication › URL Configuration): Site URL = URL do app; Redirect URLs = `<url>/auth/callback`.

## Coletor

Requisitos no servidor do cliente: Node.js 22, acesso ao banco do Ronda XT, usuário de banco só leitura.

```bash
cd coletor
npm install            # instala os drivers (mssql, oracledb, pg)
export COLETOR_CONEXAO="Server=host,1433;Database=ronda;User Id=leitor;Password=...;Encrypt=true;TrustServerCertificate=true;ApplicationIntent=ReadOnly"
node coletor.mjs --app https://<app> --assessment <id> --token <token> --banco sqlserver --versao-xt 6.10.4.90
```

O comando com assessment e token sai pronto na tela do assessment. O token vale 24 horas e é invalidado ao fim da coleta. O pacote de evidências fica em `coletor/saida/` e só o hash dele vai para o portal. Sem internet: `--somente-local`.

As 18 consultas do coletor são `SELECT COUNT(*)` sobre tabelas usadas pelo próprio Integrador SAM. Foram testadas em PostgreSQL com tabelas de exemplo; **ainda precisam ser validadas numa base real de cada banco** (SQL Server, Oracle). Consulta que falha volta como pendente e o consultor responde na tela.

## Desenvolvimento

```bash
npm install
cp .env.example .env.local   # preencha
npm run dev
npm test                     # motor de regras
```

## Pendências conhecidas

- Simulação da carga no integrador (dry-run): não existe ainda; quando existir, entra como nova origem `simulacao`.
- Agente com LLM e executor de ações: fases 3 e 4 da especificação.
- Consultas do coletor a validar em base real; L05 depende do significado de `TIPSIT` a confirmar.
- Envio de e-mail do link de aceite: hoje o consultor copia e envia.
