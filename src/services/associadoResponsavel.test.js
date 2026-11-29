import assert from "node:assert/strict";
import test from "node:test";
import { ErroApi } from "../lib/api.js";
import { criarServicoAssociadoResponsavel, normalizarVisaoAssociado } from "./associadoResponsavel.js";

const resposta = {
  familia: { id: 8, nome: "Takara", endereco: null },
  membros: [{ id: 3, nome: "Ana Takara", dataNascimento: "02/05/2010" }],
  anuidades: [{ id: 2026, ano: 2026, valor: 120, dataVencimento: "2026-03-31", status: "Pago" }],
};

test("normaliza os dados familiares e anuidades da própria conta", () => {
  const dados = normalizarVisaoAssociado(resposta);
  assert.equal(dados.familia.id, 8);
  assert.equal(dados.membros[0].nome, "Ana Takara");
  assert.equal(dados.anuidades[0].status, "Pago");
});

test("consulta a rota sem aceitar identificador de família informado pelo cliente", async () => {
  let requisicao;
  const servico = criarServicoAssociadoResponsavel(async (caminho, opcoes) => {
    requisicao = { caminho, opcoes };
    return resposta;
  });
  const signal = new AbortController().signal;
  await servico.consultar(signal);
  assert.equal(requisicao.caminho, "/minha-visao");
  assert.equal(requisicao.opcoes.signal, signal);
});

test("rejeita pagamento ou membro com contrato inválido", () => {
  assert.throws(() => normalizarVisaoAssociado({
    ...resposta,
    anuidades: [{ ...resposta.anuidades[0], status: "Em análise" }],
  }), ErroApi);
  assert.throws(() => normalizarVisaoAssociado({
    ...resposta,
    membros: [{ ...resposta.membros[0], id: 0 }],
  }), ErroApi);
});
