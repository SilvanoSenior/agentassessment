"use server";
import { redirect } from "next/navigation";
import { supabaseAdmin, supabaseServidor } from "@/lib/supabase/server.ts";
import { registrarAtividade } from "@/lib/atividades.ts";

const seguro = (v: string) => (v.startsWith("/") && !v.startsWith("//") ? v : "/assessments");
const voltarCom = (erro: string, voltar: string) =>
  redirect(`/login?erro=${encodeURIComponent(erro)}&voltar=${encodeURIComponent(voltar)}`);

export async function entrar(form: FormData) {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const senha = String(form.get("senha") ?? "");
  const voltar = seguro(String(form.get("voltar") ?? "/assessments"));
  if (!email || !senha) voltarCom("Informe e-mail e senha.", voltar);

  const sb = await supabaseServidor();
  const { data, error } = await sb.auth.signInWithPassword({ email, password: senha });
  if (error || !data.user) {
    await registrarAtividade("login_recusado", email, { motivo: "credenciais" });
    voltarCom("E-mail ou senha incorretos.", voltar);
  }
  const { data: p } = await supabaseAdmin().from("perfis").select("ativo").eq("id", data.user!.id).maybeSingle();
  if (!p?.ativo) {
    await sb.auth.signOut();
    await registrarAtividade("login_recusado", email, { motivo: "inativo" });
    voltarCom("Seu acesso não está ativo. Fale com o administrador da ferramenta.", voltar);
  }
  await supabaseAdmin().from("perfis").update({ ultimo_acesso_em: new Date().toISOString() }).eq("id", data.user!.id);
  await registrarAtividade("login", email);
  redirect(voltar);
}
