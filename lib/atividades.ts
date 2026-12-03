import "server-only";
import { supabaseAdmin } from "./supabase/server.ts";

export const TIPOS_ATIVIDADE: Record<string, string> = {
  login: "Entrou na ferramenta",
  login_recusado: "Tentativa de login recusada",
  convite_criado: "Link de acesso criado",
  convite_revogado: "Link de acesso revogado",
  senha_definida: "Senha definida pelo link",
  usuario_desativado: "Usuário desativado",
  usuario_reativado: "Usuário reativado",
  papel_alterado: "Papel alterado",
  coletor_baixado: "Coletor baixado",
  pacote_importado: "Resultado do coletor importado",
  exportacao: "Exportação da observabilidade"
};

// Registro geral da ferramenta. Falha aqui não pode derrubar a ação do usuário, mas fica no log do servidor.
export async function registrarAtividade(
  tipo: keyof typeof TIPOS_ATIVIDADE, ator: string | null, dados: Record<string, unknown> = {}, assessmentId?: string | null
) {
  const { error } = await supabaseAdmin().from("atividades").insert({
    tipo, ator_email: ator, dados, assessment_id: assessmentId ?? null, hash_anterior: "", hash: ""
  });
  if (error) console.error(`[atividades] falha ao registrar ${tipo}: ${error.message}`);
}
