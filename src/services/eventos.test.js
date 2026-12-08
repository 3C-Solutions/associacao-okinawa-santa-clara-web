import test from "node:test";
import assert from "node:assert/strict";
import { ESPACOS_EVENTO, criarServicoEventos } from "./eventosApi.js";
import { identificarPapelAgenda } from "../lib/agenda.js";
import { criarModeloReservas, usaVisaoGeral } from "../pages/Dashboard/screens/Home/homeModel.js";

test("lista os cinco espaços de aluguel", () => {
  assert.deepEqual(ESPACOS_EVENTO.map((espaco) => espaco.label),
    ["Cozinha", "Espaço externo", "Palco", "Salão", "Espaço completo"]);
});

test("consulta o calendário pelo endpoint protegido", async () => {
  const chamadas = [];
  const api = criarServicoEventos(async (caminho, opcoes) => { chamadas.push([caminho, opcoes]); return []; });
  await api.calendario("2026-12-01", "2026-12-31");
  assert.equal(chamadas[0][0], "/eventos/calendario?inicio=2026-12-01&fim=2026-12-31");
});

test("consulta a fila da Diretoria pelo endpoint de solicitações", async () => {
  const { signal } = new AbortController();
  const reservas = [{ id: 1, status: "PENDENTE" }];
  const api = criarServicoEventos(async (caminho, opcoes) => {
    assert.equal(caminho, "/eventos/solicitacoes");
    assert.equal(opcoes.signal, signal);
    return reservas;
  });

  assert.equal(await api.solicitacoes({ signal }), reservas);
});

test("conta todas as reservas pendentes e mostra as primeiras cinco na Home", () => {
  const reservas = Array.from({ length: 6 }, (_, indice) => ({
    id: indice + 1, titulo: "Ensaio", reservadoPara: "Grupo Taiko", dtInicio: "2026-12-20", status: "PENDENTE",
  }));
  const encerradas = ["APROVADO", "RECUSADO", "CANCELADO"].map((status, indice) => ({
    ...reservas[0], id: 20 + indice, status,
  }));
  const modelo = criarModeloReservas([encerradas[0], ...reservas, ...encerradas.slice(1)]);

  assert.equal(modelo.total, 6);
  assert.deepEqual(modelo.tarefas.map(({ key }) => key), ["reserva:1", "reserva:2", "reserva:3", "reserva:4", "reserva:5"]);
  assert.deepEqual(modelo.tarefas[0], { key: "reserva:1", title: "Aprovar reserva: Ensaio", sub: "Grupo Taiko · 20/12/2026" });
  assert.deepEqual(criarModeloReservas(encerradas), { total: 0, tarefas: [] });
});

test("aceita Diretor na visão geral e exige perfil da Diretoria para a fila da Agenda", () => {
  assert.equal(usaVisaoGeral("Diretor"), true);
  assert.equal(identificarPapelAgenda(" Diretor "), "DIRETORIA");
  assert.equal(usaVisaoGeral("Teste local Swagger"), true);
  assert.equal(identificarPapelAgenda("Teste local Swagger"), "DESCONHECIDO");
  assert.equal(identificarPapelAgenda("Responsável_Departamento"), "DEPARTAMENTO");
});

test("solicitação usa POST e corpo original", async () => {
  const chamadas = [];
  const api = criarServicoEventos(async (caminho, opcoes) => { chamadas.push([caminho, opcoes]); return {}; });
  const dados = { titulo: "Evento", codigoEspaco: "SALAO" };
  await api.solicitar(dados);
  assert.deepEqual(chamadas[0], ["/eventos/solicitacoes", { method: "POST", body: dados }]);
});

test("aprovação e recusa usam PATCH", async () => {
  const chamadas = [];
  const api = criarServicoEventos(async (caminho, opcoes) => { chamadas.push([caminho, opcoes]); return {}; });
  await api.aprovar(7);
  await api.recusar(7, "Sem disponibilidade");
  assert.equal(chamadas[0][0], "/eventos/7/aprovar");
  assert.equal(chamadas[1][0], "/eventos/7/recusar");
  assert.deepEqual(chamadas[1][1].body, { motivoRecusa: "Sem disponibilidade" });
});
