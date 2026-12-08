import { textoEmIndonesio } from "@/tests/helpers/nome-em-indonesio";
import { nomeEmIndonesio } from "@/tests/helpers/nome-em-indonesio";
/**
 * /admin/cobranca da PR 3a (spec da cobrança §7a, §9): a Visão geral ensina o
 * próximo passo, a Conexão testa a chave e pede confirmação para publicar, e a
 * Régua mostra a linha do tempo que a empresa vai viver.
 */
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ post: vi.fn(), patch: vi.fn(), refresh: vi.fn(), showApiError: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: h.refresh }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock("@/lib/api/client", () => ({ apiClient: { post: h.post, patch: h.patch } }));
vi.mock("@/components/feedback/ApiErrorToast", () => ({ showApiError: h.showApiError }));

import { ConexaoDaCobranca } from "@/app/admin/(protected)/cobranca/_conexao";
import { ReguaDaCobranca } from "@/app/admin/(protected)/cobranca/_regua";
import { FaixaDoModoDeTeste, VisaoGeral } from "@/app/admin/(protected)/cobranca/_visao-geral";
import { CopiarLinkDePagamento } from "@/components/admin/cobranca/CopiarLinkDePagamento";
import { ApiError } from "@/lib/api/types";
import { montarChecklist, type DadosDaVisaoGeral } from "@/lib/cobranca/visao-geral";

const CHAVE = ["sk", "test", "51HtelaDeConexao0042"].join("_");
const CHAVE_ASAAS = "$" + ["aact", "hmlg", "000MzkwODA2MWY2OGM3MWRlMDU2NWM3MzJlNzZmNGZhZGY6Oj0042"].join("_");
const VAZIA: DadosDaVisaoGeral = {
  provedor: null, modo: null, chaveLast4: null, urlDoWebhook: "https://crm.exemplo.com/api/v1/webhooks/cobranca/stripe",
  ultimoAvisoEm: null, ultimaLeituraEm: null, compraConcluida: false, emailPronto: false, planoDoCadastro: false,
  problemas: { credencialInvalida: 0, cobrancaDupla: 0, pagouCancelada: 0, avisosComErro: 0, avisosRecusados: 0 },
};

beforeEach(() => {
  vi.clearAllMocks();
  h.post.mockResolvedValue({ data: { modo: "teste", webhook: "automatico", publicadas: 0 } });
  h.patch.mockResolvedValue({ data: { tolerancia_dias: 10 } });
});
afterEach(cleanup);

