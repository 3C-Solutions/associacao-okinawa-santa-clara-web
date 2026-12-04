import { useMemo, useState } from "react";

import { usarAutenticacao } from "@/auth/AuthProvider.jsx";
import { usarRecursoApi } from "@/hooks/useApiResource.js";

import { criarServicoDepartamentos } from "@/services/departamentos.js";
import { usarArmazenamento } from "@/store";

import {
  Selo,
  Botao,
  Cartao,
  EstadoVazio,
  Icone,
  BotaoIcone,
  CabecalhoPagina,
  EntradaBusca,
  LinhaAlternador
} from "@/components/ui";

import { situacaoSite } from "../status.js";
import DetalhesDepartamento from "./DepartmentDetails.jsx";
import FormularioDepartamento from "./DepartmentForm.jsx";

const NOVO = {
  name: "",
  description: "",
  day: "Quarta-feira",
  time: "19:00",
  teacher: "",
  professorId: "",
  school: "",
  fee: "0",
  capacity: "20",
  active: true,
  image: "",
  imageFile: null,
  responsavelId: "",
  familiaId: "",
  exibirSite: false
};

export default function DepartamentosAdmin() {

  const { requisitar } = usarAutenticacao();

  const {
    toast: aviso,
    confirm: confirmar
  } = usarArmazenamento();

  const servico = useMemo(
    () => criarServicoDepartamentos(requisitar),
    [requisitar]
  );

  const recurso = usarRecursoApi(servico.listar);

  const departamentos = recurso.dados || [];

  const [consulta, definirConsulta] = useState("");
  const [editando, definirEditando] = useState(null);
  const [visualizando, definirVisualizando] = useState(null);
  const [salvando, definirSalvando] = useState(false);
  const [erroEnvio, definirErroEnvio] = useState(null);
  const [statusEmAndamento, definirStatusEmAndamento] = useState(null);

  const lista = departamentos.filter((d) =>
    d.name.toLowerCase().includes(
      consulta.trim().toLowerCase()
    )
  );

  const aplicarAtualizacao = (atualizado) => {
    recurso.atualizarDados((itens) =>
      Array.isArray(itens)
        ? itens.map((item) =>
          item.id === atualizado.id ? atualizado : item
        )
        : itens
    );
  };

  const abrirEdicao = (d) => {

    definirErroEnvio(null);

    definirEditando({
      ...d,
      fee: String(d.fee),
      capacity: String(d.capacity ?? ""),
      responsavelId: String(d.responsavelId ?? ""),
      familiaId: String(d.familiaId ?? ""),
      school: d.school || "",
      professorId: "",
      exibirSite: d.active ? Boolean(d.exibirSite) : false,
      imageFile: null
    });
  };

  const abrirNovo = () => {

    definirErroEnvio(null);

    definirEditando({ ...NOVO });
  };

  const salvar = async (formulario) => {

    definirSalvando(true);
    definirErroEnvio(null);

    try {

      if (formulario.id) {
        await servico.editar(formulario.id, formulario);
      } else {
        await servico.cadastrar(formulario);
      }

      aviso(
        formulario.id
          ? "Departamento atualizado"
          : "Departamento criado"
      );

      definirEditando(null);

      recurso.recarregar();

    } catch (erro) {

      definirErroEnvio(erro.message);

    } finally {

      definirSalvando(false);

    }
  };

  const alternarAtivo = async (d) => {

    definirStatusEmAndamento(`${d.id}:ativo`);

    try {

      let atualizado;

      if (d.active) {

        // Desativar também remove a publicação: o site exige ativo + publicado.
        atualizado = await servico.alterarVisibilidade(d.id, false);

        if (d.exibirSite) {
          atualizado = await servico.alterarExibicaoSite(d.id, false);
        }

        aviso("Departamento desativado e removido do site");

      } else {

        // Dados antigos podem ter a marcação de site ligada;
        // reativar não deve publicar o departamento sozinho.
        if (d.exibirSite) {
          await servico.alterarExibicaoSite(d.id, false);
        }

        atualizado = await servico.alterarVisibilidade(d.id, true);

        aviso("Departamento ativado");

      }

      aplicarAtualizacao(atualizado);

    } catch (erro) {

      aviso(erro.message, "error");
      recurso.recarregar();

    } finally {

      definirStatusEmAndamento(null);

    }
  };

  const alternarExibicaoSite = async (d) => {

    if (!d.active) return;

    definirStatusEmAndamento(`${d.id}:site`);

    try {

      const atualizado = await servico.alterarExibicaoSite(
        d.id,
        !d.exibirSite
      );

      aviso(
        d.exibirSite
          ? "Departamento removido do site"
          : "Departamento publicado no site"
      );

      aplicarAtualizacao(atualizado);

    } catch (erro) {

      aviso(erro.message, "error");

    } finally {

      definirStatusEmAndamento(null);

    }
  };

  const excluir = (d) => confirmar({

    title: "Excluir departamento",

    confirmLabel: "Excluir",

    message:
      `O departamento “${d.name}” será excluído definitivamente. ` +
      "Esta ação não pode ser desfeita. Departamentos com matrículas, " +
      "solicitações ou pagamentos vinculados não podem ser excluídos — " +
      "nesse caso, desative-o.",

    onConfirm: async () => {

      definirStatusEmAndamento(`${d.id}:excluir`);

      try {

        await servico.excluir(d.id);

        aviso("Departamento excluído");

        recurso.atualizarDados((itens) =>
          Array.isArray(itens)
            ? itens.filter((item) => item.id !== d.id)
            : itens
        );

      } catch (erro) {

        aviso(erro.message, "error");

      } finally {

        definirStatusEmAndamento(null);

      }
    }

  });

  return (

    <div aria-busy={recurso.carregando}>

      <CabecalhoPagina
        left={
          <EntradaBusca
            value={consulta}
            onChange={definirConsulta}
            placeholder="Buscar departamento"
            className="max-w-md"
          />
        }
      >

        <Botao
  disabled={salvando}
  onClick={abrirNovo}
>
  <Icone name="plus" size={18} />
  Novo departamento
</Botao>

      </CabecalhoPagina>

      {recurso.carregando ? (

        <Cartao className="p-8">
          <p role="status" className="text-center text-muted">
            Carregando departamentos...
          </p>
        </Cartao>

      ) : recurso.erro ? (

        <Cartao className="space-y-4 p-6">

          <p role="alert" className="text-sm text-danger">
            {recurso.erro}
          </p>

          <Botao
            variant="outline"
            onClick={recurso.recarregar}
          >
            Tentar novamente
          </Botao>

        </Cartao>

      ) : lista.length === 0 ? (

        <Cartao>
          <EstadoVazio
            icon="groups"
            title="Nenhum departamento encontrado"
          />
        </Cartao>

      ) : (

        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">

          {lista.map((d) => {

            const situacao = situacaoSite(d);
            const atualizandoCard =
              typeof statusEmAndamento === "string" &&
              statusEmAndamento.startsWith(`${d.id}:`);

            return (

              <Cartao
                key={d.id}
                className="flex flex-col overflow-hidden"
              >

                {d.image ? (

                  <img
                    src={d.image}
                    alt=""
                    className={`aspect-[2/1] w-full object-cover ${d.active ? "" : "opacity-60"}`}
                  />

                ) : (

                  <div className="grid aspect-[2/1] place-items-center bg-brand-soft text-brand">
                    <Icone name="groups" size={32} />
                  </div>

                )}

                <div className="flex flex-1 flex-col p-5">

                  <div className="flex items-start justify-between gap-3">

                    <div className="min-w-0">

                      <h2 className="text-xl font-bold">
                        {d.name}
                      </h2>

                      <p className="mt-1 text-sm text-muted">
                        {d.capacity} vagas · {d.day}, {d.time}
                      </p>

                      {d.school && (
                        <p className="mt-1 text-xs text-muted">
                          {d.school}
                        </p>
                      )}

                    </div>

                    <Selo tone={situacao.tom}>
                      {situacao.rotulo}
                    </Selo>

                  </div>

                  <div className="mt-5 space-y-4 border-t border-divider pt-4">

                    <LinhaAlternador
                      label="Situação interna"
                      description={
                        d.active
                          ? "Aparece nas listas e aceita matrículas."
                          : "Departamento inativo."
                      }
                      checked={Boolean(d.active)}
                      onChange={() => alternarAtivo(d)}
                      disabled={atualizandoCard}
                    />

                    <LinhaAlternador
                      label="Site institucional"
                      description={
                        d.active
                          ? situacao.descricao
                          : "Ative o departamento para publicá-lo no site."
                      }
                      checked={Boolean(d.active && d.exibirSite)}
                      onChange={() => alternarExibicaoSite(d)}
                      disabled={!d.active || atualizandoCard}
                    />

                  </div>

                  <div className="mt-auto flex items-center justify-between gap-2 pt-5">

                    <Botao
                      variant="secondary"
                      className="min-h-9 px-4 text-sm"
                      onClick={() => definirVisualizando(d)}
                    >
                      Ver detalhes
                    </Botao>

                    <div className="flex items-center gap-1">

                      <BotaoIcone
                        icon="edit"
                        label="Editar"
                        size="sm"
                        onClick={() => abrirEdicao(d)}
                      />

                      <Botao
                        variant="danger"
                        className="min-h-9 px-3 text-sm"
                        onClick={() => excluir(d)}
                        disabled={atualizandoCard}
                      >
                        <Icone name="trash" size={16} />
                        Excluir
                      </Botao>

                    </div>

                  </div>

                </div>

              </Cartao>

            );

          })}

        </div>

      )}

      {editando && (

        <FormularioDepartamento
          department={editando}
          saving={salvando}
          error={erroEnvio}
          onClose={() =>
            !salvando && definirEditando(null)
          }
          onSave={salvar}
        />

      )}

      {visualizando && (

        <DetalhesDepartamento
          department={visualizando}
          onClose={() => definirVisualizando(null)}
        />

      )}

    </div>
  );
}