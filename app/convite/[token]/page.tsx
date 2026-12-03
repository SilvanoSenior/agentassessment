import Link from "next/link";
import { Alert, LV, SeniorGlyph, dataHora } from "@/components/sds.tsx";
import { lerConvite } from "@/lib/convites.ts";
import { FormSenha } from "./form.tsx";

export const dynamic = "force-dynamic";

export default async function Convite({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const estado = await lerConvite(token);
  return (
    <>
      <header className="lp-top"><div className="lp-bar"><span className="lp-mark"><SeniorGlyph size={22} /></span><span className="lp-nome">Agente de Assessment</span></div></header>
      <main className="lp" style={{ maxWidth: 560 }}>
        <div className="panel">
          <div className="panel-h"><h2>{estado.ok && estado.convite.motivo === "redefinir" ? "Redefinir senha" : "Criar sua senha"}</h2></div>
          {!estado.ok ? (
            <>
              <Alert tipo="err">{estado.motivo}</Alert>
              <div className="acoes"><Link href="/login" className="btn">Ir para o login</Link></div>
            </>
          ) : (
            <>
              <div className="lvs" style={{ marginBottom: 16 }}>
                <LV rotulo="Nome" valor={estado.convite.nome} />
                <LV rotulo="E-mail" valor={estado.convite.email} />
                <LV rotulo="Link válido até" valor={dataHora(estado.convite.expira_em)} />
              </div>
              <FormSenha token={token} email={estado.convite.email} />
            </>
          )}
        </div>
      </main>
    </>
  );
}
