import { expect, test } from "@playwright/test";

const contextoAdmin = {
  usuario: {
    id: 9100,
    nome: "Operador Smoke",
    email: "operador.smoke@example.test",
    funcaoSistema: { id: 9100, nome: "Operador de testes" },
  },
  permissoes: [
    "TELA_FINANCEIRO",
    "TELA_AGENDA",
    "TELA_USUARIOS",
    "TELA_FAMILIAS",
    "TELA_DEPARTAMENTOS",
    "TELA_FUNCOES_SISTEMA",
  ],
  primeiroAcesso: false,
};

async function prepararApi(page) {
  await page.addInitScript(() => {
    window.sessionStorage.clear();
    window.localStorage.clear();
  });

  // Resposta padrão explícita para requisições não cobertas: a tela deve
  // apresentar seu estado de erro sem derrubar a navegação do painel.
  await page.route("**/api/**", (route) => route.fulfill({
    status: 404,
    contentType: "application/json",
    body: JSON.stringify({ mensagem: "Recurso de teste não encontrado." }),
  }));
  await page.route("**/api/publico/departamentos", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/auth/login", (route) => route.fulfill({
    json: { accesToken: "token-smoke-ficticio", tokenType: "Bearer", expiresIn: 900 },
  }));
  await page.route("**/api/auth/me", (route) => route.fulfill({ json: contextoAdmin }));
  await page.route("**/api/financeiro/dashboard?*", (route) => route.fulfill({
    json: {
      resumo: { saldoMensal: 0, saldoAnual: 0, entradasAnuais: 0, saidasAnuais: 0, variacaoMensal: null },
      lancamentos: [],
    },
  }));
  await page.route("**/api/usuarios", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/familias", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/departamentos", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/funcoes-sistema", (route) => route.fulfill({ json: [] }));
}

async function autenticar(page) {
  await page.goto("/");
  const cookies = page.getByRole("button", { name: "Entendi" });
  if (await cookies.isVisible()) await cookies.click();
  const abrirMenu = page.getByRole("button", { name: "Abrir menu" });
  if (await abrirMenu.isVisible()) await abrirMenu.click();
  await page.getByRole("button", { name: "Login" }).click();
  await page.getByLabel("E-mail").fill("OPERADOR.SMOKE@EXAMPLE.TEST");
  await page.locator('input[autocomplete="current-password"]').fill("senha-ficticia");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: "Bem-vindo, Operador" })).toBeVisible();
}

