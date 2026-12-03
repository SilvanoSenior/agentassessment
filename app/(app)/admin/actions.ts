"use server";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase/server.ts";
import { adminOuErro } from "@/lib/acesso.ts";
import { criarConvite } from "@/lib/convites.ts";
import { registrarAtividade } from "@/lib/atividades.ts";
import { env } from "@/lib/env.ts";

export type RespostaAdmin = {
  erro?: string; ok?: string;
  link?: string; email?: string; nome?: string; expira?: string; motivo?: "novo" | "redefinir";
} | undefined;

async function urlBase() {
  if (env.appUrl) return env.appUrl;
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
}

const NovoUsuario = z.object({
  nome: z.string().trim().min(3, "Informe o nome.").max(160),
  email: z.string().trim().toLowerCase().email("E-mail inválido."),
  papel: z.enum(["consultor", "admin"])
});

export async function convidar(_: RespostaAdmin, form: FormData): Promise<RespostaAdmin> {
  const adm = await adminOuErro();
  const p = NovoUsuario.safeParse(Object.fromEntries(form));
  if (!p.success) return { erro: p.error.issues.map((i) => i.message).join(" ") };
  const { data: existe } = await supabaseAdmin().from("perfis").select("id, ativo").eq("email", p.data.email).maybeSingle();
  if (existe?.ativo) return { erro: "Este e-mail já tem acesso ativo. Use “Gerar link de senha” na lista de usuários." };
  const c = await criarConvite({ ...p.data, motivo: "novo", por: adm });
  await registrarAtividade("convite_criado", adm.email, { para: p.data.email, nome: p.data.nome, papel: p.data.papel, motivo: "novo", expira_em: c.expira });
  revalidatePath("/admin/usuarios");
  return { link: `${await urlBase()}/convite/${c.token}`, email: p.data.email, nome: p.data.nome, expira: c.expira, motivo: "novo" };
}

export async function gerarLinkSenha(_: RespostaAdmin, form: FormData): Promise<RespostaAdmin> {
  const adm = await adminOuErro();
  const id = z.string().uuid().parse(form.get("id"));
  const { data: u } = await supabaseAdmin().from("perfis").select("email, nome, papel, ativo").eq("id", id).single();
  if (!u) return { erro: "Usuário não encontrado." };
  const papel = u.papel === "admin" ? "admin" : "consultor";
  const c = await criarConvite({ email: u.email, nome: u.nome ?? u.email, papel, motivo: "redefinir", por: adm });
  await registrarAtividade("convite_criado", adm.email, { para: u.email, motivo: "redefinir", expira_em: c.expira });
  revalidatePath("/admin/usuarios");
  return { link: `${await urlBase()}/convite/${c.token}`, email: u.email, nome: u.nome ?? u.email, expira: c.expira, motivo: "redefinir" };
}

export async function revogarConvite(form: FormData) {
  const adm = await adminOuErro();
  const id = z.string().uuid().parse(form.get("id"));
  const { data } = await supabaseAdmin().from("convites").update({ revogado_em: new Date().toISOString() })
    .eq("id", id).is("usado_em", null).is("revogado_em", null).select("email").maybeSingle();
  if (data) await registrarAtividade("convite_revogado", adm.email, { para: data.email, convite: id });
  revalidatePath("/admin/usuarios");
}

export async function alterarAtivo(form: FormData) {
  const adm = await adminOuErro();
  const id = z.string().uuid().parse(form.get("id"));
  const ativar = form.get("ativar") === "1";
  if (id === adm.id && !ativar) throw new Error("Você não pode desativar o seu próprio acesso.");
  const sb = supabaseAdmin();
  const agora = new Date().toISOString();
  const { data: u } = await sb.from("perfis").update(ativar ? { ativo: true, desativado_em: null } : { ativo: false, desativado_em: agora })
    .eq("id", id).select("email").single();
  // Bloqueia também a renovação da sessão no Supabase Auth.
  await sb.auth.admin.updateUserById(id, { ban_duration: ativar ? "none" : "876000h" });
  if (!ativar) {
    await sb.from("convites").update({ revogado_em: agora }).eq("email", u?.email ?? "").is("usado_em", null).is("revogado_em", null);
  }
  await registrarAtividade(ativar ? "usuario_reativado" : "usuario_desativado", adm.email, { usuario: u?.email });
  revalidatePath("/admin/usuarios");
}

export async function alterarPapel(form: FormData) {
  const adm = await adminOuErro();
  const id = z.string().uuid().parse(form.get("id"));
  const papel = z.enum(["consultor", "admin"]).parse(form.get("papel"));
  if (id === adm.id && papel !== "admin") throw new Error("Você não pode tirar o seu próprio papel de administrador.");
  const { data: u } = await supabaseAdmin().from("perfis").update({ papel }).eq("id", id).select("email").single();
  await registrarAtividade("papel_alterado", adm.email, { usuario: u?.email, papel });
  revalidatePath("/admin/usuarios");
}
