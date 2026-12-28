import { test } from "node:test";
import assert from "node:assert/strict";
import { atividadeSchema } from "@/lib/publicAtividades";

const clienteId = "22222222-2222-4222-8222-222222222222";

test("valida os campos da atividade e remove espaços das pontas", () => {
  const resultado = atividadeSchema.parse({
    cliente_id: clienteId,
    tipo: "  ligacao  ",
    titulo: "  Retorno ao cliente  ",
    descricao: "  Cliente solicitou contato.  ",
    status: "  pendente  ",
  });

  assert.equal(resultado.tipo, "ligacao");
  assert.equal(resultado.titulo, "Retorno ao cliente");
  assert.equal(resultado.descricao, "Cliente solicitou contato.");
  assert.equal(resultado.status, "pendente");
});

test("exige cliente, tipo, título e status válidos", () => {
  const base = {
    cliente_id: clienteId,
    tipo: "ligacao",
    titulo: "Retorno ao cliente",
    status: "pendente",
  };

  assert.equal(atividadeSchema.safeParse({ ...base, cliente_id: "cliente-123" }).success, false);
  assert.equal(atividadeSchema.safeParse({ ...base, tipo: "" }).success, false);
  assert.equal(atividadeSchema.safeParse({ ...base, titulo: "   " }).success, false);
  assert.equal(atividadeSchema.safeParse({ ...base, status: "" }).success, false);
});

test("aceita descrição omitida e rejeita campos não previstos", () => {
  const semDescricao = atividadeSchema.safeParse({
    cliente_id: clienteId,
    tipo: "tarefa",
    titulo: "Ligar para o cliente",
    status: "pendente",
  });
  assert.equal(semDescricao.success, true);

  const comCampoExtra = atividadeSchema.safeParse({
    cliente_id: clienteId,
    tipo: "tarefa",
    titulo: "Ligar para o cliente",
    status: "pendente",
    card_id: clienteId,
  });
  assert.equal(comCampoExtra.success, false);
});