test.describe("indicadores da Diretoria", () => {
  const contextoDiretoria = {
    ...contextoAdmin,
    usuario: { ...contextoAdmin.usuario, funcaoSistema: { id: 9100, nome: "Diretoria" } },
  };
  const rotaDashboard = "**/api/financeiro/dashboard?*";
  const rotaFamilias = "**/api/familias";
  const rotaDepartamentos = "**/api/departamentos";
  const rotaSolicitacoes = "**/api/eventos/solicitacoes";
  const rotaEventos = (url) => url.pathname === "/api/eventos";

  test.beforeEach(async ({ page }) => {
    await prepararApi(page);
    await page.route("**/api/noticias?*", (route) => route.fulfill({ json: { itens: [], pagina: 0, totalPaginas: 0 } }));
    await page.route(rotaSolicitacoes, (route) => route.fulfill({ json: [] }));
    await page.route(rotaEventos, (route) => route.fulfill({ json: [] }));
  });

  test("repete as marcações da Agenda na troca de mês e abre a data escolhida", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-08T12:00:00Z"));
    await page.route("**/api/auth/me", (route) => route.fulfill({ json: contextoDiretoria }));
    const festival = {
      id: 40, titulo: "Festival da associação", reservadoPara: "Diretoria", status: "APROVADO",
      dtInicio: "2026-12-30", dtFim: "2027-01-02", diaInteiro: true, codigoEspaco: "SALAO",
    };
    const cancelado = { ...festival, id: 41, titulo: "Evento cancelado", status: "CANCELADO", dtInicio: "2027-01-04", dtFim: "2027-01-04" };
    const pendente = { ...festival, id: 42, titulo: "Ensaio pendente", status: "PENDENTE", dtInicio: "2027-01-01", dtFim: "2027-01-03" };
    await page.route(rotaSolicitacoes, (route) => route.fulfill({ json: [pendente] }));
    const consultas = [];
    await page.route(rotaEventos, (route) => {
      const { searchParams } = new URL(route.request().url());
      const inicio = searchParams.get("inicio");
      const fim = searchParams.get("fim");
      consultas.push([inicio, fim]);
      return route.fulfill({ json: [festival, cancelado].filter((evento) => evento.dtInicio <= fim && evento.dtFim >= inicio) });
    });

    await autenticar(page);
    const calendario = page.getByRole("region", { name: "Calendário" });
    await expect(calendario.getByRole("button", { name: "30 de Dezembro, com evento", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /Festival da associação/ })).toBeVisible();
    expect(consultas).toContainEqual(["2026-12-01", "2026-12-31"]);
    expect(consultas).toContainEqual(["2026-12-08", "2027-01-06"]);

    await calendario.getByRole("button", { name: "Próximo mês" }).click();
    const diaPendente = calendario.getByRole("button", { name: "3 de Janeiro, reserva pendente", exact: true });
    await expect(calendario.getByRole("button", { name: "1 de Janeiro, com evento", exact: true })).toBeVisible();
    await expect(calendario.getByRole("button", { name: "2 de Janeiro, com evento", exact: true })).toBeVisible();
    await expect(calendario.getByRole("button", { name: "4 de Janeiro", exact: true })).toBeVisible();
    await expect(diaPendente).toBeVisible();
    expect(consultas).toContainEqual(["2027-01-01", "2027-01-31"]);

    await diaPendente.click();
    await expect(page.getByRole("heading", { name: "Agenda", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Janeiro 2027", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "03/01/2027", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "3 de Janeiro, reserva pendente", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("button", { name: "1 de Janeiro, com evento", exact: true })).toBeVisible();
  });

  test("compartilha as reservas entre o cartão e as notificações e atualiza ao voltar da Agenda", async ({ page }) => {
    await page.route("**/api/auth/me", (route) => route.fulfill({ json: contextoDiretoria }));
    const reservas = Array.from({ length: 6 }, (_, indice) => ({
      id: indice + 1, titulo: `Ensaio ${indice + 1}`, reservadoPara: "Departamento Taiko",
      dtInicio: "2026-12-20", dtFim: "2026-12-20", diaInteiro: true, codigoEspaco: "SALAO",
      origemCadastro: "SOLICITACAO", status: "PENDENTE",
    }));
    const [reserva] = reservas;
    const encerradas = ["APROVADO", "RECUSADO", "CANCELADO"].map((status, indice) => ({
      ...reserva, id: 20 + indice, titulo: `Reserva ${status}`, status,
    }));
    let consultas = 0;
    await page.route(rotaSolicitacoes, (route) => {
      consultas += 1;
      return route.fulfill({ json: [...reservas, ...encerradas] });
    });
    await page.route("**/api/eventos/1/aprovar", (route) => {
      expect(route.request().method()).toBe("PATCH");
      reserva.status = "APROVADO";
      return route.fulfill({ json: reserva });
    });

    await autenticar(page);
    const cartao = page.getByRole("button", { name: /Reservas pendentes/ });
    const notificacoes = page.getByRole("button", { name: /Aprovar reserva:/ });
    const primeiroEnsaio = page.getByRole("button", { name: /Aprovar reserva: Ensaio 1/ });
    const fila = page.getByRole("region", { name: "Solicitações de reserva" });
    const inicio = page.getByRole("navigation", { name: "Área logada" }).getByRole("button", { name: "Início", exact: true });
    await expect(cartao).toHaveAccessibleName("Reservas pendentes 6 Aguardando autorização Abrir solicitações");
    await expect(notificacoes).toHaveCount(5);
    await expect(primeiroEnsaio).toHaveAccessibleName(/Departamento Taiko · 20\/12\/2026 Pendente/);
    await expect(page.getByRole("button", { name: /Aprovar reserva: (Ensaio 6|Reserva)/ })).toHaveCount(0);
    expect(consultas).toBe(1);

    await cartao.click();
    await expect(fila).toBeFocused();
    reservas.push({ ...reserva, id: 7, titulo: "Novo ensaio" });
    await inicio.click();
    await expect(cartao).toHaveAccessibleName("Reservas pendentes 7 Aguardando autorização Abrir solicitações");

    await primeiroEnsaio.click();
    await expect(fila).toBeFocused();
    await fila.getByRole("row", { name: /Ensaio 1/ }).getByRole("button", { name: "Aprovar" }).click();
    await expect(page.getByText("Solicitação aprovada", { exact: true })).toBeVisible();
    await inicio.click();
    await expect(cartao).toHaveAccessibleName("Reservas pendentes 6 Aguardando autorização Abrir solicitações");
    await expect(primeiroEnsaio).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Aprovar reserva: Ensaio 6/ })).toBeVisible();
  });

  test("mantém reembolsos durante falha de reservas e mostra zero após nova consulta", async ({ page }) => {
    await page.route("**/api/auth/me", (route) => route.fulfill({ json: contextoDiretoria }));
    await page.route("**/api/financeiro/pagamentos", (route) => route.fulfill({ json: [] }));
    await page.route("**/api/financeiro/pagamentos-departamento", (route) => route.fulfill({ json: [] }));
    await page.route("**/api/reembolsos", (route) => route.fulfill({ json: [{
      id: 5, solicitante: "Marina", motivo: "Compra de materiais", valor: 10, dataSolicitacao: "2021-01-01", status: "Pendente",
    }] }));
    let indisponivel = true;
    await page.route(rotaSolicitacoes, (route) => indisponivel
      ? route.fulfill({ status: 503, json: { mensagem: "Indisponível" } })
      : route.fulfill({ json: [] }));

    await autenticar(page);
    const erroCartao = page.getByRole("alert").filter({ hasText: "Reservas indisponíveis" });
    const erroQuadro = page.getByRole("alert").filter({ hasText: "Falha ao consultar reservas." });
    const cartao = page.getByRole("button", { name: /Reservas pendentes/ });
    const reembolso = page.getByRole("button", { name: /Analisar reembolso: Marina/ });
    await expect(erroCartao).toBeVisible();
    await expect(erroQuadro).toBeVisible();
    await expect(reembolso).toBeVisible();
    await expect(cartao).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Aprovar reserva:/ })).toHaveCount(0);

    indisponivel = false;
    await erroCartao.locator("..").getByRole("button", { name: "Tentar novamente" }).click();
    await expect(cartao).toHaveAccessibleName("Reservas pendentes 0 Nenhuma pendência Abrir solicitações");
    await expect(erroQuadro).toHaveCount(0);
    await expect(reembolso).toBeVisible();
  });

  for (const [nome, contexto] of [
    ["Diretoria sem permissão de Agenda", {
      ...contextoDiretoria,
      permissoes: contextoDiretoria.permissoes.filter((permissao) => permissao !== "TELA_AGENDA"),
    }],
    ["Teste local Swagger com permissão de Agenda", {
      ...contextoDiretoria,
      usuario: { ...contextoDiretoria.usuario, funcaoSistema: { id: 9100, nome: "Teste local Swagger" } },
    }],
  ]) {
    test(`oculta o cartão e dispensa a consulta de reservas para ${nome}`, async ({ page }) => {
      await page.route("**/api/auth/me", (route) => route.fulfill({ json: contexto }));
      let consultas = 0;
      await page.route(rotaSolicitacoes, (route) => {
        consultas += 1;
        return route.fulfill({ status: 403 });
      });
      await page.route(rotaEventos, (route) => {
        consultas += 1;
        return route.fulfill({ status: 403 });
      });

      await autenticar(page);
      await expect(page.getByRole("heading", { name: "Notificações" })).toBeVisible();
      await expect(page.getByText("Reservas pendentes", { exact: true })).toHaveCount(0);
      await expect(page.getByRole("button", { name: /Aprovar reserva:/ })).toHaveCount(0);
      await expect(page.getByRole("region", { name: "Calendário" })).toHaveCount(0);
      expect(consultas).toBe(0);
    });
  }

  test("repete a consulta após erro e atualiza o saldo ao voltar ao Início", async ({ page }) => {
    await page.route("**/api/auth/me", (route) => route.fulfill({ json: contextoDiretoria }));
    let indisponivel = true;
    let saldoMensal = 0;
    await page.route(rotaDashboard, (route) => indisponivel
      ? route.fulfill({ status: 503, json: { mensagem: "Indisponível" } })
      : route.fulfill({ json: { resumo: {
        saldoMensal, saldoAnual: 0, entradasAnuais: 0, saidasAnuais: 0, variacaoMensal: null,
      }, lancamentos: [] } }));

    await autenticar(page);
    const saldo = page.getByRole("button", { name: /Saldo do mês/ });
    const erroSaldo = page.getByRole("alert").filter({ hasText: "Saldo indisponível" });
    await expect(erroSaldo).toBeVisible();
    indisponivel = false;
    await erroSaldo.locator("..").getByRole("button", { name: "Tentar novamente" }).click();
    await expect(saldo).toContainText("R$ 0,00");
    await expect(saldo).toContainText("Entradas e saídas equilibradas");

    saldoMensal = -125.5;
    await saldo.click();
    await expect(page.getByRole("heading", { name: "Financeiro", exact: true })).toBeVisible();
    await expect(page.getByText("-R$ 125,50", { exact: true })).toBeVisible();
    await page.getByRole("navigation", { name: "Área logada" }).getByRole("button", { name: "Início", exact: true }).click();
    await expect(saldo).toContainText("-R$ 125,50");
    await expect(saldo).toContainText("Saídas acima das entradas");
  });

  test("oculta o cartão e dispensa a consulta sem permissão financeira", async ({ page }) => {
    await page.route("**/api/auth/me", (route) => route.fulfill({ json: {
      ...contextoDiretoria,
      permissoes: contextoDiretoria.permissoes.filter((permissao) => permissao !== "TELA_FINANCEIRO"),
    } }));
    const consultas = [];
    for (const caminho of [rotaDashboard, "**/api/financeiro/pagamentos", "**/api/financeiro/pagamentos-departamento", "**/api/reembolsos"]) {
      await page.route(caminho, (route) => {
        consultas.push(route.request().url());
        return route.fulfill({ status: 403 });
      });
    }

    await autenticar(page);
    await expect(page.getByText("Reservas pendentes", { exact: true })).toBeVisible();
    await expect(page.getByRole("region", { name: "Notícias" }).getByText("Nenhuma notícia publicada.")).toBeVisible();
    await expect(page.getByText("Saldo do mês", { exact: true })).toHaveCount(0);
    expect(consultas).toEqual([]);
  });

  test("abre pendências na aba certa e apresenta falhas de consulta por fonte", async ({ page }) => {
    await page.route("**/api/auth/me", (route) => route.fulfill({ json: contextoDiretoria }));
    let statusLancamento = "Pendente";
    let falhaAnuidades = true;
    await page.route(rotaDashboard, (route) => route.fulfill({ json: {
      resumo: { saldoMensal: 0, saldoAnual: 0, entradasAnuais: 0, saidasAnuais: 0, variacaoMensal: null },
      lancamentos: [{ id: "ENT-7", data: "2020-01-01", descricao: "Doação antiga", categoria: "Doações", tipo: "ENTRADA", valor: 20, status: statusLancamento }],
    } }));
    await page.route("**/api/financeiro/entradas/7/confirmar", (route) => {
      expect(route.request().method()).toBe("PATCH");
      statusLancamento = "Confirmado";
      return route.fulfill({ status: 204 });
    });
    await page.route("**/api/financeiro/pagamentos", (route) => falhaAnuidades
      ? route.fulfill({ status: 503 })
      : route.fulfill({ json: [{ idPagamento: 13, fkFamilia: 2, fkAnuidade: 4, status: "Pendente", dtPagamento: null }] }));
    await page.route("**/api/financeiro/pagamentos-departamento", (route) => route.fulfill({ json: [] }));
    await page.route("**/api/reembolsos", (route) => route.fulfill({ json: [{
      id: 5, solicitante: "Marina", motivo: "Compra de materiais", valor: 10, dataSolicitacao: "2021-01-01", status: "Pendente",
    }] }));

    await autenticar(page);
    const voltar = page.getByRole("navigation", { name: "Área logada" }).getByRole("button", { name: "Início", exact: true });
    const lancamento = page.getByRole("button", { name: /Lançamento pendente: Doação antiga/ });
    const reembolso = page.getByRole("button", { name: /Analisar reembolso: Marina/ });
    const pagamento = page.getByRole("button", { name: /Verificar anuidade: Família 2/ });
    const falha = page.getByRole("alert").filter({ hasText: "Falha ao consultar anuidades." });
    await expect(falha).toBeVisible();
    await expect(lancamento).toBeVisible();
    await expect(reembolso).toBeVisible();
    falhaAnuidades = false;
    await falha.locator("..").getByRole("button", { name: "Tentar novamente" }).click();
    await expect(pagamento).toBeVisible();

    await lancamento.click();
    const confirmarEntrada = page.getByRole("button", { name: "Confirmar entrada", exact: true });
    await expect(confirmarEntrada).toBeVisible();
    await confirmarEntrada.click();
    await expect(page.getByText("Lançamento confirmado", { exact: true })).toBeVisible();
    await voltar.click();
    await expect(reembolso).toBeVisible();
    await expect(lancamento).toHaveCount(0);

    await reembolso.click();
    await expect(page.getByRole("button", { name: "Pendentes", exact: true })).toHaveAttribute("aria-pressed", "true");
    await voltar.click();
    await pagamento.click();
    await expect(page.getByText(/Registro #13/)).toBeVisible();
  });

  test("conta famílias a partir da API após falha e após um cadastro", async ({ page }) => {
    await page.route("**/api/auth/me", (route) => route.fulfill({ json: contextoDiretoria }));
    const familias = [];
    let indisponivel = true;
    await page.route(rotaFamilias, (route) => indisponivel
      ? route.fulfill({ status: 503, json: { mensagem: "Indisponível" } })
      : route.fulfill({ json: familias }));
    await page.route("https://viacep.com.br/ws/01001000/json/", (route) => route.fulfill({
      headers: { "access-control-allow-origin": "*" },
      json: { logradouro: "Praça da Sé", bairro: "Sé", localidade: "São Paulo", uf: "SP" },
    }));
    await page.route("**/api/familias/com-endereco", (route) => {
      const { nome, endereco } = route.request().postDataJSON();
      const familia = { id: 1, nome, endereco: { id: 1, ...endereco } };
      familias.push(familia);
      return route.fulfill({ status: 201, json: familia });
    });

    await autenticar(page);
    const erro = page.getByRole("alert").filter({ hasText: "Total indisponível" });
    await expect(erro).toBeVisible();
    indisponivel = false;
    await erro.locator("..").getByRole("button", { name: "Tentar novamente" }).click();
    const cartao = page.getByRole("button", { name: /Famílias associadas/ });
    await expect(cartao).toHaveAccessibleName("Famílias associadas 0 Abrir Famílias");
    await cartao.click();
    await expect(page.getByText("0 famílias encontradas.")).toBeVisible();
    await page.getByRole("button", { name: "Nova família" }).click();
    const formulario = page.getByRole("dialog", { name: "Nova família" });
    await formulario.getByLabel("Sobrenome da família").fill("Takara");
    await formulario.getByPlaceholder("00000-000").fill("01001000");
    await expect(formulario.getByPlaceholder("Rua, avenida…")).toHaveValue("Praça da Sé");
    await formulario.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(page.getByText("1 família encontrada.")).toBeVisible();
    await page.getByRole("navigation", { name: "Área logada" }).getByRole("button", { name: "Início", exact: true }).click();
    await expect(cartao).toHaveAccessibleName("Famílias associadas 1 Abrir Famílias");
  });

  test("oculta o cartão e dispensa a consulta sem a permissão de famílias", async ({ page }) => {
    await page.route("**/api/auth/me", (route) => route.fulfill({ json: {
      ...contextoDiretoria,
      permissoes: contextoDiretoria.permissoes.filter((permissao) => permissao !== "TELA_FAMILIAS"),
    } }));
    const consultas = [];
    await page.route(rotaFamilias, (route) => {
      consultas.push(route.request().url());
      return route.fulfill({ status: 403 });
    });

    await autenticar(page);
    await expect(page.getByText("Reservas pendentes", { exact: true })).toBeVisible();
    await expect(page.getByText("Famílias associadas", { exact: true })).toHaveCount(0);
    expect(consultas).toEqual([]);
  });

  test("distingue ativos de cadastrados e atualiza o cartão após desativar um departamento", async ({ page }) => {
    await page.route("**/api/auth/me", (route) => route.fulfill({ json: contextoDiretoria }));
    const eisa = { id: 1, nome: "Eisa", ativo: true };
    const departamentos = [eisa, { id: 2, nome: "Odori", ativo: true }, { id: 3, nome: "Sanshin", ativo: false }];
    let indisponivel = true;
    await page.route(rotaDepartamentos, (route) => indisponivel
      ? route.fulfill({ status: 503, json: { mensagem: "Indisponível" } })
      : route.fulfill({ json: departamentos }));
    await page.route("**/api/departamentos/1", (route) => {
      expect(route.request().method()).toBe("PUT");
      eisa.ativo = false;
      return route.fulfill({ json: eisa });
    });

    await autenticar(page);
    const erro = page.getByRole("alert").filter({ hasText: "Total indisponível" });
    await expect(erro).toBeVisible();
    indisponivel = false;
    await erro.locator("..").getByRole("button", { name: "Tentar novamente" }).click();
    const cartao = page.getByRole("button", { name: /Departamentos ativos/ });
    await expect(cartao).toHaveAccessibleName("Departamentos ativos 2 3 cadastrados Abrir Departamentos");
    await cartao.click();
    const eisaNaLista = page.getByRole("heading", { name: "Eisa", exact: true }).locator("../../..");
    await eisaNaLista.getByRole("switch", { name: "Desativar" }).click();
    await expect(eisaNaLista.getByRole("switch", { name: "Ativar", exact: true })).toBeVisible();
    await page.getByRole("navigation", { name: "Área logada" }).getByRole("button", { name: "Início", exact: true }).click();
    await expect(cartao).toHaveAccessibleName("Departamentos ativos 1 3 cadastrados Abrir Departamentos");
  });

  test("oculta o cartão e dispensa a consulta sem a permissão de departamentos", async ({ page }) => {
    await page.route("**/api/auth/me", (route) => route.fulfill({ json: {
      ...contextoDiretoria,
      permissoes: contextoDiretoria.permissoes.filter((permissao) => permissao !== "TELA_DEPARTAMENTOS"),
    } }));
    const consultas = [];
    await page.route(rotaDepartamentos, (route) => {
      consultas.push(route.request().url());
      return route.fulfill({ status: 403 });
    });

    await autenticar(page);
    await expect(page.getByText("Reservas pendentes", { exact: true })).toBeVisible();
    await expect(page.getByText("Departamentos ativos", { exact: true })).toHaveCount(0);
    expect(consultas).toEqual([]);
  });
});

