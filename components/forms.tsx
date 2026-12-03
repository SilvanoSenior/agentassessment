"use client";
import { useActionState, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  autorizar, criarAssessment, entregar, gerarTokenColetor, importarPacote, registrarDecisao, rodarDemonstracao, salvarManuais,
  type Resposta
} from "@/app/(app)/assessments/actions.ts";

type Estado = Resposta;

function Enviar({ children, icone, primario = true }: { children: React.ReactNode; icone: string; primario?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={`btn ${primario ? "btn-p" : ""}`} disabled={pending}>
      <i className={`fa-solid ${pending ? "fa-spinner fa-spin" : "fa-" + icone}`} aria-hidden="true" />
      {pending ? "Aguarde…" : children}
    </button>
  );
}

const Erro = ({ e }: { e?: Estado }) =>
  e?.erro ? <div className="alert a-err" role="alert"><i className="fa-solid fa-circle-xmark" aria-hidden="true" /><div>{e.erro}</div></div> : null;

export function FormNovo() {
  const [estado, acao] = useActionState(criarAssessment, undefined as Estado);
  return (
    <form action={acao}>
      <Erro e={estado} />
      <div className="campos">
        <div className="campo c6"><label htmlFor="cliente_nome">Cliente<span className="req">*</span></label><input id="cliente_nome" name="cliente_nome" type="text" required maxLength={160} /></div>
        <div className="campo c3"><label htmlFor="cliente_cnpj">CNPJ</label><input id="cliente_cnpj" name="cliente_cnpj" type="text" maxLength={20} inputMode="numeric" /></div>
        <div className="campo c3"><label htmlFor="tenant">Tenant Senior X</label><input id="tenant" name="tenant" type="text" maxLength={120} /></div>
        <div className="campo c4"><label htmlFor="servidor">Servidor do Ronda XT<span className="req">*</span></label><input id="servidor" name="servidor" type="text" required maxLength={120} /><span className="ajuda">Nome do servidor onde o coletor vai rodar.</span></div>
        <div className="campo c4"><label htmlFor="banco_tipo">Banco de dados<span className="req">*</span></label>
          <select id="banco_tipo" name="banco_tipo" required defaultValue="sqlserver">
            <option value="sqlserver">SQL Server</option><option value="oracle">Oracle</option><option value="postgresql">PostgreSQL</option>
          </select></div>
        <div className="campo c4"><label htmlFor="banco_nome">Nome da base</label><input id="banco_nome" name="banco_nome" type="text" maxLength={120} /></div>
        <div className="campo c3"><label htmlFor="versao_xt">Versão do Ronda XT</label><input id="versao_xt" name="versao_xt" type="text" maxLength={40} placeholder="6.10.4.90" /></div>
        <div className="campo c3"><label htmlFor="versao_integrador">Versão do integrador</label><input id="versao_integrador" name="versao_integrador" type="text" maxLength={40} /></div>
        <div className="campo c6"><label htmlFor="observacao">Observação</label><input id="observacao" name="observacao" type="text" maxLength={500} /></div>
      </div>
      <div className="acoes">
        <Link href="/assessments" className="btn btn-g esq">Cancelar</Link>
        <Enviar icone="arrow-right">Criar e continuar</Enviar>
      </div>
    </form>
  );
}

export function FormAutorizar({ id }: { id: string }) {
  const [estado, acao] = useActionState(autorizar, undefined as Estado);
  return (
    <form action={acao}>
      <Erro e={estado} />
      <input type="hidden" name="id" value={id} />
      <div className="campos">
        <div className="campo c6"><label htmlFor="responsavel_nome">Responsável do cliente<span className="req">*</span></label><input id="responsavel_nome" name="responsavel_nome" type="text" required maxLength={160} /></div>
        <div className="campo c6"><label htmlFor="responsavel_email">E-mail do responsável<span className="req">*</span></label><input id="responsavel_email" name="responsavel_email" type="email" required /></div>
        <div className="campo c12">
          <label className="check" htmlFor="ciente"><input id="ciente" name="ciente" type="checkbox" required />
            <span>O responsável do cliente autoriza a coleta de contagens e chaves técnicas do Ronda XT. Nome, CPF e documento de pessoas não saem da rede do cliente.</span></label>
        </div>
      </div>
      <div className="acoes"><Enviar icone="check">Registrar autorização</Enviar></div>
    </form>
  );
}

