import { usarAutenticacao } from "@/auth/AuthProvider.jsx";
import { perfilDe } from "@/lib/perfil.js";

import DepartamentosAdmin from "./admin/AdminDepartments.jsx";
import EditorDepartamento from "./department/DepartmentEditor.jsx";
import DepartamentosMembro from "./member/MemberDepartments.jsx";

// Ponto único de decisão de visão. Tanto a Diretoria quanto o Associado
// compartilham o menu "Departamentos"; cada perfil recebe apenas as ações
// permitidas pela regra de negócio (a autorização final é feita no backend).
export default function Departamentos() {
  const { usuario } = usarAutenticacao();
  const perfil = perfilDe(usuario);

  if (perfil === "diretoria") return <DepartamentosAdmin />;
  if (perfil === "responsavel") return <EditorDepartamento />;
  return <DepartamentosMembro />;
}
