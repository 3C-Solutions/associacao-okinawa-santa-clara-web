// Mantém os campos brutos da API e expõe aliases usados pela interface.
export function normalizarSolicitacao(dados) {
  return {
    ...dados,
    departmentId: dados.fkDepartamento ?? dados.departmentId,
    departmentName: dados.nomeDepartamento ?? dados.departmentName ?? "",
    requestedAt: dados.dataSolicitacao ?? dados.requestedAt,
  };
}

export function contarPendentes(solicitacoes) {
  return (solicitacoes || []).filter((item) => item.status === "PENDENTE").length;
}

export function criarServicoSolicitacoes(requisitar) {
  const listar = async (caminho, signal) => {
    const dados = await requisitar(caminho, { signal });
    if (!Array.isArray(dados)) {
      throw new Error("Resposta inválida ao carregar solicitações.");
    }
    return dados.map(normalizarSolicitacao);
  };

  return {
    solicitar: async (departmentId, signal) =>
      normalizarSolicitacao(
        await requisitar("/solicitacoes-departamento", {
          method: "POST",
          body: {
            fkDepartamento: Number(departmentId)
          },
          signal
        })
      ),

    listarMinhas: async (signal) =>
      listar("/solicitacoes-departamento/minhas", signal),

    // Endpoint agregado usado pelo badge de pendências do responsável.
    listarPendentes: async (signal) =>
      listar("/solicitacoes-departamento/pendentes", signal),

    listarDepartamento: async (departmentId, signal) =>
      listar(`/solicitacoes-departamento/departamento/${departmentId}`, signal),

    aprovar: async (id, signal) =>
      normalizarSolicitacao(
        await requisitar(`/solicitacoes-departamento/${id}/aprovar`, {
          method: "PATCH",
          signal
        })
      ),

    recusar: async (id, signal) =>
      normalizarSolicitacao(
        await requisitar(`/solicitacoes-departamento/${id}/recusar`, {
          method: "PATCH",
          signal
        })
      ),

    cancelar: async (id, signal) =>
      requisitar(`/solicitacoes-departamento/${id}/cancelar`, {
        method: "PATCH",
        signal
      }),
  };
}
