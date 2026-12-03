import { supabaseAdmin } from "@/lib/supabase/server.ts";
import { hashToken } from "@/lib/seguranca.ts";
import { Alert, LV, SeniorGlyph, VereditoBadge, dataHora } from "@/components/sds.tsx";
import { VEREDITOS, type Veredito } from "@/lib/rules.ts";
import { aceitar } from "./actions.ts";

export const dynamic = "force-dynamic";

export default async function Aceite({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { token } = await params;
  const sp = await searchParams;
  const { data: a } = await supabaseAdmin().from("assessments")
    .select("codigo, cliente_nome, criado_por_email, veredito, contagens, entregue_em, aceito_em, aceito_por_nome, status, responsavel_nome")
    .eq("aceite_token_hash", hashToken(token)).maybeSingle();
  const c = (a?.contagens ?? {}) as Record<string, number>;
  return (
    <>
      <header className="lp-top"><div className="lp-bar"><span className="lp-mark"><SeniorGlyph size={22} /></span><span className="lp-nome">Agente de Assessment</span></div></header>
      <main className="lp" style={{ maxWidth: 720 }}>
        <div className="panel">
          <div className="panel-h"><h2>Confirmação de recebimento</h2></div>
          {!a ? <Alert tipo="err">Link inválido ou já substituído. Peça um novo link ao consultor.</Alert> : (
            <>
              {sp.erro && <Alert tipo="err">{sp.erro}</Alert>}
              <div className="lvs" style={{ marginBottom: 16 }}>
                <LV rotulo="Assessment" valor={`#${a.codigo} · ${a.cliente_nome}`} />
                <LV rotulo="Consultor" valor={a.criado_por_email} />
                <LV rotulo="Entregue em" valor={dataHora(a.entregue_em)} />
                <LV rotulo="Veredito" valor={<VereditoBadge veredito={a.veredito as Veredito} />} />
              </div>
              <p style={{ marginBottom: 16 }}>{a.veredito ? VEREDITOS[a.veredito as Veredito].descricao : ""} Bloqueantes com ocorrência: <b>{c.B ?? 0}</b>. Decisões do cliente: <b>{c.D ?? 0}</b>. Itens de atenção: <b>{c.A ?? 0}</b>.</p>
              {a.status === "aceito" ? (
                <Alert tipo="ok">Recebimento já confirmado por <b>{a.aceito_por_nome}</b> em {dataHora(a.aceito_em)}.</Alert>
              ) : (
                <form action={aceitar}>
                  <input type="hidden" name="token" value={token} />
                  <div className="campos">
                    <div className="campo c12"><label htmlFor="nome">Seu nome completo<span className="req">*</span></label><input id="nome" name="nome" type="text" required minLength={3} maxLength={160} defaultValue={a.responsavel_nome ?? ""} /></div>
                    <div className="campo c12"><label className="check" htmlFor="ciente"><input id="ciente" name="ciente" type="checkbox" required /><span>Recebi o relatório do assessment e estou ciente do veredito e das ações indicadas.</span></label></div>
                  </div>
                  <div className="acoes"><button type="submit" className="btn btn-p"><i className="fa-solid fa-check" aria-hidden="true" />Confirmar recebimento</button></div>
                </form>
              )}
            </>
          )}
        </div>
      </main>
    </>
  );
}
