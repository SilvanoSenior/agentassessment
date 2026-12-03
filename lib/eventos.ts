import "server-only";
import { supabaseAdmin } from "./supabase/server.ts";

export type AtorTipo = "consultor" | "coletor" | "cliente" | "sistema" | "agente";

// Grava no log encadeado. seq, hash_anterior e hash são calculados no banco.
export async function registrarEvento(
  assessmentId: string,
  ator: { tipo: AtorTipo; email?: string | null },
  tipo: string,
  dados: Record<string, unknown> = {}
) {
  const { error } = await supabaseAdmin().from("eventos").insert({
    assessment_id: assessmentId,
    ator_tipo: ator.tipo,
    ator_email: ator.email ?? null,
    tipo,
    dados,
    seq: 0,
    hash_anterior: "",
    hash: ""
  });
  if (error) throw new Error(`Falha ao gravar o log: ${error.message}`);
}
