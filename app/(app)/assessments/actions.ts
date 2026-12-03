"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase/server.ts";
import { usuarioOuErro } from "@/lib/acesso.ts";
import { registrarAtividade } from "@/lib/atividades.ts";
import { PacoteColetor, finalizarColeta } from "@/lib/coleta.ts";
import { registrarEvento } from "@/lib/eventos.ts";
import { concluirEtapa, gravarResultados, iniciarEtapa, recalcular } from "@/lib/servico.ts";
import { CATALOGO, CATALOGO_VERSAO } from "@/lib/catalog.ts";
import { hashConteudo, hashToken, novoToken } from "@/lib/seguranca.ts";
import { env } from "@/lib/env.ts";
import { headers } from "next/headers";

async function consultor() {
  const u = await usuarioOuErro();
  return { id: u.id, email: u.email, papel: u.papel };
}

async function acessar(id: string) {
  const c = await consultor();
  const { data: a } = await supabaseAdmin().from("assessments").select("id, criado_por, status, veredito, cliente_nome").eq("id", id).single();
  if (!a) throw new Error("Assessment não encontrado.");
  if (a.criado_por !== c.id && c.papel !== "admin") throw new Error("Você não tem acesso a este assessment.");
  return { c, a, ator: { tipo: "consultor" as const, email: c.email } };
}

async function urlBase() {
  if (env.appUrl) return env.appUrl;
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
}

export type Resposta = { erro?: string; ok?: boolean; total?: number; token?: string; expira?: string; url?: string; id?: string; link?: string; veredito?: string } | undefined;

const texto = (max: number) => z.string().trim().max(max);

const NovoSchema = z.object({
  cliente_nome: texto(160).min(2, "Informe o cliente."),
  cliente_cnpj: texto(20).optional(),
  tenant: texto(120).optional(),
  servidor: texto(120).min(1, "Informe o servidor."),
  banco_tipo: z.enum(["sqlserver", "oracle", "postgresql"]),
  banco_nome: texto(120).optional(),
  versao_xt: texto(40).optional(),
  versao_integrador: texto(40).optional(),
  observacao: texto(500).optional()
});

export async function criarAssessment(_: Resposta, form: FormData): Promise<Resposta> {
  const c = await consultor();
  const p = NovoSchema.safeParse(Object.fromEntries(form));
  if (!p.success) return { erro: p.error.issues.map((i) => i.message).join(" ") };
  const d = p.data;
  const ambiente = {
    servidor: d.servidor, banco_tipo: d.banco_tipo, banco_nome: d.banco_nome || null,
    versao_xt: d.versao_xt || null, versao_integrador: d.versao_integrador || null, observacao: d.observacao || null
  };
  const { data, error } = await supabaseAdmin().from("assessments").insert({
    cliente_nome: d.cliente_nome, cliente_cnpj: d.cliente_cnpj || null, tenant: d.tenant || null,
    catalogo_versao: CATALOGO_VERSAO, ambiente, criado_por: c.id, criado_por_email: c.email
  }).select("id").single();
  if (error) return { erro: "Não foi possível criar o assessment. " + error.message };
  await registrarEvento(data.id, { tipo: "consultor", email: c.email }, "assessment_criado", {
    cliente: d.cliente_nome, cnpj: d.cliente_cnpj || null, tenant: d.tenant || null, ambiente, catalogo: CATALOGO_VERSAO
  });
  redirect(`/assessments/${data.id}`);
}

const AutorizarSchema = z.object({
  id: z.string().uuid(),
  responsavel_nome: texto(160).min(3, "Informe o nome do responsável."),
  responsavel_email: z.string().trim().email("E-mail do responsável inválido."),
  ciente: z.literal("on", { errorMap: () => ({ message: "O responsável precisa estar ciente da coleta." }) })
});

export async function autorizar(_: Resposta, form: FormData): Promise<Resposta> {
  const p = AutorizarSchema.safeParse(Object.fromEntries(form));
  if (!p.success) return { erro: p.error.issues.map((i) => i.message).join(" ") };
  const { a, ator } = await acessar(p.data.id);
  if (a.status !== "rascunho") return { erro: "Este assessment já foi autorizado." };
  const agora = new Date().toISOString();
  await supabaseAdmin().from("assessments").update({
    status: "autorizado", autorizado_em: agora,
    responsavel_nome: p.data.responsavel_nome, responsavel_email: p.data.responsavel_email.toLowerCase()
  }).eq("id", a.id);
  await registrarEvento(a.id, ator, "coleta_autorizada", {
    responsavel_nome: p.data.responsavel_nome, responsavel_email: p.data.responsavel_email.toLowerCase(),
    termo: "O responsável do cliente autorizou a coleta de contagens e chaves técnicas do Ronda XT, sem nome ou documento de pessoas."
  });
  revalidatePath(`/assessments/${a.id}`);
  return { ok: true };
}

