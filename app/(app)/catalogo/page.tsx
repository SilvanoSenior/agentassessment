import Link from "next/link";
import { ACOES, AUTOMACAO, CATALOGO, CATALOGO_VERSAO, CUSTOMIZACOES, GAP_FUNCIONAL, NIVEIS, type Nivel } from "@/lib/catalog.ts";
import { NivelBadge, PageHeader } from "@/components/sds.tsx";

const SIT: Record<string, [string, string]> = { ok: ["Equivalente", "b-green"], pa: ["Parcial", "b-yellow"], no: ["Não encontrado", "b-red"] };

export default async function Catalogo({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().toLowerCase();
  const nivel = (["B", "D", "A", "I"].includes(sp.nivel ?? "") ? sp.nivel : "") as Nivel | "";
  const lista = CATALOGO.filter((v) => (!nivel || v.nivel === nivel) && (!q || JSON.stringify(v).toLowerCase().includes(q)));
  return (
    <>
      <PageHeader titulo="Catálogo de verificações" trilha={[{ nome: "Catálogo" }]} />
      <div className="panel">
        <div className="panel-h"><h2>Versão {CATALOGO_VERSAO}</h2><span className="muted">{lista.length} de {CATALOGO.length}</span></div>
        <form method="get" style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "end", marginBottom: 16 }}>
          <div className="campo"><label htmlFor="q">Buscar</label><input id="q" name="q" type="text" defaultValue={sp.q ?? ""} placeholder="CPF, leitora, LSP…" style={{ width: 260 }} /></div>
          <div className="campo"><label htmlFor="nivel">Nível</label>
            <select id="nivel" name="nivel" defaultValue={nivel}><option value="">Todos</option>{(["B", "D", "A", "I"] as Nivel[]).map((n) => <option key={n} value={n}>{NIVEIS[n].nome}</option>)}</select></div>
          <button type="submit" className="btn">Filtrar</button>
          <Link href="/catalogo" className="btn btn-g">Limpar</Link>
        </form>
        <div className="tab-wrap"><table>
          <thead><tr><th>ID</th><th>Nível</th><th>Domínio</th><th>Verificação</th><th>Por que importa</th><th>Ação</th><th>Automação</th><th>Origem</th><th>Base</th></tr></thead>
          <tbody>{lista.map((v) => (
            <tr key={v.id}>
              <td className="nowrap"><b>{v.id}</b></td><td><NivelBadge nivel={v.nivel} /></td><td>{v.dominio}</td><td>{v.verificacao}</td>
              <td>{v.porque}</td><td>{v.acao}</td><td className="nowrap" title={AUTOMACAO[v.automacao]?.descricao}>{v.automacao} · {AUTOMACAO[v.automacao]?.nome}</td>
              <td>{v.origem}</td><td>{v.base}</td>
            </tr>
          ))}</tbody>
        </table></div>
      </div>
      <div className="panel">
        <div className="panel-h"><h2>Gap funcional XT × X</h2></div>
        <p className="muted" style={{ marginBottom: 12 }}>"Não encontrado" vale para a busca na documentação oficial do Ronda X e precisa de confirmação do PO.</p>
        <div className="tab-wrap"><table>
          <thead><tr><th>Função no Ronda XT</th><th>Como detectar</th><th>Ronda X</th><th>Evidência</th><th>Nível</th><th>Alternativa</th></tr></thead>
          <tbody>{GAP_FUNCIONAL.map((g) => (
            <tr key={g.funcao}><td><b>{g.funcao}</b></td><td>{g.detectar}</td><td><span className={`badge ${SIT[g.situacao][1]}`}>{SIT[g.situacao][0]}</span></td><td>{g.evidencia}</td><td><NivelBadge nivel={g.nivel as Nivel} /></td><td>{g.alternativa}</td></tr>
          ))}</tbody>
        </table></div>
      </div>
      <div className="grid g2">
        <div className="panel">
          <div className="panel-h"><h2>Customizações</h2></div>
          <div className="tab-wrap"><table>
            <thead><tr><th>Tipo</th><th>Risco</th><th>Caminho no Ronda X</th></tr></thead>
            <tbody>{CUSTOMIZACOES.map((c) => <tr key={c.tipo}><td><b>{c.tipo}</b><br /><span className="muted">{c.detectar}</span></td><td>{c.risco}</td><td>{c.caminho}</td></tr>)}</tbody>
          </table></div>
        </div>
        <div className="panel">
          <div className="panel-h"><h2>Catálogo de ações</h2></div>
          <div className="tab-wrap"><table>
            <thead><tr><th>Ação</th><th>Fecha</th><th>Aprovação</th></tr></thead>
            <tbody>{ACOES.map((x) => <tr key={x.acao}><td><b>{x.acao}</b><br /><span className="muted">{x.canal}</span></td><td>{x.fecha}</td><td>{x.aprovacao}</td></tr>)}</tbody>
          </table></div>
        </div>
      </div>
    </>
  );
}
