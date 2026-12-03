import Link from "next/link";
import { Icon, SeniorGlyph, Stat } from "@/components/sds.tsx";
import { CATALOGO, CATALOGO_VERSAO, NIVEIS, type Nivel } from "@/lib/catalog.ts";

const PASSOS = [
  ["Entrar", "Com o e-mail e a senha que você criou pelo link de acesso enviado pelo administrador. O login identifica quem rodou."],
  ["Cliente e ambiente", "Empresa, tenant, servidor, banco e versões do XT e do integrador."],
  ["Autorização do cliente", "O responsável do cliente autoriza a coleta e fica registrado."],
  ["Coleta na rede do cliente", "O coletor roda no servidor do cliente, com usuário de banco só leitura, e envia só contagens."],
  ["Verificações manuais", "O consultor responde o que o coletor ainda não mede, como customizações e funções em uso."],
  ["Veredito e decisões", "Apto, apto com ressalvas ou não apto, com o roteiro de cada bloqueante e o registro das decisões do cliente."],
  ["Entrega", "O responsável do cliente confirma o recebimento. Só então a rodada fica entregue."]
];

export default function Landing() {
  const porNivel = (n: Nivel) => CATALOGO.filter((v) => v.nivel === n).length;
  return (
    <>
      <header className="lp-top">
        <div className="lp-bar">
          <span className="lp-mark"><SeniorGlyph size={22} /></span>
          <span className="lp-nome">Agente de Assessment</span>
          <span style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
            <Link className="btn" href="/catalogo">Catálogo</Link>
            <Link className="btn" href="/assessments">Meus assessments</Link>
          </span>
        </div>
      </header>
      <main className="lp">
        <section className="lp-hero">
          <div className="panel" style={{ marginBottom: 0 }}>
            <h1>Saiba se o cliente pode migrar do Ronda XT para o Ronda X antes de rodar a carga</h1>
            <p className="lead">O Agente de Assessment cruza o que o cliente usa no Ronda XT com o que o Integrador SAM aceita e com o que o Ronda X oferece. Sai um veredito, a lista do que bloqueia, o roteiro de correção de cada item e um registro que ninguém altera.</p>
            <div className="acoes" style={{ justifyContent: "flex-start" }}>
              <Link className="btn btn-p" href="/assessments/novo"><Icon name="play" />Iniciar assessment</Link>
              <Link className="btn" href="/catalogo"><Icon name="list-check" />Ver o catálogo</Link>
            </div>
          </div>
          <div className="panel" style={{ marginBottom: 0 }}>
            <div className="panel-h"><h2>Como funciona</h2></div>
            <div className="fluxo"><ol>
              {PASSOS.map(([t, d], i) => (
                <li key={t}><span className="n">{i + 1}</span><span><b>{t}.</b> <span className="muted">{d}</span></span></li>
              ))}
            </ol></div>
          </div>
        </section>

        <div className="stats" style={{ marginTop: 16 }}>
          <Stat valor={CATALOGO.length} rotulo={`verificações no catálogo ${CATALOGO_VERSAO}`} />
          {(["B", "D", "A", "I"] as Nivel[]).map((n) => <Stat key={n} valor={porNivel(n)} rotulo={NIVEIS[n].nome.toLowerCase()} />)}
          <Stat valor={CATALOGO.filter((v) => v.origem === "coletor").length} rotulo="medidas pelo coletor" />
        </div>

        <div className="grid g3">
          <div className="panel">
            <div className="panel-h"><h2>O que é coletado</h2></div>
            <p>Contagens por verificação e chaves técnicas do XT (empresa, matrícula, código do dispositivo). <b>Nome, CPF e documento não saem da rede do cliente.</b></p>
            <p className="muted">Requisitos: servidor com acesso ao banco do Ronda XT, Node.js 22 e um usuário de banco só leitura.</p>
          </div>
          <div className="panel">
            <div className="panel-h"><h2>Como sai o veredito</h2></div>
            <p>O motor de regras aplica o catálogo versionado, sem IA. Bloqueante aberto ou decisão do cliente sem registro dá <b>não apto</b>. Sem bloqueante e com as decisões registradas, <b>apto com ressalvas</b>.</p>
          </div>
          <div className="panel">
            <div className="panel-h"><h2>O que fica registrado</h2></div>
            <p>Quem rodou, onde, quando, quanto tempo cada etapa levou, o resultado e quem do cliente autorizou e recebeu. O log só aceita novas entradas e cada uma leva o hash da anterior.</p>
          </div>
        </div>
      </main>
    </>
  );
}