export async function gerarTokenColetor(_: Resposta, form: FormData): Promise<Resposta> {
  const id = z.string().uuid().parse(form.get("id"));
  const { a, ator } = await acessar(id);
  if (!["autorizado", "coletando"].includes(a.status)) return { erro: "A coleta só pode ser iniciada depois da autorização e antes da conclusão." };
  const token = novoToken();
  const expira = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
  await supabaseAdmin().from("assessments").update({ coletor_token_hash: hashToken(token), coletor_token_expira: expira }).eq("id", id);
  await registrarEvento(id, ator, "token_coletor_gerado", { expira_em: expira });
  return { token, expira, url: await urlBase(), id };
}

// Valores da base de teste do SPRD112 (02/12/2026) para demonstrar o fluxo sem um XT real.
const DEMO: Record<string, number> = {
  P01: 25, P02: 3, C01: 0, C02: 1, C03: 0, C07: 0, D01: 0, D02: 0, D03: 0, D04: 7,
  D05: 0, D08: 0, D09: 1, D10: 0, L04: 0, L05: 2, L06: 0, L07: 1
};

export async function rodarDemonstracao(form: FormData) {
  const id = z.string().uuid().parse(form.get("id"));
  const { a, ator } = await acessar(id);
  if (!["autorizado", "coletando"].includes(a.status)) throw new Error("Estado inválido para a coleta.");
  const sb = supabaseAdmin();
  const { data: atual } = await sb.from("assessments").select("ambiente").eq("id", id).single();
  await sb.from("assessments").update({
    status: "coletando", iniciado_em: new Date().toISOString(),
    ambiente: { ...(atual?.ambiente ?? {}), modo: "demonstracao", versao_coletor: "demonstracao" }
  }).eq("id", id);
  await registrarEvento(id, ator, "coleta_iniciada", { modo: "demonstracao", aviso: "Dados da base de teste do SPRD112, não do cliente." });
  const etapa = await iniciarEtapa(id, "coleta", { modo: "demonstracao" });
  await gravarResultados(id, { tipo: "coletor", email: null }, "coletor",
    Object.entries(DEMO).map(([verificacao_id, contagem]) => ({ verificacao_id, contagem, detalhe: { demonstracao: true } })));
  const durColeta = await concluirEtapa(etapa, "concluida");
  const etapaRegras = await iniciarEtapa(id, "regras");
  await recalcular(id, { tipo: "sistema" });
  const durRegras = await concluirEtapa(etapaRegras, "concluida");
  await sb.from("assessments").update({ status: "concluido", concluido_em: new Date().toISOString() }).eq("id", id);
  await registrarEvento(id, { tipo: "sistema" }, "coleta_concluida", { duracao_coleta_ms: durColeta, duracao_regras_ms: durRegras });
  revalidatePath(`/assessments/${id}`);
}

export async function salvarManuais(_: Resposta, form: FormData): Promise<Resposta> {
  const id = z.string().uuid().parse(form.get("id"));
  const { a, ator } = await acessar(id);
  if (!["concluido"].includes(a.status)) return { erro: "As respostas manuais só podem ser registradas depois da coleta e antes da entrega." };
  const { data: atuais } = await supabaseAdmin().from("resultados").select("verificacao_id, contagem").eq("assessment_id", id);
  const semMedicao = new Set((atuais ?? []).filter((r) => r.contagem === null).map((r) => r.verificacao_id));
  const itens: { verificacao_id: string; contagem: number | null }[] = [];
  // Manuais, mais as do coletor que falharam (consulta não rodou nesta versão do XT).
  for (const v of CATALOGO.filter((x) => x.origem === "manual" || semMedicao.has(x.id))) {
    const bruto = String(form.get(`m_${v.id}`) ?? "").trim();
    if (bruto === "") continue;
    const n = Number(bruto);
    if (!Number.isInteger(n) || n < 0 || n > 10_000_000) return { erro: `Valor inválido em ${v.id}: use um número inteiro maior ou igual a zero.` };
    itens.push({ verificacao_id: v.id, contagem: n });
  }
  if (!itens.length) return { erro: "Nenhum valor informado." };
  await gravarResultados(id, ator, "manual", itens);
  await recalcular(id, ator);
  revalidatePath(`/assessments/${id}`);
  return { ok: true, total: itens.length };
}

const DecisaoSchema = z.object({
  id: z.string().uuid(),
  verificacao_id: z.string().regex(/^[A-Z]\d{2}$/),
  alternativa: texto(1000).min(5, "Descreva a alternativa escolhida."),
  decidido_por_nome: texto(160).min(3, "Informe quem decidiu."),
  decidido_por_cargo: texto(120).optional(),
  decidido_em: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data da decisão.")
});

