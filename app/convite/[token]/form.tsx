"use client";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { definirSenha, type RespostaSenha } from "./actions.ts";

// Força da senha: só informa, não bloqueia (regra do SDS para Password Strength).
function forca(s: string) {
  let p = 0;
  if (s.length >= 10) p++;
  if (s.length >= 14) p++;
  if (/[a-z]/.test(s) && /[A-Z]/.test(s)) p++;
  if (/\d/.test(s)) p++;
  if (/[^A-Za-z0-9]/.test(s)) p++;
  return p <= 2 ? ["Fraca", "b-red"] : p === 3 ? ["Média", "b-yellow"] : ["Forte", "b-green"];
}

function Botao() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn-p" disabled={pending}>
      <i className={`fa-solid ${pending ? "fa-spinner fa-spin" : "fa-key"}`} aria-hidden="true" />
      {pending ? "Aguarde…" : "Salvar senha e entrar"}
    </button>
  );
}

export function FormSenha({ token, email }: { token: string; email: string }) {
  const [estado, acao] = useActionState(definirSenha, undefined as RespostaSenha);
  const [senha, setSenha] = useState("");
  const [rotulo, tom] = forca(senha);
  return (
    <form action={acao}>
      {estado?.erro && <div className="alert a-err" role="alert"><i className="fa-solid fa-circle-xmark" aria-hidden="true" /><div>{estado.erro}</div></div>}
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="email" value={email} autoComplete="username" />
      <div className="campos">
        <div className="campo c12">
          <label htmlFor="senha">Nova senha<span className="req">*</span></label>
          <input id="senha" name="senha" type="password" required minLength={10} maxLength={72} autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
          <span className="ajuda">Pelo menos 10 caracteres. {senha && <>Força: <span className={`badge ${tom}`}>{rotulo}</span></>}</span>
        </div>
        <div className="campo c12">
          <label htmlFor="confirma">Confirme a senha<span className="req">*</span></label>
          <input id="confirma" name="confirma" type="password" required minLength={10} maxLength={72} autoComplete="new-password" />
        </div>
      </div>
      <div className="acoes"><Botao /></div>
    </form>
  );
}
