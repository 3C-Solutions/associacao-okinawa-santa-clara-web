import axios from "axios";
import { XLSX_MIME_TYPE } from "./xlsx.js";

export class ErroApi extends Error {
  constructor(status, mensagem, codigo = null) {
    super(mensagem);
    this.name = "ErroApi";
    this.status = status;
    this.codigo = codigo;
  }
}

const mensagens = {
  400: "Confira os dados informados e tente novamente.",
  401: "E-mail ou senha inválidos ou conta sem acesso.",
  403: "Você não tem permissão para realizar esta ação.",
  404: "O registro solicitado não foi encontrado. Atualize os dados e tente novamente.",
  409: "Os dados entram em conflito com um cadastro existente. Confira as informações e tente novamente.",
  413: "A imagem deve ter até 1 MB.",
};

export function criarClienteApi({ baseUrl = import.meta.env?.VITE_API_URL || "/api", adapter, timeoutMs = 15000 } = {}) {
  const cliente = axios.create({
    baseURL: baseUrl.replace(/\/+$/, ""),
    timeout: timeoutMs,
    withCredentials: false,
    headers: { Accept: "application/json", "Cache-Control": "no-store" },
    // Mantém o status HTTP mesmo quando um proxy devolve HTML em vez de JSON.
    responseType: "text",
    transformResponse: [(dados) => dados],
    validateStatus: () => true,
    ...(adapter ? { adapter } : {}),
  });

  return async function requisitar(caminho, { token, body, signal, headers, statusEsperado, download = false, respostaBlob = false, ...opcoes } = {}) {
    if (!caminho.startsWith("/") || caminho.startsWith("//")) throw new Error("Caminho de API inválido");
    try {
      const cabecalhos = new axios.AxiosHeaders(headers);
      if (token) cabecalhos.set("Authorization", `Bearer ${token}`);
      if (body instanceof FormData) {
        // O navegador define o Content-Type multipart com o boundary correto.
        cabecalhos.delete("Content-Type");
      } else if (body !== undefined) {
        cabecalhos.set("Content-Type", "application/json");
      }
      if (download) cabecalhos.set("Accept", XLSX_MIME_TYPE);
      const resposta = await cliente.request({
        ...opcoes, url: caminho, headers: cabecalhos, signal, responseType: download || respostaBlob ? "blob" : "text",
        ...(body !== undefined ? { data: body } : {}),
      });
      if (resposta.status < 200 || resposta.status >= 300) {
        let codigo = null;
        let mensagem = mensagens[resposta.status] || "O serviço está indisponível. Tente novamente em instantes.";
        try {
          const textoErro = resposta.data instanceof Blob ? await resposta.data.text() : resposta.data;
          const dadosErro = JSON.parse(textoErro);
          if (typeof dadosErro?.codigo === "string") codigo = dadosErro.codigo;
          const aceitaMensagemApi = caminho.startsWith("/eventos") || [400, 409, 413].includes(resposta.status);
          if (aceitaMensagemApi && typeof dadosErro?.mensagem === "string") {
            mensagem = dadosErro.mensagem.trim() || mensagem;
          }
        } catch { /* Proxies podem devolver um corpo sem JSON. */ }
        throw new ErroApi(resposta.status, mensagem, codigo);
      }
      if (statusEsperado !== undefined && resposta.status !== statusEsperado) {
        throw new ErroApi(502, "O serviço retornou uma resposta inesperada. Tente novamente.");
      }
      if (download) {
        return {
          data: resposta.data,
          contentDisposition: resposta.headers?.["content-disposition"] || "",
        };
      }
      if (respostaBlob) return resposta.data;
      const texto = resposta.data;
      if (!texto) return null;
      try { return JSON.parse(texto); }
      catch { throw new ErroApi(502, "Não foi possível carregar os dados. Tente novamente."); }
    } catch (erro) {
      if (signal?.aborted || axios.isCancel(erro)) throw new DOMException("Requisição cancelada", "AbortError");
      if (erro instanceof ErroApi) throw erro;
      throw new ErroApi(0, ["ECONNABORTED", "ETIMEDOUT"].includes(erro.code)
        ? "O servidor demorou para responder. Tente novamente."
        : "Não foi possível conectar ao serviço. Confira sua conexão e tente novamente.");
    }
  };
}

