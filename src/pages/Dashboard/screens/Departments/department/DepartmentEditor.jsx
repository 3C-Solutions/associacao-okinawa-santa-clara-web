import { useCallback, useMemo, useState } from "react";

import { usarAutenticacao } from "@/auth/AuthProvider.jsx";
import { usarRecursoApi } from "@/hooks/useApiResource.js";
import { EVENTO_ATUALIZAR_PENDENCIAS } from "@/hooks/usePendenciasDepartamento.js";
import { hojeISO } from "@/lib/data.js";
import { criarServicoDepartamentos } from "@/services/departamentos.js";
import { criarServicoMatriculas } from "@/services/matriculas.js";
import {
  contarPendentes,
  criarServicoSolicitacoes,
} from "@/services/solicitacoesDepartamentos.js";
import { usarArmazenamento } from "@/store";

import {
  Abas,
  Botao,
  BotaoIcone,
  CabecalhoPagina,
  Cartao,
  EstadoVazio,
  Icone,
  Selo,
  SeloStatus,
  TabelaDados,
} from "@/components/ui";

import FormularioDepartamento from "../admin/DepartmentForm.jsx";
import ModalAdicionarAssociado from "./AddMemberModal.jsx";

const atualizarBadge = () =>
  window.dispatchEvent(new Event(EVENTO_ATUALIZAR_PENDENCIAS));

