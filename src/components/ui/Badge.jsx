export function Selo({ children: filhos, tone: tom = "success" }) {
  const tons = { success: "bg-success-soft text-success", warning: "bg-warning-soft text-warning", danger: "bg-danger-soft text-danger", info: "bg-brand-soft text-brand", neutral: "bg-field text-muted" };
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ${tons[tom]}`}>
      <span className="size-1.5 rounded-full bg-current" />
      {filhos}
    </span>
  );
}

const TONS_STATUS = { Pago: "success", Publicado: "success", Aprovada: "success", APROVADA: "success", Aprovado: "success", Confirmado: "success", Ativo: "success", Pendente: "warning", PENDENTE: "warning", Rascunho: "warning", "Em verificação": "warning", "Em análise": "warning", "Lista de espera": "info", Recusada: "danger", RECUSADA: "danger", Recusado: "danger", Cancelada: "danger", CANCELADA: "danger", Inativo: "danger" };

export function SeloStatus({ status: situacao }) {
  return <Selo tone={TONS_STATUS[situacao] || "info"}>{situacao}</Selo>;
}
