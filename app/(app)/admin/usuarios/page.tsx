import { supabaseAdmin } from "@/lib/supabase/server.ts";
import { exigirAdmin } from "@/lib/acesso.ts";
import { Icon, PageHeader, dataHora } from "@/components/sds.tsx";
import { BotaoLinkSenha, FormConvite } from "@/components/admin.tsx";
import { alterarAtivo, alterarPapel, revogarConvite } from "../actions.ts";

export const dynamic = "force-dynamic";

export default async function Usuarios() {
  const eu = await exigirAdmin();
  const sb = supabaseAdmin();
  const [{ data: perfis }, { data: convites }, { data: contagem }] = await Promise.all([
    sb.from("perfis").select("id, email, nome, papel, ativo, ativado_em, desativado_em, ultimo_acesso_em, convidado_por_email").order("nome"),
    sb.from("convites").select("id, email, nome, papel, motivo, criado_em, criado_por_email, expira_em")
      .is("usado_em", null).is("revogado_em", null).gt("expira_em", new Date().toISOString()).order("criado_em", { ascending: false }),
    sb.from("assessments").select("criado_por")
  ]);
  const porUsuario = new Map<string, number>();
  (contagem ?? []).forEach((a) => porUsuario.set(a.criado_por, (porUsuario.get(a.criado_por) ?? 0) + 1));
  const usuarios = (perfis ?? []).filter((p) => p.ativado_em);

  return (
    <>
      <PageHeader titulo="Usuários" trilha={[{ nome: "Administração" }, { nome: "Usuários" }]} />

      <div className="panel">
        <div className="panel-h"><h2>Novo usuário</h2></div>
        <p className="muted" style={{ marginBottom: 12 }}>A ferramenta gera um link de 72 horas, de uso único. Você envia o link por e-mail; a pessoa abre, cria a senha e já entra.</p>
        <FormConvite />
      </div>

      <div className="panel">
        <div className="panel-h"><h2>Links aguardando uso</h2><span className="muted">{convites?.length ?? 0}</span></div>
        {!convites?.length ? <div className="vazio">Nenhum link em aberto.</div> : (
          <div className="tab-wrap"><table>
            <thead><tr><th>Nome</th><th>E-mail</th><th>Tipo</th><th>Papel</th><th>Criado em</th><th>Por</th><th>Expira em</th><th></th></tr></thead>
            <tbody>
              {convites.map((c) => (
                <tr key={c.id}>
                  <td>{c.nome}</td><td>{c.email}</td>
                  <td>{c.motivo === "novo" ? "Primeiro acesso" : "Redefinir senha"}</td>
                  <td>{c.papel === "admin" ? "Administrador" : "Consultor"}</td>
                  <td className="nowrap">{dataHora(c.criado_em)}</td><td>{c.criado_por_email}</td>
                  <td className="nowrap">{dataHora(c.expira_em)}</td>
                  <td className="nowrap"><form action={revogarConvite}><input type="hidden" name="id" value={c.id} />
                    <button type="submit" className="btn btn-sm"><Icon name="ban" />Revogar</button></form></td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </div>

      <div className="panel">
        <div className="panel-h"><h2>Usuários com acesso</h2><span className="muted">{usuarios.length}</span></div>
        {!usuarios.length ? <div className="vazio">Ninguém definiu a senha ainda.</div> : (
          <div className="tab-wrap"><table>
            <thead><tr><th>Nome</th><th>E-mail</th><th>Papel</th><th>Situação</th><th>Ativado em</th><th>Último acesso</th><th className="num">Assessments</th><th>Ações</th></tr></thead>
            <tbody>
              {usuarios.map((u) => (
                <tr key={u.id}>
                  <td>{u.nome}{u.id === eu.id && <span className="muted"> (você)</span>}</td>
                  <td>{u.email}</td>
                  <td>
                    <form action={alterarPapel} style={{ display: "flex", gap: 6 }}>
                      <input type="hidden" name="id" value={u.id} />
                      <select name="papel" defaultValue={u.papel} aria-label={`Papel de ${u.nome}`} disabled={u.id === eu.id} style={{ height: 28 }}>
                        <option value="consultor">Consultor</option><option value="admin">Administrador</option>
                      </select>
                      {u.id !== eu.id && <button type="submit" className="btn btn-sm" title="Salvar papel"><Icon name="floppy-disk" label="Salvar papel" /></button>}
                    </form>
                  </td>
                  <td>{u.ativo ? <span className="badge b-green">Ativo</span> : <span className="badge b-gray">Desativado</span>}</td>
                  <td className="nowrap">{dataHora(u.ativado_em)}</td>
                  <td className="nowrap">{dataHora(u.ultimo_acesso_em)}</td>
                  <td className="num">{porUsuario.get(u.id) ?? 0}</td>
                  <td className="nowrap" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {u.ativo && <BotaoLinkSenha id={u.id} nome={u.nome ?? u.email} />}
                    {u.id !== eu.id && (
                      <form action={alterarAtivo}><input type="hidden" name="id" value={u.id} /><input type="hidden" name="ativar" value={u.ativo ? "0" : "1"} />
                        <button type="submit" className="btn btn-sm"><Icon name={u.ativo ? "user-slash" : "user-check"} />{u.ativo ? "Desativar" : "Reativar"}</button></form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
        <p className="ajuda" style={{ marginTop: 8 }}>Desativar corta o acesso na hora e revoga links em aberto. O histórico do usuário continua na observabilidade.</p>
      </div>
    </>
  );
}
