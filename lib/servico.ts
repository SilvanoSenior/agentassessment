import "server-only";
import { supabaseAdmin } from "./supabase/server.ts";
import { registrarEvento, type AtorTipo } from "./eventos.ts";
import { avaliar } from "./rules.ts";
import { CATALOGO, CATALOGO_VERSAO } from "./catalog.ts";

export type Ator = { tipo: AtorTipo; email?: string | null };

export async function carregar(id: string) {
  const sb = supabaseAdmin();
  const [a, r, d, e, ev] = await Promise.all([
    sb.from("assessments").select("*").eq("id", id).single(),
    sb.from("resultados").select("*").eq("assessment_id", id),
    sb.from("decisoes").select("*").eq("assessment_id", id),
    sb.from("etapas").select("*").eq("assessment_id", id).order("iniciado_em"),
    sb.from("eventos").select("*").eq("assessment_id", id).order("seq")
  ]);
  if (a.error) throw new Error(a.error.message);
  return { assessment: a.data, resultados: r.data ?? [], decisoes: d.data ?? [], etapas: e.data ?? [], eventos: ev.data ?? [] };
}

export async function recalcular(id: string, ator: Ator) {
  const sb = supabaseAdmin();
  const [{ data: r }, { data: d }, { data: atual }] = await Promise.all([
    sb.from("resultados").select("verificacao_id, contagem").eq("assessment_id", id),
    sb.from("decisoes").select("verificacao_id").eq("assessment_id", id),
    sb.from("assessments").select("veredito").eq("id", id).single()
  ]);
  const inicio = Date.now();
  const av = avaliar(r ?? [], d ?? []);
  const duracao = Date.now() - inicio;
  await sb.from("assessments").update({ veredito: av.veredito, contagens: av.contagens }).eq("id", id);
  if (atual?.veredito !== av.veredito) {
    await registrarEvento(id, ator, "veredito_calculado", {
      veredito: av.veredito, anterior: atual?.veredito ?? null, contagens: av.contagens,
      catalogo: CATALOGO_VERSAO, duracao_ms: duracao
    });
  }
  return av;
}

export async function gravarResultados(
  id: string, ator: Ator, origem: "coletor" | "manual" | "simulacao",
  itens: { verificacao_id: string; contagem: number | null; detalhe?: Record<string, unknown> }[]
) {
  const validos = itens.filter((i) => CATALOGO.some((v) => v.id === i.verificacao_id));
  if (!validos.length) return;
  const sb = supabaseAdmin();
  const { error } = await sb.from("resultados").upsert(validos.map((i) => ({
    assessment_id: id, verificacao_id: i.verificacao_id, contagem: i.contagem,
    origem, detalhe: i.detalhe ?? {}, registrado_por_email: ator.email ?? ator.tipo,
    registrado_em: new Date().toISOString()
  })));
  if (error) throw new Error(error.message);
  await registrarEvento(id, ator, "resultados_registrados", {
    origem, itens: validos.map((i) => ({ id: i.verificacao_id, contagem: i.contagem }))
  });
}

export async function iniciarEtapa(id: string, etapa: string, detalhe: Record<string, unknown> = {}) {
  const { data, error } = await supabaseAdmin().from("etapas").insert({
    assessment_id: id, etapa, status: "em_andamento", iniciado_em: new Date().toISOString(), detalhe
  }).select("id").single();
  if (error) throw new Error(error.message);
  return data.id as number;
}

export async function concluirEtapa(etapaId: number, status: "concluida" | "erro" | "interrompida", detalhe?: Record<string, unknown>) {
  const sb = supabaseAdmin();
  const { data } = await sb.from("etapas").select("iniciado_em, detalhe").eq("id", etapaId).single();
  const fim = new Date();
  const duracao = data ? fim.getTime() - new Date(data.iniciado_em).getTime() : null;
  await sb.from("etapas").update({
    status, concluido_em: fim.toISOString(), duracao_ms: duracao,
    detalhe: { ...(data?.detalhe ?? {}), ...(detalhe ?? {}) }
  }).eq("id", etapaId);
  return duracao;
}
