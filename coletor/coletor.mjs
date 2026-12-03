#!/usr/bin/env node
// Coletor on-premises do Agente de Assessment.
// Roda no servidor do cliente, lê o banco do Ronda XT com usuário só leitura,
// envia apenas contagens por verificação e guarda o pacote de evidências localmente.

import { createHash } from "node:crypto";
import { hostname, type as tipoSO, release } from "node:os";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { consultas, dialetos, montar } from "./consultas.mjs";

const VERSAO = "0.1.0";
const aqui = dirname(fileURLToPath(import.meta.url));

const { values: a } = parseArgs({
  options: {
    app: { type: "string" },
    assessment: { type: "string" },
    token: { type: "string" },
    banco: { type: "string" },
    conexao: { type: "string" },
    "versao-xt": { type: "string" },
    "somente-local": { type: "boolean", default: false },
    ajuda: { type: "boolean", default: false }
  }
});

if (a.ajuda || !a.banco) {
  console.log(`Uso:
  node coletor/coletor.mjs --app <url> --assessment <id> --token <token> --banco <sqlserver|oracle|postgresql> [--conexao "<conexão>"] [--versao-xt 6.10.x]

  A conexão também pode vir da variável COLETOR_CONEXAO (recomendado: não fica no histórico do terminal).
    sqlserver   "Server=host,1433;Database=ronda;User Id=leitor;Password=...;Encrypt=true;TrustServerCertificate=true;ApplicationIntent=ReadOnly"
    postgresql  "postgres://leitor:senha@host:5432/ronda"
    oracle      "leitor/senha@host:1521/servico"

  --somente-local  gera o pacote de evidências sem enviar (para servidor sem internet).
  Use um usuário de banco com permissão só de leitura.`);
  process.exit(a.ajuda ? 0 : 1);
}

const conexao = a.conexao ?? process.env.COLETOR_CONEXAO;
const dialeto = dialetos[a.banco];
if (!dialeto) sair(`Banco não suportado: ${a.banco}`);
if (!conexao) sair("Informe a conexão em --conexao ou na variável COLETOR_CONEXAO.");
if (!a["somente-local"] && !(a.app && a.assessment && a.token)) sair("Informe --app, --assessment e --token (gerados na tela do assessment).");

function sair(msg) { console.error(`Erro: ${msg}`); process.exit(1); }
const ms = (t) => Number(process.hrtime.bigint() - t) / 1e6;

async function api(corpo) {
  const r = await fetch(`${a.app.replace(/\/$/, "")}/api/coletor`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${a.token}` },
    body: JSON.stringify({ assessment_id: a.assessment, ...corpo })
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro ?? `HTTP ${r.status}`);
  return j;
}

async function conectar() {
  const somenteSelect = (sql) => { if (!/^\s*select\s/i.test(sql)) throw new Error("O coletor só executa SELECT."); };
  if (a.banco === "postgresql") {
    const { default: pg } = await import("pg").catch(() => sair("Instale o driver: npm i pg (dentro de coletor/)."));
    const c = new pg.Client({ connectionString: conexao });
    await c.connect();
    await c.query("SET SESSION CHARACTERISTICS AS TRANSACTION READ ONLY");
    return { contar: async (sql) => { somenteSelect(sql); const r = await c.query(sql); return Number(Object.values(r.rows[0])[0]); }, fechar: () => c.end() };
  }
  if (a.banco === "sqlserver") {
    const { default: mssql } = await import("mssql").catch(() => sair("Instale o driver: npm i mssql (dentro de coletor/)."));
    const pool = await mssql.connect(conexao);
    return { contar: async (sql) => { somenteSelect(sql); const r = await pool.request().query(sql); return Number(Object.values(r.recordset[0])[0]); }, fechar: () => pool.close() };
  }
  const { default: oracledb } = await import("oracledb").catch(() => sair("Instale o driver: npm i oracledb (dentro de coletor/)."));
  const m = conexao.match(/^([^/]+)\/(.+)@(.+)$/);
  if (!m) sair("Conexão Oracle no formato usuario/senha@host:porta/servico.");
  const c = await oracledb.getConnection({ user: m[1], password: m[2], connectString: m[3] });
  await c.execute("SET TRANSACTION READ ONLY");
  return { contar: async (sql) => { somenteSelect(sql); const r = await c.execute(sql); return Number(r.rows[0][0]); }, fechar: () => c.close() };
}

let etapaId;
try {
  const ambiente = { hostname: hostname().slice(0, 120), banco_tipo: a.banco, versao_coletor: VERSAO, sistema: `${tipoSO()} ${release()}`.slice(0, 80) };
  if (a["versao-xt"]) ambiente.versao_xt = a["versao-xt"];

  if (!a["somente-local"]) {
    const ini = await api({ acao: "iniciar", ambiente });
    etapaId = ini.etapa_id;
    console.log("Coleta iniciada e registrada no log.");
  }

  const db = await conectar();
  const brutos = {}; const detalhes = {};
  for (const [id, sql] of Object.entries(consultas(dialeto))) {
    const t = process.hrtime.bigint();
    try {
      brutos[id] = await db.contar(sql.replace(/\s+/g, " "));
      detalhes[id] = { duracao_ms: Math.round(ms(t)) };
      console.log(`  ${id.padEnd(16)} ${String(brutos[id]).padStart(8)}   ${detalhes[id].duracao_ms} ms`);
    } catch (e) {
      brutos[id] = null;
      detalhes[id] = { duracao_ms: Math.round(ms(t)), erro: String(e.message ?? e).slice(0, 300) };
      console.log(`  ${id.padEnd(16)}     erro   ${detalhes[id].erro}`);
    }
  }
  await db.fechar();

  const contagens = montar(brutos);
  const resultados = Object.entries(contagens).map(([verificacao_id, contagem]) => ({
    verificacao_id, contagem, ...(detalhes[verificacao_id] ?? detalhes.C01_SEM_FISICO ?? {})
  }));
  const pacote = { assessment_id: a.assessment ?? null, coletor: VERSAO, gerado_em: new Date().toISOString(), ambiente, resultados };
  const texto = JSON.stringify(pacote, null, 2);
  const hash = createHash("sha256").update(texto).digest("hex");
  const pasta = join(aqui, "saida");
  mkdirSync(pasta, { recursive: true });
  const arquivo = join(pasta, `pacote-${a.assessment ?? "local"}-${Date.now()}.json`);
  writeFileSync(arquivo, texto);
  console.log(`\nPacote de evidências salvo em ${arquivo}\nSHA-256 ${hash}`);

  if (!a["somente-local"]) {
    const r = await api({ acao: "resultados", etapa_id: etapaId, pacote_hash: hash, resultados });
    console.log(`Enviado. Veredito parcial: ${r.veredito}. Verificações pendentes: ${r.pendentes_manuais}. Continue na tela do assessment.`);
  }
} catch (e) {
  console.error(`Erro: ${e.message ?? e}`);
  if (!a["somente-local"] && a.app) await api({ acao: "erro", etapa_id: etapaId, mensagem: String(e.message ?? e).slice(0, 500) }).catch(() => {});
  process.exit(1);
}