function FormImportar({ id }: { id: string }) {
  const [estado, acao] = useActionState(importarPacote, undefined as Estado);
  return (
    <form action={acao}>
      <Erro e={estado} />
      {estado?.ok && <div className="alert a-ok" role="status"><i className="fa-solid fa-circle-check" aria-hidden="true" /><div>Resultado importado.</div></div>}
      <input type="hidden" name="id" value={id} />
      <div className="campos">
        <div className="campo c8"><label htmlFor="pacote">Arquivo do coletor (pacote-….json)</label>
          <input id="pacote" name="pacote" type="file" accept=".json,application/json" required /></div>
        <div className="c4" style={{ display: "flex", alignItems: "end", justifyContent: "flex-end" }}><Enviar icone="file-import" primario={false}>Importar resultado</Enviar></div>
      </div>
      <p className="ajuda">Para servidor sem internet: rode o coletor com --somente-local e traga o arquivo da pasta saida. O hash do arquivo fica no log.</p>
    </form>
  );
}

export function PainelColeta({ id, coletando }: { id: string; coletando: boolean }) {
  const [estado, acao] = useActionState(gerarTokenColetor, undefined as Estado);
  const router = useRouter();
  const [copiado, setCopiado] = useState<string | null>(null);
  useEffect(() => {
    if (!coletando && !estado?.token) return;
    const t = setInterval(() => router.refresh(), 5000);
    return () => clearInterval(t);
  }, [coletando, estado?.token, router]);
  const args = estado?.token
    ? `--app ${estado.url} --assessment ${estado.id} --token ${estado.token} --banco <sqlserver|oracle|postgresql> --conexao "<conexão só leitura>"`
    : "";
  const windows = `rodar-coletor.cmd ${args}`;
  const linux = `npm install --omit=dev && node coletor.mjs ${args}`;
  const local = `rodar-coletor.cmd --somente-local --assessment ${estado?.id ?? id} --banco <sqlserver|oracle|postgresql> --conexao "<conexão só leitura>"`;
  const copiar = async (o: string, t: string) => { try { await navigator.clipboard.writeText(t); setCopiado(o); } catch { setCopiado(null); } };
  const Bloco = ({ titulo, texto, chave }: { titulo: string; texto: string; chave: string }) => (
    <div style={{ marginTop: 12 }}>
      <div className="lv-l" style={{ marginBottom: 4 }}>{titulo}</div>
      <pre className="mono" style={{ background: "#fbfafc", border: "1px solid #dedce5", padding: 12, whiteSpace: "pre-wrap", overflowWrap: "anywhere", margin: 0 }}>{texto}</pre>
      <button type="button" className="btn btn-sm" style={{ marginTop: 6 }} onClick={() => copiar(chave, texto)}>
        <i className="fa-solid fa-copy" aria-hidden="true" />{copiado === chave ? "Copiado" : "Copiar"}
      </button>
    </div>
  );
  return (
    <div>
      {estado?.erro && <div className="alert a-err" role="alert"><i className="fa-solid fa-circle-xmark" aria-hidden="true" /><div>{estado.erro}</div></div>}
      <ol style={{ paddingLeft: 18, margin: "0 0 12px" }}>
        <li>Baixe o coletor e extraia no servidor do cliente (precisa de Node.js 22 e acesso ao banco do Ronda XT).</li>
        <li>Gere o comando abaixo e rode na pasta extraída, com um usuário de banco só leitura.</li>
        <li>O resultado volta sozinho para esta tela. Sem internet no servidor, use o modo local e importe o arquivo.</li>
      </ol>
      <div className="acoes" style={{ justifyContent: "flex-start", marginTop: 0 }}>
        <a className="btn" href={`/api/coletor/pacote?assessment=${id}`}><i className="fa-solid fa-download" aria-hidden="true" />Baixar coletor (.zip)</a>
        <form action={acao}>
          <input type="hidden" name="id" value={id} />
          <Enviar icone="terminal">{estado?.token ? "Gerar novo comando" : "Gerar comando do coletor"}</Enviar>
        </form>
      </div>
      {estado?.token ? (
        <div style={{ marginTop: 12 }}>
          <div className="alert a-warn"><i className="fa-solid fa-key" aria-hidden="true" /><div>Token de uso único, válido até {new Date(estado.expira!).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}. Ele aparece só agora: copie o comando. Troque &lt;…&gt; pelos dados do cliente.</div></div>
          <Bloco titulo="Windows (Prompt de Comando, na pasta do coletor)" texto={windows} chave="win" />
          <Bloco titulo="Linux" texto={linux} chave="linux" />
          <Bloco titulo="Servidor sem internet (gera o arquivo para importar)" texto={local} chave="local" />
        </div>
      ) : null}
      <div className="panel-h" style={{ marginTop: 20 }}><h2 style={{ fontSize: 16 }}>Importar resultado do coletor</h2></div>
      <FormImportar id={id} />
      <div className="acoes">
        <form action={rodarDemonstracao} className="esq">
          <input type="hidden" name="id" value={id} />
          <Enviar icone="flask" primario={false}>Rodar em modo demonstração</Enviar>
        </form>
      </div>
      <p className="ajuda">O modo demonstração usa os números da base de teste do SPRD112 e fica marcado no registro como demonstração.</p>
    </div>
  );
}

