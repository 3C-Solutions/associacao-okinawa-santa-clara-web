import { ErroApi } from "../lib/api.js";
import { normalizarFamilia } from "./familias.js";

const erroContrato = () => new ErroApi(502, "A API retornou dados inválidos da sua família.");
const dataCivil = (valor) => valor == null || /^\d{2}\/\d{2}\/\d{4}$/.test(valor);
const dataIso = (valor) => valor == null || /^\d{4}-\d{2}-\d{2}$/.test(valor);

export function normalizarVisaoAssociado(dados) {
  if (!dados || typeof dados !== "object"
      || !Object.hasOwn(dados, "familia")
      || !Array.isArray(dados.membros)
      || !Array.isArray(dados.anuidades)) {
    throw erroContrato();
  }
  if (dados.familia == null && (dados.membros.length || dados.anuidades.length)) throw erroContrato();

  let familia = null;
  try {
    if (dados.familia != null) familia = normalizarFamilia(dados.familia);
  } catch {
    throw erroContrato();
  }
  const { membros, anuidades } = dados;
  if (!Array.isArray(membros) || !membros.every((membro) =>
    Number.isInteger(membro?.id) && membro.id > 0 && typeof membro.nome === "string"
      && membro.nome.trim() && dataCivil(membro.dataNascimento)
      && (membro.vinculo == null || typeof membro.vinculo === "string"))) throw erroContrato();
  if (!Array.isArray(anuidades) || !anuidades.every((anuidade) =>
    Number.isInteger(anuidade?.id) && anuidade.id > 0 && Number.isInteger(anuidade.ano)
      && Number.isFinite(anuidade.valor) && anuidade.valor >= 0
      && dataIso(anuidade.dataVencimento)
      && ["Pago", "Pendente", "Em aberto"].includes(anuidade.status))) throw erroContrato();
  return { familia, membros, anuidades };
}

export function criarServicoAssociadoResponsavel(requisitar) {
  return {
    consultar: async (signal) => normalizarVisaoAssociado(
      await requisitar("/minha-visao", { signal }),
    ),
  };
}
