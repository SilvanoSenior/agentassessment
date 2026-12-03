"use client";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { convidar, gerarLinkSenha, type RespostaAdmin } from "@/app/(app)/admin/actions.ts";

function Enviar({ children, icone, primario = true, pequeno = false }: { children: React.ReactNode; icone: string; primario?: boolean; pequeno?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={`btn ${primario ? "btn-p" : ""} ${pequeno ? "btn-sm" : ""}`} disabled={pending}>
      <i className={`fa-solid ${pending ? "fa-spinner fa-spin" : "fa-" + icone}`} aria-hidden="true" />
      {pending ? "Aguarde…" : children}
    </button>
  );
}

const fmt = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" }).format(new Date(iso));

function textoEmail(r: NonNullable<RespostaAdmin>) {
  const primeiro = (r.nome ?? "").split(" ")[0] || "Olá";
  const assunto = r.motivo === "redefinir" ? "Agente de Assessment: link para redefinir sua senha" : "Seu acesso ao Agente de Assessment";
  const corpo = [
    `Olá, ${primeiro}.`,
    "",
    r.motivo === "redefinir"
      ? "Segue o link para você definir uma nova senha no Agente de Assessment."
      : "Você recebeu acesso ao Agente de Assessment, a ferramenta que avalia se um cliente do Ronda XT pode migrar para o Ronda X.",
    "",
    "1. Abra o link abaixo.",
    "2. Crie a sua senha (pelo menos 10 caracteres).",
    "3. Você entra direto na ferramenta. Nos próximos acessos, use o seu e-mail e essa senha.",
    "",
    r.link ?? "",
    "",
    `O link vale até ${fmt(r.expira!)} (72 horas) e funciona uma única vez. Não encaminhe este e-mail.`,
    "",
    "Endereço da ferramenta: " + new URL(r.link!).origin
  ].join("\n");
  return { assunto, corpo };
}

export function LinkGerado({ r }: { r: NonNullable<RespostaAdmin> }) {
  const [copiado, setCopiado] = useState<string | null>(null);
  if (!r.link) return null;
  const { assunto, corpo } = textoEmail(r);
  const copiar = async (o: string, t: string) => { try { await navigator.clipboard.writeText(t); setCopiado(o); } catch { setCopiado(null); } };
  const mailto = `mailto:${r.email}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo)}`;
  return (
    <div style={{ marginTop: 16 }}>
      <div className="alert a-warn"><i className="fa-solid fa-key" aria-hidden="true" /><div>
        Link para <b>{r.email}</b>, válido até {fmt(r.expira!)}. Ele aparece só agora: copie antes de sair desta tela. Se perder, gere outro (o anterior deixa de valer).
      </div></div>
      <div className="campos">
        <div className="campo c12"><label htmlFor="link-convite">Link de acesso</label>
          <input id="link-convite" type="text" readOnly value={r.link} className="mono" onFocus={(e) => e.currentTarget.select()} /></div>
        <div className="campo c12"><label htmlFor="assunto-convite">Assunto do e-mail</label>
          <input id="assunto-convite" type="text" readOnly value={assunto} /></div>
        <div className="campo c12"><label htmlFor="corpo-convite">Texto do e-mail</label>
          <textarea id="corpo-convite" readOnly rows={13} value={corpo} /></div>
      </div>
      <div className="acoes">
        <a className="btn esq" href={mailto}><i className="fa-solid fa-envelope" aria-hidden="true" />Abrir no e-mail</a>
        <button type="button" className="btn" onClick={() => copiar("link", r.link!)}><i className="fa-solid fa-link" aria-hidden="true" />{copiado === "link" ? "Link copiado" : "Copiar link"}</button>
        <button type="button" className="btn btn-p" onClick={() => copiar("texto", corpo)}><i className="fa-solid fa-copy" aria-hidden="true" />{copiado === "texto" ? "Texto copiado" : "Copiar texto do e-mail"}</button>
      </div>
    </div>
  );
}

export function FormConvite() {
  const [estado, acao] = useActionState(convidar, undefined as RespostaAdmin);
  return (
    <>
      <form action={acao}>
        {estado?.erro && <div className="alert a-err" role="alert"><i className="fa-solid fa-circle-xmark" aria-hidden="true" /><div>{estado.erro}</div></div>}
        <div className="campos">
          <div className="campo c5"><label htmlFor="nome">Nome<span className="req">*</span></label><input id="nome" name="nome" type="text" required maxLength={160} /></div>
          <div className="campo c4"><label htmlFor="email">E-mail<span className="req">*</span></label><input id="email" name="email" type="email" required /></div>
          <div className="campo c3"><label htmlFor="papel">Papel<span className="req">*</span></label>
            <select id="papel" name="papel" defaultValue="consultor"><option value="consultor">Consultor</option><option value="admin">Administrador</option></select></div>
        </div>
        <div className="acoes"><Enviar icone="user-plus">Criar usuário e gerar link</Enviar></div>
      </form>
      {estado?.link && <LinkGerado r={estado} />}
    </>
  );
}

export function BotaoLinkSenha({ id, nome }: { id: string; nome: string }) {
  const [estado, acao] = useActionState(gerarLinkSenha, undefined as RespostaAdmin);
  const [fechado, setFechado] = useState<string | null>(null);
  const aberto = Boolean(estado?.link) && fechado !== estado?.link;
  return (
    <>
      <form action={acao} style={{ display: "inline" }}>
        <input type="hidden" name="id" value={id} />
        <Enviar icone="key" primario={false} pequeno>Gerar link de senha</Enviar>
      </form>
      {estado?.erro && <span className="ajuda" role="alert">{estado.erro}</span>}
      {aberto && (
        <div className="modal-fundo" role="dialog" aria-modal="true" aria-labelledby={`m-${id}`}>
          <div className="modal">
            <div className="panel-h"><h2 id={`m-${id}`}>Link de senha para {nome}</h2>
              <button type="button" className="btn btn-g" aria-label="Fechar" onClick={() => setFechado(estado!.link!)}><i className="fa-solid fa-xmark" aria-hidden="true" /></button></div>
            <LinkGerado r={estado!} />
          </div>
        </div>
      )}
    </>
  );
}
