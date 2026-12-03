"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITENS = [
  { href: "/assessments", icone: "list-check", nome: "Assessments", exato: true },
  { href: "/assessments/novo", icone: "plus", nome: "Novo assessment", exato: true },
  { href: "/catalogo", icone: "book", nome: "Catálogo de verificações", exato: false }
];
const ADMIN = [
  { href: "/admin/observabilidade", icone: "chart-line", nome: "Observabilidade", exato: false },
  { href: "/admin/usuarios", icone: "users", nome: "Usuários", exato: false }
];

export function NavItens({ admin = false }: { admin?: boolean }) {
  const p = usePathname();
  return (
    <nav aria-label="Módulos">
      {[...ITENS, ...(admin ? ADMIN : [])].map((i) => {
        const ativo = i.exato ? p === i.href || (i.href === "/assessments" && /^\/assessments\/[0-9a-f-]{36}/.test(p)) : p.startsWith(i.href);
        return (
          <Link key={i.href} href={i.href} className="nav-item" title={i.nome} aria-label={i.nome} aria-current={ativo ? "page" : undefined}>
            <i className={`fa-solid fa-${i.icone}`} aria-hidden="true" />
          </Link>
        );
      })}
    </nav>
  );
}
