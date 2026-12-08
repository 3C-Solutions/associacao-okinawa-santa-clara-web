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
