// Motor de regras: determinístico, sem LLM.
// A mesma entrada e a mesma versão do catálogo dão sempre o mesmo veredito.

import { CATALOGO, type Nivel, type Verificacao } from "./catalog.ts";

export type Veredito = "apto" | "apto_ressalvas" | "nao_apto" | "nao_apto_decisoes" | "incompleto";

export interface Resultado {
  verificacao_id: string;
  contagem: number | null;
}

export interface Decisao {
  verificacao_id: string;
}

export interface Avaliacao {
  veredito: Veredito;
  contagens: Record<Nivel, number> & { pendentes: number; decisoes_abertas: number };
  bloqueantes: Verificacao[];
  decisoesAbertas: Verificacao[];
  decisoesRegistradas: Verificacao[];
  pendentes: Verificacao[];
}

export const VEREDITOS: Record<Veredito, { nome: string; descricao: string; tom: "red" | "orange" | "green" | "blue" }> = {
  nao_apto: { nome: "Não apto", descricao: "Há bloqueante aberto.", tom: "red" },
  nao_apto_decisoes: { nome: "Não apto", descricao: "Sem bloqueante, mas há decisão do cliente sem registro.", tom: "red" },
  incompleto: { nome: "Incompleto", descricao: "Há verificações sem resposta.", tom: "blue" },
  apto_ressalvas: { nome: "Apto com ressalvas", descricao: "Sem bloqueante e com todas as decisões registradas.", tom: "orange" },
  apto: { nome: "Apto", descricao: "Só alertas e informativos.", tom: "green" }
};

export function avaliar(resultados: Resultado[], decisoes: Decisao[], catalogo: Verificacao[] = CATALOGO): Avaliacao {
  const porId = new Map(resultados.map((r) => [r.verificacao_id, r.contagem]));
  const decididas = new Set(decisoes.map((d) => d.verificacao_id));
  const contagens = { B: 0, D: 0, A: 0, I: 0, pendentes: 0, decisoes_abertas: 0 };
  const bloqueantes: Verificacao[] = [];
  const decisoesAbertas: Verificacao[] = [];
  const decisoesRegistradas: Verificacao[] = [];
  const pendentes: Verificacao[] = [];

  for (const v of catalogo) {
    const c = porId.get(v.id);
    if (c === undefined || c === null) {
      pendentes.push(v);
      contagens.pendentes++;
      continue;
    }
    if (c > 0) {
      contagens[v.nivel]++;
      if (v.nivel === "B") bloqueantes.push(v);
      if (v.nivel === "D") {
        if (decididas.has(v.id)) decisoesRegistradas.push(v);
        else {
          decisoesAbertas.push(v);
          contagens.decisoes_abertas++;
        }
      }
    }
  }

  let veredito: Veredito;
  if (bloqueantes.length > 0) veredito = "nao_apto";
  else if (pendentes.length > 0) veredito = "incompleto";
  else if (decisoesAbertas.length > 0) veredito = "nao_apto_decisoes";
  else if (decisoesRegistradas.length > 0) veredito = "apto_ressalvas";
  else veredito = "apto";

  return { veredito, contagens, bloqueantes, decisoesAbertas, decisoesRegistradas, pendentes };
}
