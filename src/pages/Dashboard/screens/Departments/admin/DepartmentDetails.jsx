import { useMemo } from "react";

import { usarAutenticacao } from "@/auth/AuthProvider.jsx";
import { usarRecursoApi } from "@/hooks/useApiResource.js";
import { formatarMoeda } from "@/lib/data.js";
import { criarServicoMatriculas } from "@/services/matriculas.js";
import { criarServicoUsuarios } from "@/services/usuarios.js";

import { Botao, Cartao, EstadoVazio, Modal, Selo } from "@/components/ui";

import { situacaoSite } from "../status.js";

// A Diretoria visualiza os vínculos, mas não cria/edita/remove associados aqui.
export default function DetalhesDepartamento({ department: departamento, onClose: aoFechar }) {
  const { requisitar } = usarAutenticacao();

  const servicos = useMemo(() => ({
    matriculas: criarServicoMatriculas(requisitar),
    usuarios: criarServicoUsuarios(requisitar),
  }), [requisitar]);

  const inscritos = usarRecursoApi(
    async (signal) => {
      const [matriculas, usuarios] = await Promise.all([
        servicos.matriculas.listarPorDepartamento(departamento.id, signal),
        servicos.usuarios.listar(signal),
      ]);

      const porId = new Map(usuarios.map((usuario) => [usuario.id, usuario]));

      return matriculas
        .filter((matricula) => matricula.active)
        .map((matricula) => ({
          ...matricula,
          usuario: porId.get(matricula.userId) || null,
        }));
    },
    Boolean(departamento?.id)
  );

  if (!departamento) return null;

  const lista = inscritos.dados || [];
  const situacao = situacaoSite(departamento);

  return (
    <Modal
      title={departamento.name}
      onClose={aoFechar}
      footer={<Botao onClick={aoFechar}>Fechar</Botao>}
    >
      {departamento.image && (
        <img src={departamento.image} alt="" className="aspect-video w-full rounded-xl object-cover" />
      )}

      <p className="mt-4 leading-relaxed text-muted">{departamento.description}</p>

      <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-divider pt-5 text-sm">
        <div><dt className="text-muted">Encontros</dt><dd className="font-semibold">{departamento.day}, {departamento.time}</dd></div>
        <div><dt className="text-muted">Responsável</dt><dd className="font-semibold">{departamento.teacher || "—"}</dd></div>
        <div><dt className="text-muted">Mensalidade</dt><dd className="font-semibold">{departamento.fee ? formatarMoeda(departamento.fee) : "Gratuito"}</dd></div>
        <div><dt className="text-muted">Situação interna</dt><dd className="font-semibold">{departamento.active ? "Ativo" : "Inativo"}</dd></div>
        <div>
          <dt className="text-muted">Site institucional</dt>
          <dd className="font-semibold">{situacao.rotulo}</dd>
          <dd className="text-xs text-muted">{situacao.descricao}</dd>
        </div>
        <div><dt className="text-muted">Vagas</dt><dd className="font-semibold">{lista.length} de {departamento.capacity || "—"} preenchidas</dd></div>
      </dl>

      <h3 className="mb-3 mt-6 font-bold">Associados vinculados ({lista.length})</h3>

      {inscritos.carregando ? (
        <p className="text-sm text-muted">Carregando associados...</p>
      ) : inscritos.erro ? (
        <Cartao className="p-4">
          <p role="alert" className="text-sm text-danger">{inscritos.erro}</p>
          <Botao variant="outline" className="mt-3" onClick={inscritos.recarregar}>Tentar novamente</Botao>
        </Cartao>
      ) : lista.length === 0 ? (
        <EstadoVazio icon="person" title="Nenhum associado vinculado" />
      ) : (
        <ul className="divide-y divide-divider rounded-lg border border-divider">
          {lista.map((matricula) => (
            <li key={matricula.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
              <div>
                <p className="font-semibold">{matricula.usuario?.name || `Usuário ${matricula.userId}`}</p>
                <p className="text-xs text-muted">{matricula.usuario?.email || "—"} · {matricula.usuario?.family || "Sem família"}</p>
              </div>
              <Selo tone="info">Vinculado</Selo>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