export default function EditorDepartamento() {
  const { requisitar } = usarAutenticacao();
  const { toast: aviso, confirm: confirmar } = usarArmazenamento();

  const servicos = useMemo(() => ({
    departamentos: criarServicoDepartamentos(requisitar),
    matriculas: criarServicoMatriculas(requisitar),
    solicitacoes: criarServicoSolicitacoes(requisitar),
  }), [requisitar]);

  const recurso = usarRecursoApi(servicos.departamentos.listarMeus);

  const [selecionadoId, definirSelecionadoId] = useState(null);
  const [aba, definirAba] = useState("inscritos");
  const [editando, definirEditando] = useState(null);
  const [adicionando, definirAdicionando] = useState(false);
  const [salvando, definirSalvando] = useState(false);
  const [erro, definirErro] = useState(null);

  const departamentos = recurso.dados || [];
  const selecionado = departamentos.find((item) => item.id === selecionadoId) || null;

  const carregarInscritos = useCallback(async (signal) => {
    const [matriculas, usuarios] = await Promise.all([
      servicos.matriculas.listarPorDepartamento(selecionadoId, signal),
      servicos.usuarios.listar(signal),
    ]);

    const porId = new Map(usuarios.map((usuario) => [usuario.id, usuario]));

    return matriculas
      .filter((matricula) => matricula.active)
      .map((matricula) => ({
        ...matricula,
        usuario: porId.get(matricula.userId) || null,
      }));
  }, [servicos, selecionadoId]);

  const carregarSolicitacoes = useCallback(
    (signal) => servicos.solicitacoes.listarDepartamento(selecionadoId, signal),
    [servicos, selecionadoId]
  );

  const habilitado = Boolean(selecionado?.id);
  const inscritos = usarRecursoApi(carregarInscritos, habilitado);
  const solicitacoes = usarRecursoApi(carregarSolicitacoes, habilitado);

  const recarregarTudo = () => {
    recurso.recarregar();
    inscritos.recarregar();
    solicitacoes.recarregar();
    atualizarBadge();
  };

  const editar = (departamento) => {
    definirErro(null);
    definirEditando({
      ...departamento,
      fee: String(departamento.fee),
      capacity: String(departamento.capacity ?? ""),
      responsavelId: String(departamento.responsavelId ?? ""),
      familiaId: String(departamento.familiaId ?? ""),
      school: departamento.school || "",
      imageFile: null,
    });
  };

  const salvar = async (formulario) => {
    definirSalvando(true);
    definirErro(null);
    try {
      await servicos.departamentos.editar(formulario.id, {
        ...formulario,
        // Campos institucionais permanecem com os valores definidos pela Diretoria.
        responsavelId: selecionado.responsavelId,
        familiaId: selecionado.familiaId,
        active: selecionado.active,
        exibirSite: selecionado.exibirSite,
      });
      definirEditando(null);
      aviso("Departamento atualizado");
      recarregarTudo();
    } catch (falha) {
      definirErro(falha.message);
    } finally {
      definirSalvando(false);
    }
  };

  const excluir = (departamento) => confirmar({
    title: "Excluir departamento",
    message:
      `O departamento “${departamento.name}” será excluído definitivamente. ` +
      "Esta ação não pode ser desfeita. Departamentos com matrículas, " +
      "solicitações ou pagamentos vinculados não podem ser excluídos — " +
      "nesse caso, procure a Diretoria para desativá-lo.",
    confirmLabel: "Excluir",
    onConfirm: async () => {
      try {
        await servicos.departamentos.excluir(departamento.id);
        if (selecionadoId === departamento.id) definirSelecionadoId(null);
        aviso("Departamento excluído");
        recarregarTudo();
      } catch (falha) {
        aviso(falha.message, "error");
      }
    },
  });

  const adicionarAssociado = async (usuario) => {
    definirSalvando(true);
    definirErro(null);
    try {
      await servicos.matriculas.cadastrar({
        userId: usuario.id,
        familyId: usuario.familyId,
        departmentId: selecionado.id,
        startDate: hojeISO(),
      });
      definirAdicionando(false);
      aviso(`${usuario.name} matriculado(a)`);
      recarregarTudo();
    } catch (falha) {
      definirErro(falha.message);
    } finally {
      definirSalvando(false);
    }
  };

  const removerAssociado = (matricula) => confirmar({
    title: "Remover inscrito",
    message: `Remover ${matricula.usuario?.name || "este associado"} do departamento “${selecionado.name}”?`,
    confirmLabel: "Remover",
    onConfirm: async () => {
      try {
        await servicos.matriculas.excluir(matricula.id);
        aviso("Associado removido");
        recarregarTudo();
      } catch (falha) {
        aviso(falha.message, "error");
      }
    },
  });

  const decidir = async (solicitacao, aprovada) => {
    try {
      if (aprovada) await servicos.solicitacoes.aprovar(solicitacao.id);
      else await servicos.solicitacoes.recusar(solicitacao.id);
      aviso(aprovada ? "Solicitação aprovada" : "Solicitação recusada");
      recarregarTudo();
    } catch (falha) {
      aviso(falha.message, "error");
    }
  };

  if (recurso.carregando) {
    return <Cartao className="p-6">Carregando seus departamentos...</Cartao>;
  }

  if (recurso.erro) {
    return (
      <Cartao className="space-y-4 p-6">
        <p role="alert" className="text-sm text-danger">{recurso.erro}</p>
        <Botao onClick={recurso.recarregar}>Tentar novamente</Botao>
      </Cartao>
    );
  }

  if (departamentos.length === 0) {
    return (
      <Cartao>
        <EstadoVazio icon="groups" title="Nenhum departamento vinculado">
          Você não está cadastrado como responsável de nenhum departamento.
        </EstadoVazio>
      </Cartao>
    );
  }

  const solicitacoesPendentes = contarPendentes(solicitacoes.dados);
  const colunasInscritos = [
    {
      key: "name",
      label: "Associado",
      render: (matricula) => (
        <span className="font-semibold">{matricula.usuario?.name || `Usuário ${matricula.userId}`}</span>
      ),
    },
    { key: "email", label: "E-mail", render: (matricula) => matricula.usuario?.email || "—" },
    { key: "family", label: "Família", render: (matricula) => matricula.usuario?.family || "—" },
    {
      key: "startDate",
      label: "Matriculado em",
      render: (matricula) => matricula.startDate || "—",
    },
  ];
  const colunasSolicitacoes = [
    {
      key: "nome",
      label: "Solicitante",
      render: (item) => <span className="font-semibold">{item.nomeUsuario || `Usuário ${item.fkUsuario}`}</span>,
    },
    { key: "familia", label: "Família", render: (item) => item.nomeFamilia || "—" },
    {
      key: "data",
      label: "Solicitado em",
      render: (item) => item.dataSolicitacao
        ? new Date(item.dataSolicitacao).toLocaleDateString("pt-BR")
        : "—",
    },
    { key: "status", label: "Situação", render: (item) => <SeloStatus status={item.status} /> },
  ];

  return (
    <div className="space-y-6">
      <CabecalhoPagina>
        <Selo tone="info">
          {departamentos.length} departamento{departamentos.length === 1 ? "" : "s"}
        </Selo>
      </CabecalhoPagina>

      <h1 className="text-2xl font-bold">Meus departamentos</h1>

      {erro && <p role="alert" className="text-sm text-danger">{erro}</p>}

      <div className="grid gap-5 md:grid-cols-2">
        {departamentos.map((departamento) => (
          <Cartao key={departamento.id} className="flex flex-col p-5">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-xl font-bold">{departamento.name}</h2>
              <Selo tone={departamento.active ? "success" : "danger"}>
                {departamento.active ? "Ativo" : "Inativo"}
              </Selo>
            </div>

            <p className="mt-2 text-sm text-muted">{departamento.description}</p>
            <p className="mt-3 text-sm">{departamento.day} às {departamento.time}</p>
            <p className="mt-1 text-xs text-muted">
              Site institucional: {departamento.exibirSite ? "Publicado" : "Não publicado"}
            </p>

            <div className="mt-5 flex flex-wrap gap-2">
              <Botao onClick={() => editar(departamento)}>
                <Icone name="edit" size={16} /> Editar
              </Botao>
              <Botao
                variant="secondary"
                onClick={() => {
                  definirErro(null);
                  definirSelecionadoId(departamento.id);
                  definirAba("inscritos");
                }}
              >
                Gerenciar
              </Botao>
              <BotaoIcone
                icon="trash"
                label={`Excluir ${departamento.name}`}
                tone="danger"
                onClick={() => excluir(departamento)}
              />
            </div>
          </Cartao>
        ))}
      </div>

      {selecionado && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold">{selecionado.name}</h2>
            <Botao variant="outline" onClick={() => definirSelecionadoId(null)}>
              Fechar gestão
            </Botao>
          </div>

          <Abas
            value={aba}
            onChange={definirAba}
            options={[
              { value: "inscritos", label: `Inscritos (${(inscritos.dados || []).length})` },
              { value: "solicitacoes", label: `Solicitações (${solicitacoesPendentes})` },
            ]}
          />

          {aba === "inscritos" ? (
            <div className="space-y-4">
              <div className="flex justify-end">
                <Botao onClick={() => { definirErro(null); definirAdicionando(true); }}>
                  <Icone name="plus" size={18} /> Adicionar associado
                </Botao>
              </div>

              {inscritos.carregando ? (
                <Cartao className="p-6">Carregando inscritos...</Cartao>
              ) : inscritos.erro ? (
                <Cartao className="space-y-3 p-6">
                  <p role="alert" className="text-sm text-danger">{inscritos.erro}</p>
                  <Botao variant="outline" onClick={inscritos.recarregar}>Tentar novamente</Botao>
                </Cartao>
              ) : (
                <TabelaDados
                  columns={colunasInscritos}
                  rows={inscritos.dados || []}
                  empty={<EstadoVazio icon="person" title="Nenhum associado inscrito" />}
                  actions={(matricula) => (
                    <BotaoIcone
                      icon="trash"
                      label="Remover inscrito"
                      tone="danger"
                      size="sm"
                      onClick={() => removerAssociado(matricula)}
                    />
                  )}
                />
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {solicitacoes.carregando ? (
                <Cartao className="p-6">Carregando solicitações...</Cartao>
              ) : solicitacoes.erro ? (
                <Cartao className="space-y-3 p-6">
                  <p role="alert" className="text-sm text-danger">{solicitacoes.erro}</p>
                  <Botao variant="outline" onClick={solicitacoes.recarregar}>Tentar novamente</Botao>
                </Cartao>
              ) : (
                <TabelaDados
                  columns={colunasSolicitacoes}
                  rows={solicitacoes.dados || []}
                  empty={<EstadoVazio icon="clock" title="Nenhuma solicitação" />}
                  actions={(item) => item.status === "PENDENTE" ? (
                    <>
                      <Botao className="min-h-9 px-3 text-sm" onClick={() => decidir(item, true)}>
                        <Icone name="check" size={16} /> Aprovar
                      </Botao>
                      <BotaoIcone
                        icon="close"
                        label="Recusar solicitação"
                        tone="danger"
                        size="sm"
                        onClick={() => decidir(item, false)}
                      />
                    </>
                  ) : null}
                />
              )}
            </div>
          )}
        </section>
      )}

      {editando && (
        <FormularioDepartamento
          department={editando}
          enrolled={(inscritos.dados || []).length}
          modoResponsavel
          saving={salvando}
          error={erro}
          onClose={() => definirEditando(null)}
          onSave={salvar}
        />
      )}

      {adicionando && selecionado && (
        <ModalAdicionarAssociado
          department={selecionado}
          matriculados={(inscritos.dados || []).map((matricula) => matricula.userId)}
          saving={salvando}
          error={erro}
          onClose={() => definirAdicionando(false)}
          onAdd={adicionarAssociado}
        />
      )}
    </div>
  );
}
