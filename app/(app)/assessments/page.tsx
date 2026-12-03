import Link from "next/link";
import { supabaseServidor } from "@/lib/supabase/server.ts";
import { Icon, PageHeader, StatusBadge, VereditoBadge, dataHora, duracao } from "@/components/sds.tsx";
import type { Veredito } from "@/lib/rules.ts";

const POR_PAGINA = 20;

export default async function Lista({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const pagina = Math.max(1, Number(sp.pagina) || 1);
  const sb = await supabaseServidor();
  const { data, count, error } = await sb.from("assessments")
    .select("id, codigo, cliente_nome, criado_por_email, ambiente, criado_em, iniciado_em, concluido_em, status, veredito", { count: "exact" })
    .order("criado_em", { ascending: false })
    .range((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA - 1);
  const total = count ?? 0;
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  return (
    <>
      <PageHeader titulo="Assessments" trilha={[{ nome: "Assessments" }]} />
      <div className="panel">
        <div className="panel-h">
          <h2>Rodadas</h2>
          <Link className="btn btn-p" href="/assessments/novo"><Icon name="play" />Iniciar assessment</Link>
        </div>
        {error && <p className="muted">Não foi possível carregar: {error.message}</p>}
        {!error && total === 0 ? (
          <div className="vazio">Nenhum assessment ainda. <Link href="/assessments/novo">Inicie o primeiro.</Link></div>
        ) : (
          <div className="tab-wrap"><table>
            <thead><tr><th>Código</th><th>Cliente</th><th>Consultor</th><th>Servidor</th><th>Criado em</th><th className="num">Duração da coleta</th><th>Status</th><th>Veredito</th></tr></thead>
            <tbody>
              {(data ?? []).map((a) => (
                <tr key={a.id}>
                  <td className="nowrap"><Link href={`/assessments/${a.id}`}>#{a.codigo}</Link></td>
                  <td>{a.cliente_nome}</td>
                  <td>{a.criado_por_email}</td>
                  <td>{(a.ambiente as Record<string, string>)?.servidor ?? "—"}</td>
                  <td className="nowrap">{dataHora(a.criado_em)}</td>
                  <td className="num nowrap">{a.iniciado_em && a.concluido_em ? duracao(new Date(a.concluido_em).getTime() - new Date(a.iniciado_em).getTime()) : "—"}</td>
                  <td><StatusBadge status={a.status} /></td>
                  <td><VereditoBadge veredito={a.veredito as Veredito | null} /></td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
        {total > 0 && (
          <div className="acoes" style={{ justifyContent: "space-between" }}>
            <span className="muted">Exibindo {(pagina - 1) * POR_PAGINA + 1}–{Math.min(pagina * POR_PAGINA, total)} de {total}</span>
            <span style={{ display: "flex", gap: 8 }}>
              {pagina > 1 ? <Link className="btn btn-sm" href={`?pagina=${pagina - 1}`}>Anterior</Link> : <button className="btn btn-sm" disabled>Anterior</button>}
              <span className="muted" style={{ alignSelf: "center" }}>Página {pagina} de {paginas}</span>
              {pagina < paginas ? <Link className="btn btn-sm" href={`?pagina=${pagina + 1}`}>Próxima</Link> : <button className="btn btn-sm" disabled>Próxima</button>}
            </span>
          </div>
        )}
      </div>
    </>
  );
}
