import InicioAutenticado from "@/pages/AuthenticatedHome/AuthenticatedHome.jsx";
import FuncoesSistema from "./screens/SystemRoles/SystemRoles.jsx";
import AssociadosAdmin from "./screens/Associates/admin/AdminAssociates.jsx";
import Agenda from "./screens/Agenda/Agenda.jsx";
import Noticias from "./screens/News/News.jsx";
import Departamentos from "./screens/Departments/Departments.jsx";
import Familias from "./screens/Families/Families.jsx";
import Financas from "./screens/Finance/Finance.jsx";
import SolicitacoesReembolso from "./screens/Finance/requests/RequesterRefunds.jsx";
import Configuracoes from "./screens/Settings/Settings.jsx";
import { perfilDe } from "@/lib/perfil.js";

// Departamentos é uma tela única: o componente Departments escolhe a visão
// (Diretoria, Responsável ou Associado) a partir do perfil da sessão.
export const NAVEGACAO_PAINEL = [
  { id: "home", label: "Início", icon: "home", comum: true, componente: InicioAutenticado },
  { id: "finance", label: "Financeiro", icon: "wallet", permissao: "TELA_FINANCEIRO", componente: Financas },
  { id: "refund-request", label: "Solicitar reembolso", icon: "wallet", comum: true, ocultarSePermissao: "TELA_FINANCEIRO", componente: SolicitacoesReembolso },
  { id: "agenda", label: "Agenda", icon: "calendar", permissao: "TELA_AGENDA", componente: Agenda, prototipo: true },
  { id: "news", label: "Notícias", icon: "news", comum: true, componente: Noticias },
  {
    id: "registrations", label: "Cadastros", icon: "folder", children: [
      { id: "users", label: "Usuários", icon: "person", permissao: "TELA_USUARIOS", componente: AssociadosAdmin },
      { id: "families", label: "Famílias", icon: "groups", permissao: "TELA_FAMILIAS", componente: Familias },
    ],
  },
  {
    id: "departments",
    label: "Departamentos",
    icon: "departments",
    perfis: ["diretoria", "responsavel", "associado", "dependente"],
    componente: Departamentos,
  },
  { id: "system-roles", label: "Funções do sistema", icon: "personSettings", permissao: "TELA_FUNCOES_SISTEMA", componente: FuncoesSistema },
  { id: "settings", label: "Configurações", icon: "settings", comum: true, componente: Configuracoes },
];

export function filtrarNavegacao(itens, podeAcessar, usuario = null) {
  const perfil = perfilDe(usuario);
  return itens.flatMap((item) => {
    if (item.ocultarSePermissao && podeAcessar(item.ocultarSePermissao)) return [];
    if (item.children) {
      const children = filtrarNavegacao(item.children, podeAcessar, usuario);
      return children.length ? [{ ...item, children }] : [];
    }
    if (item.comum === true) return [item];
    if (item.permissao && podeAcessar(item.permissao)) return [item];
    if (item.perfis?.includes(perfil)) return [item];
    return [];
  });
}

export function listarTelas(navegacao) {
  return navegacao.flatMap((item) => item.children ? listarTelas(item.children) : [item]);
}

export function resolverTela(identificador, telasPermitidas) {
  return telasPermitidas.find((item) => item.id === identificador)
    || telasPermitidas.find((item) => item.id === "home");
}
