import { useMemo, useState } from "react";

import { usarAutenticacao } from "@/auth/AuthProvider.jsx";
import { usarRecursoApi } from "@/hooks/useApiResource.js";
import { criarServicoUsuarios } from "@/services/usuarios.js";

import {
  Botao,
  CampoSelecao,
  EstadoVazio,
  Modal,
} from "@/components/ui";

// O responsável escolhe um associado ativo já cadastrado para matricular.
export default function ModalAdicionarAssociado({
  department: departamento,
  matriculados: idsMatriculados = [],
  onClose: aoFechar,
  onAdd: aoAdicionar,
  saving: salvando = false,
  error: erroEnvio = null,
}) {
  const { requisitar } = usarAutenticacao();
  const servicoUsuarios = useMemo(
    () => criarServicoUsuarios(requisitar),
    [requisitar]
  );
  const usuarios = usarRecursoApi(servicoUsuarios.listar);

  const [selecionado, definirSelecionado] = useState("");

  const opcoes = useMemo(() => {
    const jaMatriculados = new Set(idsMatriculados.map(String));
    return (usuarios.dados || [])
      .filter((usuario) => usuario.ativo && !jaMatriculados.has(String(usuario.id)))
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
      .map((usuario) => ({
        value: String(usuario.id),
        label: `${usuario.name}${usuario.family ? ` · ${usuario.family}` : ""}`,
      }));
  }, [usuarios.dados, idsMatriculados]);

  const confirmar = () => {
    const usuario = (usuarios.dados || []).find(
      (item) => String(item.id) === String(selecionado)
    );
    if (!usuario?.familyId) return;
    aoAdicionar(usuario);
  };

  return (
    <Modal
      title={`Adicionar associado · ${departamento.name}`}
      onClose={aoFechar}
      footer={
        <>
          <Botao variant="outline" onClick={aoFechar} disabled={salvando}>Cancelar</Botao>
          <Botao onClick={confirmar} disabled={salvando || !selecionado}>
            {salvando ? "Adicionando..." : "Adicionar"}
          </Botao>
        </>
      }
    >
      {erroEnvio && <p role="alert" className="mb-4 text-sm text-danger">{erroEnvio}</p>}

      {usuarios.carregando ? (
        <p className="text-sm text-muted">Carregando associados...</p>
      ) : usuarios.erro ? (
        <div className="space-y-3">
          <p role="alert" className="text-sm text-danger">{usuarios.erro}</p>
          <Botao variant="outline" onClick={usuarios.recarregar}>Tentar novamente</Botao>
        </div>
      ) : opcoes.length === 0 ? (
        <EstadoVazio icon="person" title="Nenhum associado disponível" />
      ) : (
        <CampoSelecao
          label="Associado"
          placeholder="Selecione um associado"
          value={selecionado}
          onChange={definirSelecionado}
          options={opcoes}
          hint="Somente associados ativos com família vinculada podem ser matriculados."
        />
      )}
    </Modal>
  );
}
