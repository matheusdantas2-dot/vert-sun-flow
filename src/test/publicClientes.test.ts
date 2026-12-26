import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ORIGENS_LEAD,
  normalizarTelefone,
  telefoneCorresponde,
  telefonePadraoBusca,
  telefoneValido,
} from "@/lib/publicClientes";

test("normaliza telefone local com 10 ou 11 dígitos", () => {
  assert.equal(normalizarTelefone("(75) 3505-1673"), "557535051673");
  assert.equal(normalizarTelefone("(75) 93505-1673"), "5575935051673");
  assert.equal(normalizarTelefone("+55 (75) 93505-1673"), "5575935051673");
});

test("compara telefone formatado com o telefone normalizado", () => {
  const normalizado = normalizarTelefone("75935051673");
  assert.equal(telefoneCorresponde("(75) 93505-1673", normalizado), true);
  assert.equal(telefoneCorresponde("5511999999999", normalizado), false);
});

test("monta busca que também encontra telefones com máscara", () => {
  assert.equal(telefonePadraoBusca("5575935051673"), "*7*5*9*3*5*0*5*1*6*7*3*");
});

test("aceita somente telefones brasileiros normalizados", () => {
  assert.equal(telefoneValido("5575935051673"), true);
  assert.equal(telefoneValido("123"), false);
});

test("mantém as origens anteriores e adiciona WhatsApp", () => {
  assert.deepEqual(ORIGENS_LEAD, [
    "trafego",
    "indicacao",
    "prospeccao",
    "reativacao",
    "licitacao",
    "whatsapp",
  ]);
});
