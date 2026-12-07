import test from "node:test";
import assert from "node:assert/strict";
import { criarClienteApi } from "./api.js";

test("preserva a mensagem detalhada de erro somente nas rotas de Agenda", async () => {
  const detalhe = "Conflito com o evento confirmado no espaço Salão.";
  const requisitar = criarClienteApi({
    adapter: async (config) => ({
      data: JSON.stringify({ status: 409, mensagem: detalhe }),
      status: 409,
      statusText: "Conflict",
      headers: {},
      config,
    }),
  });

  await assert.rejects(requisitar("/eventos", { method: "POST" }), {
    status: 409,
    message: detalhe,
  });
});

test("mantém a mensagem genérica de conflito nos demais módulos", async () => {
  const requisitar = criarClienteApi({
    adapter: async (config) => ({
      data: JSON.stringify({ status: 409, mensagem: "Detalhe interno" }),
      status: 409,
      statusText: "Conflict",
      headers: {},
      config,
    }),
  });

  await assert.rejects(requisitar("/associados", { method: "POST" }), {
    status: 409,
    message: "Os dados entram em conflito com um cadastro existente. Confira as informações e tente novamente.",
  });
});
