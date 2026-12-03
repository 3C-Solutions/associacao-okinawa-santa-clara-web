import { ErroApi } from "../lib/api.js";
import { RELACOES, ehDataPassada, ehEmail } from "../lib/data.js";

const contratoInvalido = () => new ErroApi(502, "A API retornou dados inválidos do dependente.");
const vinculos = new Set(RELACOES);

export function validarCadastroDependente(formulario) {
  const erros = {};
  const nome = (formulario.nome || "").trim();
  const email = (formulario.email || "").trim();
  const telefone = (formulario.telefone || "").trim();
  const vinculo = (formulario.vinculo || "").trim();

  if (nome.length < 3) erros.nome = "Informe o nome completo.";
  if (!ehEmail(email)) erros.email = "Informe um e-mail válido.";
  if (telefone.replace(/\D/g, "").length < 10) erros.telefone = "Informe um telefone com DDD.";
  else if (telefone.length > 20) erros.telefone = "O telefone deve ter no máximo 20 caracteres.";
  if (!formulario.dataNascimento) erros.dataNascimento = "Informe a data de nascimento.";
  else if (!/^\d{4}-\d{2}-\d{2}$/.test(formulario.dataNascimento) || !ehDataPassada(formulario.dataNascimento)) {
    erros.dataNascimento = "Informe uma data de nascimento válida e anterior a hoje.";
  }
  if (!vinculos.has(vinculo)) erros.vinculo = "Selecione um vínculo familiar.";
  return erros;
}

// A família e a função do dependente são derivadas no servidor a partir do JWT.
// Nenhum identificador escolhido pelo cliente é enviado neste cadastro.
export function montarCadastroDependente(formulario) {
  const erros = validarCadastroDependente(formulario);
  if (Object.keys(erros).length) throw new ErroApi(400, Object.values(erros)[0]);
  const [ano, mes, dia] = formulario.dataNascimento.split("-");
  return {
    nome: formulario.nome.trim(),
    email: formulario.email.trim().toLowerCase(),
    telefone: formulario.telefone.trim(),
    dataNascimento: `${dia}/${mes}/${ano}`,
    vinculo: formulario.vinculo.trim(),
  };
}

export function normalizarDependente(dados) {
  if (!dados || !Number.isInteger(dados.id) || dados.id <= 0
    || typeof dados.nome !== "string" || !dados.nome.trim()
    || (dados.dataNascimento != null && !/^\d{2}\/\d{2}\/\d{4}$/.test(dados.dataNascimento))
    || (dados.vinculo != null && typeof dados.vinculo !== "string")) throw contratoInvalido();
  return {
    id: dados.id,
    nome: dados.nome,
    dataNascimento: dados.dataNascimento ?? "",
    vinculo: dados.vinculo ?? "",
  };
}

export function criarServicoDependentes(requisitar) {
  return {
    criar: async (formulario, signal) => {
      const body = montarCadastroDependente(formulario);
      try {
        return normalizarDependente(await requisitar("/minha-visao/dependentes", {
          method: "POST", body, signal,
        }));
      } catch (erro) {
        if (erro instanceof ErroApi && erro.status === 409) {
          throw new ErroApi(409, "Este e-mail já está em uso. Informe outro e-mail para o dependente.");
        }
        throw erro;
      }
    },
  };
}
