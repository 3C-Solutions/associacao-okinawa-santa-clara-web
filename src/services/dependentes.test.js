import assert from "node:assert/strict";
import test from "node:test";
import { ErroApi } from "../lib/api.js";
import { criarServicoDependentes, montarCadastroDependente, normalizarDependente, validarCadastroDependente } from "./dependentes.js";

const formulario = {
  nome: "  Maria da Silva ",
  email: " MARIA@Example.com ",
  telefone: " (11) 99999-9999 ",
  dataNascimento: "2015-05-10",
  vinculo: "Filho(a)",
};

test("monta o payload sem família nem função e converte a data para o contrato da API", () => {
  const corpo = montarCadastroDependente(formulario);
  assert.deepEqual(corpo, {
    nome: "Maria da Silva",
    email: "maria@example.com",
    telefone: "(11) 99999-9999",
    dataNascimento: "10/05/2015",
    vinculo: "Filho(a)",
  });
  assert.equal(Object.hasOwn(corpo, "idFamilia"), false);
  assert.equal(Object.hasOwn(corpo, "idFuncaoSistema"), false);
});

test("valida nome, e-mail, telefone, nascimento e vínculo", () => {
  assert.deepEqual(validarCadastroDependente(formulario), {});
  const erros = validarCadastroDependente({
    nome: "An", email: "invalido", telefone: "123", dataNascimento: "2999-01-01", vinculo: "Primo",
  });
  assert.deepEqual(Object.keys(erros).sort(), ["dataNascimento", "email", "nome", "telefone", "vinculo"]);
});

test("envia o cadastro para a rota da própria visão com o sinal de cancelamento", async () => {
  let requisicao;
  const servico = criarServicoDependentes(async (caminho, opcoes) => {
    requisicao = { caminho, opcoes };
    return { id: 42, nome: "Maria da Silva", dataNascimento: "10/05/2015", vinculo: "Filho(a)" };
  });
  const signal = new AbortController().signal;
  const dependente = await servico.criar(formulario, signal);

  assert.equal(requisicao.caminho, "/minha-visao/dependentes");
  assert.equal(requisicao.opcoes.method, "POST");
  assert.equal(requisicao.opcoes.signal, signal);
  assert.equal(requisicao.opcoes.body.dataNascimento, "10/05/2015");
  assert.equal(dependente.id, 42);
  assert.equal(dependente.vinculo, "Filho(a)");
});

test("traduz conflito de e-mail e rejeita contrato inválido", async () => {
  const conflito = criarServicoDependentes(async () => {
    throw new ErroApi(409, "Já existe um usuário com este e-mail");
  });
  await assert.rejects(() => conflito.criar(formulario), (erro) =>
    erro.status === 409 && /e-mail já está em uso/.test(erro.message));

  const servico = criarServicoDependentes(async () => ({ id: 0, nome: "Maria" }));
  await assert.rejects(() => servico.criar(formulario), ErroApi);
  assert.throws(() => normalizarDependente({ id: 1, nome: "", vinculo: "Filho(a)" }), ErroApi);
});
