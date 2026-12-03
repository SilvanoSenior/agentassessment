import "server-only";
import { z } from "zod";
import { supabaseAdmin } from "./supabase/server.ts";
import { registrarEvento, type AtorTipo } from "./eventos.ts";
import { concluirEtapa, gravarResultados, iniciarEtapa, recalcular } from "./servico.ts";
import { CATALOGO } from "./catalog.ts";

export const COLETAVEIS = new Set(CATALOGO.filter((v) => v.origem === "coletor").map((v) => v.id));

export const ResultadoColetor = z.object({
  verificacao_id: z.string().regex(/^[A-Z]\d{2}$/),
  contagem: z.number().int().min(0).max(100_000_000).nullable(),
  duracao_ms: z.number().int().min(0).optional(),
  erro: z.string().max(300).optional()
});
export type ResultadoColetor = z.infer<typeof ResultadoColetor>;

// Pacote gravado pelo coletor em saida/pacote-*.json (modo --somente-local ou cópia do envio).
export const PacoteColetor = z.object({
  assessment_id: z.string().uuid().nullable(),
  coletor: z.string().max(40),
  gerado_em: z.string().datetime({ offset: true }),
  ambiente: z.object({
    hostname: z.string().max(120).optional(),
    banco_tipo: z.string().max(20).optional(),
    banco_nome: z.string().max(120).optional(),
    versao_xt: z.string().max(40).optional(),
    versao_coletor: z.string().max(40).optional(),
    sistema: z.string().max(80).optional()
  }).passthrough(),
  resultados: z.array(ResultadoColetor).max(200)
});

// Grava os resultados, fecha a etapa de coleta, roda as regras e conclui o assessment.
export async function finalizarColeta(p: {
  assessmentId: string; etapaId: number; resultados: ResultadoColetor[]; pacoteHash: string;
  ator: { tipo: AtorTipo; email?: string | null }; extra?: Record<string, unknown>;
}) {
  const { data: etapa } = await supabaseAdmin().from("etapas").select("id")
    .eq("id", p.etapaId).eq("assessment_id", p.assessmentId).eq("etapa", "coleta").maybeSingle();
  if (!etapa) throw new Error("Etapa de coleta não pertence a este assessment.");
  const validos = p.resultados.filter((r) => COLETAVEIS.has(r.verificacao_id));
  await gravarResultados(p.assessmentId, p.ator, "coletor", validos.map((r) => ({
    verificacao_id: r.verificacao_id, contagem: r.contagem, detalhe: { duracao_ms: r.duracao_ms ?? null, erro: r.erro ?? null }
  })));
  const durColeta = await concluirEtapa(p.etapaId, "concluida", { recebidos: validos.length, ignorados: p.resultados.length - validos.length });
  const etapaRegras = await iniciarEtapa(p.assessmentId, "regras");
  const av = await recalcular(p.assessmentId, { tipo: "sistema" });
  const durRegras = await concluirEtapa(etapaRegras, "concluida");
  await supabaseAdmin().from("assessments").update({
    status: "concluido", concluido_em: new Date().toISOString(), pacote_hash: p.pacoteHash, coletor_token_hash: null
  }).eq("id", p.assessmentId);
  await registrarEvento(p.assessmentId, { tipo: "sistema" }, "coleta_concluida", {
    pacote_hash: p.pacoteHash, duracao_coleta_ms: durColeta, duracao_regras_ms: durRegras, veredito_parcial: av.veredito, ...(p.extra ?? {})
  });
  return av;
}
