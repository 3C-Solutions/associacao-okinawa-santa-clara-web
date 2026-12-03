import { useMemo, useState } from "react";
import { usarAutenticacao } from "@/auth/AuthProvider.jsx";
import { Botao, Campo, CampoSelecao, Modal } from "@/components/ui";
import { RELACOES } from "@/lib/data.js";
import { criarServicoDependentes, validarCadastroDependente } from "@/services/dependentes.js";

const formularioInicial = { nome: "", email: "", telefone: "", dataNascimento: "", vinculo: "" };

export default function FormularioDependente({ onClose: aoFechar, onSave: aoSalvar }) {
  const { requisitar } = usarAutenticacao();
  const servico = useMemo(() => criarServicoDependentes(requisitar), [requisitar]);
  const [formulario, definirFormulario] = useState(formularioInicial);
  const [erros, definirErros] = useState({});
  const [erroApi, definirErroApi] = useState("");
  const [enviando, definirEnviando] = useState(false);

  const alterar = (campo) => (valor) => {
    definirFormulario((anterior) => ({ ...anterior, [campo]: valor }));
    definirErros((anterior) => ({ ...anterior, [campo]: undefined }));
    definirErroApi("");
  };

  const salvar = async () => {
    const errosFormulario = validarCadastroDependente(formulario);
    if (Object.keys(errosFormulario).length) {
      definirErros(errosFormulario);
      return;
    }
    if (enviando) return;
    definirEnviando(true);
    definirErroApi("");
    try {
      const dependente = await servico.criar(formulario);
      aoSalvar?.(dependente);
    } catch (erro) {
      definirErroApi(erro.message || "Não foi possível cadastrar o dependente. Tente novamente.");
    } finally {
      definirEnviando(false);
    }
  };

  return (
    <Modal
      title="Novo dependente"
      onClose={aoFechar}
      footer={<>
        <Botao variant="outline" onClick={aoFechar} disabled={enviando}>Cancelar</Botao>
        <Botao onClick={salvar} disabled={enviando}>{enviando ? "Cadastrando..." : "Cadastrar"}</Botao>
      </>}
    >
      <div className="space-y-5">
        <p className="text-sm text-muted">
          A senha provisória será gerada automaticamente e enviada por e-mail ao dependente.
          A família e o acesso são definidos pela sua conta.
        </p>
        {erroApi && <p role="alert" className="rounded-lg bg-danger-soft p-3 text-sm font-semibold text-danger">{erroApi}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo label="Nome completo" value={formulario.nome} onChange={alterar("nome")} error={erros.nome} required maxLength={255} className="sm:col-span-2" />
          <Campo label="E-mail" type="email" value={formulario.email} onChange={alterar("email")} error={erros.email} required maxLength={255} />
          <Campo label="Telefone" value={formulario.telefone} onChange={alterar("telefone")} error={erros.telefone} placeholder="(11) 99999-9999" maxLength={20} />
          <Campo label="Data de nascimento" type="date" value={formulario.dataNascimento} onChange={alterar("dataNascimento")} error={erros.dataNascimento} required />
          <CampoSelecao label="Vínculo familiar" value={formulario.vinculo} onChange={alterar("vinculo")} options={RELACOES} error={erros.vinculo} placeholder="Selecione" required />
        </div>
      </div>
    </Modal>
  );
}
