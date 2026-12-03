import Link from "next/link";
import { SeniorGlyph } from "@/components/sds.tsx";
import { NavItens } from "@/components/nav.tsx";
import { exigirUsuario } from "@/lib/acesso.ts";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const u = await exigirUsuario();
  const base = u.nome && u.nome !== u.email ? u.nome.split(" ").filter(Boolean) : u.email.split("@")[0].split(/[._-]/);
  const iniciais = [base[0]?.[0], base.length > 1 ? base[base.length - 1][0] : ""].join("").toUpperCase();
  return (
    <div className="shell">
      <aside className="nav">
        <Link href="/" className="nav-brand" aria-label="Início do Agente de Assessment" style={{ color: "#fff" }}><SeniorGlyph size={30} /></Link>
        <div className="nav-avatar" title={`${u.nome} (${u.email})`}><span className="avatar">{iniciais}</span></div>
        <NavItens admin={u.papel === "admin"} />
        <form action="/auth/sair" method="post" className="nav-sair">
          <button type="submit" className="nav-item" title="Sair" aria-label="Sair" style={{ width: 64, background: "none", border: 0, cursor: "pointer" }}>
            <i className="fa-solid fa-right-from-bracket" aria-hidden="true" />
          </button>
        </form>
      </aside>
      <div>
        <header className="topbar">
          <span className="topbar-title">Agente de Assessment</span>
          <span className="topbar-user">{u.nome} · {u.papel === "admin" ? "Administrador" : "Consultor"}</span>
        </header>
        <main className="page">{children}</main>
      </div>
    </div>
  );
}
