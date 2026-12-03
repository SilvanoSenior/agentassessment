import type { ReactNode } from "react";
import Link from "next/link";
import { NIVEIS, type Nivel } from "@/lib/catalog.ts";
import { VEREDITOS, type Veredito } from "@/lib/rules.ts";

// Ícones: Font Awesome Free 6.7.2 (troca validada pelo time do SDS para uso fora da Senior).
export function Icon({ name, label }: { name: string; label?: string }) {
  return <i className={`fa-solid fa-${name}`} aria-hidden={label ? undefined : true} aria-label={label} />;
}

export function SeniorGlyph({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 348 613" fill="currentColor" aria-hidden="true">
      <path d="M174.719 518.932L258.161 439.782C264.546 433.762 269.614 426.603 273.072 418.719C276.53 410.834 278.31 402.378 278.31 393.838C278.31 385.298 276.53 376.843 273.072 368.958C269.614 361.073 264.546 353.915 258.161 347.895L174.719 269.199C168.45 263.304 163.474 256.289 160.077 248.56C156.681 240.83 154.933 232.539 154.933 224.165C154.933 215.792 156.681 207.501 160.077 199.771C163.474 192.042 168.45 185.027 174.719 179.132L303.718 301.496C329.517 326.089 344 359.371 344 394.066C344 428.76 329.517 462.043 303.718 486.635L174.719 609C168.45 603.105 163.474 596.09 160.077 588.36C156.681 580.631 154.933 572.34 154.933 563.966C154.933 555.592 156.681 547.301 160.077 539.572C163.474 531.842 168.45 524.828 174.719 518.932ZM173.76 94.0677L90.3189 173.218C83.9334 179.238 78.8659 186.397 75.408 194.281C71.95 202.166 70.1698 210.622 70.1698 219.162C70.1698 227.702 71.95 236.157 75.408 244.042C78.8659 251.927 83.9334 259.085 90.3189 265.105L173.76 344.256C180.03 350.151 185.006 357.166 188.402 364.895C191.798 372.625 193.547 380.916 193.547 389.289C193.547 397.663 191.798 405.954 188.402 413.684C185.006 421.413 180.03 428.428 173.76 434.323L44.2823 311.504C18.4832 286.911 4 253.629 4 218.934C4 184.24 18.4832 150.957 44.2823 126.365L173.76 4C186.213 16.0129 193.192 32.1861 193.192 49.0338C193.192 65.8815 186.213 82.0547 173.76 94.0677Z" />
    </svg>
  );
}

const TOM: Record<Nivel, string> = { B: "b-red", D: "b-orange", A: "b-yellow", I: "b-blue" };
export const NivelBadge = ({ nivel }: { nivel: Nivel }) => <span className={`badge ${TOM[nivel]}`}>{NIVEIS[nivel].nome}</span>;

export function VereditoBadge({ veredito }: { veredito: Veredito | null }) {
  if (!veredito) return <span className="badge b-gray">Sem veredito</span>;
  const v = VEREDITOS[veredito];
  return <span className={`badge b-${v.tom}`}>{v.nome}</span>;
}

const STATUS: Record<string, [string, string]> = {
  rascunho: ["Rascunho", "b-gray"], autorizado: ["Autorizado", "b-blue"], coletando: ["Coletando", "b-blue"],
  concluido: ["Concluído", "b-yellow"], entregue: ["Entregue", "b-orange"], aceito: ["Aceito pelo cliente", "b-green"],
  cancelado: ["Cancelado", "b-gray"]
};
export const StatusBadge = ({ status }: { status: string }) => {
  const [n, c] = STATUS[status] ?? [status, "b-gray"];
  return <span className={`badge ${c}`}>{n}</span>;
};

export function Alert({ tipo = "info", children }: { tipo?: "info" | "ok" | "warn" | "err"; children: ReactNode }) {
  const icone = { info: "circle-info", ok: "circle-check", warn: "triangle-exclamation", err: "circle-xmark" }[tipo];
  return <div className={`alert a-${tipo}`} role={tipo === "err" ? "alert" : "status"}><Icon name={icone} /><div>{children}</div></div>;
}

export const Stat = ({ valor, rotulo }: { valor: ReactNode; rotulo: string }) => (
  <div className="stat"><div className="stat-v">{valor}</div><div className="stat-l">{rotulo}</div></div>
);

export const LV = ({ rotulo, valor }: { rotulo: string; valor: ReactNode }) => (
  <div className="lv"><span className="lv-l">{rotulo}</span><span className="lv-v">{valor ?? "—"}</span></div>
);

export function PageHeader({ titulo, trilha, children }: { titulo: string; trilha: { nome: string; href?: string }[]; children?: ReactNode }) {
  return (
    <div className="ph">
      <div>
        <h1>{titulo}</h1>
        <nav className="crumb" aria-label="Caminho">
          <Link href="/assessments" aria-label="Início"><Icon name="house" /></Link>
          {trilha.map((t, i) => (
            <span key={i} style={{ display: "contents" }}>
              <Icon name="angle-right" />
              {t.href ? <Link href={t.href}>{t.nome}</Link> : <span className="atual">{t.nome}</span>}
            </span>
          ))}
        </nav>
      </div>
      {children ? <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{children}</div> : null}
    </div>
  );
}

export function Stepper({ etapas, atual }: { etapas: string[]; atual: number }) {
  return (
    <ol className="stepper" style={{ listStyle: "none", padding: 0 }}>
      {etapas.map((e, i) => (
        <li key={e} className={`step ${i < atual ? "ok" : i === atual ? "atual" : ""}`} aria-current={i === atual ? "step" : undefined}>
          <span className="step-n">{i < atual ? <Icon name="check" /> : i + 1}</span>
          <span>{e}</span>
        </li>
      ))}
    </ol>
  );
}

export function duracao(ms: number | null | undefined) {
  if (ms === null || ms === undefined) return "—";
  if (ms < 1000) return `${ms} ms`;
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ${s % 60} s`;
  return `${Math.floor(m / 60)} h ${m % 60} min`;
}

export function dataHora(iso: string | null | undefined) {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "medium", timeZone: "America/Sao_Paulo" }).format(new Date(iso));
}
