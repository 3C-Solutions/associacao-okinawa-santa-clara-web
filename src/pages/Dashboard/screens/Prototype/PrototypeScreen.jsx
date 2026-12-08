import { usarAutenticacao } from "@/auth/AuthProvider.jsx";

// O papel administrativo é somente o contexto de demonstração esperado pelos protótipos.
// A autorização e a identidade do painel continuam pertencendo à sessão real.
export default function TelaPrototipo({ screen: tela, ...propriedades }) {
  const { podeAcessar } = usarAutenticacao();
  if (!tela.prototipo || !tela.permissao || !podeAcessar(tela.permissao)) return null;
  const Tela = tela.componente;

  return <Tela {...propriedades} role="admin" account="admin" />;
}
