// Perfis do painel derivados da sessão real (/auth/me).
// Enquanto o backend não envia um código explícito, usamos o nome da função
// do sistema como fallback. A ordem de prioridade é: perfil -> nome da função.
const normalizar = (valor) =>
  (valor || "")
    .trim()
    .toLocaleLowerCase("pt-BR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

const GRUPOS = {
  diretoria: ["diretoria", "adm", "admin", "administrador"],
  responsavel: ["responsavel", "responsavel de departamento", "responsavel departamento"],
  associado: ["associado", "associado responsavel", "member"],
  dependente: ["dependente", "dependent"],
};

export function normalizarPerfil(nome) {
  return normalizar(nome);
}

export function perfilDe(usuario) {
  const valores = [usuario?.perfil, usuario?.funcaoSistema?.nome].map(normalizar);

  for (const [perfil, nomes] of Object.entries(GRUPOS)) {
    if (valores.some((valor) => nomes.includes(valor))) return perfil;
  }

  // Qualquer função sem mapeamento explícito é tratada como associado:
  // é o perfil com menos permissões dentro do fluxo de departamentos.
  return "associado";
}
