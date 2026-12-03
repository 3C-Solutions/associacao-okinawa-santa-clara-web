import { useCallback, useMemo } from "react";
import { usarAutenticacao } from "@/auth/AuthProvider.jsx";
import { Botao, Cartao, EstadoVazio, TituloSecao } from "@/components/ui";
import { usarRecursoApi } from "@/hooks/useApiResource.js";
import { formatarData, formatarMoeda } from "@/lib/data.js";
import { criarServicoAssociadoResponsavel } from "@/services/associadoResponsavel.js";
import { criarServicoNoticias } from "@/services/noticias.js";

const coresStatus = {
  Pago: "bg-success-soft text-success",
  Pendente: "bg-warning-soft text-warning",
  "Em aberto": "bg-canvas text-muted",
};

export default function InicioAssociadoResponsavel() {
  const { usuario, requisitar } = usarAutenticacao();
  const servicoFamilia = useMemo(() => criarServicoAssociadoResponsavel(requisitar), [requisitar]);
  const servicoNoticias = useMemo(() => criarServicoNoticias(requisitar), [requisitar]);
  const carregar = useCallback(async (signal) => {
    const [familia, noticias] = await Promise.all([
      servicoFamilia.consultar(signal),
      servicoNoticias.listar({ pagina: 0, tamanho: 4 }, signal),
    ]);
    return { ...familia, noticias: noticias.itens };
  }, [servicoFamilia, servicoNoticias]);
  const recurso = usarRecursoApi(carregar);
  const dados = recurso.dados;

  return (
    <div className="space-y-7" aria-busy={recurso.carregando}>
      <Cartao className="p-5 md:p-7">
        <TituloSecao eyebrow="Minha conta">Olá, {usuario.nome}</TituloSecao>
        <dl className="mt-5 grid gap-4 sm:grid-cols-2">
          <div><dt className="text-sm text-muted">E-mail</dt><dd className="mt-1 break-all font-semibold">{usuario.email}</dd></div>
          <div><dt className="text-sm text-muted">Família</dt><dd className="mt-1 font-semibold">
            {dados ? dados.familia?.surname || "Não vinculada" : recurso.carregando ? "Carregando..." : "Dados indisponíveis"}
          </dd></div>
        </dl>
        {dados?.familia && (
          <p className="mt-4 text-sm text-muted">
            {[dados.familia.address, dados.familia.number, dados.familia.complement,
              dados.familia.district, dados.familia.city, dados.familia.uf, dados.familia.cep]
              .filter(Boolean).join(", ")}
          </p>
        )}
      </Cartao>

      {recurso.carregando && <Cartao className="p-6"><p role="status" className="text-muted">Carregando os dados da sua família...</p></Cartao>}
      {recurso.erro && <Cartao className="space-y-4 p-6"><p role="alert" className="text-danger">{recurso.erro}</p><Botao variant="outline" onClick={recurso.recarregar}>Tentar novamente</Botao></Cartao>}

      {dados && (
        <>
          <section className="space-y-3">
            <TituloSecao eyebrow="Família">Pessoas vinculadas</TituloSecao>
            {!dados.familia ? <Cartao><EstadoVazio icon="groups" title="Sua conta não está vinculada a uma família" /></Cartao>
              : dados.membros.length === 0 ? <Cartao><EstadoVazio icon="groups" title="Nenhum membro ativo cadastrado" />
                </Cartao> : (
                  <ul className="grid gap-3 sm:grid-cols-2">
                    {dados.membros.map((membro) => (
                      <li key={membro.id}>
                        <Cartao className="p-4">
                          <p className="font-semibold">{membro.nome}{membro.id === usuario.id ? " (você)" : ""}</p>
                          <p className="mt-1 text-sm text-muted">
                            {membro.dataNascimento ? `Nascimento: ${membro.dataNascimento}` : "Data de nascimento não informada"}
                          </p>
                        </Cartao>
                      </li>
                    ))}
                  </ul>
                )}
          </section>

          <section className="space-y-3">
            <TituloSecao eyebrow="Financeiro">Anuidades</TituloSecao>
            {dados.anuidades.length === 0 ? <Cartao><EstadoVazio icon="wallet" title="Nenhuma anuidade cadastrada" /></Cartao>
              : <ul className="space-y-3">
                {dados.anuidades.map((anuidade) => (
                  <li key={anuidade.id}>
                    <Cartao className="flex flex-wrap items-center justify-between gap-3 p-4">
                      <div>
                        <p className="font-semibold">Anuidade {anuidade.ano}</p>
                        <p className="mt-1 text-sm text-muted">
                          {formatarMoeda(anuidade.valor)}{anuidade.dataVencimento ? ` · Vencimento ${formatarData(anuidade.dataVencimento)}` : ""}
                        </p>
                      </div>
                      <span className={`rounded-full px-3 py-1 text-sm font-semibold ${coresStatus[anuidade.status]}`}>
                        {anuidade.status}
                      </span>
                    </Cartao>
                  </li>
                ))}
              </ul>}
            <p className="text-sm text-muted">Os pagamentos mensais de departamentos ainda não são exibidos nesta visão.</p>
          </section>

          <section className="space-y-3">
            <TituloSecao eyebrow="Comunicados">Notícias para você</TituloSecao>
            {dados.noticias.length === 0 ? <Cartao><EstadoVazio icon="news" title="Nenhum comunicado disponível" /></Cartao>
              : <ul className="grid gap-3 sm:grid-cols-2">
                {dados.noticias.map((noticia) => (
                  <li key={noticia.id}><Cartao className="h-full p-4">
                    <p className="text-sm text-muted">{formatarData(noticia.dataCriacao)} · {noticia.classificacao}</p>
                    <h3 className="mt-2 font-semibold">{noticia.titulo}</h3>
                    <p className="mt-2 text-sm text-muted">{noticia.conteudo}</p>
                  </Cartao></li>
                ))}
              </ul>}
          </section>
        </>
      )}
    </div>
  );
}