describe("Conexão", () => {
  it("⭐ envia o provedor e a chave digitada, e limpa o campo depois", async () => {
    const u = userEvent.setup();
    render(<ConexaoDaCobranca provedor={null} modo={null} last4={null} urlDoWebhook={VAZIA.urlDoWebhook} />);
    await u.type(screen.getByLabelText(textoEmIndonesio("Secret key")), CHAVE);
    await u.click(screen.getByRole("button", { name: textoEmIndonesio("Uji dan sambungkan") }));
    await waitFor(() => expect(h.post).toHaveBeenCalledWith("/api/v1/admin/cobranca/conexao", { provedor: "stripe", chave: CHAVE }));
    expect((screen.getByLabelText(textoEmIndonesio("Secret key")) as HTMLInputElement).value).toBe("");
    expect(h.refresh).toHaveBeenCalled();
  });

  it("⭐ publicar pede confirmação dizendo quantas empresas voltam ao teste grátis, e reenvia confirmado", async () => {
    const u = userEvent.setup();
    h.post.mockRejectedValueOnce(new ApiError(409, "publicacao_requer_confirmacao", { assinaturas_de_teste: 2 }, "r", "x"));
    render(<ConexaoDaCobranca provedor="stripe" modo="teste" last4="0042" urlDoWebhook={VAZIA.urlDoWebhook} />);
    await u.type(screen.getByLabelText(textoEmIndonesio("Secret key")), CHAVE.replace("test", "live"));
    await u.click(screen.getByRole("button", { name: textoEmIndonesio("Uji dan sambungkan") }));
    expect((await screen.findByRole("alert")).textContent).toContain(textoEmIndonesio("2 empresas assinaram"));
    await u.click(screen.getByRole("button", { name: textoEmIndonesio("Tetap publikasikan") }));
    await waitFor(() => expect(h.post).toHaveBeenLastCalledWith("/api/v1/admin/cobranca/conexao", expect.objectContaining({ confirmar_publicacao: true })));
  });

  it("mostra o selo do modo e só os 4 últimos da chave", () => {
    render(<ConexaoDaCobranca provedor="stripe" modo="teste" last4="0042" urlDoWebhook={VAZIA.urlDoWebhook} />);
    expect(screen.getByText(textoEmIndonesio("MODE UJI COBA"))).toBeTruthy();
    expect(screen.getByText(/…0042/)).toBeTruthy();
  });

  it("⭐ sem endereço https público: avisa ANTES do clique o que fazer, e o botão fica desligado", async () => {
    const u = userEvent.setup();
    render(<ConexaoDaCobranca provedor={null} modo={null} last4={null} urlDoWebhook={null} />);
    expect(screen.getByRole("alert").textContent).toContain("https publik");
    await u.type(screen.getByLabelText(textoEmIndonesio("Secret key")), CHAVE);
    expect((screen.getByRole("button", { name: textoEmIndonesio("Uji dan sambungkan") }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("Régua", () => {
  it("salva a tolerância e mostra a linha do tempo com os dias", async () => {
    const u = userEvent.setup();
    render(<ReguaDaCobranca tolerancia={7} />);
    expect(screen.getByText(/Hari 5:/)).toBeTruthy();
    // #2753: a tolerância é de pagamento atrasado; o trial não a espera.
    expect(screen.getByText(nomeEmIndonesio(/O teste grátis que acaba sem pagamento não espera por ela/))).toBeTruthy();
    const campo = screen.getByLabelText(textoEmIndonesio("Hari tenggang"));
    await u.clear(campo);
    await u.type(campo, "10");
    expect(screen.getByText(/Hari 8:/)).toBeTruthy();
    await u.click(screen.getByRole("button", { name: textoEmIndonesio("Simpan saja") }));
    await waitFor(() => expect(h.patch).toHaveBeenCalledWith("/api/v1/admin/cobranca/regua", { tolerancia_dias: 10 }));
  });
});

describe("Visão geral", () => {
  it("⭐ cada passo do checklist diz se está feito, e o próximo leva a quem faz", () => {
    const { container } = render(<VisaoGeral dados={VAZIA} checklist={montarChecklist(VAZIA)} idioma="id" agora={new Date("2026-10-10T12:00:00Z")} />);
    expect(container.querySelector('[data-passo="chave"]')?.getAttribute("data-feito")).toBe("false");
    expect(screen.getByRole("link", { name: textoEmIndonesio("Lakukan sekarang") }).getAttribute("href")).toBe("/admin/cobranca?aba=conexao");
    expect(screen.queryByText(nomeEmIndonesio(/duas assinaturas ativas/))).toBeNull();
  });

  it("problemas do dono aparecem só quando existem", () => {
    const comProblema = { ...VAZIA, problemas: { ...VAZIA.problemas, cobrancaDupla: 2 } };
    render(<VisaoGeral dados={comProblema} checklist={montarChecklist(comProblema)} idioma="id" agora={new Date()} />);
    expect(screen.getByText(/^Ada 2 pelanggan dengan dua langganan aktif/)).toBeTruthy();
  });

  it("⭐ avisos recusados por assinatura viram problema com o que fazer (segredo trocado não fica em silêncio)", () => {
    const recusados = { ...VAZIA, problemas: { ...VAZIA.problemas, avisosRecusados: 4 } };
    render(<VisaoGeral dados={recusados} checklist={montarChecklist(recusados)} idioma="id" agora={new Date()} />);
    expect(screen.getByText(/^Pemberitahuan pembayaran 4 ditolak/)).toBeTruthy();
  });

  it("um problema só fala no singular, sem '(s)'", () => {
    const um = { ...VAZIA, problemas: { ...VAZIA.problemas, cobrancaDupla: 1 } };
    render(<VisaoGeral dados={um} checklist={montarChecklist(um)} idioma="id" agora={new Date()} />);
    expect(screen.getByText(/^1 pelanggan memiliki dua langganan aktif/)).toBeTruthy();
  });

  it("⭐ em modo de teste, a faixa diz que as empresas reais ainda não pagam; em produção, some", () => {
    const { rerender } = render(<FaixaDoModoDeTeste modo="teste" idioma="id" />);
    expect(screen.getByRole("alert").textContent).toContain(textoEmIndonesio("não conseguem pagar"));
    rerender(<FaixaDoModoDeTeste modo="producao" idioma="id" />);
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("Clientes", () => {
  it("⭐ copiar o link de pagamento põe o link na área de transferência (o revendedor manda pelo WhatsApp)", async () => {
    const u = userEvent.setup();
    render(<CopiarLinkDePagamento link="https://invoice.stripe.com/i/x" />);
    await u.click(screen.getByRole("button", { name: textoEmIndonesio("Salin link pembayaran") }));
    expect(await navigator.clipboard.readText()).toBe("https://invoice.stripe.com/i/x");
  });
});

describe("Conexão com o Asaas (PR 3b)", () => {
  it("⭐ a escolha Stripe × Asaas tem uma frase cada, sem prometer débito automático no Pix; escolher o Asaas troca o rótulo, a dica, o exemplo da chave e a URL do aviso", async () => {
    render(<ConexaoDaCobranca provedor={null} modo={null} last4={null} urlDoWebhook={VAZIA.urlDoWebhook} />);
    expect(screen.getByText(nomeEmIndonesio(/cobra o cartão sozinho todo mês e aceita boleto, mas não tem Pix\./))).toBeTruthy();
    expect(screen.getByText(nomeEmIndonesio(/paga por Pix, boleto ou cartão/))).toBeTruthy();
    expect(screen.getByText(nomeEmIndonesio(/Recomendado se seus clientes estão no Brasil\./))).toBeTruthy();
    expect(screen.queryByText(/recorrentes/)).toBeNull();
    await userEvent.setup().selectOptions(screen.getByLabelText(textoEmIndonesio("Provider")), "asaas");
    expect((screen.getByLabelText(textoEmIndonesio("API key Asaas")) as HTMLInputElement).placeholder).toBe("$aact_hmlg_…");
    expect(screen.getByText(new RegExp("Di Asaas, buka menu Integrações › Chaves de API\\. Mulai dengan akun sandbox Asaas\\. Ganti ke API key produksi setelah pembelian uji coba berhasil\\.", ""))).toBeTruthy();
    expect(screen.getByText(textoEmIndonesio("https://crm.exemplo.com/api/v1/webhooks/cobranca/asaas"))).toBeTruthy();
  });

  it("⭐ Asaas sem API de avisos: URL, token e eventos copiáveis UMA vez, e 'Pronto' fecha o passo", async () => {
    const TOKEN = ["token", "do", "aviso", "0123456789abcdef"].join("_");
    h.post.mockResolvedValue({
      data: { modo: "teste", webhook: { manual: { url: "https://crm.exemplo.com/api/v1/webhooks/cobranca/asaas", segredo: TOKEN, eventos: ["PAYMENT_CONFIRMED", "PAYMENT_OVERDUE"] } }, publicadas: 0 },
    });
    const u = userEvent.setup();
    render(<ConexaoDaCobranca provedor={null} modo={null} last4={null} urlDoWebhook={VAZIA.urlDoWebhook} />);
    await u.selectOptions(screen.getByLabelText(textoEmIndonesio("Provider")), "asaas");
    await u.type(screen.getByLabelText(textoEmIndonesio("API key Asaas")), CHAVE_ASAAS);
    await u.click(screen.getByRole("button", { name: textoEmIndonesio("Uji dan sambungkan") }));
    await waitFor(() => expect(h.post).toHaveBeenCalledWith("/api/v1/admin/cobranca/conexao", { provedor: "asaas", chave: CHAVE_ASAAS }));
    const nome = "Falta um passo: cadastre o aviso de pagamento no Asaas";
    const passo = await screen.findByRole("region", { name: textoEmIndonesio(nome) });
    expect(passo.textContent).toContain(TOKEN);
    // Os eventos se marcam um a um no painel do Asaas: um por linha, não uma lista para colar.
    expect([...passo.querySelectorAll("li[data-evento]")].map((li) => li.textContent)).toEqual(["PAYMENT_CONFIRMED", "PAYMENT_OVERDUE"]);
    // Cada campo do formulário do Asaas com o valor certo, e o aviso que já existir é EDITADO, não duplicado.
    for (const campo of ["Versão da API: v3", "Fila de sincronização ativada: Sim", "Tipo de envio: Sequencial", "edite-o e troque só o token"]) {
      expect(passo.textContent).toContain(textoEmIndonesio(campo));
    }
    const { toast } = await import("sonner");
    expect(toast.warning).toHaveBeenCalledWith("Terhubung. Tinggal satu langkah lagi: daftarkan pemberitahuan di Asaas (lihat di bawah).");
    expect(toast.success).not.toHaveBeenCalled();
    await u.click(screen.getByRole("button", { name: textoEmIndonesio("Salin token") }));
    expect(await navigator.clipboard.readText()).toBe(TOKEN);
    await u.click(screen.getByRole("button", { name: textoEmIndonesio("Selesai, saya mendaftarkannya") }));
    expect(screen.queryByRole("region", { name: textoEmIndonesio(nome) })).toBeNull();
  });
});

describe("Visão geral com o Asaas (PR 3b)", () => {
  const ASAAS = { ...VAZIA, provedor: "asaas" as const };

  it("⭐ avisos recusados do Asaas dizem que o token do aviso não é o do sistema e como trocá-lo, sem a palavra 'assinatura'", () => {
    const d = { ...ASAAS, problemas: { ...VAZIA.problemas, avisosRecusados: 3 } };
    render(<VisaoGeral dados={d} checklist={montarChecklist(d)} idioma="id" agora={new Date()} />);
    expect(screen.getByText(/^Ada 3 pemberitahuan Asaas yang ditolak dalam 24 jam terakhir/).textContent).toContain("ganti tokennya dengan yang baru");
    expect(screen.queryByText(nomeEmIndonesio(/a assinatura não confere/))).toBeNull();
  });

  it("avisos sem empresa, no Asaas, lembram que a conta pode ter outras vendas (o aviso assina todos os pagamentos dela)", () => {
    const d = { ...ASAAS, problemas: { ...VAZIA.problemas, avisosComErro: 1 } };
    render(<VisaoGeral dados={d} checklist={montarChecklist(d)} idioma="id" agora={new Date()} />);
    expect(screen.getByText(/^Ada 1 pemberitahuan provider tanpa perusahaan yang cocok/).textContent).toContain("penjualan lain");
  });

  it("controle: na Stripe, as frases de sempre", () => {
    const d = { ...VAZIA, provedor: "stripe" as const, problemas: { ...VAZIA.problemas, avisosRecusados: 1, avisosComErro: 1 } };
    render(<VisaoGeral dados={d} checklist={montarChecklist(d)} idioma="id" agora={new Date()} />);
    expect(screen.getByText(nomeEmIndonesio(/a assinatura não confere/))).toBeTruthy();
    expect(screen.queryByText(nomeEmIndonesio(/outras vendas/))).toBeNull();
  });
});
