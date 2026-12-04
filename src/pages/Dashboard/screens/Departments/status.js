// Situação de publicação é diferente da situação interna (ativo/inativo):
// um departamento só aparece no site quando está ativo E marcado para exibição.
export function situacaoSite(departamento) {
  if (!departamento?.active) {
    return {
      tom: "neutral",
      rotulo: "Oculto (inativo)",
      descricao: "Departamento inativo não aparece no site.",
      publicado: false,
    };
  }

  if (departamento.exibirSite) {
    return {
      tom: "success",
      rotulo: "Publicado no site",
      descricao: "Visível no site institucional.",
      publicado: true,
    };
  }

  return {
    tom: "warning",
    rotulo: "Oculto no site",
    descricao: "Ative “Exibir no site” para publicar.",
    publicado: false,
  };
}