export async function registrarDecisao(_: Resposta, form: FormData): Promise<Resposta> {
  const p = DecisaoSchema.safeParse(Object.fromEntries(form));
  if (!p.success) return { erro: p.error.issues.map((i) => i.message).join(" ") };
  const { a, c, ator } = await acessar(p.data.id);
  if (a.status !== "concluido") return { erro: "Decisões só podem ser registradas entre a coleta e a entrega." };
  const v = CATALOGO.find((x) => x.id === p.data.verificacao_id);
  if (!v || v.nivel !== "D") return { erro: "Esta verificação não é uma decisão do cliente." };
  const { error } = await supabaseAdmin().from("decisoes").insert({
    assessment_id: a.id, verificacao_id: v.id, alternativa: p.data.alternativa,
    decidido_por_nome: p.data.decidido_por_nome, decidido_por_cargo: p.data.decidido_por_cargo || null,
    decidido_em: p.data.decidido_em, registrado_por_email: c.email
  });
  if (error) return { erro: error.code === "23505" ? "Esta decisão já foi registrada." : error.message };
  await registrarEvento(a.id, ator, "decisao_registrada", {
    verificacao: v.id, alternativa: p.data.alternativa, decidido_por: p.data.decidido_por_nome,
    cargo: p.data.decidido_por_cargo || null, data: p.data.decidido_em
  });
  await recalcular(a.id, ator);
  revalidatePath(`/assessments/${a.id}`);
  return { ok: true };
}

export async function entregar(_: Resposta, form: FormData): Promise<Resposta> {
  const id = z.string().uuid().parse(form.get("id"));
  const { a, ator } = await acessar(id);
  if (a.status !== "concluido") return { erro: "Só é possível entregar depois da coleta concluída." };
  if (a.veredito === "incompleto") return { erro: "Responda as verificações pendentes antes de entregar." };
  const token = novoToken();
  const agora = new Date().toISOString();
  await supabaseAdmin().from("assessments").update({ status: "entregue", entregue_em: agora, aceite_token_hash: hashToken(token) }).eq("id", id);
  await registrarEvento(id, ator, "relatorio_entregue", { veredito: a.veredito });
  revalidatePath(`/assessments/${id}`);
  return { link: `${await urlBase()}/aceite/${token}` };
}

// Importa o pacote gerado pelo coletor em modo --somente-local (servidor do cliente sem internet).
export async function importarPacote(_: Resposta, form: FormData): Promise<Resposta> {
  const id = z.string().uuid().parse(form.get("id"));
  const { a, c, ator } = await acessar(id);
  if (!["autorizado", "coletando"].includes(a.status)) return { erro: "A importação só é possível depois da autorização e antes da conclusão da coleta." };
  const arquivo = form.get("pacote");
  if (!(arquivo instanceof File) || arquivo.size === 0) return { erro: "Escolha o arquivo pacote-….json gerado pelo coletor." };
  if (arquivo.size > 512 * 1024) return { erro: "Arquivo grande demais para um pacote do coletor (máximo 512 KB)." };
  const texto = await arquivo.text();
  let bruto: unknown;
  try { bruto = JSON.parse(texto); } catch { return { erro: "O arquivo não é um JSON válido." }; }
  const p = PacoteColetor.safeParse(bruto);
  if (!p.success) return { erro: "O arquivo não tem o formato do pacote do coletor." };
  if (p.data.assessment_id && p.data.assessment_id !== a.id) return { erro: "Este pacote foi gerado para outro assessment." };
  const hash = hashConteudo(texto);
  const sb = supabaseAdmin();
  const { data: repetido } = await sb.from("assessments").select("codigo").eq("pacote_hash", hash).maybeSingle();
  if (repetido) return { erro: `Este mesmo pacote já foi importado no assessment #${repetido.codigo}.` };

  const { data: atual } = await sb.from("assessments").select("ambiente").eq("id", id).single();
  await sb.from("assessments").update({
    status: "coletando", iniciado_em: p.data.gerado_em,
    ambiente: { ...(atual?.ambiente ?? {}), ...p.data.ambiente, modo: "importado" }
  }).eq("id", id);
  await registrarEvento(id, ator, "pacote_importado", {
    arquivo: arquivo.name.slice(0, 200), pacote_hash: hash, gerado_em: p.data.gerado_em, coletor: p.data.coletor, ambiente: p.data.ambiente
  });
  const etapa = await iniciarEtapa(id, "coleta", { modo: "importado", gerado_em: p.data.gerado_em });
  const av = await finalizarColeta({ assessmentId: id, etapaId: etapa, resultados: p.data.resultados, pacoteHash: hash, ator, extra: { modo: "importado" } });
  await registrarAtividade("pacote_importado", c.email, { pacote_hash: hash, coletor: p.data.coletor }, id);
  revalidatePath(`/assessments/${id}`);
  return { ok: true, veredito: av.veredito };
}
