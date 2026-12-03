import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { crc32, criarZip } from "../lib/zip.ts";

test("crc32 confere com o valor de referência", () => {
  assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
});

test("zip gerado abre no unzip e preserva o conteúdo", () => {
  const dir = mkdtempSync(join(tmpdir(), "zip-"));
  const arq = join(dir, "t.zip");
  writeFileSync(arq, criarZip([{ nome: "pasta/a.txt", conteudo: "olá\r\nmundo" }, { nome: "pasta/b.mjs", conteudo: "console.log(1)" }]));
  execFileSync("unzip", ["-q", "-o", arq, "-d", dir]);
  assert.equal(readFileSync(join(dir, "pasta/a.txt"), "utf8"), "olá\r\nmundo");
  assert.equal(readFileSync(join(dir, "pasta/b.mjs"), "utf8"), "console.log(1)");
});
