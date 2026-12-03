import { ehPapelFamiliar } from "@/lib/data.js";
import { familiaDe } from "@/lib/people.js";
import { usarArmazenamento } from "./StoreProvider.jsx";

export function usarUsuario(conta) {
  const { state: dadosAplicacao } = usarArmazenamento();

  const perfil = dadosAplicacao.profiles[conta];

  if (!perfil) {
    return {
      profile: null,
      role: null,
      department: null,
      departments: [],
      associate: null,
      person: null,
      family: null,
      scope: null,
      ownerId: null
    };
  }

  const papel = perfil.role || conta;
  const familiar = ehPapelFamiliar(papel);

  // Suporta um ou vários departamentos por responsável.
  const idsDepartamentos =
    papel === "department"
      ? (
          perfil.departmentIds?.length
            ? perfil.departmentIds
            : perfil.departmentId
              ? [perfil.departmentId]
              : []
        )
      : [];

  // Busca somente departamentos vinculados ao responsável.
  const departamentos = dadosAplicacao.departments.filter(
    (departamento) =>
      idsDepartamentos.includes(departamento.id)
  );

  const associado = familiar
    ? dadosAplicacao.associates.find(
        (elemento) => elemento.id === perfil.associateId
      )
    : null;

  const pessoa =
    papel === "dependent" && associado
      ? associado.dependents.find(
          (elemento) => elemento.id === perfil.personId
        ) || null
      : null;

  const departamento = departamentos[0] || null;

  const escopo =
    papel === "admin"
      ? "assoc"
      : papel === "department"
        ? `dept:${idsDepartamentos.join(",")}`
        : `member:${perfil.associateId}`;

  return {
    profile: perfil,
    role: papel,

    // Compatibilidade com as telas antigas.
    department: departamento,

    // Nova propriedade para os departamentos do responsável.
    departments: departamentos,

    associate: associado,
    person: pessoa,
    family: familiaDe(dadosAplicacao, associado),

    scope: escopo,

    ownerId:
      papel === "department"
        ? idsDepartamentos
        : familiar
          ? perfil.associateId
          : "admin"
  };
}