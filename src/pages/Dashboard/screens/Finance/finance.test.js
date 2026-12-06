import test from 'node:test';
import assert from 'node:assert/strict';
import { validarDespesa } from './financeValidation.js';
import { criarServicoFinanceiro } from '../../../../services/financeiroApi.js';
import { criarServicoReembolsos } from '../../../../services/reembolsosApi.js';
import { validarReembolso } from './requests/refundHelpers.js';
import { criarTarefasFinanceiras } from '../Home/homeModel.js';

test('reúne até cinco pendências acionáveis e prioriza os registros mais antigos', () => {
  const lancamento = { description: 'Doação', date: '2020-01-01', amount: 10, status: 'Pendente' };
  const anuidade = { idPagamento: 2, fkFamilia: 1, fkAnuidade: 3, status: ' Pendente ', dtPagamento: null };
  const tarefas = criarTarefasFinanceiras({
    lancamentos: [
      { ...lancamento, id: 'ENT-1' },
      { ...lancamento, id: 'DES-2', date: '2019-01-01' },
      { ...lancamento, id: 'ENT-3', status: 'Pago' },
      { ...lancamento, id: 'DES-4', locked: true },
      { ...lancamento, id: 'PAG-2' },
    ],
    anuidades: [anuidade, { ...anuidade, idPagamento: 10 }],
    mensalidades: [{ idPagamentoDepartamento: 3, fkDepartamento: 1, fkMensalidade: 2, status: 'Pendente', dtPagamento: null }],
    reembolsos: [{ id: 4, solicitante: 'Marina', motivo: 'Materiais', valor: 10, status: 'Pendente', dataSolicitacao: '2021-01-01' }],
  });

  assert.deepEqual(tarefas.map(({ key, aba }) => [key, aba]), [
    ['DES-2', 'ledger'], ['ENT-1', 'ledger'], ['REE-4', 'refunds'], ['PAG-2', 'payments'], ['PAG-10', 'payments'],
  ]);
  assert.deepEqual(criarTarefasFinanceiras(), []);
});

