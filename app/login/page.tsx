import Link from "next/link";
import { entrar } from "./actions.ts";
import { Alert, Icon, SeniorGlyph } from "@/components/sds.tsx";
import { configurado } from "@/lib/env.ts";

export default async function Login({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  return (
    <>
      <header className="lp-top"><div className="lp-bar"><span className="lp-mark"><SeniorGlyph size={22} /></span><Link href="/" className="lp-nome">Agente de Assessment</Link></div></header>
      <main className="lp" style={{ maxWidth: 520 }}>
        <div className="panel">
          <div className="panel-h"><h2>Entrar</h2></div>
          {!configurado() && <Alert tipo="warn">O Supabase ainda não está configurado neste ambiente.</Alert>}
          {sp.erro && <Alert tipo="err">{sp.erro}</Alert>}
          {sp.ok && <Alert tipo="ok">{sp.ok}</Alert>}
          <p className="muted" style={{ marginBottom: 16 }}>O acesso é por convite. O login identifica quem rodou cada assessment e fica registrado.</p>
          <form action={entrar}>
            <input type="hidden" name="voltar" value={sp.voltar ?? "/assessments"} />
            <div className="campos">
              <div className="campo c12">
                <label htmlFor="email">E-mail<span className="req">*</span></label>
                <input id="email" name="email" type="email" required autoComplete="username" placeholder="nome@senior.com.br" />
              </div>
              <div className="campo c12">
                <label htmlFor="senha">Senha<span className="req">*</span></label>
                <input id="senha" name="senha" type="password" required autoComplete="current-password" />
              </div>
            </div>
            <div className="acoes">
              <Link href="/" className="btn btn-g esq">Cancelar</Link>
              <button type="submit" className="btn btn-p"><Icon name="right-to-bracket" />Entrar</button>
            </div>
          </form>
          <p className="ajuda" style={{ marginTop: 12 }}>Esqueceu a senha ou ainda não tem acesso? Peça um novo link ao administrador da ferramenta.</p>
        </div>
      </main>
    </>
  );
}
