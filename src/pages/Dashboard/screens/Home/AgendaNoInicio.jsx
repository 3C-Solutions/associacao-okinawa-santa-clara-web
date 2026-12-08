import { useCallback, useState } from "react";
import { Botao } from "@/components/ui";
import { usarRecursoApi } from "@/hooks/useApiResource.js";
import { criarMarcacoesAgenda, filtrarReservasPendentes, mesDaData, periodoDoMes } from "@/lib/agenda.js";
import { adicionarDias, formatarDia } from "@/lib/data.js";
import Calendario from "@/pages/Dashboard/components/Calendar.jsx";
import ListaResumo from "@/pages/Dashboard/components/SummaryList.jsx";
import { listarEventosAprovados } from "@/services/eventosApi.js";
import { selecionarProximosEventos } from "./homeModel.js";

export default function AgendaNoInicio({ agenda, reservas, hoje, aoAbrir }) {
  const [visualizacao, definirVisualizacao] = useState(() => mesDaData(hoje));
  const { inicio, fim } = periodoDoMes(visualizacao);
  const carregarMes = useCallback(async (signal) => ({
    inicio,
    eventos: await listarEventosAprovados(agenda, { inicio, fim }, { administrador: true, signal }),
  }), [agenda, inicio, fim]);
  const carregarProximos = useCallback((signal) => listarEventosAprovados(
    agenda, { inicio: hoje, fim: adicionarDias(hoje, 29) }, { administrador: true, signal },
  ), [agenda, hoje]);
  const mes = usarRecursoApi(carregarMes);
  const proximos = usarRecursoApi(carregarProximos);

  const eventosDoMes = mes.dados?.inicio === inicio ? mes.dados.eventos : [];
  const pendentes = filtrarReservasPendentes(reservas.dados ?? []);
  const marcacoes = criarMarcacoesAgenda(eventosDoMes, pendentes, { inicio, fim });
  const linhas = selecionarProximosEventos(proximos.dados ?? [], hoje).map((evento) => {
    const data = evento.dtInicio === evento.dtFim ? formatarDia(evento.dtInicio)
      : `${formatarDia(evento.dtInicio)} a ${formatarDia(evento.dtFim)}`;
    const horario = evento.diaInteiro ? "Dia inteiro" : evento.horaInicio?.slice(0, 5);
    return {
      key: evento.id,
      title: evento.titulo,
      sub: [data, horario].filter(Boolean).join(" · "),
      onClick: () => aoAbrir(evento.dtInicio < hoje ? hoje : evento.dtInicio),
    };
  });

  return (
    <div className="min-w-0 space-y-6 xl:col-span-5">
      <ListaResumo title="Próximos eventos" rows={linhas} onSeeAll={() => aoAbrir()}
        empty={proximos.dados && "Nenhum evento agendado nos próximos 30 dias."}>
        {proximos.carregando && <p role="status" className="text-sm text-muted">Carregando próximos eventos…</p>}
        {proximos.erro && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p role="alert" className="text-sm text-danger">Próximos eventos indisponíveis.</p>
            <Botao variant="outline" onClick={proximos.recarregar}>Tentar novamente</Botao>
          </div>
        )}
      </ListaResumo>
      <section aria-label="Calendário" aria-busy={mes.carregando || reservas.carregando}>
        <Calendario marks={marcacoes} view={visualizacao} onView={definirVisualizacao} onSelect={aoAbrir} />
        {(mes.carregando || reservas.carregando) && (
          <p role="status" className="mt-2 text-sm text-muted">Carregando marcações do calendário…</p>
        )}
        {(mes.erro || reservas.erro) && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <p role="alert" className="text-sm text-danger">
              {mes.erro && reservas.erro ? "Marcações do calendário indisponíveis."
                : mes.erro ? "Marcações de eventos indisponíveis." : "Marcações de reservas pendentes indisponíveis."}
            </p>
            <Botao variant="outline" onClick={() => {
              if (mes.erro) mes.recarregar();
              if (reservas.erro) reservas.recarregar();
            }}>Tentar novamente</Botao>
          </div>
        )}
      </section>
    </div>
  );
}