const despesa = { descricao: 'Materiais', categoria: 'Outros', valor: '12.50', dtDepesa: '2026-11-03', status: 'Pendente', fkFamilia: '' };
test('consulta famílias no endpoint do develop e encaminha cancelamento', async () => {
  const controle = new AbortController();
  const familias = [{ id: 5, nome: 'Okinawa', endereco: null }];
  const api = criarServicoFinanceiro(async (path, options) => {
    assert.equal(path, '/familias');
    assert.equal(options.signal, controle.signal);
    return familias;
  });
  assert.deepEqual(await api.familias({ signal: controle.signal }), familias);
});
test('solicita a exportação XLSX ao backend com filtros e resposta de arquivo', async () => {
  const chamadas = [];
  const api = criarServicoFinanceiro(async (path, options) => { chamadas.push([path, options]); });
  await api.exportarXlsx({ ano: 2026, mes: 11, dataInicio: '2026-11-01', tipo: 'SAIDA', status: 'Pago', busca: 'água e luz' });
  assert.equal(chamadas[0][0], '/financeiro/dashboard/export.xlsx?ano=2026&mes=11&dataInicio=2026-11-01&tipo=SAIDA&status=Pago&busca=%C3%A1gua+e+luz');
  assert.equal(chamadas[0][1].download, true);
});
test('aceita centavos e família opcional', () => {
  assert.deepEqual(validarDespesa(despesa), {});
  assert.deepEqual(validarDespesa({ ...despesa, valor: '0,01', fkFamilia: '5' }), {});
});
test('solicitação de reembolso valida motivo e valor compatíveis com lancamento', () => {
  const valida = { reason: 'Compra de materiais', amount: '12,50' };
  assert.deepEqual(validarReembolso(valida), { erros: {}, valor: 12.5 });
  assert.ok(validarReembolso({ ...valida, amount: '0' }).erros.amount);
  assert.ok(validarReembolso({ ...valida, amount: 'invalido' }).erros.amount);
  assert.ok(validarReembolso({ ...valida, amount: '12.501' }).erros.amount);
  assert.ok(validarReembolso({ ...valida, reason: 'abc' }).erros.reason);
  assert.ok(validarReembolso({ ...valida, reason: 'x'.repeat(201) }).erros.reason);
});
test('solicitante cria e consulta reembolsos pela API, e Financeiro pode aprovar ou recusar', async () => {
  const chamadas = [];
  const api = criarServicoReembolsos(async (path, options = {}) => {
    chamadas.push([path, options]);
    return [];
  });
  const dados = { motivo: 'Compra de material', valor: 12.5 };
  await api.meus();
  await api.criar(dados);
  await api.listar();
  await api.aprovar(7);
  await api.recusar(8);
  assert.deepEqual(chamadas.map(([path, options]) => [path, options.method || 'GET']), [
    ['/reembolsos/meus', 'GET'],
    ['/reembolsos', 'POST'],
    ['/reembolsos', 'GET'],
    ['/reembolsos/7/aprovar', 'PATCH'],
    ['/reembolsos/8/recusar', 'PATCH'],
  ]);
  assert.equal(chamadas[1][1].body, dados);
  assert.equal(chamadas[4][1].method, 'PATCH');
  assert.equal(chamadas[4][1].body, undefined);
});
test('rejeita valores vazios, negativos, não finitos e casas extras', () => {
  for (const valor of ['', 'abc', 'NaN', 'Infinity', '-1', '0', '1.001', '1000000000000']) assert.ok(validarDespesa({ ...despesa, valor }).valor, valor);
});
test('rejeita datas impossíveis, descrição vazia, status e vínculo inválidos', () => {
  assert.ok(validarDespesa({ ...despesa, dtDepesa: '2026-02-30' }).dtDepesa);
  assert.ok(validarDespesa({ ...despesa, descricao: '   ' }).descricao);
  assert.ok(validarDespesa({ ...despesa, status: 'Qualquer' }).status);
  for (const fkFamilia of ['0', '-1', '1.5', '2147483648']) assert.ok(validarDespesa({ ...despesa, fkFamilia }).fkFamilia);
});
test('entrada aceita recebido ou pendente, valor positivo e família opcional', () => {
  assert.deepEqual(validarDespesa({ ...despesa, status: 'Recebido' }, true), {});
  assert.deepEqual(validarDespesa(despesa, true), {});
  assert.ok(validarDespesa({ ...despesa, status: 'Pago' }, true).status);
  assert.ok(validarDespesa({ ...despesa, valor: '-12' }, true).valor);
});
test('operações de entrada usam a rota própria sem alterar despesas', async () => {
  const chamadas = [];
  const api = criarServicoFinanceiro(async (path, options) => { chamadas.push([path, options]); });
  const dados = { data: '2026-11-04', valor: 10, status: 'Recebido', fkFamilia: null };
  await api.criarEntrada(dados);
  await api.editarEntrada(7, dados);
  await api.confirmarEntrada(7);
  await api.excluirEntrada(7);
  assert.deepEqual(chamadas.map(([path, options]) => [path, options.method]), [
    ['/financeiro/entradas', 'POST'], ['/financeiro/entradas/7', 'PUT'],
    ['/financeiro/entradas/7/confirmar', 'PATCH'], ['/financeiro/entradas/7', 'DELETE'],
  ]);
  assert.equal(chamadas[0][1].body, dados);
});
test('adapta valores, status confirmado e encaminha cancelamento', async () => {
  const controller = new AbortController();
  const api = criarServicoFinanceiro(async (path, options) => {
    assert.equal(path, '/financeiro/dashboard?ano=2026&mes=11');
    assert.equal(options.signal, controller.signal);
    return { resumo: { saldoMensal: 12.5 }, lancamentos: [{ id: 'PAG-1', data: '2026-11-03', descricao: 'Anuidade', categoria: 'Anuidades', valor: '12.50', tipo: 'ENTRADA', status: ' Confirmado ', bloqueado: true, reembolso: true }] };
  });
  const resultado = await api.dashboard(2026, 11, { signal: controller.signal });
  assert.equal(resultado.transactions[0].amount, 12.5);
  assert.equal(resultado.transactions[0].status, 'Pago');
  assert.equal(resultado.transactions[0].type, 'in');
  assert.equal(resultado.transactions[0].locked, true);
  assert.equal(resultado.transactions[0].reembolso, true);
});
