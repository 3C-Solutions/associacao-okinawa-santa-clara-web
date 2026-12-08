import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usarAutenticacao } from "@/auth/AuthProvider.jsx";
import { usarArmazenamento } from "@/store";
import { formatarData, formatarMoeda, chaveMes, hojeISO } from "@/lib/data.js";
import { baixarXlsxRecebido } from "@/lib/xlsx.js";
import { somar } from "@/lib/finance.js";
import { Botao, TabelaDados, EstadoVazio, Icone, BotaoIcone, EntradaBusca, CampoSelecao, SeloStatus, Abas, Cartao } from "@/components/ui";
import Graficos from "./Charts.jsx";
import DespesasForm from "./DespesasForm.jsx";
import PagamentosDER from "./PagamentosDER.jsx";
import { criarServicoFinanceiro } from "@/services/financeiroApi.js";
import PainelReembolsos from "./requests/RefundsPanel.jsx";

function Resumo({ label, value, detail, principal, tone = "text-muted" }) {
  return <Cartao className={`min-w-0 p-5 ${principal ? "border-brand/20 bg-brand-soft/40" : ""}`}>
    <p className="text-sm font-medium text-muted">{label}</p>
    <p className={`mt-3 break-words text-2xl font-bold tracking-tight tabular-nums xl:text-3xl ${principal ? "text-brand" : "text-ink"}`}>{formatarMoeda(value)}</p>
    <p className={`mt-2 text-xs leading-relaxed ${tone}`}>{detail}</p>
  </Cartao>;
}

