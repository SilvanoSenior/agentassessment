import "server-only";
import { supabaseAdmin } from "./supabase/server.ts";

export const PERIODOS: Record<string, { nome: string; dias: number | null }> = {
  "7": { nome: "Últimos 7 dias", dias: 7 },
  "30": { nome: "Últimos 30 dias", dias: 30 },
  "90": { nome: "Últimos 90 dias", dias: 90 },
  "365": { nome: "Últimos 12 meses", dias: 365 },
  todos: { nome: "Todo o período", dias: null }
};

export type Filtros = { periodo: string; consultor: string; status: string; veredito: string; pagina: number };

export function lerFiltros(sp: Record<string, string | undefined>): Filtros {
  return {
    periodo: sp.periodo && PERIODOS[sp.periodo] ? sp.periodo : "30",
    consultor: (sp.consultor ?? "").toLowerCase(),
    status: sp.status ?? "",
    veredito: sp.veredito ?? "",
    pagina: Math.max(1, Number(sp.pagina) || 1)
  };
}

export const desde = (f: Filtros) => {
  const d = PERIODOS[f.periodo].dias;
  return d ? new Date(Date.now() - d * 86400_000).toISOString() : null;
};

export type LinhaAssessment = {
  id: string; codigo: number; cliente_nome: string; cliente_cnpj: string | null; tenant: string | null;
  criado_por_email: string; status: string; veredito: string | null; ambiente: Record<string, string | null>;
  criado_em: string; autorizado_em: string | null; iniciado_em: string | null; concluido_em: string | null;
  entregue_em: string | null; aceito_em: string | null; aceito_por_nome: string | null;
  responsavel_nome: string | null; responsavel_email: string | null; contagens: Record<string, number>; catalogo_versao: string;
};

// Carrega os assessments filtrados (até 5.000 por consulta; acima disso, exporte por período menor).
export async function assessmentsFiltrados(f: Filtros) {
  let q = supabaseAdmin().from("assessments")
    .select("id, codigo, cliente_nome, cliente_cnpj, tenant, criado_por_email, status, veredito, ambiente, criado_em, autorizado_em, iniciado_em, concluido_em, entregue_em, aceito_em, aceito_por_nome, responsavel_nome, responsavel_email, contagens, catalogo_versao")
    .order("criado_em", { ascending: false }).limit(5000);
  const d = desde(f);
  if (d) q = q.gte("criado_em", d);
  if (f.consultor) q = q.eq("criado_por_email", f.consultor);
  if (f.status) q = q.eq("status", f.status);
  if (f.veredito) q = q.eq("veredito", f.veredito);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data ?? []) as LinhaAssessment[];
}

export const modoColeta = (a: LinhaAssessment) => {
  const m = a.ambiente?.modo;
  return m === "demonstracao" ? "Demonstração" : m === "importado" ? "Importado" : m === "coletor" ? "Coletor" : "—";
};

export const ms = (de: string | null, ate: string | null) =>
  de && ate ? new Date(ate).getTime() - new Date(de).getTime() : null;

export function media(v: (number | null)[]) {
  const n = v.filter((x): x is number => x !== null && x >= 0);
  return n.length ? Math.round(n.reduce((s, x) => s + x, 0) / n.length) : null;
}
