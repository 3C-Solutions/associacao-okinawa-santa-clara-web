import { useCallback, useMemo, useState } from "react";
import { usarAutenticacao } from "@/auth/AuthProvider.jsx";
import { identificarPapelAgenda } from "@/lib/agenda.js";
import { criarDadosIniciais, formatarDia, formatarMoeda, deISO, hojeISO } from "@/lib/data.js";
import { Selo, Botao, Cartao } from "@/components/ui";
import Calendario from "@/pages/Dashboard/components/Calendar.jsx";
import Metrica from "@/pages/Dashboard/components/Metric.jsx";
import ListaResumo from "@/pages/Dashboard/components/SummaryList.jsx";
import ModalArtigo from "@/pages/Dashboard/screens/News/ArticleModal.jsx";
import CartaoNoticia from "@/pages/Dashboard/screens/News/NewsCards.jsx";
import { usarRecursoApi } from "@/hooks/useApiResource.js";
import { criarServicoDepartamentos } from "@/services/departamentos.js";
import { criarServicoEventos } from "@/services/eventosApi.js";
import { criarServicoFamilias } from "@/services/familias.js";
import { criarServicoFinanceiro } from "@/services/financeiroApi.js";
import { GERENCIAR_NOTICIAS, criarServicoNoticias } from "@/services/noticias.js";
import { criarServicoReembolsos } from "@/services/reembolsosApi.js";
import { criarModeloHome, criarModeloReservas, criarTarefasFinanceiras } from "./homeModel.js";

export default function Inicio({ screens: telas = [], navigate: navegar }) {
  const { usuario, podeAcessar, requisitar } = usarAutenticacao();
  const hoje = hojeISO();
  const acessoFinanceiro = podeAcessar("TELA_FINANCEIRO");
  const acessoReservas = podeAcessar("TELA_AGENDA") && identificarPapelAgenda(usuario.funcaoSistema.nome) === "DIRETORIA";
  const agenda = useMemo(() => criarServicoEventos(requisitar), [requisitar]);
  const reservas = usarListaPendencias(agenda.solicitacoes, acessoReservas);
  const modeloReservas = criarModeloReservas(acessoReservas ? reservas.dados ?? [] : []);
  const financeiro = useMemo(() => criarServicoFinanceiro(requisitar), [requisitar]);
  const ano = Number(hoje.slice(0, 4));
  const mes = Number(hoje.slice(5, 7));
  const carregarFinanceiro = useCallback((signal) => financeiro.dashboard(ano, mes, { signal }), [financeiro, ano, mes]);
  const resumoFinanceiro = usarRecursoApi(carregarFinanceiro, acessoFinanceiro);
  const [visualizacao, definirVisualizacao] = useState(() => ({ y: deISO(hoje).getFullYear(), m: deISO(hoje).getMonth() }));
  const [dadosDemonstracao] = useState(criarDadosIniciais);
  const modelo = criarModeloHome(dadosDemonstracao, hoje);
  const escopoNoticias = JSON.stringify([usuario.id, usuario.funcaoSistema.id, usuario.funcaoSistema.nome, podeAcessar(GERENCIAR_NOTICIAS)]);
  const acao = (destino, secao) => destino && telas.some((item) => item.id === destino && (item.comum || podeAcessar(item.permissao)))
    ? () => navegar(destino, secao) : undefined;
  const abrirSolicitacoes = acao("agenda", "solicitacoes");
  const tarefasReservas = modeloReservas.tarefas.map((reserva) => ({
    ...reserva,
    badge: <Selo tone="warning">Pendente</Selo>,
    onClick: abrirSolicitacoes,
  }));
  const linhasEventos = modelo.eventos.map((evento) => ({
    key: evento.id, title: evento.title, sub: `${formatarDia(evento.date)} · ${evento.time}`, onClick: acao("agenda"),
  }));

  return (
    <div className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-12">
        <div className="min-w-0 space-y-6 xl:col-span-7">
          <div className="grid gap-5 sm:grid-cols-2">
            {acessoFinanceiro && <SaldoDoMes recurso={resumoFinanceiro} aoAbrir={acao("finance")} />}
            {acessoReservas && <ReservasPendentes recurso={reservas} total={modeloReservas.total} aoAbrir={abrirSolicitacoes} />}
            {podeAcessar("TELA_FAMILIAS") && <FamiliasAssociadas aoAbrir={acao("families")} />}
            {podeAcessar("TELA_DEPARTAMENTOS") && <DepartamentosAtivos aoAbrir={acao("departments")} />}
          </div>
          {(acessoFinanceiro || acessoReservas) && (
            <Notificacoes acessoFinanceiro={acessoFinanceiro} financeiro={financeiro} resumo={resumoFinanceiro}
              reservas={acessoReservas ? reservas : null} tarefasReservas={tarefasReservas} acao={acao} />
          )}
          <NoticiasRecentes key={escopoNoticias} aoVerTodas={acao("news")} />
        </div>
        <div className="min-w-0 space-y-6 xl:col-span-5">
          <p role="note" className="text-sm text-muted">Próximos eventos e calendário exibem dados de demonstração.</p>
          <ListaResumo title="Próximos eventos" rows={linhasEventos} onSeeAll={acao("agenda")} empty="Nenhum evento agendado." />
          <Calendario marks={modelo.marcacoes} view={visualizacao} onView={definirVisualizacao} onSelect={acao("agenda")} />
        </div>
      </div>
    </div>
  );
}