export default function Financas({ abaFinanceiro } = {}) {
  const { requisitar, podeAcessar } = usarAutenticacao();
  const { toast: aviso, confirm: confirmar } = usarArmazenamento();
  const api = useMemo(() => criarServicoFinanceiro(requisitar), [requisitar]);
  const permitido = podeAcessar("TELA_FINANCEIRO");
  const hoje = hojeISO();
  const ano = Number(hoje.slice(0, 4));
  const mes = Number(hoje.slice(5, 7));
  const [dashboard, setDashboard] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [versao, setVersao] = useState(0);
  const [aba, setAba] = useState(abaFinanceiro ?? "ledger");
  const [exportando, setExportando] = useState(false);
  const opcoesAbas = [{ value: "ledger", label: "Lançamentos" }, { value: "payments", label: "Verificar pagamentos" }, { value: "refunds", label: "Reembolsos" }];
  const [formulario, setFormulario] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const operacaoEmCurso = useRef(false);
  const [filtros, setFiltros] = useState({
    q: "", status: abaFinanceiro === "ledger" ? "Pendente" : "Todos", type: "Todos",
    period: abaFinanceiro === "ledger" ? "Todos" : "Este ano",
  });
  const atualizar = useCallback(() => setVersao((valor) => valor + 1), []);
  useEffect(() => {
    if (!permitido) return undefined;
    const controle = new AbortController();
    setCarregando(true);
    setErro("");
    api.dashboard(ano, mes, { signal: controle.signal })
      .then((dados) => { if (!controle.signal.aborted) setDashboard(dados); })
      .catch((falha) => { if (!controle.signal.aborted) setErro(falha.message); })
      .finally(() => { if (!controle.signal.aborted) setCarregando(false); });
    return () => controle.abort();
  }, [api, permitido, ano, mes, versao]);
  const todos = useMemo(() => dashboard?.transactions ?? [], [dashboard]);
  const filtrado = useMemo(() => {
    const consulta = filtros.q.trim().toLocaleLowerCase("pt-BR");
    return todos
      .filter((item) => filtros.period === "Este ano" ? item.date.startsWith(String(ano)) : filtros.period === "Este mês" ? chaveMes(item.date) === chaveMes(hoje) : true)
      .filter((item) => filtros.status === "Todos" || item.status === filtros.status)
      .filter((item) => filtros.type === "Todos" || item.type === (filtros.type === "Entradas" ? "in" : "out"))
      .filter((item) => !consulta || `${item.description} ${item.category}`.toLocaleLowerCase("pt-BR").includes(consulta))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [todos, filtros, ano, hoje]);
  const possuiExportaveis = filtrado.some((item) => item.id.startsWith("ENT-") || item.id.startsWith("DES-"));
  const executar = async (operacao, mensagem, propagar = false) => {
    if (operacaoEmCurso.current) return false;
    operacaoEmCurso.current = true;
    setOcupado(true);
    try {
      await operacao();
      aviso(mensagem);
      atualizar();
      return true;
    } catch (falha) {
      if (propagar) throw falha;
      aviso(falha.message, "error");
      return false;
    } finally {
      operacaoEmCurso.current = false;
      setOcupado(false);
    }
  };
  const nomeLancamento = (item) => item.type === "in" ? "entrada" : "despesa";
  const statusLancamento = (item) => item.id.startsWith("ENT-") && item.status === "Pago" ? "Recebido" : item.status;
  const remover = (item) => confirmar({ title: `Excluir ${nomeLancamento(item)}`,
    message: `Deseja excluir “${item.description}” (${formatarMoeda(item.amount)})? Essa ação não pode ser desfeita.`,
    onConfirm: () => executar(() => item.type === "in" ? api.excluirEntrada(Number(item.id.slice(4))) : api.excluirDespesa(Number(item.id.slice(4))), "Lançamento excluído") });
  const salvar = async (dados) => {
    const entrada = formulario.type === "in";
    const criar = entrada ? api.criarEntrada : api.criarDespesa;
    const editar = entrada ? api.editarEntrada : api.editarDespesa;
    const salvo = await executar(() => formulario.id ? editar(Number(formulario.id.slice(4)), dados) : criar(dados), entrada ? "Entrada salva com sucesso" : "Despesa salva com sucesso", true);
    if (salvo) setFormulario(null);
  };
  const exportar = async () => {
    setExportando(true);
    try {
      const inicioMes = `${ano}-${String(mes).padStart(2, "0")}-01`;
      const fimMes = `${ano}-${String(mes).padStart(2, "0")}-${String(new Date(ano, mes, 0).getDate()).padStart(2, "0")}`;
      const dataInicio = filtros.period === "Este mês" ? inicioMes : filtros.period === "Este ano" ? `${ano}-01-01` : undefined;
      const dataFim = filtros.period === "Este mês" ? fimMes : filtros.period === "Este ano" ? `${ano}-12-31` : undefined;
      const arquivo = await api.exportarXlsx({
        ano,
        mes,
        dataInicio,
        dataFim,
        tipo: filtros.type === "Todos" ? undefined : filtros.type === "Entradas" ? "ENTRADA" : "SAIDA",
        status: filtros.status === "Todos" ? undefined : filtros.status,
        busca: filtros.q.trim(),
      });
      baixarXlsxRecebido(arquivo, `financeiro-${hoje}.xlsx`);
      aviso("Arquivo Excel exportado");
    } catch (falha) {
      aviso(falha.message, "error");
    } finally {
      setExportando(false);
    }
  };
  const definirFiltro = (campo) => (valor) => setFiltros((anterior) => ({ ...anterior, [campo]: valor }));
  const colunas = [
    { key: "date", label: "Data", render: (item) => <span className="whitespace-nowrap text-muted">{formatarData(item.date)}</span> },
    { key: "description", label: "Descrição", render: (item) => <span className="font-medium">{item.description}</span> },
    { key: "category", label: "Categoria" },
    { key: "amount", label: "Valor", render: (item) => <span className={`whitespace-nowrap font-semibold tabular-nums ${item.type === "out" ? "text-danger" : "text-success"}`}>{item.type === "out" ? "− " : "+ "}{formatarMoeda(item.amount)}</span> },
    { key: "status", label: "Status", render: (item) => item.id.startsWith("ENT-") && item.status === "Pago" ? <span className="text-sm font-semibold text-success">Recebido</span> : <SeloStatus status={item.status} /> },
  ];
  if (!permitido) return <EstadoVazio icon="wallet" title="Sem acesso ao Financeiro">Seu perfil não tem permissão para consultar esta tela.</EstadoVazio>;
  if (aba === "refunds") return <div className="space-y-6"><Abas value={aba} onChange={setAba} options={opcoesAbas} /><PainelReembolsos filtroInicial={abaFinanceiro === "refunds" ? "Pendentes" : "Todos"} /></div>;
  if (aba === "payments" && !dashboard && erro) return <div className="space-y-6"><Abas value={aba} onChange={setAba} options={opcoesAbas} /><PagamentosDER api={api} onChange={atualizar} /></div>;
  if (carregando && !dashboard) return <div className="space-y-6"><Abas value={aba} onChange={setAba} options={opcoesAbas} /><Cartao className="p-8"><p role="status" className="text-sm text-muted">Carregando resumo e lançamentos financeiros...</p></Cartao></div>;
  if (!dashboard) return <div className="space-y-6"><Abas value={aba} onChange={setAba} options={opcoesAbas} /><Cartao className="space-y-4 p-6"><p role="alert" className="text-danger">{erro || "Não foi possível carregar o financeiro."}</p><Botao onClick={atualizar}>Tentar novamente</Botao></Cartao></div>;
  const resumo = dashboard.resumo;
  const variacao = resumo.variacaoMensal;
  const confirmados = filtrado.filter((item) => item.status === "Pago");
  const bloqueado = ocupado || carregando || !!erro;
  return <div className="min-w-0 space-y-6" aria-busy={carregando}>
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div><h2 className="text-lg font-bold">Visão geral</h2><p className="mt-1 text-sm text-muted">Acompanhe o caixa e os pagamentos da associação em {ano}.</p></div>
      <div className="flex flex-wrap gap-2">
        <Botao disabled={bloqueado} onClick={() => setFormulario({ type: "in" })}><Icone name="plus" size={18} /> Nova entrada</Botao>
        <Botao variant="outline" disabled={bloqueado} onClick={() => setFormulario({ type: "out" })}><Icone name="plus" size={18} /> Nova despesa</Botao>
      </div>
    </div>
    {erro && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/20 bg-danger-soft p-4 text-sm"><p>{erro} Os dados abaixo são da última consulta.</p><Botao variant="outline" disabled={carregando} onClick={atualizar}>Tentar novamente</Botao></div>}
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Resumo label="Saldo do mês" value={resumo.saldoMensal} principal detail={variacao == null ? "Sem base de comparação com o mês anterior" : `${variacao > 0 ? "+" : ""}${Number(variacao).toFixed(1).replace(".", ",")}% em relação ao mês anterior`} tone={variacao < 0 ? "text-danger" : "text-muted"} />
      <Resumo label="Saldo do ano" value={resumo.saldoAnual} detail={`Entradas menos saídas confirmadas em ${ano}`} />
      <Resumo label="Entradas no ano" value={resumo.entradasAnuais} detail="Entradas recebidas e pagamentos confirmados" tone="text-success" />
      <Resumo label="Saídas no ano" value={resumo.saidasAnuais} detail="Despesas com status pago" tone="text-danger" />
    </div>
    <Abas value={aba} onChange={setAba} options={opcoesAbas} />
    {aba === "payments" ? <PagamentosDER api={api} onChange={atualizar} /> : <>
      <Graficos all={todos} year={String(ano)} />
      <section className="space-y-4" aria-label="Lançamentos financeiros">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-bold">Lançamentos</h2><p className="mt-1 text-sm text-muted">Consulte entradas, despesas e seus status. A exportação inclui despesas e entradas avulsas.</p></div><Botao variant="outline" disabled={!possuiExportaveis || exportando || carregando || !!erro} onClick={exportar}><Icone name="download" size={18} /> {exportando ? "Exportando..." : "Exportar Excel"}</Botao></div>
        <Cartao className="space-y-4 p-4 sm:p-5">
          <div className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]">
            <div><span className="mb-2 block text-sm font-semibold">Buscar lançamento</span><EntradaBusca value={filtros.q} onChange={definirFiltro("q")} placeholder="Descrição ou categoria" /></div>
            <CampoSelecao label="Período" value={filtros.period} onChange={definirFiltro("period")} options={["Este mês", "Este ano", "Todos"]} />
            <CampoSelecao label="Tipo" value={filtros.type} onChange={definirFiltro("type")} options={[{ value: "Todos", label: "Todos os tipos" }, "Entradas", "Saídas"]} />
            <CampoSelecao label="Status" value={filtros.status} onChange={definirFiltro("status")} options={[{ value: "Todos", label: "Todos os status" }, { value: "Pago", label: "Pago / Recebido" }, "Pendente", "Recusado"]} />
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-2 border-t border-divider pt-4 text-xs text-muted" aria-live="polite"><span>{filtrado.length} {filtrado.length === 1 ? "lançamento" : "lançamentos"}</span><span>Entradas confirmadas <strong className="text-success">{formatarMoeda(somar(confirmados.filter((item) => item.type === "in")))}</strong></span><span>Saídas pagas <strong className="text-danger">{formatarMoeda(somar(confirmados.filter((item) => item.type === "out")))}</strong></span></div>
        </Cartao>
        <TabelaDados columns={colunas} rows={filtrado} empty={<EstadoVazio icon="wallet" title="Nenhum lançamento encontrado">Ajuste os filtros ou cadastre uma entrada ou despesa.</EstadoVazio>} actions={(item) => item.locked ? <span className="text-xs text-muted">Via pagamento</span> : <>
          {item.status === "Pendente" && <BotaoIcone icon="check" label={`Confirmar ${nomeLancamento(item)}`} size="sm" disabled={bloqueado} onClick={() => executar(() => item.type === "in" ? api.confirmarEntrada(Number(item.id.slice(4))) : api.confirmarDespesa(Number(item.id.slice(4))), "Lançamento confirmado")} />}
          {!item.reembolso && <BotaoIcone icon="edit" label={`Editar ${nomeLancamento(item)}`} size="sm" disabled={bloqueado} onClick={() => setFormulario(item)} />}
          {!item.reembolso && <BotaoIcone icon="trash" label={`Excluir ${nomeLancamento(item)}`} size="sm" tone="danger" disabled={bloqueado} onClick={() => remover(item)} />}
          {item.reembolso && item.status !== "Pendente" && <span className="text-xs text-muted">Via reembolso</span>}
        </>} />
      </section>
    </>}
    {formulario && <DespesasForm registro={formulario} onClose={() => setFormulario(null)} onSave={salvar} carregarFamilias={api.familias} />}
  </div>;
}
