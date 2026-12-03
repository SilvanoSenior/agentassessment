import Link from "next/link";
import { enviarLink } from "./actions.ts";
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
          {sp.enviado && <Alert tipo="ok">Enviamos um link de acesso para <b>{sp.enviado}</b>. Abra o e-mail neste mesmo navegador.</Alert>}
          {sp.erro && <Alert tipo="err">{sp.erro}</Alert>}
          <p className="muted" style={{ marginBottom: 16 }}>Use seu e-mail corporativo. O login identifica quem rodou cada assessment e fica registrado no log.</p>
          <form action={enviarLink}>
            <input type="hidden" name="voltar" value={sp.voltar ?? "/assessments"} />
            <div className="campo">
              <label htmlFor="email">E-mail<span className="req">*</span></label>
              <input id="email" name="email" type="email" required autoComplete="email" placeholder="nome@senior.com.br" />
            </div>
            <div className="acoes">
              <Link href="/" className="btn btn-g esq">Cancelar</Link>
              <button type="submit" className="btn btn-p"><Icon name="envelope" />Enviar link de acesso</button>
            </div>
          </form>
        </div>
      </main>
    </>
  );
}
