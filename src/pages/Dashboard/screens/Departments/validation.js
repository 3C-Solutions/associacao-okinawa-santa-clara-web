export function validarDepartamento(
  formulario,
  matriculado = 0
) {

  const erros = {};

  const nome = (formulario.name || "").trim();
  const descricao = (formulario.description || "").trim();

  const limite = Number(formulario.capacity);
  const mensalidade = Number(formulario.fee);

  const dias = [
    "segunda-feira",
    "terça-feira",
    "terca-feira",
    "quarta-feira",
    "quinta-feira",
    "sexta-feira",
    "sábado",
    "sabado",
    "domingo"
  ];

  if (nome.length < 2) {
    erros.name = "Informe o nome do departamento.";
  }

  if (!descricao) {
    erros.description = "Informe a descrição do departamento.";
  }

  if (!dias.includes((formulario.day || "").toLowerCase())) {
    erros.day = "Selecione um dia da semana válido.";
  }

  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(formulario.time || "")) {
    erros.time = "Informe o horário no formato HH:mm.";
  }

  if (!Number.isInteger(limite) || limite <= 0) {
    erros.capacity = "O limite de inscritos deve ser maior que zero.";
  } else if (limite < matriculado) {
    erros.capacity =
      `O departamento já tem ${matriculado} inscritos. O limite não pode ser menor que esse total.`;
  }

  if (
    formulario.fee === "" ||
    !Number.isFinite(mensalidade) ||
    mensalidade < 0
  ) {
    erros.fee = "A mensalidade não pode ser negativa.";
  }

  if (
    !Number.isInteger(Number(formulario.responsavelId)) ||
    Number(formulario.responsavelId) < 1
  ) {
    erros.responsavelId = "Selecione um responsável.";
  }

  if (
    !Number.isInteger(Number(formulario.familiaId)) ||
    Number(formulario.familiaId) < 1
  ) {
    erros.familiaId =
      "A pessoa selecionada precisa estar vinculada a uma família.";
  }

  if (formulario.imageFile) {

    if (formulario.imageFile.size > 1024 * 1024) {
      erros.image = "A imagem deve ter no máximo 1 MB.";
    } else if (
      !["image/png", "image/jpeg", "image/webp"].includes(
        formulario.imageFile.type
      )
    ) {
      erros.image = "Use uma imagem PNG, JPG ou WebP.";
    }

  }

  return erros;
}