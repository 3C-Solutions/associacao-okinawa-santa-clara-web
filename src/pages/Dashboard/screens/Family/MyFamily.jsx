import { useCallback, useMemo, useState } from "react";
import { usarAutenticacao } from "@/auth/AuthProvider.jsx";
import { Botao, CabecalhoPagina, Cartao, EstadoVazio, Icone, Selo, TituloSecao } from "@/components/ui";
import { usarRecursoApi } from "@/hooks/useApiResource.js";
import { criarServicoAssociadoResponsavel } from "@/services/associadoResponsavel.js";
import FormularioDependente from "./DependenteForm.jsx";

export default function MinhaFamilia() {
  const { usuario, requisitar, podeAcessar } = usarAutenticacao();
  const servico = useMemo(() => criarServicoAssociadoResponsavel(requisitar), [requisitar]);
  const carregar = useCallback((signal) => servico.consultar(signal), [servico]);
  const recurso = usarRecursoApi(carregar);
  const [formularioAberto, definirFormularioAberto] = useState(false);
  const [aviso, definirAviso] = useState("");
  const podeCadastrar = podeAcessar("TELA_ASSOCIADO_RESPONSAVEL");
  const dados = recurso.dados;

  return (
    <div className="space-y-6" aria-busy={recurso.carregando}>
      <CabecalhoPagina left={<TituloSecao eyebrow="Minha conta">Minha família</TituloSecao>}>
        {podeCadastrar && <Botao onClick={() => { definirAviso(""); definirFormularioAberto(true); }}><Icone name="plus" size={18} /> Novo dependente</Botao>}
      </CabecalhoPagina>

      {aviso && <p role="status" className="rounded-lg bg-success-soft p-3 text-sm font-semibold text-success">{aviso}</p>}
      {recurso.carregando && <Cartao className="p-6"><p role="status" className="text-muted">Carregando os dados da sua família...</p></Cartao>}
      {recurso.erro && <Cartao className="space-y-4 p-6"><p role="alert" className="text-danger">{recurso.erro}</p><Botao variant="outline" onClick={recurso.recarregar}>Tentar novamente</Botao></Cartao>}

      {dados && (
        <>
          <Cartao className="p-5 md:p-6">
            <TituloSecao eyebrow="Família">{dados.familia?.surname || "Família não vinculada"}</TituloSecao>
            {dados.familia ? (
              <p className="mt-3 text-sm text-muted">
                {[dados.familia.address, dados.familia.number, dados.familia.complement,
                  dados.familia.district, dados.familia.city, dados.familia.uf, dados.familia.cep]
                  .filter(Boolean).join(", ") || "Endereço não informado"}
              </p>
            ) : <p className="mt-3 text-sm text-muted">Sua conta ainda não possui uma família vinculada.</p>}
          </Cartao>

          <section className="space-y-3">
            <TituloSecao eyebrow="Pessoas vinculadas">Membros da família</TituloSecao>
            {dados.membros.length === 0 ? <Cartao><EstadoVazio icon="groups" title="Nenhum membro ativo cadastrado" /></Cartao> : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {dados.membros.map((membro) => (
                  <li key={membro.id}>
                    <Cartao className="h-full p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <p className="font-semibold">{membro.nome}{membro.id === usuario.id ? " (você)" : ""}</p>
                        {membro.vinculo && <Selo tone="info">{membro.vinculo}</Selo>}
                      </div>
                      <p className="mt-2 text-sm text-muted">
                        {membro.dataNascimento ? `Nascimento: ${membro.dataNascimento}` : "Data de nascimento não informada"}
                      </p>
                    </Cartao>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {formularioAberto && (
        <FormularioDependente
          onClose={() => definirFormularioAberto(false)}
          onSave={() => {
            definirFormularioAberto(false);
            definirAviso("Dependente cadastrado. A senha provisória foi enviada por e-mail.");
            recurso.recarregar();
          }}
        />
      )}
    </div>
  );
}
