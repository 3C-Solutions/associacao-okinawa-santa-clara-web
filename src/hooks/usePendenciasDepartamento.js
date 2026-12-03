import { useEffect, useState } from "react";

import { usarAutenticacao } from "@/auth/AuthProvider.jsx";
import { perfilDe } from "@/lib/perfil.js";
import { criarServicoSolicitacoes } from "@/services/solicitacoesDepartamentos.js";

export const EVENTO_ATUALIZAR_PENDENCIAS = "pendencias-departamento:atualizar";

// Badge de solicitações de entrada para o responsável. O backend expõe um
// endpoint agregado, então não é necessário consultar cada departamento.
export function usarPendenciasDepartamento() {
  const { usuario, requisitar } = usarAutenticacao();
  const [quantidade, definirQuantidade] = useState(0);

  useEffect(() => {
    if (perfilDe(usuario) !== "responsavel") {
      definirQuantidade(0);
      return undefined;
    }

    const controle = new AbortController();
    const carregar = async () => {
      try {
        const servico = criarServicoSolicitacoes(requisitar);
        const pendentes = await servico.listarPendentes(controle.signal);
        if (!controle.signal.aborted) definirQuantidade(pendentes.length);
      } catch {
        if (!controle.signal.aborted) definirQuantidade(0);
      }
    };

    carregar();
    const aoFocar = () => {
      if (document.visibilityState !== "hidden") carregar();
    };
    window.addEventListener("focus", aoFocar);
    document.addEventListener("visibilitychange", aoFocar);
    window.addEventListener(EVENTO_ATUALIZAR_PENDENCIAS, carregar);

    return () => {
      controle.abort();
      window.removeEventListener("focus", aoFocar);
      document.removeEventListener("visibilitychange", aoFocar);
      window.removeEventListener(EVENTO_ATUALIZAR_PENDENCIAS, carregar);
    };
  }, [usuario?.id, requisitar]);

  return quantidade;
}
