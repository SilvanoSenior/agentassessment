"use server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { supabaseServidor } from "@/lib/supabase/server.ts";
import { emailPermitido, env } from "@/lib/env.ts";

const seguro = (v: string) => (v.startsWith("/") && !v.startsWith("//") ? v : "/assessments");

export async function enviarLink(form: FormData) {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const voltar = seguro(String(form.get("voltar") ?? "/assessments"));
  if (!emailPermitido(email)) {
    redirect(`/login?erro=${encodeURIComponent("Use um e-mail de domínio autorizado (" + env.dominios.join(", ") + ").")}`);
  }
  const h = await headers();
  const base = env.appUrl || `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const sb = await supabaseServidor();
  const { error } = await sb.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${base}/auth/callback?voltar=${encodeURIComponent(voltar)}`, shouldCreateUser: true }
  });
  if (error) redirect(`/login?erro=${encodeURIComponent("Não foi possível enviar o link. " + error.message)}`);
  redirect(`/login?enviado=${encodeURIComponent(email)}`);
}
