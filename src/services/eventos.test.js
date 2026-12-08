import test from "node:test";
import assert from "node:assert/strict";
import { ESPACOS_EVENTO, criarServicoEventos, listarEventosAprovados } from "./eventosApi.js";
import { criarMarcacoesAgenda, identificarPapelAgenda, mesDaData, periodoDoMes } from "../lib/agenda.js";
import { criarModeloReservas, selecionarProximosEventos, usaVisaoGeral } from "../pages/Dashboard/screens/Home/homeModel.js";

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

test("consulta o período real e só inclui eventos aprovados nas duas visões da Agenda", async () => {
  const { signal } = new AbortController();
  const periodo = periodoDoMes(mesDaData("2028-02-12"));
  const evento = { id: 3, status: "APROVADO" };
  const resumo = { id: 3 };
  const chamadas = [];
  const api = criarServicoEventos(async (caminho, opcoes) => {
    chamadas.push(caminho);
    assert.equal(opcoes.signal, signal);
    return caminho.startsWith("/eventos/calendario") ? [resumo] : [evento, { id: 4, status: "CANCELADO" }];
  });

  assert.deepEqual(await listarEventosAprovados(api, periodo, { administrador: true, signal }), [evento]);
  assert.deepEqual(await listarEventosAprovados(api, periodo, { administrador: false, signal }), [resumo]);
  assert.deepEqual(chamadas, ["/eventos?inicio=2028-02-01&fim=2028-02-29", "/eventos/calendario?inicio=2028-02-01&fim=2028-02-29"]);
});

test("marca todos os dias do período visível e prioriza eventos aprovados nas sobreposições", () => {
  const periodo = periodoDoMes(mesDaData("2027-01-03"));
  const eventos = [{ dtInicio: "2026-12-30", dtFim: "2027-01-02" }];
  const reservas = [{ dtInicio: "2027-01-01", dtFim: "2027-01-03" }, { dtInicio: "2027-01-31", dtFim: "2027-02-02" }];
  assert.deepEqual(criarMarcacoesAgenda(eventos, reservas, periodo), {
    "2027-01-01": "event", "2027-01-02": "event", "2027-01-03": "pending", "2027-01-31": "pending",
  });
});

test("exibe até quatro eventos em andamento ou futuros em ordem cronológica", () => {
  const eventos = [
    { id: 5, dtInicio: "2027-01-02", dtFim: "2027-01-02", horaInicio: "19:00" },
    { id: 4, dtInicio: "2027-01-02", dtFim: "2027-01-02", horaInicio: "12:00" },
    { id: 3, dtInicio: "2027-01-02", dtFim: "2027-01-02", diaInteiro: true },
    { id: 2, dtInicio: "2026-12-27", dtFim: "2026-12-29" },
    { id: 1, dtInicio: "2026-12-27", dtFim: "2027-01-01" },
    { id: 6, dtInicio: "2027-01-03", dtFim: "2027-01-03" },
  ];
  assert.deepEqual(selecionarProximosEventos(eventos, "2026-12-30").map(({ id }) => id), [1, 3, 4, 5]);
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
