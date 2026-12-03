// Embute os arquivos do coletor num módulo TS, para a rota de download montar o .zip sem ler o disco no servidor.
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";

const ARQUIVOS = ["LEIA-ME.txt", "rodar-coletor.cmd", "package.json", "coletor.mjs", "consultas.mjs"];
const lista = ARQUIVOS.map((nome) => {
  let conteudo = readFileSync(new URL(`../coletor/${nome}`, import.meta.url), "utf8");
  if (nome.endsWith(".cmd") || nome.endsWith(".txt")) conteudo = conteudo.replace(/\r?\n/g, "\r\n");
  return { nome, conteudo };
});
const versao = JSON.parse(lista.find((a) => a.nome === "package.json").conteudo).version;
const hash = createHash("sha256").update(lista.map((a) => a.nome + a.conteudo).join("")).digest("hex").slice(0, 12);
const ts = `// Gerado por scripts/embutir-coletor.mjs. Não edite: altere os arquivos em coletor/ e rode npm run embutir-coletor.\n` +
  `export const COLETOR_VERSAO = ${JSON.stringify(versao)};\nexport const COLETOR_HASH = ${JSON.stringify(hash)};\n` +
  `export const COLETOR_ARQUIVOS: { nome: string; conteudo: string }[] = ${JSON.stringify(lista, null, 0)};\n`;
writeFileSync(new URL("../lib/coletor-arquivos.ts", import.meta.url), ts);
console.log(`coletor ${versao} (${hash}) embutido: ${lista.length} arquivos`);
