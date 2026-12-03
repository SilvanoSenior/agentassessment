"use server";
import { redirect } from "next/navigation";
import { supabaseAdmin, supabaseServidor } from "@/lib/supabase/server.ts";
import { lerConvite } from "@/lib/convites.ts";
import { registrarAtividade } from "@/lib/atividades.ts";

export type RespostaSenha = { erro?: string } | undefined;

export async function definirSenha(_: RespostaSenha, form: FormData): Promise<RespostaSenha> {
  const token = String(form.get("token") ?? "");
  const senha = String(form.get("senha") ?? "");
  const confirma = String(form.get("confirma") ?? "");
  if (senha.length < 10) return { erro: "A senha precisa ter pelo menos 10 caracteres." };
  if (senha.length > 72) return { erro: "A senha pode ter no máximo 72 caracteres." };
  if (senha !== confirma) return { erro: "A confirmação não confere com a senha." };

  const estado = await lerConvite(token);
  if (!estado.ok) return { erro: estado.motivo };
  const c = estado.convite;
  const sb = supabaseAdmin();

  // Marca o link como usado antes de mexer na conta: impede uso duplo em cliques simultâneos.
  const { data: marcado } = await sb.from("convites").update({ usado_em: new Date().toISOString() })
    .eq("id", c.id).is("usado_em", null).is("revogado_em", null).select("id");
  if (!marcado?.length) return { erro: "Este link já foi usado." };

  const { data: existente } = await sb.from("perfis").select("id").eq("email", c.email).maybeSingle();
  let usuarioId = existente?.id as string | undefined;
  if (usuarioId) {
    const { error } = await sb.auth.admin.updateUserById(usuarioId, { password: senha, ban_duration: "none", email_confirm: true });
    if (error) return { erro: "Não foi possível definir a senha. " + error.message };
  } else {
    const { data, error } = await sb.auth.admin.createUser({
      email: c.email, password: senha, email_confirm: true, user_metadata: { nome: c.nome }
    });
    if (error || !data.user) return { erro: "Não foi possível criar o acesso. " + (error?.message ?? "") };
    usuarioId = data.user.id;
  }

  const agora = new Date().toISOString();
  const { data: criador } = await sb.from("convites").select("criado_por_email").eq("id", c.id).single();
  await sb.from("perfis").upsert({
    id: usuarioId, email: c.email, nome: c.nome, papel: c.papel, ativo: true,
    ativado_em: agora, desativado_em: null, ultimo_acesso_em: agora, convidado_por_email: criador?.criado_por_email ?? null
  });
  await sb.from("convites").update({ usuario_id: usuarioId }).eq("id", c.id);
  await registrarAtividade("senha_definida", c.email, { motivo: c.motivo, papel: c.papel, convite: c.id });

  const cliente = await supabaseServidor();
  const { error: e2 } = await cliente.auth.signInWithPassword({ email: c.email, password: senha });
  if (e2) redirect("/login?ok=" + encodeURIComponent("Senha definida. Entre com o seu e-mail e a nova senha."));
  await registrarAtividade("login", c.email, { via: "convite" });
  redirect("/assessments");
}
