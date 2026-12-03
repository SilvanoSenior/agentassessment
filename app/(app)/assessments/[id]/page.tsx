import { notFound } from "next/navigation";
import { supabaseServidor } from "@/lib/supabase/server.ts";
import { CATALOGO, NIVEIS, porId, type Nivel } from "@/lib/catalog.ts";
import { avaliar, VEREDITOS, type Veredito } from "@/lib/rules.ts";
import { ETAPAS, etapaAtual } from "@/lib/etapas.ts";
import {
  Alert, Icon, LV, NivelBadge, PageHeader, Stat, StatusBadge, Stepper, VereditoBadge, dataHora, duracao
} from "@/components/sds.tsx";
import { FormAutorizar, FormDecisao, FormEntregar, FormManuais, PainelColeta } from "@/components/forms.tsx";

const NOME_ETAPA: Record<string, string> = { coleta: "Coleta no servidor do cliente", regras: "Motor de regras", simulacao: "Simulação do integrador" };

export default async function Detalhe({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const sb = await supabaseServidor();
  const { data: a } = await sb.from("assessments").select("*").eq("id", id).maybeSingle();
  if (!a) notFound();
  const [{ data: resultados }, { data: decisoes }, { data: etapas }, { data: eventos }, { data: cadeia }] = await Promise.all([
    sb.from("resultados").select("*").eq("assessment_id", id),
    sb.from("decisoes").select("*").eq("assessment_id", id).order("registrado_em"),
    sb.from("etapas").select("*").eq("assessment_id", id).order("iniciado_em"),
    sb.from("eventos").select("seq, ocorrido_em, ator_tipo, ator_email, tipo, dados, hash").eq("assessment_id", id).order("seq", { ascending: false }),
    sb.rpc("verificar_cadeia", { p_assessment: id })
  ]);
  const res = new Map((resultados ?? []).map((r) => [r.verificacao_id, r]));
  const av = avaliar(resultados ?? [], decisoes ?? []);
  const manuais = CATALOGO.filter((v) => v.origem === "manual" || (res.has(v.id) && res.get(v.id)?.contagem === null));
  const pendentesManuais = manuais.filter((v) => (res.get(v.id)?.contagem ?? null) === null).length;
  const atual = etapaAtual(a.status, pendentesManuais);
  const amb = (a.ambiente ?? {}) as Record<string, string | null>;
  const integ = Array.isArray(cadeia) ? cadeia[0] : null;
  const pos = ["concluido", "entregue", "aceito"].includes(a.status);
  const duracaoTotal = a.iniciado_em && (a.aceito_em || a.entregue_em || a.concluido_em)
    ? new Date(a.aceito_em || a.entregue_em || a.concluido_em).getTime() - new Date(a.criado_em).getTime() : null;

  return (
    <>
      <PageHeader titulo={`#${a.codigo} · ${a.cliente_nome}`} trilha={[{ nome: "Assessments", href: "/assessments" }, { nome: `#${a.codigo}` }]}>
        <StatusBadge status={a.status} />
        <VereditoBadge veredito={a.veredito as Veredito | null} />
      </PageHeader>
      <Stepper etapas={ETAPAS} atual={atual} />
      {amb.modo === "demonstracao" && <Alert tipo="warn">Rodada em <b>modo demonstração</b>: os números da coleta são da base de teste do SPRD112, não do cliente.</Alert>}

      <div className="panel">
        <div className="panel-h"><h2>Registro da rodada</h2></div>
        <div className="lvs">
          <LV rotulo="Consultor" valor={a.criado_por_email} />
          <LV rotulo="Cliente" valor={a.cliente_nome} />
          <LV rotulo="CNPJ" valor={a.cliente_cnpj} />
          <LV rotulo="Tenant" valor={a.tenant} />
          <LV rotulo="Servidor" valor={amb.servidor} />
          <LV rotulo="Banco" valor={[amb.banco_tipo, amb.banco_nome].filter(Boolean).join(" · ") || null} />
          <LV rotulo="Versão do Ronda XT" valor={amb.versao_xt} />
          <LV rotulo="Versão do integrador" valor={amb.versao_integrador} />
          <LV rotulo="Coletor" valor={amb.versao_coletor ? `${amb.versao_coletor}${amb.hostname ? " em " + amb.hostname : ""}` : null} />
          <LV rotulo="Catálogo" valor={a.catalogo_versao} />
          <LV rotulo="Criado em" valor={dataHora(a.criado_em)} />
          <LV rotulo="Autorizado por" valor={a.responsavel_nome ? `${a.responsavel_nome} em ${dataHora(a.autorizado_em)}` : null} />
          <LV rotulo="Coleta" valor={a.iniciado_em ? `${dataHora(a.iniciado_em)} a ${dataHora(a.concluido_em)}` : null} />
          <LV rotulo="Entregue em" valor={a.entregue_em ? dataHora(a.entregue_em) : null} />
          <LV rotulo="Aceito pelo cliente" valor={a.aceito_em ? `${a.aceito_por_nome} em ${dataHora(a.aceito_em)}` : null} />
          <LV rotulo="Duração do início ao fim" valor={duracao(duracaoTotal)} />
        </div>
      </div>

      {a.status === "rascunho" && (
        <div className="panel"><div className="panel-h"><h2>Autorização do cliente</h2></div><FormAutorizar id={a.id} /></div>
      )}

      {["autorizado", "coletando"].includes(a.status) && (
        <div className="panel"><div className="panel-h"><h2>Coleta</h2>{a.status === "coletando" && <span className="badge b-blue">Coletando</span>}</div>
          <PainelColeta id={a.id} coletando={a.status === "coletando"} /></div>
      )}

      {pos && (
        <>
          <div className="stats">
            <Stat valor={<VereditoBadge veredito={av.veredito} />} rotulo={VEREDITOS[av.veredito].descricao} />
            {(["B", "D", "A", "I"] as Nivel[]).map((n) => <Stat key={n} valor={av.contagens[n]} rotulo={`${NIVEIS[n].nome.toLowerCase()} com ocorrência`} />)}
            <Stat valor={av.contagens.pendentes} rotulo="verificações pendentes" />
          </div>

          {a.status === "concluido" && (
            <div className="panel">
              <div className="panel-h"><h2>Verificações manuais</h2><span className="muted">{pendentesManuais} de {manuais.length} pendentes</span></div>
              <p className="muted" style={{ marginBottom: 12 }}>O coletor ainda não mede estes itens. Confira com o cliente e informe quantas ocorrências existem.</p>
              <FormManuais id={a.id} itens={manuais.map((v) => ({ id: v.id, verificacao: v.verificacao, nivel: NIVEIS[v.nivel].nome, valor: res.get(v.id)?.contagem ?? null }))} />
            </div>
          )}

          {av.bloqueantes.length > 0 && (
            <div className="panel">
              <div className="panel-h"><h2>Bloqueantes</h2><span className="badge b-red">{av.bloqueantes.length}</span></div>
              {av.bloqueantes.map((v) => (
                <details key={v.id} style={{ borderBottom: "1px solid #eeebf2", padding: "10px 0" }}>
                  <summary style={{ cursor: "pointer" }}><b>{v.id}</b> · {v.verificacao} · <b>{res.get(v.id)?.contagem}</b> ocorrências</summary>
                  <div style={{ marginTop: 8, display: "grid", gap: 6 }}>
                    <p><span className="muted">Por que importa:</span> {v.porque}</p>
                    <p><span className="muted">Mitigação:</span> {v.roteiro?.passos ?? v.acao}</p>
                    <p><span className="muted">Responsável:</span> {v.roteiro?.responsavel ?? v.quem} · <span className="muted">Automação:</span> {v.automacao}</p>
                    <p className="muted">Fecha quando a verificação rodar de novo e der zero.</p>
                  </div>
                </details>
              ))}
            </div>
          )}

          {(av.decisoesAbertas.length > 0 || (decisoes ?? []).length > 0) && (
            <div className="panel">
              <div className="panel-h"><h2>Decisões do cliente</h2><span className="muted">{av.decisoesAbertas.length} sem registro</span></div>
              {av.decisoesAbertas.map((v) => (
                <div key={v.id} style={{ borderBottom: "1px solid #eeebf2", padding: "12px 0" }}>
                  <p><b>{v.id}</b> · {v.verificacao} · <b>{res.get(v.id)?.contagem}</b> ocorrências</p>
                  <p className="muted" style={{ marginTop: 4 }}>{v.porque} Sugestão: {v.acao}</p>
                  {a.status === "concluido" ? <FormDecisao id={a.id} verificacao={v.id} /> : null}
                </div>
              ))}
              {(decisoes ?? []).map((d) => (
                <div key={d.id} style={{ borderBottom: "1px solid #eeebf2", padding: "12px 0" }}>
                  <p><span className="badge b-green">Registrada</span> <b>{d.verificacao_id}</b> · {porId(d.verificacao_id)?.verificacao}</p>
                  <p style={{ marginTop: 4 }}>{d.alternativa}</p>
                  <p className="muted">Decidido por {d.decidido_por_nome}{d.decidido_por_cargo ? `, ${d.decidido_por_cargo}` : ""}, em {new Date(d.decidido_em + "T12:00:00").toLocaleDateString("pt-BR")}. Registrado por {d.registrado_por_email}.</p>
                </div>
              ))}
            </div>
          )}

          <div className="panel">
            <div className="panel-h"><h2>Entrega</h2></div>
            {a.status === "concluido" && <FormEntregar id={a.id} desabilitado={av.veredito === "incompleto"} />}
            {a.status === "entregue" && <p>Entregue em {dataHora(a.entregue_em)}. Aguardando a confirmação do responsável do cliente ({a.responsavel_nome}).</p>}
            {a.status === "aceito" && <Alert tipo="ok">Recebimento confirmado por <b>{a.aceito_por_nome}</b> em {dataHora(a.aceito_em)}. Entrega finalizada.</Alert>}
          </div>

          <div className="panel">
            <div className="panel-h"><h2>Resultado por verificação</h2></div>
            <div className="tab-wrap"><table>
              <thead><tr><th>ID</th><th>Nível</th><th>Verificação</th><th className="num">Ocorrências</th><th>Origem</th><th>Ação</th></tr></thead>
              <tbody>
                {CATALOGO.map((v) => {
                  const r = res.get(v.id);
                  return (
                    <tr key={v.id}>
                      <td className="nowrap"><b>{v.id}</b></td>
                      <td><NivelBadge nivel={v.nivel} /></td>
                      <td>{v.verificacao}</td>
                      <td className="num">{r?.contagem ?? <span className="muted">pendente</span>}</td>
                      <td className="nowrap">{r?.origem ?? v.origem}</td>
                      <td>{(r?.contagem ?? 0) > 0 ? v.acao : <span className="muted">—</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table></div>
          </div>
        </>
      )}

      <div className="grid g2">
        <div className="panel">
          <div className="panel-h"><h2>Etapas e duração</h2></div>
          {(etapas ?? []).length === 0 ? <div className="vazio">Nenhuma etapa executada.</div> : (
            <div className="tab-wrap"><table>
              <thead><tr><th>Etapa</th><th>Início</th><th className="num">Duração</th><th>Status</th></tr></thead>
              <tbody>{(etapas ?? []).map((e) => (
                <tr key={e.id}><td>{NOME_ETAPA[e.etapa] ?? e.etapa}</td><td className="nowrap">{dataHora(e.iniciado_em)}</td><td className="num nowrap">{duracao(e.duracao_ms)}</td><td>{e.status}</td></tr>
              ))}</tbody>
            </table></div>
          )}
        </div>
        <div className="panel">
          <div className="panel-h"><h2>Integridade do log</h2></div>
          {integ ? (integ.integra
            ? <Alert tipo="ok">Cadeia íntegra: {integ.total} eventos, cada um com o hash do anterior. Verificado agora.</Alert>
            : <Alert tipo="err">Cadeia quebrada a partir do evento {integ.primeira_quebra}. Acione o administrador.</Alert>)
            : <Alert tipo="warn">Não foi possível verificar a cadeia agora.</Alert>}
          <p className="muted">O log só aceita novas entradas. Alteração e exclusão são recusadas pelo banco.</p>
        </div>
      </div>

      <div className="panel">
        <div className="panel-h"><h2>Log de eventos</h2><span className="muted"><Icon name="lock" /> só-acréscimo, encadeado por SHA-256</span></div>
        <div className="tab-wrap"><table>
          <thead><tr><th className="num">Seq</th><th>Quando</th><th>Ator</th><th>Evento</th><th>Dados</th><th>Hash</th></tr></thead>
          <tbody>{(eventos ?? []).map((e) => (
            <tr key={e.seq}>
              <td className="num">{e.seq}</td>
              <td className="nowrap">{dataHora(e.ocorrido_em)}</td>
              <td>{e.ator_tipo}{e.ator_email ? <><br /><span className="muted">{e.ator_email}</span></> : null}</td>
              <td className="nowrap">{e.tipo}</td>
              <td><code style={{ fontSize: 11.5 }}>{JSON.stringify(e.dados).slice(0, 220)}{JSON.stringify(e.dados).length > 220 ? "…" : ""}</code></td>
              <td className="hash" title={e.hash}>{e.hash.slice(0, 12)}…</td>
            </tr>
          ))}</tbody>
        </table></div>
      </div>
    </>
  );
}