function usarListaPendencias(listar, habilitado) {
  const carregar = useCallback(async (signal) => {
    const itens = await listar({ signal });
    if (!Array.isArray(itens)) throw new Error("Lista de pendências inválida.");
    return itens;
  }, [listar]);
  return usarRecursoApi(carregar, habilitado);
}

function Notificacoes({ acessoFinanceiro, financeiro, resumo, reservas, tarefasReservas, acao }) {
  const { requisitar } = usarAutenticacao();
  const servicoReembolsos = useMemo(() => criarServicoReembolsos(requisitar), [requisitar]);
  const anuidades = usarListaPendencias(financeiro.pagamentos, acessoFinanceiro);
  const mensalidades = usarListaPendencias(financeiro.pagamentosDepartamento, acessoFinanceiro);
  const reembolsos = usarListaPendencias(servicoReembolsos.listar, acessoFinanceiro);
  const fontes = acessoFinanceiro ? [
    { nome: "Lançamentos", recurso: resumo },
    { nome: "Anuidades", recurso: anuidades },
    { nome: "Mensalidades", recurso: mensalidades },
    { nome: "Reembolsos", recurso: reembolsos },
  ] : [];
  if (reservas) fontes.push({ nome: "Reservas", recurso: reservas });
  const falhas = fontes.filter(({ recurso }) => recurso.erro);
  const carregando = fontes.some(({ recurso }) => recurso.carregando);
  const tarefasFinanceiras = acessoFinanceiro ? criarTarefasFinanceiras({
    lancamentos: resumo.dados?.transactions,
    anuidades: anuidades.dados ?? undefined,
    mensalidades: mensalidades.dados ?? undefined,
    reembolsos: reembolsos.dados ?? undefined,
  }).map((item) => ({ ...item, badge: <Selo tone="warning">Pendente</Selo>, onClick: acao("finance", item.aba) })) : [];

  return (
    <ListaResumo title="Notificações" rows={[...tarefasFinanceiras, ...tarefasReservas]}
      empty={!carregando && falhas.length === 0 ? "Nenhuma pendência." : null}>
      {carregando && <p role="status" className="mb-3 text-sm text-muted">Carregando pendências…</p>}
      {falhas.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p role="alert" className="text-sm text-danger">Falha ao consultar {falhas.map(({ nome }) => nome.toLowerCase()).join(", ")}.</p>
          <Botao variant="outline" onClick={() => falhas.forEach(({ recurso }) => recurso.recarregar())}>Tentar novamente</Botao>
        </div>
      )}
    </ListaResumo>
  );
}

function ReservasPendentes({ recurso, total, aoAbrir }) {
  const titulo = "Reservas pendentes";
  const rotuloAcao = "Abrir solicitações";

  if (recurso.dados === null) {
    return <EstadoMetrica titulo={titulo} carregando={recurso.carregando} mensagemCarregando="Carregando reservas…"
      mensagemErro="Reservas indisponíveis" recarregar={recurso.recarregar} aoAbrir={aoAbrir} rotuloAcao={rotuloAcao} />;
  }

  return <Metrica label={titulo} value={String(total)} trend={total ? "Aguardando autorização" : "Nenhuma pendência"}
    tone={total ? "danger" : "success"} onClick={aoAbrir} actionLabel={rotuloAcao} />;
}

function SaldoDoMes({ recurso, aoAbrir }) {
  const { dados, carregando, recarregar } = recurso;
  const saldo = dados?.resumo?.saldoMensal;
  if (!Number.isFinite(saldo)) {
    return (
      <EstadoMetrica titulo="Saldo do mês" carregando={carregando} mensagemCarregando="Carregando saldo…"
        mensagemErro="Saldo indisponível" recarregar={recarregar} aoAbrir={aoAbrir} rotuloAcao="Abrir Financeiro" />
    );
  }

  const tendencia = saldo === 0 ? "Entradas e saídas equilibradas"
    : saldo > 0 ? "Entradas acima das saídas" : "Saídas acima das entradas";
  const tom = saldo === 0 ? "muted" : saldo > 0 ? "success" : "danger";
  return <Metrica label="Saldo do mês" value={formatarMoeda(saldo)} trend={tendencia} tone={tom} onClick={aoAbrir} actionLabel="Abrir Financeiro" />;
}

