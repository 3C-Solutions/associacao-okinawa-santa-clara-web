import test from "node:test";
import assert from "node:assert/strict";
import { criarClienteApi } from "./api.js";

test("preserva a mensagem detalhada de erro em rotas de Agenda", async () => {
  const detalhe = "O evento solicitado não está mais disponível.";
  const requisitar = criarClienteApi({
    adapter: async (config) => ({
      data: JSON.stringify({ status: 404, mensagem: ` ${detalhe} ` }),
      status: 404,
      statusText: "Not Found",
      headers: {},
      config,
    }),
  });

  await assert.rejects(requisitar("/eventos/7"), {
    status: 404,
    message: detalhe,
  });
});

test("preserva a mensagem e o código de conflito recebidos em um download", async () => {
  const detalhe = "Os filtros de exportação entram em conflito.";
  const requisitar = criarClienteApi({
    adapter: async (config) => ({
      data: new Blob([JSON.stringify({ mensagem: detalhe, codigo: "FILTROS_CONFLITANTES" })]),
      status: 409,
      statusText: "Conflict",
      headers: {},
      config,
    }),
  });

  await assert.rejects(requisitar("/usuarios/export.xlsx", { download: true }), {
    status: 409,
    message: detalhe,
    codigo: "FILTROS_CONFLITANTES",
  });
});

test("mantém a mensagem padrão para erros fora da Agenda com outros status", async () => {
  const requisitar = criarClienteApi({
    adapter: async (config) => ({
      data: JSON.stringify({ mensagem: "Detalhe interno" }),
      status: 404,
      headers: {},
      config,
    }),
  });

  await assert.rejects(requisitar("/usuarios/7"), {
    status: 404,
    message: "O registro solicitado não foi encontrado. Atualize os dados e tente novamente.",
  });
});

test("cliente da API retorna XLSX binário e os headers do download autenticado", async () => {
  const arquivo = new Blob(["xlsx"], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  let configRecebida;
  const requisitar = criarClienteApi({
    baseUrl: "/api",
    adapter: async (config) => {
      configRecebida = config;
      return {
        data: arquivo,
        status: 200,
        statusText: "OK",
        headers: { "content-disposition": "attachment; filename=usuarios.xlsx" },
        config,
      };
    },
  });

  const resposta = await requisitar("/usuarios/export.xlsx", { token: "jwt-teste", download: true });

  assert.equal(resposta.data, arquivo);
  assert.equal(resposta.contentDisposition, "attachment; filename=usuarios.xlsx");
  assert.equal(configRecebida.responseType, "blob");
  assert.equal(configRecebida.headers.get("Accept"), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  assert.equal(configRecebida.headers.get("Authorization"), "Bearer jwt-teste");
});
