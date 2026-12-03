import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabase/server.ts";
import { exigirAdmin } from "@/lib/acesso.ts";
import { TIPOS_ATIVIDADE } from "@/lib/atividades.ts";
import { PERIODOS, assessmentsFiltrados, desde, lerFiltros, media, modoColeta, ms, type Filtros } from "@/lib/observabilidade.ts";
import type { Veredito } from "@/lib/rules.ts";
import { Icon, PageHeader, Stat, StatusBadge, VereditoBadge, dataHora, duracao } from "@/components/sds.tsx";

export const dynamic = "force-dynamic";
const POR_PAGINA = 20;

const STATUS_NOMES: Record<string, string> = {
  rascunho: "Rascunho", autorizado: "Autorizado", coletando: "Coletando", concluido: "Concluído",
  entregue: "Entregue", aceito: "Aceito pelo cliente", cancelado: "Cancelado"
};
const VEREDITO_NOMES: Record<string, string> = {
  apto: "Apto", apto_ressalvas: "Apto com ressalvas", nao_apto: "Não apto (bloqueante)",
  nao_apto_decisoes: "Não apto (decisão sem registro)", incompleto: "Incompleto"
};

const EVENTO_NOMES: Record<string, string> = {
  assessment_criado: "Assessment criado", coleta_autorizada: "Coleta autorizada pelo cliente", token_coletor_gerado: "Comando do coletor gerado",
  coleta_iniciada: "Coleta iniciada", coleta_concluida: "Coleta concluída", coleta_com_erro: "Coleta com erro",
  resultados_registrados: "Resultados registrados", veredito_calculado: "Veredito calculado", decisao_registrada: "Decisão do cliente registrada",
  relatorio_entregue: "Relatório entregue", recebimento_confirmado: "Recebimento confirmado pelo cliente", pacote_importado: "Resultado do coletor importado"
};

function link(f: Filtros, mudar: Partial<Filtros>) {
  const n = { ...f, ...mudar };
  const p = new URLSearchParams();
  if (n.periodo !== "30") p.set("periodo", n.periodo);
  if (n.consultor) p.set("consultor", n.consultor);
  if (n.status) p.set("status", n.status);
  if (n.veredito) p.set("veredito", n.veredito);
  if (n.pagina > 1) p.set("pagina", String(n.pagina));
  const s = p.toString();
  return s ? `?${s}` : "?";
}

