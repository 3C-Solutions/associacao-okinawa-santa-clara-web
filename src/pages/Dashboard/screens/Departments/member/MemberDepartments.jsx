import { useMemo, useState } from "react";

import { usarAutenticacao } from "@/auth/AuthProvider.jsx";
import { usarRecursoApi } from "@/hooks/useApiResource.js";
import { formatarMoeda } from "@/lib/data.js";

import { criarServicoDepartamentos } from "@/services/departamentos.js";
import { criarServicoSolicitacoes } from "@/services/solicitacoesDepartamentos.js";

import {
  Cartao,
  Botao,
  EstadoVazio,
  Icone,
  SeloStatus
} from "@/components/ui";

export default function DepartamentosMembro() {

  const { requisitar } = usarAutenticacao();

  const departamentosService = useMemo(
    () => criarServicoDepartamentos(requisitar),
    [requisitar]
  );

  const solicitacoesService = useMemo(
    () => criarServicoSolicitacoes(requisitar),
    [requisitar]
  );

  const departamentos = usarRecursoApi(
    departamentosService.listarDisponiveis
  );

  const solicitacoes = usarRecursoApi(
    solicitacoesService.listarMinhas
  );

  const [enviando, definirEnviando] = useState(null);
  const [erro, definirErro] = useState(null);
  const [mensagem, definirMensagem] = useState(null);

  const solicitar = async (departamento) => {

    definirEnviando(departamento.id);
    definirErro(null);
    definirMensagem(null);

    try {

      await solicitacoesService.solicitar(
        departamento.id
      );

      definirMensagem(
        `Solicitação enviada para ${departamento.name}.`
      );

      solicitacoes.recarregar();

    } catch (falha) {

      definirErro(falha.message);

    } finally {

      definirEnviando(null);

    }
  };

  const cancelar = async (solicitacao) => {

    try {

      await solicitacoesService.cancelar(
        solicitacao.id
      );

      definirMensagem("Solicitação cancelada.");

      solicitacoes.recarregar();

    } catch (falha) {

      definirErro(falha.message);

    }
  };

  const lista = departamentos.dados || [];
  const pedidos = solicitacoes.dados || [];

  const mesmoDepartamento = (item, id) =>
    Number(item.departmentId ?? item.fkDepartamento) === Number(id);

  const solicitacaoDoDepartamento = (id) =>
    pedidos.find(
      (item) =>
        mesmoDepartamento(item, id) &&
        item.status === "PENDENTE"
    );

  // Uma solicitação aprovada gera a matrícula no backend; enquanto o back não
  // expõe "minhas matrículas", ela é a forma segura de evitar novo pedido.
  const jaMatriculado = (id) =>
    pedidos.some(
      (item) =>
        mesmoDepartamento(item, id) &&
        item.status === "APROVADA"
    );

  if (departamentos.carregando) {
    return (
      <Cartao className="p-8">
        Carregando departamentos...
      </Cartao>
    );
  }

  if (departamentos.erro) {
    return (
      <Cartao className="p-6">
        <p role="alert">{departamentos.erro}</p>

        <Botao
          variant="outline"
          onClick={departamentos.recarregar}
        >
          Tentar novamente
        </Botao>
      </Cartao>
    );
  }

  return (
    <div className="space-y-6">

      <div>
        <h1 className="text-2xl font-bold">
          Departamentos do Kaikan
        </h1>

        <p className="mt-2 text-sm text-muted">
          Conheça os departamentos disponíveis e solicite
          sua participação.
        </p>
      </div>

      {mensagem && (
        <p role="status" className="text-sm text-success">
          {mensagem}
        </p>
      )}

      {erro && (
        <p role="alert" className="text-sm text-danger">
          {erro}
        </p>
      )}

      {lista.length === 0 ? (

        <Cartao>
          <EstadoVazio
            icon="users"
            title="Nenhum departamento disponível"
          />
        </Cartao>

      ) : (

        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">

          {lista.map((departamento) => {

            const pedido = solicitacaoDoDepartamento(
              departamento.id
            );

            const recusada = pedidos.some(
              (item) =>
                mesmoDepartamento(item, departamento.id) &&
                item.status === "RECUSADA"
            );

            return (

              <Cartao
                key={departamento.id}
                className="overflow-hidden"
              >

                {departamento.image ? (
                  <img
                    src={departamento.image}
                    alt=""
                    className="aspect-[2/1] w-full object-cover"
                  />
                ) : (
                  <div className="grid aspect-[2/1] place-items-center bg-brand-soft">
                    <Icone name="users" size={32} />
                  </div>
                )}

                <div className="space-y-4 p-5">

                  <div className="flex items-center justify-between gap-2">

                    <h2 className="text-xl font-bold">
                      {departamento.name}
                    </h2>

                    {pedido && <SeloStatus status={pedido.status} />}

                    {!pedido && jaMatriculado(departamento.id) && (
                      <SeloStatus status="Aprovada" />
                    )}

                  </div>

                  <p className="text-sm text-muted">
                    {departamento.description}
                  </p>

                  <div className="space-y-2 text-sm">

                    <p>
                      <strong>Dia:</strong> {departamento.day}
                    </p>

                    <p>
                      <strong>Horário:</strong> {departamento.time}
                    </p>

                    <p>
                      <strong>Professor:</strong> {departamento.teacher}
                    </p>

                    <p>
                      <strong>Escola:</strong> {departamento.school || "Não informada"}
                    </p>

                    <p>
                      <strong>Vagas:</strong> {departamento.capacity ?? "Não informado"}
                    </p>

                    <p>
                      <strong>Mensalidade:</strong>{" "}
                      {departamento.fee ? formatarMoeda(departamento.fee) : "Gratuito"}
                    </p>

                  </div>

                  {pedido ? (

                    <Botao
                      variant="outline"
                      className="w-full"
                      onClick={() => cancelar(pedido)}
                    >
                      Cancelar solicitação
                    </Botao>

                  ) : jaMatriculado(departamento.id) ? (

                    <Botao
                      className="w-full"
                      variant="outline"
                      disabled
                    >
                      Você já participa deste departamento
                    </Botao>

                  ) : (

                    <Botao
                      className="w-full"
                      disabled={enviando === departamento.id}
                      onClick={() => solicitar(departamento)}
                    >
                      {enviando === departamento.id
                        ? "Enviando..."
                        : recusada
                          ? "Solicitar novamente"
                          : "Solicitar entrada"}
                    </Botao>

                  )}

                </div>

              </Cartao>
            );
          })}

        </div>

      )}

      <section className="space-y-4">

        <h2 className="text-xl font-bold">
          Minhas solicitações
        </h2>

        {solicitacoes.carregando ? (
          <p>Carregando solicitações...</p>
        ) : pedidos.length === 0 ? (
          <p className="text-sm text-muted">
            Você ainda não realizou solicitações.
          </p>
        ) : (

          <div className="space-y-3">

            {pedidos.map((pedido) => (

              <Cartao
                key={pedido.id}
                className="flex items-center justify-between gap-3 p-4"
              >

                <div>
                  <strong>
                    {pedido.nomeDepartamento}
                  </strong>

                  <p className="text-xs text-muted">
                    {pedido.dataSolicitacao
                      ? new Date(pedido.dataSolicitacao).toLocaleDateString("pt-BR")
                      : "—"}
                  </p>
                </div>

                <SeloStatus status={pedido.status} />

              </Cartao>

            ))}

          </div>

        )}

      </section>

    </div>
  );
}