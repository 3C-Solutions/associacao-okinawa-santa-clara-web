import { formatarData, formatarMoeda, hojeISO } from "../../../../lib/data.js";

// Escolhe somente a apresentação. A autorização continua nas permissões da sessão.
export function usaVisaoGeral(nomeFuncao) {
  const nome = typeof nomeFuncao === "string" ? nomeFuncao.trim().replace(/\s+/g, " ").toLowerCase() : "";
  return nome === "diretoria" || nome === "teste local swagger" || nome === "teste swagger";
}

const lista = (valor) => Array.isArray(valor) ? valor : [];

// Reúne os dados de demonstração da Home.
export function criarModeloHome(dados = {}, hoje = hojeISO()) {
  const reservas = lista(dados.reservations).filter((item) => item.status === "Pendente");
  const eventosAgenda = lista(dados.events);
  const tarefas = reservas.map((item) => ({
    key: `reserva:${item.id}`, title: `Aprovar reserva: ${item.title}`,
    sub: `${item.ownerName} · ${formatarData(item.date)}`, status: "Demonstração", tone: "info", destino: "agenda",
  }));

  return {
    reservasPendentes: reservas.length,
    tarefas: tarefas.slice(0, 5),
    eventos: eventosAgenda.filter((item) => item.date >= hoje)
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).slice(0, 4),
    marcacoes: Object.fromEntries(eventosAgenda.map((item) => [item.date, "event"])),
  };
}

export function criarTarefasFinanceiras({ lancamentos = [], anuidades = [], mensalidades = [], reembolsos = [] } = {}) {
  const pendentes = (itens) => itens.filter((item) => item.status?.trim().toLowerCase() === "pendente");
  return [
    ...pendentes(lancamentos).filter((item) => !item.locked && /^(ENT|DES)-/.test(item.id)).map((item) => ({
      key: item.id, title: `Lançamento pendente: ${item.description}`,
      sub: `${formatarData(item.date)} · ${formatarMoeda(item.amount)}`, data: item.date, aba: "ledger",
    })),
    ...pendentes(anuidades).map((item) => ({
      key: `PAG-${item.idPagamento}`, title: `Verificar anuidade: Família ${item.fkFamilia}`,
      sub: `Anuidade ${item.fkAnuidade} · Registro #${item.idPagamento}`, data: item.dtPagamento, aba: "payments",
    })),
    ...pendentes(mensalidades).map((item) => ({
      key: `PDE-${item.idPagamentoDepartamento}`, title: `Verificar mensalidade: Departamento ${item.fkDepartamento}`,
      sub: `Mensalidade ${item.fkMensalidade} · Registro #${item.idPagamentoDepartamento}`, data: item.dtPagamento, aba: "payments",
    })),
    ...pendentes(reembolsos).map((item) => ({
      key: `REE-${item.id}`, title: `Analisar reembolso: ${item.solicitante}`,
      sub: `${item.motivo} · ${formatarMoeda(item.valor)}`, data: item.dataSolicitacao, aba: "refunds",
    })),
  ].sort((a, b) => (a.data || "9999").localeCompare(b.data || "9999") || a.key.localeCompare(b.key, undefined, { numeric: true }))
    .slice(0, 5);
}
