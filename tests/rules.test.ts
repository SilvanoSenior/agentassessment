import { test } from "node:test";
import assert from "node:assert/strict";
import { avaliar } from "../lib/rules.ts";
import { CATALOGO } from "../lib/catalog.ts";

const todosZero = () => CATALOGO.map((v) => ({ verificacao_id: v.id, contagem: 0 }));

test("tudo zero é apto", () => {
  assert.equal(avaliar(todosZero(), []).veredito, "apto");
});

test("bloqueante vence pendência", () => {
  const r = todosZero().filter((x) => x.verificacao_id !== "G01");
  r.find((x) => x.verificacao_id === "P01")!.contagem = 25;
  assert.equal(avaliar(r, []).veredito, "nao_apto");
});

test("pendência sem bloqueante é incompleto", () => {
  const r = todosZero().filter((x) => x.verificacao_id !== "G01");
  assert.equal(avaliar(r, []).veredito, "incompleto");
});

test("decisão sem registro bloqueia; registrada vira ressalva", () => {
  const r = todosZero();
  r.find((x) => x.verificacao_id === "G01")!.contagem = 3;
  assert.equal(avaliar(r, []).veredito, "nao_apto_decisoes");
  assert.equal(avaliar(r, [{ verificacao_id: "G01" }]).veredito, "apto_ressalvas");
});

test("base de teste do SPRD112 dá não apto com 3 bloqueantes", () => {
  const r = todosZero();
  const set = (id: string, n: number) => (r.find((x) => x.verificacao_id === id)!.contagem = n);
  set("P01", 25); set("P02", 3); set("D04", 7); set("G01", 3);
  const a = avaliar(r, []);
  assert.equal(a.veredito, "nao_apto");
  assert.equal(a.bloqueantes.length, 3);
});