function Barras({ itens }: { itens: { nome: string; valor: number }[] }) {
  const max = Math.max(1, ...itens.map((i) => i.valor));
  const total = itens.reduce((s, i) => s + i.valor, 0);
  if (!total) return <div className="vazio">Sem dados no período.</div>;
  return (
    <table aria-label="Distribuição">
      <tbody>
        {itens.map((i) => (
          <tr key={i.nome}>
            <td style={{ width: "42%" }}>{i.nome}</td>
            <td><div className="barra" aria-hidden="true"><span style={{ width: `${(i.valor / max) * 100}%` }} /></div></td>
            <td className="num nowrap" style={{ width: 90 }}><b>{i.valor}</b> <span className="muted">({Math.round((i.valor / total) * 100)}%)</span></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default async function Observabilidade({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await exigirAdmin();
  const f = lerFiltros(await searchParams);
  const sb = supabaseAdmin();
  const d = desde(f);

  let qAtiv = sb.from("atividades").select("id, ocorrido_em, ator_email, tipo, assessment_id, dados").order("id", { ascending: false }).limit(3000);
  let qEv = sb.from("eventos").select("id, ocorrido_em, ator_tipo, ator_email, tipo, assessment_id, dados").order("ocorrido_em", { ascending: false }).limit(40);
  if (d) { qAtiv = qAtiv.gte("ocorrido_em", d); qEv = qEv.gte("ocorrido_em", d); }
  const [lista, { data: perfis }, { data: atividades }, { data: eventos }] = await Promise.all([
    assessmentsFiltrados(f),
    sb.from("perfis").select("id, email, nome, ativo, ativado_em, ultimo_acesso_em").order("nome"),
    qAtiv,
    qEv
  ]);

  const ativ = atividades ?? [];
  const concluidos = lista.filter((a) => ["concluido", "entregue", "aceito"].includes(a.status));
  const entregues = lista.filter((a) => ["entregue", "aceito"].includes(a.status));
  const aceitos = lista.filter((a) => a.status === "aceito");
  const logins = ativ.filter((a) => a.tipo === "login");
  const consultoresAtivos = new Set([...logins.map((a) => a.ator_email), ...lista.map((a) => a.criado_por_email)].filter(Boolean));
  const usuariosAtivos = (perfis ?? []).filter((p) => p.ativo && p.ativado_em);
  const baixados = ativ.filter((a) => a.tipo === "coletor_baixado").length;
  const recusados = ativ.filter((a) => a.tipo === "login_recusado").length;
  const clientes = new Set(lista.map((a) => a.cliente_cnpj || a.cliente_nome.toLowerCase())).size;
  const tempoTotal = media(concluidos.map((a) => ms(a.criado_em, a.concluido_em)));
  const tempoColeta = media(concluidos.map((a) => ms(a.iniciado_em, a.concluido_em)));
  const tempoAceite = media(aceitos.map((a) => ms(a.entregue_em, a.aceito_em)));

  const porVeredito = Object.keys(VEREDITO_NOMES).map((k) => ({ nome: VEREDITO_NOMES[k], valor: lista.filter((a) => a.veredito === k).length }));
  const porStatus = Object.keys(STATUS_NOMES).map((k) => ({ nome: STATUS_NOMES[k], valor: lista.filter((a) => a.status === k).length })).filter((i) => i.valor);
  const porModo = ["Coletor", "Importado", "Demonstração"].map((m) => ({ nome: m, valor: lista.filter((a) => modoColeta(a) === m).length }));

  // Uso por consultor: todos os usuários com acesso, mais quem aparece nos assessments.
  const emails = new Set([...usuariosAtivos.map((p) => p.email), ...lista.map((a) => a.criado_por_email)]);
  const porConsultor = [...emails].map((email) => {
    const meus = lista.filter((a) => a.criado_por_email === email);
    const p = (perfis ?? []).find((x) => x.email === email);
    return {
      email, nome: p?.nome ?? email, ativo: p?.ativo ?? false, ultimo: p?.ultimo_acesso_em ?? null,
      logins: logins.filter((l) => l.ator_email === email).length,
      total: meus.length,
      concluidos: meus.filter((a) => ["concluido", "entregue", "aceito"].includes(a.status)).length,
      aceitos: meus.filter((a) => a.status === "aceito").length,
      ultimo_assessment: meus[0]?.criado_em ?? null
    };
  }).sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome));

  // Linha do tempo: atividade da ferramenta + eventos dos assessments.
  const nomeCliente = new Map(lista.map((a) => [a.id, `#${a.codigo} ${a.cliente_nome}`]));
  const linha = [
    ...ativ.slice(0, 40).map((a) => ({ quando: a.ocorrido_em, quem: a.ator_email ?? "—", o_que: TIPOS_ATIVIDADE[a.tipo] ?? a.tipo, onde: a.assessment_id ? nomeCliente.get(a.assessment_id) ?? null : (a.dados as Record<string, string>)?.para ?? (a.dados as Record<string, string>)?.usuario ?? null, id: a.assessment_id })),
    ...(eventos ?? []).map((e) => ({ quando: e.ocorrido_em, quem: e.ator_email ?? (e.ator_tipo === "coletor" ? "Coletor" : e.ator_tipo === "cliente" ? "Cliente" : "Sistema"), o_que: EVENTO_NOMES[e.tipo] ?? e.tipo, onde: nomeCliente.get(e.assessment_id) ?? null, id: e.assessment_id }))
  ].sort((a, b) => b.quando.localeCompare(a.quando)).slice(0, 40);

  const total = lista.length;
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  const pagina = Math.min(f.pagina, paginas);
  const visiveis = lista.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
  const exportar = `/api/admin/exportar${link(f, { pagina: 1 }).replace(/^\?$/, "")}`;

  return (
    <>
      <PageHeader titulo="Observabilidade" trilha={[{ nome: "Administração" }, { nome: "Observabilidade" }]}>
        <a className="btn" href={exportar}><Icon name="file-csv" />Exportar CSV</a>
      </PageHeader>

      <div className="panel">
        <form method="get" className="filtros">
          <div className="campo c3"><label htmlFor="periodo">Período</label>
            <select id="periodo" name="periodo" defaultValue={f.periodo}>{Object.entries(PERIODOS).map(([k, v]) => <option key={k} value={k}>{v.nome}</option>)}</select></div>
          <div className="campo c3"><label htmlFor="consultor">Consultor</label>
            <select id="consultor" name="consultor" defaultValue={f.consultor}><option value="">Todos</option>{(perfis ?? []).filter((p) => p.ativado_em).map((p) => <option key={p.id} value={p.email}>{p.nome}</option>)}</select></div>
          <div className="campo c2"><label htmlFor="status">Status</label>
            <select id="status" name="status" defaultValue={f.status}><option value="">Todos</option>{Object.entries(STATUS_NOMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
          <div className="campo c2"><label htmlFor="veredito">Veredito</label>
            <select id="veredito" name="veredito" defaultValue={f.veredito}><option value="">Todos</option>{Object.entries(VEREDITO_NOMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
          <div className="c2" style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <Link href="/admin/observabilidade" className="btn btn-g">Limpar</Link>
            <button type="submit" className="btn btn-p"><Icon name="filter" />Filtrar</button>
          </div>
        </form>
      </div>

      <div className="stats">
        <Stat valor={total} rotulo="assessments iniciados" />
        <Stat valor={clientes} rotulo="clientes distintos" />
        <Stat valor={concluidos.length} rotulo="com coleta concluída" />
        <Stat valor={entregues.length} rotulo="entregues ao cliente" />
        <Stat valor={entregues.length ? `${Math.round((aceitos.length / entregues.length) * 100)}%` : "—"} rotulo={`aceitos pelo cliente (${aceitos.length})`} />
        <Stat valor={duracao(tempoTotal)} rotulo="tempo médio até concluir" />
        <Stat valor={duracao(tempoColeta)} rotulo="tempo médio de coleta" />
        <Stat valor={duracao(tempoAceite)} rotulo="tempo médio até o aceite" />
        <Stat valor={`${consultoresAtivos.size} de ${usuariosAtivos.length}`} rotulo="usuários que usaram no período" />
        <Stat valor={logins.length} rotulo="logins" />
        <Stat valor={baixados} rotulo="coletores baixados" />
        <Stat valor={recusados} rotulo="logins recusados" />
      </div>

      <div className="grid g3" style={{ marginTop: 16 }}>
        <div className="panel"><div className="panel-h"><h2>Veredito</h2></div><Barras itens={porVeredito} /></div>
        <div className="panel"><div className="panel-h"><h2>Status</h2></div><Barras itens={porStatus} /></div>
        <div className="panel"><div className="panel-h"><h2>Modo de coleta</h2></div><Barras itens={porModo} /></div>
      </div>

      <div className="panel">
        <div className="panel-h"><h2>Uso por consultor</h2></div>
        {!porConsultor.length ? <div className="vazio">Nenhum usuário ainda.</div> : (
          <div className="tab-wrap"><table>
            <thead><tr><th>Consultor</th><th>Situação</th><th className="num">Logins</th><th className="num">Assessments</th><th className="num">Concluídos</th><th className="num">Aceitos</th><th>Último assessment</th><th>Último acesso</th></tr></thead>
            <tbody>
              {porConsultor.map((c) => (
                <tr key={c.email}>
                  <td><Link href={link(f, { consultor: c.email, pagina: 1 })}>{c.nome}</Link><div className="ajuda">{c.email}</div></td>
                  <td>{c.ativo ? <span className="badge b-green">Ativo</span> : <span className="badge b-gray">Sem acesso</span>}</td>
                  <td className="num">{c.logins}</td><td className="num">{c.total}</td><td className="num">{c.concluidos}</td><td className="num">{c.aceitos}</td>
                  <td className="nowrap">{dataHora(c.ultimo_assessment)}</td><td className="nowrap">{dataHora(c.ultimo)}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </div>

      <div className="panel">
        <div className="panel-h"><h2>Assessments</h2><span className="muted">{PERIODOS[f.periodo].nome}</span></div>
        {!total ? <div className="vazio">Nenhum assessment com estes filtros.</div> : (
          <div className="tab-wrap"><table>
            <thead><tr><th>Código</th><th>Cliente</th><th>Consultor</th><th>Ambiente</th><th>Modo</th><th>Criado em</th><th>Concluído em</th><th className="num">Duração</th><th>Entrega</th><th>Status</th><th>Veredito</th></tr></thead>
            <tbody>
              {visiveis.map((a) => (
                <tr key={a.id}>
                  <td className="nowrap"><Link href={`/assessments/${a.id}`}>#{a.codigo}</Link></td>
                  <td>{a.cliente_nome}{a.cliente_cnpj && <div className="ajuda">{a.cliente_cnpj}</div>}{a.tenant && <div className="ajuda">Tenant {a.tenant}</div>}</td>
                  <td>{a.criado_por_email}</td>
                  <td>{a.ambiente?.servidor ?? a.ambiente?.hostname ?? "—"}<div className="ajuda">{[a.ambiente?.banco_tipo, a.ambiente?.versao_xt && `XT ${a.ambiente.versao_xt}`].filter(Boolean).join(" · ")}</div></td>
                  <td>{modoColeta(a)}</td>
                  <td className="nowrap">{dataHora(a.criado_em)}</td>
                  <td className="nowrap">{dataHora(a.concluido_em)}</td>
                  <td className="num nowrap">{duracao(ms(a.criado_em, a.concluido_em))}</td>
                  <td className="nowrap">{a.aceito_em ? <>Aceito em {dataHora(a.aceito_em)}<div className="ajuda">{a.aceito_por_nome}</div></> : a.entregue_em ? <>Entregue em {dataHora(a.entregue_em)}</> : "—"}</td>
                  <td><StatusBadge status={a.status} /></td>
                  <td><VereditoBadge veredito={a.veredito as Veredito | null} />{a.veredito && <div className="ajuda">{(a.contagens?.B ?? 0)} bloqueantes · {(a.contagens?.decisoes_abertas ?? 0)} decisões abertas</div>}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
        {total > 0 && (
          <div className="acoes" style={{ justifyContent: "space-between" }}>
            <span className="muted">Exibindo {(pagina - 1) * POR_PAGINA + 1}–{Math.min(pagina * POR_PAGINA, total)} de {total}</span>
            <span style={{ display: "flex", gap: 8 }}>
              {pagina > 1 ? <Link className="btn btn-sm" href={link(f, { pagina: pagina - 1 })}>Anterior</Link> : <button className="btn btn-sm" disabled>Anterior</button>}
              <span className="muted" style={{ alignSelf: "center" }}>Página {pagina} de {paginas}</span>
              {pagina < paginas ? <Link className="btn btn-sm" href={link(f, { pagina: pagina + 1 })}>Próxima</Link> : <button className="btn btn-sm" disabled>Próxima</button>}
            </span>
          </div>
        )}
      </div>

      <div className="panel">
        <div className="panel-h"><h2>Atividade recente</h2><span className="muted">últimos 40 registros</span></div>
        {!linha.length ? <div className="vazio">Nenhuma atividade no período.</div> : (
          <ul className="lista-ativ">
            {linha.map((l, i) => (
              <li key={i}>
                <span className="muted nowrap">{dataHora(l.quando)}</span>
                <span><b>{l.o_que}</b> · {l.quem}{l.onde && <> · {l.id ? <Link href={`/assessments/${l.id}`}>{l.onde}</Link> : l.onde}</>}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="ajuda">Os registros de atividade e os logs dos assessments só aceitam novas entradas; cada uma leva o hash da anterior.</p>
    </>
  );
}
