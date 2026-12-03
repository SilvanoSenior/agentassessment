import "server-only";
import { supabaseAdmin } from "./supabase/server.ts";
import { hashToken, novoToken } from "./seguranca.ts";

export const VALIDADE_CONVITE_HORAS = 72;

export type Convite = {
  id: string; email: string; nome: string; papel: "consultor" | "admin"; motivo: "novo" | "redefinir";
  expira_em: string; usado_em: string | null; revogado_em: string | null;
};

// Gera o link e revoga os links anteriores ainda abertos para o mesmo e-mail.
export async function criarConvite(p: {
  email: string; nome: string; papel: "consultor" | "admin"; motivo: "novo" | "redefinir"; por: { id: string; email: string };
}) {
  const sb = supabaseAdmin();
  const agora = new Date();
  await sb.from("convites").update({ revogado_em: agora.toISOString() })
    .eq("email", p.email).is("usado_em", null).is("revogado_em", null);
  const token = novoToken();
  const expira = new Date(agora.getTime() + VALIDADE_CONVITE_HORAS * 3600 * 1000).toISOString();
  const { data, error } = await sb.from("convites").insert({
    email: p.email, nome: p.nome, papel: p.papel, motivo: p.motivo, token_hash: hashToken(token),
    criado_por: p.por.id, criado_por_email: p.por.email, expira_em: expira
  }).select("id").single();
  if (error) throw new Error(error.message);
  return { id: data.id as string, token, expira };
}

export type EstadoConvite = { ok: true; convite: Convite } | { ok: false; motivo: string };

export async function lerConvite(token: string): Promise<EstadoConvite> {
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) return { ok: false, motivo: "Link inválido." };
  const { data } = await supabaseAdmin().from("convites")
    .select("id, email, nome, papel, motivo, expira_em, usado_em, revogado_em")
    .eq("token_hash", hashToken(token)).maybeSingle();
  if (!data) return { ok: false, motivo: "Link inválido." };
  if (data.usado_em) return { ok: false, motivo: "Este link já foi usado. Entre com a sua senha ou peça um novo link ao administrador." };
  if (data.revogado_em) return { ok: false, motivo: "Este link foi substituído por outro mais recente. Use o último link que você recebeu." };
  if (new Date(data.expira_em) < new Date()) return { ok: false, motivo: "Este link expirou. Peça um novo link ao administrador." };
  return { ok: true, convite: data as Convite };
}
