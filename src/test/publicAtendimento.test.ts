import { test } from "node:test";
import assert from "node:assert/strict";
import { handoffSchema, limiteInteracoes, UUID } from "@/lib/publicAtendimento";

test("usa 20 interações por padrão e aceita limites entre 1 e 100", () => {
  assert.equal(limiteInteracoes(null), 20);
  assert.equal(limiteInteracoes(""), 20);
  assert.equal(limiteInteracoes("1"), 1);
  assert.equal(limiteInteracoes("50"), 50);
  assert.equal(limiteInteracoes("100"), 100);
});

test("recusa limites inválidos", () => {
  assert.equal(limiteInteracoes("0"), null);
  assert.equal(limiteInteracoes("101"), null);
  assert.equal(limiteInteracoes("abc"), null);
  assert.equal(limiteInteracoes("1.5"), null);
});

test("handoff exige motivo não vazio e remove espaços das pontas", () => {
  const resultado = handoffSchema.parse({ motivo: "  Cliente pediu um atendente.  " });
  assert.equal(resultado.motivo, "Cliente pediu um atendente.");
  assert.equal(handoffSchema.safeParse({ motivo: "   " }).success, false);
  assert.equal(handoffSchema.safeParse({}).success, false);
  assert.equal(handoffSchema.safeParse({ motivo: "Teste", extra: true }).success, false);
});

test("valida o formato do id do cliente", () => {
  assert.equal(UUID.test("22222222-2222-4222-8222-222222222222"), true);
  assert.equal(UUID.test("cliente-123"), false);
});
