import test from "node:test";
import assert from "node:assert/strict";

import { normalizarPerfil, perfilDe } from "../lib/perfil.js";
import { situacaoSite } from "../pages/Dashboard/screens/Departments/status.js";
import { validarDepartamento } from "../pages/Dashboard/screens/Departments/validation.js";
import {
  criarServicoDepartamentos,
  montarCorpo,
  normalizarDepartamento,
} from "./departamentos.js";
import {
  contarPendentes,
  criarServicoSolicitacoes,
  normalizarSolicitacao,
} from "./solicitacoesDepartamentos.js";

const respostaDepartamento = {
  id: 12,
  nome: "Karate",
  descricao: "Turma de karate",
  diaSemana: "Quarta-feira",
  horario: "19:00:00",
  professor: "Ana Higa",
  escola: null,
  valorMensal: 0,
  quantidadeVagas: 20,
  ativo: false,
  exibirSite: true,
  fkResponsavelDepartamento: 3,
  fkFamilia: 2,
};

const formulario = {
  name: "Karate",
  description: "Turma de karate",
  day: "Quarta-feira",
  time: "19:00",
  teacher: "Ana Higa",
  school: "",
  fee: "0",
  capacity: "20",
  responsavelId: "3",
  familiaId: "2",
  active: false,
  exibirSite: true,
  imageFile: null,
};

test("o perfil do painel vem da sessão, com fallback no nome da função", () => {
  assert.equal(perfilDe({ funcaoSistema: { nome: "Diretoria" } }), "diretoria");
  assert.equal(perfilDe({ funcaoSistema: { nome: "ADMIN" } }), "diretoria");
  assert.equal(perfilDe({ funcaoSistema: { nome: "Responsável de Departamento" } }), "responsavel");
  assert.equal(perfilDe({ funcaoSistema: { nome: "Associado" } }), "associado");
  assert.equal(perfilDe({ perfil: "responsavel", funcaoSistema: { nome: "Associado" } }), "responsavel");
  assert.equal(perfilDe({ funcaoSistema: { nome: "Teste Swagger" } }), "associado");
  assert.equal(normalizarPerfil(" Responsável "), "responsavel");
});

test("situação do site diferencia inativo, oculto e publicado", () => {
  const inativo = situacaoSite({ active: false, exibirSite: true });
  assert.equal(inativo.rotulo, "Oculto (inativo)");
  assert.equal(inativo.tom, "neutral");
  assert.equal(inativo.publicado, false);

  const oculto = situacaoSite({ active: true, exibirSite: false });
  assert.equal(oculto.rotulo, "Oculto no site");
  assert.equal(oculto.tom, "warning");
  assert.equal(oculto.publicado, false);

  const publicado = situacaoSite({ active: true, exibirSite: true });
  assert.equal(publicado.rotulo, "Publicado no site");
  assert.equal(publicado.tom, "success");
  assert.equal(publicado.publicado, true);
});

test("solicitações são normalizadas e apenas pendentes contam para o badge", () => {
  const solicitacao = normalizarSolicitacao({
    id: 7,
    fkUsuario: 5,
    nomeUsuario: "Ana",
    fkFamilia: 2,
    fkDepartamento: 12,
    nomeDepartamento: "Karate",
    dataSolicitacao: "2026-11-29",
    status: "PENDENTE",
  });

  assert.equal(solicitacao.departmentId, 12);
  assert.equal(solicitacao.departmentName, "Karate");
  assert.equal(solicitacao.fkUsuario, 5);
  assert.equal(contarPendentes([solicitacao, { status: "APROVADA" }, { status: "RECUSADA" }]), 1);
});

test("o serviço de solicitações usa os endpoints do contrato atual", async () => {
  const chamadas = [];
  const resposta = { id: 7, fkDepartamento: 12, status: "APROVADA" };
  const servico = criarServicoSolicitacoes(async (caminho, opcoes) => {
    chamadas.push([caminho, opcoes]);
    return caminho === "/solicitacoes-departamento/pendentes"
      ? [resposta]
      : resposta;
  });

  await servico.listarPendentes();
  assert.equal(chamadas.at(-1)[0], "/solicitacoes-departamento/pendentes");

  await servico.solicitar(12);
  assert.equal(chamadas.at(-1)[0], "/solicitacoes-departamento");
  assert.equal(chamadas.at(-1)[1].method, "POST");
  assert.equal(chamadas.at(-1)[1].body.fkDepartamento, 12);

  await servico.aprovar(7);
  assert.equal(chamadas.at(-1)[0], "/solicitacoes-departamento/7/aprovar");
  assert.equal(chamadas.at(-1)[1].method, "PATCH");

  await servico.recusar(7);
  assert.equal(chamadas.at(-1)[0], "/solicitacoes-departamento/7/recusar");

  await servico.cancelar(7);
  assert.equal(chamadas.at(-1)[0], "/solicitacoes-departamento/7/cancelar");
});

test("ativo e exibirSite são independentes na leitura e na gravação", async () => {
  const departamento = normalizarDepartamento(respostaDepartamento);
  assert.equal(departamento.active, false);
  assert.equal(departamento.exibirSite, true);
  assert.deepEqual(validarDepartamento(formulario, 0), {});

  const corpo = montarCorpo(formulario);
  const dados = JSON.parse(await corpo.get("dados").text());
  assert.equal(dados.ativo, false);
  assert.equal(dados.exibirSite, true);

  const chamadas = [];
  const servico = criarServicoDepartamentos(async (caminho, opcoes) => {
    chamadas.push([caminho, opcoes]);
    return respostaDepartamento;
  });

  await servico.alterarExibicaoSite(12, true);
  assert.equal(chamadas.at(-1)[0], "/departamentos/12/exibir-site?exibirSite=true");
  assert.equal(chamadas.at(-1)[1].method, "PATCH");
  assert.equal(chamadas.at(-1)[1].body, undefined);

  await servico.alterarVisibilidade(12, true);
  assert.equal(chamadas.at(-1)[0], "/departamentos/12/visibilidade?ativo=true");
  assert.equal(chamadas.at(-1)[1].method, "PATCH");

  await servico.excluir(12);
  assert.equal(chamadas.at(-1)[0], "/departamentos/12");
  assert.equal(chamadas.at(-1)[1].method, "DELETE");
});