function FamiliasAssociadas({ aoAbrir }) {
  const { requisitar } = usarAutenticacao();
  const servico = useMemo(() => criarServicoFamilias(requisitar), [requisitar]);
  const { dados: familias, carregando, recarregar } = usarRecursoApi(servico.listar);

  if (familias === null) {
    return (
      <EstadoMetrica titulo="Famílias associadas" carregando={carregando} mensagemCarregando="Carregando famílias…"
        mensagemErro="Total indisponível" recarregar={recarregar} aoAbrir={aoAbrir} rotuloAcao="Abrir Famílias" />
    );
  }

  return <Metrica label="Famílias associadas" value={String(familias.length)} onClick={aoAbrir} actionLabel="Abrir Famílias" />;
}

function DepartamentosAtivos({ aoAbrir }) {
  const { requisitar } = usarAutenticacao();
  const servico = useMemo(() => criarServicoDepartamentos(requisitar), [requisitar]);
  const { dados: departamentos, carregando, recarregar } = usarRecursoApi(servico.listar);

  if (departamentos === null) {
    return (
      <EstadoMetrica titulo="Departamentos ativos" carregando={carregando} mensagemCarregando="Carregando departamentos…"
        mensagemErro="Total indisponível" recarregar={recarregar} aoAbrir={aoAbrir} rotuloAcao="Abrir Departamentos" />
    );
  }

  const ativos = departamentos.filter((departamento) => departamento.active === true).length;
  const total = departamentos.length;
  return <Metrica label="Departamentos ativos" value={String(ativos)} trend={`${total} ${total === 1 ? "cadastrado" : "cadastrados"}`}
    tone="muted" onClick={aoAbrir} actionLabel="Abrir Departamentos" />;
}

function EstadoMetrica({ titulo, carregando, mensagemCarregando, mensagemErro, recarregar, aoAbrir, rotuloAcao }) {
  return (
    <Cartao className="overflow-hidden">
      <div className="border-l-4 border-accent p-6">
        <p className="text-sm font-semibold text-muted">{titulo}</p>
        {carregando ? (
          <p role="status" className="mt-2 text-sm text-muted">{mensagemCarregando}</p>
        ) : (
          <>
            <p role="alert" className="mt-2 text-sm text-danger">{mensagemErro}</p>
            <Botao variant="outline" className="mt-3" onClick={recarregar}>Tentar novamente</Botao>
          </>
        )}
        {aoAbrir && <Botao variant="ghost" className="mt-2" onClick={aoAbrir}>{rotuloAcao}</Botao>}
      </div>
    </Cartao>
  );
}

function NoticiasRecentes({ aoVerTodas }) {
  const { requisitar } = usarAutenticacao();
  const servico = useMemo(() => criarServicoNoticias(requisitar), [requisitar]);
  const carregar = useCallback((signal) => servico.listar({ status: "PUBLICADO", tamanho: 2 }, signal), [servico]);
  const { dados, carregando, erro, recarregar } = usarRecursoApi(carregar);
  const [artigoId, definirArtigoId] = useState(null);

  return (
    <section aria-label="Notícias" aria-busy={carregando}>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl font-bold">Notícias</h2>
        {aoVerTodas && <Botao variant="ghost" className="min-h-9 px-3 text-sm" onClick={aoVerTodas}>Ver todas</Botao>}
      </div>
      {carregando && <Cartao className="p-6"><p role="status" className="text-muted">Carregando notícias...</p></Cartao>}
      {erro && <Cartao className="space-y-3 p-6">
        <p role="alert" className="text-danger">{erro}</p>
        <Botao variant="outline" onClick={recarregar}>Tentar novamente</Botao>
      </Cartao>}
      {dados?.itens.length === 0 && <Cartao className="p-6 text-sm text-muted">Nenhuma notícia publicada.</Cartao>}
      <div className="space-y-4">
        {dados?.itens.map((noticia) => (
          <CartaoNoticia key={noticia.id} noticia={noticia} servico={servico} aoLer={definirArtigoId} />
        ))}
      </div>
      {artigoId && <ModalArtigo id={artigoId} servico={servico} onClose={() => definirArtigoId(null)} />}
    </section>
  );
}
