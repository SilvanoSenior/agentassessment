import { NextResponse, type NextRequest } from "next/server";
import { supabaseServidor } from "@/lib/supabase/server.ts";
import { emailPermitido } from "@/lib/env.ts";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const voltar = req.nextUrl.searchParams.get("voltar") ?? "/assessments";
  const destino = voltar.startsWith("/") && !voltar.startsWith("//") ? voltar : "/assessments";
  const sb = await supabaseServidor();
  if (code) {
    const { data, error } = await sb.auth.exchangeCodeForSession(code);
    if (!error && data.user?.email && emailPermitido(data.user.email)) {
      return NextResponse.redirect(new URL(destino, req.url));
    }
    await sb.auth.signOut();
  }
  return NextResponse.redirect(new URL("/login?erro=" + encodeURIComponent("Link inválido, expirado ou de domínio não autorizado."), req.url));
}
