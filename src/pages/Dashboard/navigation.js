import InicioAutenticado from "@/pages/AuthenticatedHome/AuthenticatedHome.jsx";
import FuncoesSistema from "./screens/SystemRoles/SystemRoles.jsx";
import AssociadosAdmin from "./screens/Associates/admin/AdminAssociates.jsx";
import Agenda from "./screens/Agenda/Agenda.jsx";
import Noticias from "./screens/News/News.jsx";
import DepartamentosAdmin from "./screens/Departments/admin/AdminDepartments.jsx";
import Familias from "./screens/Families/Families.jsx";
import Financas from "./screens/Finance/Finance.jsx";
import SolicitacoesReembolso from "./screens/Finance/requests/RequesterRefunds.jsx";
import Configuracoes from "./screens/Settings/Settings.jsx";
import MinhaFamilia from "./screens/Family/MyFamily.jsx";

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
 { id: "departments", label: "Departamentos", icon: "departments", permissao: "TELA_DEPARTAMENTOS", componente: DepartamentosAdmin },
  { id: "my-family", label: "Minha família", icon: "groups", permissoes: ["TELA_ASSOCIADO_RESPONSAVEL", "TELA_ASSOCIADO_DEPENDENTE"], componente: MinhaFamilia },
 ],
 },
 { id: "system-roles", label: "Funções do sistema", icon: "personSettings", permissao: "TELA_FUNCOES_SISTEMA", componente: FuncoesSistema },
 { id: "settings", label: "Configurações", icon: "settings", comum: true, componente: Configuracoes },
];
export function filtrarNavegacao(itens, podeAcessar) {
 return itens.flatMap((item) => {
 if (item.ocultarSePermissao && podeAcessar(item.ocultarSePermissao)) return [];
 if (item.children) {
 const children = filtrarNavegacao(item.children, podeAcessar);
 return children.length ? [{ ...item, children }] : [];
 }
 const autorizado = (item.permissao && podeAcessar(item.permissao))
   || (Array.isArray(item.permissoes) && item.permissoes.some((codigo) => podeAcessar(codigo)));
 return item.comum === true || autorizado ? [item] : [];
 });
}
export function listarTelas(navegacao) {
 return navegacao.flatMap((item) => item.children ? listarTelas(item.children) : [item]);
}
export function resolverTela(identificador, telasPermitidas) {
 return telasPermitidas.find((item) => item.id === identificador)
 || telasPermitidas.find((item) => item.id === "home");
}