test("percorre as áreas principais do painel sem ações destrutivas", async ({ page }) => {
  await prepararApi(page);
  await autenticar(page);

  await expect(page.getByText("Seu acesso à plataforma está confirmado.")).toBeVisible();
  const navegacao = page.getByRole("navigation", { name: "Área logada" });

  await navegacao.getByRole("button", { name: "Financeiro", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Financeiro" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Lançamentos financeiros" })).toBeVisible();

  await navegacao.getByRole("button", { name: "Agenda", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Agenda", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ações da agenda" })).toBeVisible();

  await navegacao.getByRole("button", { name: "Notícias", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Notícias" })).toBeVisible();

  await navegacao.getByRole("button", { name: "Funções do sistema", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Funções do sistema" })).toBeVisible();

  await navegacao.getByRole("button", { name: "Configurações", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Configurações" })).toBeVisible();

  await navegacao.getByRole("button", { name: "Cadastros", exact: true }).click();
  await page.getByRole("dialog", { name: "Cadastros" }).getByRole("button", { name: "Usuários" }).click();
  await expect(page.getByRole("heading", { name: "Usuários" })).toBeVisible();

  await navegacao.getByRole("button", { name: "Cadastros", exact: true }).click();
  await page.getByRole("dialog", { name: "Cadastros" }).getByRole("button", { name: "Famílias" }).click();
  await expect(page.getByRole("heading", { name: "Famílias" })).toBeVisible();

  await navegacao.getByRole("button", { name: "Cadastros", exact: true }).click();
  await page.getByRole("dialog", { name: "Cadastros" }).getByRole("button", { name: "Departamentos" }).click();
  await expect(page.getByRole("heading", { name: "Departamentos" })).toBeVisible();
});

test("mantém navegação pública e painel acessíveis em celular", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await prepararApi(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Abrir menu" }).click();
  await expect(page.getByRole("navigation", { name: "Menu móvel" })).toBeVisible();
  await page.getByRole("button", { name: "Login" }).click();

  await page.getByLabel("E-mail").fill("operador.smoke@example.test");
  await page.locator('input[autocomplete="current-password"]').fill("senha-ficticia");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: "Bem-vindo, Operador" })).toBeVisible();

  await page.getByRole("button", { name: "Abrir menu" }).click();
  const navegacao = page.getByRole("navigation", { name: "Área logada" });
  await expect(navegacao).toBeVisible();
  await navegacao.getByRole("button", { name: "Financeiro", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Financeiro" })).toBeVisible();
});
