"use server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { supabaseAdmin } from "@/lib/supabase/server.ts";
import { hashToken } from "@/lib/seguranca.ts";
import { registrarEvento } from "@/lib/eventos.ts";

export async function aceitar(form: FormData) {
  const token = String(form.get("token") ?? "");
  const nome = String(form.get("nome") ?? "").trim().slice(0, 160);
  if (form.get("ciente") !== "on" || nome.length < 3) redirect(`/aceite/${encodeURIComponent(token)}?erro=${encodeURIComponent("Informe seu nome e confirme a ciência.")}`);
  const sb = supabaseAdmin();
  const { data: a } = await sb.from("assessments").select("id, status, responsavel_email").eq("aceite_token_hash", hashToken(token)).maybeSingle();
  if (!a || a.status !== "entregue") redirect(`/aceite/${encodeURIComponent(token)}`);
  const agora = new Date().toISOString();
  await sb.from("assessments").update({ status: "aceito", aceito_em: agora, aceito_por_nome: nome }).eq("id", a.id).eq("status", "entregue");
  const h = await headers();
  await registrarEvento(a.id, { tipo: "cliente", email: a.responsavel_email }, "recebimento_confirmado", {
    nome_informado: nome, user_agent: (h.get("user-agent") ?? "").slice(0, 200)
  });
  redirect(`/aceite/${encodeURIComponent(token)}`);
}