export function FormManuais({ id, itens }: { id: string; itens: { id: string; verificacao: string; nivel: string; valor: number | null }[] }) {
  const [estado, acao] = useActionState(salvarManuais, undefined as Estado);
  return (
    <form action={acao}>
      <Erro e={estado} />
      {estado?.ok && <div className="alert a-ok" role="status"><i className="fa-solid fa-circle-check" aria-hidden="true" /><div>{estado.total} respostas registradas.</div></div>}
      <input type="hidden" name="id" value={id} />
      <div className="tab-wrap"><table>
        <thead><tr><th>ID</th><th>Verificação</th><th>Nível</th><th className="num">Ocorrências</th></tr></thead>
        <tbody>
          {itens.map((i) => (
            <tr key={i.id}>
              <td className="nowrap"><b>{i.id}</b></td>
              <td><label htmlFor={`m_${i.id}`}>{i.verificacao}</label></td>
              <td className="nowrap">{i.nivel}</td>
              <td className="num"><input id={`m_${i.id}`} name={`m_${i.id}`} type="number" min={0} step={1} defaultValue={i.valor ?? ""} placeholder="—" /></td>
            </tr>
          ))}
        </tbody>
      </table></div>
      <p className="ajuda" style={{ marginTop: 8 }}>Informe 0 quando o item não existe no cliente. Campo vazio continua pendente e deixa o veredito incompleto.</p>
      <div className="acoes"><Enviar icone="floppy-disk">Salvar respostas</Enviar></div>
    </form>
  );
}

export function FormDecisao({ id, verificacao }: { id: string; verificacao: string }) {
  const [estado, acao] = useActionState(registrarDecisao, undefined as Estado);
  const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
  return (
    <form action={acao} style={{ marginTop: 12 }}>
      <Erro e={estado} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="verificacao_id" value={verificacao} />
      <div className="campos">
        <div className="campo c12"><label htmlFor={`alt_${verificacao}`}>Alternativa escolhida pelo cliente<span className="req">*</span></label><textarea id={`alt_${verificacao}`} name="alternativa" rows={2} required maxLength={1000} /></div>
        <div className="campo c4"><label htmlFor={`nome_${verificacao}`}>Quem decidiu<span className="req">*</span></label><input id={`nome_${verificacao}`} name="decidido_por_nome" type="text" required /></div>
        <div className="campo c4"><label htmlFor={`cargo_${verificacao}`}>Cargo</label><input id={`cargo_${verificacao}`} name="decidido_por_cargo" type="text" /></div>
        <div className="campo c4"><label htmlFor={`data_${verificacao}`}>Data da decisão<span className="req">*</span></label><input id={`data_${verificacao}`} name="decidido_em" type="date" required defaultValue={hoje} max={hoje} /></div>
      </div>
      <div className="acoes"><Enviar icone="file-signature" primario={false}>Registrar decisão</Enviar></div>
    </form>
  );
}

export function FormEntregar({ id, desabilitado }: { id: string; desabilitado: boolean }) {
  const [estado, acao] = useActionState(entregar, undefined as Estado);
  const [copiado, setCopiado] = useState(false);
  if (estado?.link) {
    return (
      <div>
        <div className="alert a-ok" role="status"><i className="fa-solid fa-circle-check" aria-hidden="true" /><div>Relatório entregue. Envie o link abaixo ao responsável do cliente para ele confirmar o recebimento. O link aparece só agora.</div></div>
        <pre className="mono" style={{ background: "#fbfafc", border: "1px solid #dedce5", padding: 12, overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}>{estado.link}</pre>
        <button type="button" className="btn" onClick={async () => { try { await navigator.clipboard.writeText(estado.link!); setCopiado(true); } catch { setCopiado(false); } }}>
          <i className="fa-solid fa-copy" aria-hidden="true" />{copiado ? "Copiado" : "Copiar link"}
        </button>
      </div>
    );
  }
  return (
    <form action={acao}>
      <Erro e={estado} />
      <input type="hidden" name="id" value={id} />
      <p>Ao entregar, as respostas ficam travadas e é gerado o link de aceite para o responsável do cliente.</p>
      <div className="acoes">{desabilitado ? <button className="btn btn-p" disabled>Entregar relatório</button> : <Enviar icone="paper-plane">Entregar relatório</Enviar>}</div>
    </form>
  );
}
