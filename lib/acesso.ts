import "server-only";
import { redirect } from "next/navigation";
import { supabaseAdmin, supabaseServidor, usuarioAtual } from "./supabase/server.ts";

export type Papel = "consultor" | "admin";
export type Usuario = { id: string; email: string; nome: string; papel: Papel };

// Só entra quem foi convidado e está ativo. O perfil é lido com service role para não depender de RLS.
export async function usuarioAtivo(): Promise<Usuario | null> {
  const u = await usuarioAtual();
  if (!u?.email) return null;
  const { data: p } = await supabaseAdmin().from("perfis").select("nome, papel, ativo").eq("id", u.id).maybeSingle();
  if (!p?.ativo) return null;
  return { id: u.id, email: u.email.toLowerCase(), nome: p.nome ?? u.email, papel: p.papel === "admin" ? "admin" : "consultor" };
}

// Para páginas: manda para o login quando não há acesso.
export async function exigirUsuario(): Promise<Usuario> {
  const u = await usuarioAtivo();
  if (!u) {
    const sessao = await usuarioAtual();
    if (sessao) {
      await (await supabaseServidor()).auth.signOut();
      redirect("/login?erro=" + encodeURIComponent("Seu acesso não está ativo. Fale com o administrador da ferramenta."));
    }
    redirect("/login");
  }
  return u;
}

export async function exigirAdmin(): Promise<Usuario> {
  const u = await exigirUsuario();
  if (u.papel !== "admin") redirect("/assessments");
  return u;
}

// Para server actions e rotas: lança erro em vez de redirecionar.
export async function usuarioOuErro(): Promise<Usuario> {
  const u = await usuarioAtivo();
  if (!u) throw new Error("Sessão expirada ou acesso inativo. Entre novamente.");
  return u;
}

export async function adminOuErro(): Promise<Usuario> {
  const u = await usuarioOuErro();
  if (u.papel !== "admin") throw new Error("Só administradores podem fazer isso.");
  return u;
}
