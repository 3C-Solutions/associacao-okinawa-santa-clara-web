import { deISO, paraISO } from "./data.js";

export function identificarPapelAgenda(nome = "") {
  const papel = nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toUpperCase().replace(/_/g, " ");

  switch (papel) {
    case "DIRETORIA":
    case "DIRETOR":
      return "DIRETORIA";
    case "DEPARTAMENTO":
    case "RESPONSAVEL DEPARTAMENTO":
      return "DEPARTAMENTO";
    case "ASSOCIADO RESPONSAVEL":
    case "ASSOCIADO TITULAR":
      return "FAMILIA";
    case "ASSOCIADO DEPENDENTE":
    case "DEPENDENTE":
      return "DEPENDENTE";
    default:
      return "DESCONHECIDO";
  }
}

export function filtrarReservasPendentes(reservas) {
  return reservas.filter((reserva) => reserva.status === "PENDENTE");
}
export function mesDaData(data) {
  const dia = deISO(data);
  return { y: dia.getFullYear(), m: dia.getMonth() };
}

export function periodoDoMes({ y, m }) {
  return { inicio: paraISO(new Date(y, m, 1)), fim: paraISO(new Date(y, m + 1, 0)) };
}

export function criarMarcacoesAgenda(eventos, reservasPendentes, { inicio, fim }) {
  const marcacoes = {};
  const marcar = (registros, tipo) => {
    for (const { dtInicio, dtFim } of registros) {
      const dia = deISO(dtInicio < inicio ? inicio : dtInicio);
      const ultimo = deISO(dtFim > fim ? fim : dtFim);
      while (dia <= ultimo) {
        marcacoes[paraISO(dia)] = tipo;
        dia.setDate(dia.getDate() + 1);
      }
    }
  };

  marcar(reservasPendentes, "pending");
  marcar(eventos, "event");
  return marcacoes;
}
