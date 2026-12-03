import { NextResponse, type NextRequest } from "next/server";
import { usuarioAtivo } from "@/lib/acesso.ts";
import { registrarAtividade } from "@/lib/atividades.ts";
import { assessmentsFiltrados, lerFiltros, modoColeta, ms } from "@/lib/observabilidade.ts";

const fmt = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "medium", timeZone: "America/Sao_Paulo" }).format(new Date(iso)) : "";

// CSV com ; e BOM, para abrir direto no Excel em pt-BR. Campos iniciados por = + - @ são neutralizados.
const celula = (v: unknown) => {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export async function GET(req: NextRequest) {
  const u = await usuarioAtivo();
  if (!u || u.papel !== "admin") return NextResponse.json({ erro: "Só administradores." }, { status: 403 });
  const f = lerFiltros(Object.fromEntries(req.nextUrl.searchParams));
  const lista = await assessmentsFiltrados(f);
  const cab = ["Código", "Cliente", "CNPJ", "Tenant", "Consultor", "Servidor", "Banco", "Versão XT", "Modo de coleta", "Catálogo",
    "Criado em", "Autorizado em", "Coleta iniciada em", "Concluído em", "Duração até concluir (min)", "Entregue em", "Aceito em",
    "Aceito por", "Responsável do cliente", "E-mail do responsável", "Status", "Veredito", "Bloqueantes", "Decisões abertas", "Pendentes"];
  const linhas = lista.map((a) => {
    const dur = ms(a.criado_em, a.concluido_em);
    return [a.codigo, a.cliente_nome, a.cliente_cnpj, a.tenant, a.criado_por_email, a.ambiente?.servidor ?? a.ambiente?.hostname,
      a.ambiente?.banco_tipo, a.ambiente?.versao_xt, modoColeta(a), a.catalogo_versao, fmt(a.criado_em), fmt(a.autorizado_em),
      fmt(a.iniciado_em), fmt(a.concluido_em), dur === null ? "" : (dur / 60000).toFixed(1).replace(".", ","), fmt(a.entregue_em),
      fmt(a.aceito_em), a.aceito_por_nome, a.responsavel_nome, a.responsavel_email, a.status, a.veredito,
      a.contagens?.B ?? "", a.contagens?.decisoes_abertas ?? "", a.contagens?.pendentes ?? ""].map(celula).join(";");
  });
  await registrarAtividade("exportacao", u.email, { filtros: f, linhas: lista.length });
  const nome = `agente-assessment-${new Date().toISOString().slice(0, 10)}.csv`;
  return new NextResponse("﻿" + [cab.join(";"), ...linhas].join("\r\n"), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${nome}"`, "cache-control": "no-store" }
  });
}
