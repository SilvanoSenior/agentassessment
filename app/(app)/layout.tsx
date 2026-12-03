import Link from "next/link";
import { redirect } from "next/navigation";
import { SeniorGlyph } from "@/components/sds.tsx";
import { NavItens } from "@/components/nav.tsx";
import { usuarioAtual } from "@/lib/supabase/server.ts";
import { emailPermitido } from "@/lib/env.ts";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const u = await usuarioAtual();
  if (!u?.email) redirect("/login");
  if (!emailPermitido(u.email)) redirect("/login?erro=" + encodeURIComponent("Domínio de e-mail não autorizado."));
  const iniciais = u.email.split("@")[0].split(/[._-]/).map((p) => p[0]).slice(0, 2).join("");
  return (
    <div className="shell">
      <aside className="nav">
        <Link href="/" className="nav-brand" aria-label="Início do Agente de Assessment" style={{ color: "#fff" }}><SeniorGlyph size={30} /></Link>
        <div className="nav-avatar" title={u.email}><span className="avatar">{iniciais}</span></div>
        <NavItens />
        <form action="/auth/sair" method="post" className="nav-sair">
          <button type="submit" className="nav-item" title="Sair" aria-label="Sair" style={{ width: 64, background: "none", border: 0, cursor: "pointer" }}>
            <i className="fa-solid fa-right-from-bracket" aria-hidden="true" />
          </button>
        </form>
      </aside>
      <div>
        <header className="topbar">
          <span className="topbar-title">Agente de Assessment</span>
          <span className="topbar-user">{u.email}</span>
        </header>
        <main className="page">{children}</main>
      </div>
    </div>
  );
}
