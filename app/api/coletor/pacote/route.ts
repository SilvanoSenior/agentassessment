import { NextResponse, type NextRequest } from "next/server";
import { usuarioAtivo } from "@/lib/acesso.ts";
import { registrarAtividade } from "@/lib/atividades.ts";
import { supabaseAdmin } from "@/lib/supabase/server.ts";
import { COLETOR_ARQUIVOS, COLETOR_HASH, COLETOR_VERSAO } from "@/lib/coletor-arquivos.ts";
import { criarZip } from "@/lib/zip.ts";

// Download do coletor. Exige login ativo e registra quem baixou e para qual assessment.
export async function GET(req: NextRequest) {
  const u = await usuarioAtivo();
  if (!u) return NextResponse.json({ erro: "Entre na ferramenta para baixar o coletor." }, { status: 401 });
  const id = req.nextUrl.searchParams.get("assessment");
  let assessmentId: string | null = null;
  if (id && /^[0-9a-f-]{36}$/.test(id)) {
    const { data: a } = await supabaseAdmin().from("assessments").select("id, criado_por").eq("id", id).maybeSingle();
    if (a && (a.criado_por === u.id || u.papel === "admin")) assessmentId = a.id;
  }
  const pasta = `agente-assessment-coletor-${COLETOR_VERSAO}`;
  const zip = criarZip(COLETOR_ARQUIVOS.map((f) => ({ nome: `${pasta}/${f.nome}`, conteudo: f.conteudo })));
  await registrarAtividade("coletor_baixado", u.email, { versao: COLETOR_VERSAO, hash: COLETOR_HASH }, assessmentId);
  return new NextResponse(Buffer.from(zip), {
    headers: {
      "content-type": "application/zip",
      "content-disposition": `attachment; filename="${pasta}.zip"`,
      "cache-control": "no-store"
    }
  });
}
