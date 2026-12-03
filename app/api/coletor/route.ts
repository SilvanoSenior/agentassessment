import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase/server.ts";
import { tokenConfere } from "@/lib/seguranca.ts";
import { registrarEvento } from "@/lib/eventos.ts";
import { concluirEtapa, gravarResultados, iniciarEtapa, recalcular } from "@/lib/servico.ts";
import { CATALOGO } from "@/lib/catalog.ts";

// API usada pelo coletor on-premises. Autentica pelo token de uso único gerado na tela.
// Só aceita resultados das verificações cuja origem no catálogo é "coletor".

const Ambiente = z.object({
  hostname: z.string().max(120).optional(),
  banco_tipo: z.string().max(20).optional(),
  banco_nome: z.string().max(120).optional(),
  versao_xt: z.string().max(40).optional(),
  versao_coletor: z.string().max(40).optional(),
  sistema: z.string().max(80).optional()
}).strict();

const Corpo = z.discriminatedUnion("acao", [
  z.object({ acao: z.literal("iniciar"), assessment_id: z.string().uuid(), ambiente: Ambiente }),
  z.object({
    acao: z.literal("resultados"), assessment_id: z.string().uuid(), etapa_id: z.number().int(),
    pacote_hash: z.string().regex(/^[0-9a-f]{64}$/),
    resultados: z.array(z.object({
      verificacao_id: z.string().regex(/^[A-Z]\d{2}$/),
      contagem: z.number().int().min(0).max(100_000_000).nullable(),
      duracao_ms: z.number().int().min(0).optional(),
      erro: z.string().max(300).optional()
    })).max(200)
  }),
  z.object({ acao: z.literal("erro"), assessment_id: z.string().uuid(), etapa_id: z.number().int().optional(), mensagem: z.string().max(500) })
]);

const COLETAVEIS = new Set(CATALOGO.filter((v) => v.origem === "coletor").map((v) => v.id));

export async function POST(req: NextRequest) {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  let corpo: z.infer<typeof Corpo>;
  try {
    corpo = Corpo.parse(await req.json());
  } catch (e) {
    return NextResponse.json({ erro: "Requisição inválida.", detalhe: e instanceof z.ZodError ? e.issues.slice(0, 5) : undefined }, { status: 400 });
  }
  const sb = supabaseAdmin();
  const { data: a } = await sb.from("assessments")
    .select("id, status, ambiente, coletor_token_hash, coletor_token_expira").eq("id", corpo.assessment_id).maybeSingle();
  if (!a || !tokenConfere(token, a.coletor_token_hash)) return NextResponse.json({ erro: "Token inválido para este assessment." }, { status: 401 });
  if (!a.coletor_token_expira || new Date(a.coletor_token_expira) < new Date()) return NextResponse.json({ erro: "Token expirado. Gere outro na tela do assessment." }, { status: 401 });
  if (!["autorizado", "coletando"].includes(a.status)) return NextResponse.json({ erro: `Assessment em estado '${a.status}': coleta não permitida.` }, { status: 409 });
  const ator = { tipo: "coletor" as const, email: null };

  if (corpo.acao === "iniciar") {
    await sb.from("assessments").update({
      status: "coletando", iniciado_em: new Date().toISOString(),
      ambiente: { ...(a.ambiente ?? {}), ...corpo.ambiente, modo: "coletor" }
    }).eq("id", a.id);
    const etapa = await iniciarEtapa(a.id, "coleta", { ambiente: corpo.ambiente });
    await registrarEvento(a.id, ator, "coleta_iniciada", { modo: "coletor", ambiente: corpo.ambiente });
    return NextResponse.json({ ok: true, etapa_id: etapa, verificacoes: [...COLETAVEIS] });
  }

  if (corpo.acao === "erro") {
    if (corpo.etapa_id) await concluirEtapa(corpo.etapa_id, "erro", { mensagem: corpo.mensagem });
    await registrarEvento(a.id, ator, "coleta_com_erro", { mensagem: corpo.mensagem });
    return NextResponse.json({ ok: true });
  }

  const validos = corpo.resultados.filter((r) => COLETAVEIS.has(r.verificacao_id));
  await gravarResultados(a.id, ator, "coletor", validos.map((r) => ({
    verificacao_id: r.verificacao_id, contagem: r.contagem, detalhe: { duracao_ms: r.duracao_ms ?? null, erro: r.erro ?? null }
  })));
  const durColeta = await concluirEtapa(corpo.etapa_id, "concluida", { recebidos: validos.length, ignorados: corpo.resultados.length - validos.length });
  const etapaRegras = await iniciarEtapa(a.id, "regras");
  const av = await recalcular(a.id, { tipo: "sistema" });
  const durRegras = await concluirEtapa(etapaRegras, "concluida");
  await sb.from("assessments").update({
    status: "concluido", concluido_em: new Date().toISOString(), pacote_hash: corpo.pacote_hash, coletor_token_hash: null
  }).eq("id", a.id);
  await registrarEvento(a.id, { tipo: "sistema" }, "coleta_concluida", {
    pacote_hash: corpo.pacote_hash, duracao_coleta_ms: durColeta, duracao_regras_ms: durRegras, veredito_parcial: av.veredito
  });
  return NextResponse.json({ ok: true, veredito: av.veredito, pendentes_manuais: av.contagens.pendentes });
}
