import { textoEmIndonesio } from "@/tests/helpers/nome-em-indonesio";
import { nomeEmIndonesio } from "@/tests/helpers/nome-em-indonesio";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { IdiomaProvider } from "@/lib/i18n/IdiomaProvider";
import { MeetDoCompromisso, type MeetingDetail } from "@/components/agenda/MeetDoCompromisso";
import { copyToClipboard } from "@/lib/clipboard";
import { meetingErrors, meetingDeliveryErrors } from "@/lib/agenda/google/meet";
import { traduzir } from "@/lib/i18n/dicionario";
vi.mock("@/lib/clipboard", () => ({ copyToClipboard: vi.fn() }));
const api = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock("@/lib/api/client", () => ({ apiClient: api }));
vi.mock("@/components/feedback/ApiErrorToast", () => ({ showApiError: vi.fn() }));
let client: QueryClient;
beforeEach(() => {
  vi.clearAllMocks();
  client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  api.post.mockResolvedValue({ data: { pending: true } });
});
afterEach(() => {
  cleanup();
  client.clear();
});
const initial: MeetingDetail = {
  state: "pending",
  url: null,
  request_id: "request",
  error: null,
  delivery_state: "none",
  can_manage: true,
  destinations: [{ id: "conversation", label: "Maria · +55 11 99999-9999" }],
};
const show = (meeting: MeetingDetail, locale = "pt-BR") =>
  render(
    <QueryClientProvider client={client}>
      <IdiomaProvider locale={locale}>
        <MeetDoCompromisso
          id="appointment"
          revision="9007199254740993"
          meeting={meeting}
          onSaved={vi.fn()}
        />
      </IdiomaProvider>
    </QueryClientProvider>,
  );
it("pending mostra destino e só arma envio depois do clique", async () => {
  show(initial);
  expect(screen.getByText(textoEmIndonesio("Membuat tautan Google Meet"))).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: textoEmIndonesio("Buka rapat") })).not.toBeInTheDocument();
  expect(api.post).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: textoEmIndonesio("Kirim jika sudah siap") }));
  await waitFor(() =>
    expect(api.post).toHaveBeenCalledWith(
      "/api/v1/agenda/agendamentos/appointment/google/meet/deliver",
      { revision: "9007199254740993", request_id: "request", conversation_id: "conversation" },
    ),
  );
});
it("ready oferece URL utilizável sem afirmar envio; erro oferece retry separado", () => {
  const view = show({ ...initial, state: "ready", url: "https://meet.google.com/abc-defg-hij" });
  expect(screen.getByRole("link", { name: textoEmIndonesio("Buka rapat") })).toHaveAttribute(
    "href",
    "https://meet.google.com/abc-defg-hij",
  );
  expect(screen.getByText(textoEmIndonesio("Tautan belum terkirim."))).toBeInTheDocument();
  view.unmount();
  show({ ...initial, state: "failed", error: "unknown" });
  expect(screen.getByRole("button", { name: textoEmIndonesio("Periksa tautan lagi") })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: textoEmIndonesio("Kirim jika sudah siap") })).toBeDisabled();
});
it("sem conversa, sem responsável ou cancelado não oferece efeito indevido", () => {
  const view = show({ ...initial, destinations: [] });
  expect(screen.getByRole("button", { name: textoEmIndonesio("Kirim jika sudah siap") })).toBeDisabled();
  view.unmount();
  const next = show({ ...initial, can_manage: false });
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  next.unmount();
  show({ ...initial, state: "cancelled" });
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});
it("sent só desabilita na fronteira atual; mesmo UUID reaberto aceita novo clique", async () => {
  const sent = {
    ...initial,
    state: "ready",
    delivery_state: "sent",
    delivery_conversation_id: "conversation",
  };
  // ⚠️ ESTE CASO MUDOU DE LADO, e o motivo importa.
  //
  // Ele cobrava `"Link já enviado"` DESABILITADO. Quem já enviou e precisa
  // enviar de novo — o cliente apagou a conversa, trocou de número — não tinha
  // caminho nenhum pelo produto: o botão era a única porta e estava trancada.
  //
  // Agora "já enviado" é o RÓTULO da ação de reenviar, e o que impede envio em
  // dobro é a confirmação (do lado do banco, o `deliver` segue devolvendo
  // `false` em estado `sent` — é a `resend` que passa reto).
  const view = show({ ...sent, delivery_authorization_current: true });
  const reenviar = screen.getByRole("button", { name: textoEmIndonesio("Kirim lagi") });
  expect(reenviar).toBeEnabled();
  fireEvent.click(reenviar);
  expect(screen.getByRole("dialog")).toHaveTextContent(new RegExp("Kirim lagi", "i"));
  expect(api.post).not.toHaveBeenCalled();
  view.unmount();
  show({ ...sent, delivery_authorization_current: false });
  fireEvent.click(screen.getByRole("button", { name: textoEmIndonesio("Kirim tautan ke pelanggan") }));
  await waitFor(() =>
    expect(api.post).toHaveBeenCalledWith(
      expect.stringContaining("/deliver"),
      expect.objectContaining({ conversation_id: "conversation" }),
    ),
  );
});
it("⛔ confirmar o reenvio dispara `resend`, e não `deliver`", async () => {
  // Rota separada de propósito: o `deliver` devolve `false` em estado `sent`, e
  // esse `false` é a proteção contra clique duplo. Se a tela mandasse `deliver`
  // aqui, o reenvio simplesmente NÃO aconteceria — e o botão novo seria enfeite.
  show({
    ...initial,
    state: "ready",
    delivery_state: "sent",
    delivery_conversation_id: "conversation",
    delivery_authorization_current: true,
  });
  fireEvent.click(screen.getByRole("button", { name: textoEmIndonesio("Kirim lagi") }));
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Kirim lagi" }));
  await waitFor(() =>
    expect(api.post).toHaveBeenCalledWith(
      expect.stringContaining("/resend"),
      expect.objectContaining({ conversation_id: "conversation" }),
    ),
  );
});
it("⛔ CONTROLE: cancelar a confirmação não manda nada", () => {
  // Sem este par, uma tela que disparasse ao ABRIR a confirmação passaria no
  // caso acima — e mandaria mensagem a quem só quis ver o que o botão faz.
  show({
    ...initial,
    state: "ready",
    delivery_state: "sent",
    delivery_conversation_id: "conversation",
    delivery_authorization_current: true,
  });
  fireEvent.click(screen.getByRole("button", { name: textoEmIndonesio("Kirim lagi") }));
  fireEvent.click(screen.getByRole("button", { name: textoEmIndonesio("Batal") }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(api.post).not.toHaveBeenCalled();
});
it("⛔ aguardando CONTINUA trancado — repetir ali empilharia pedido a caminho", () => {
  // O que destrancou foi só o `sent`. Em `waiting_for_link`/`queued` a entrega
  // já está na fila, e um segundo pedido não a acelera: duplica.
  for (const estado of ["waiting_for_link", "queued"]) {
    const view = show({
      ...initial,
      state: "ready",
      delivery_state: estado,
      delivery_conversation_id: "conversation",
      delivery_authorization_current: true,
    });
    expect(screen.getByRole("button", { name: textoEmIndonesio("Pengiriman sudah diotorisasi") })).toBeDisabled();
    view.unmount();
  }
});
it("⛔ compromisso PRESENCIAL oferece mandar os dados, sem falar em link", () => {
  // A seção inteira só existia para `google_meet`: num compromisso presencial
  // não havia botão NENHUM, e a rota devolvia o bloco como `null`. E prometer
  // "link" onde não há reunião online é prometer o que não existe.
  show({ ...initial, location_kind: "in_person", state: "not_requested", delivery_state: "none" });
  expect(screen.getByRole("button", { name: textoEmIndonesio("Kirim ke klien") })).toBeEnabled();
  expect(screen.queryByText(new RegExp("Tautan belum diminta", "i"))).not.toBeInTheDocument();
  expect(screen.getByText(new RegExp("Data belum terkirim\\.", "i"))).toBeInTheDocument();
});
it("⛔ CONTROLE: com Meet, o botão continua esperando o link ficar pronto", () => {
  // O par que impede o afrouxamento de virar buraco na tela: onde o Meet é o
  // local, oferecer envio antes do link é oferecer uma reunião sem porta.
  show({ ...initial, state: "pending", delivery_state: "none" });
  expect(screen.getByRole("button", { name: textoEmIndonesio("Kirim jika sudah siap") })).toBeInTheDocument();
  expect(screen.getByText(new RegExp("Tautan belum terkirim\\.", "i"))).toBeInTheDocument();
});
it("bloqueios explicam autonomia versus opt-out sem sugerir repetir a mesma ação", () => {
  const view = show({ ...initial, delivery_state: "blocked", delivery_error: "force_human" });
  expect(screen.getByText(nomeEmIndonesio(/sem ativar a IA/))).toBeInTheDocument();
  view.unmount();
  show({ ...initial, delivery_state: "blocked", delivery_error: "opt_out" });
  expect(screen.getByText(nomeEmIndonesio(/respeite essa escolha/))).toBeInTheDocument();
});

it("cópia só anuncia sucesso quando o helper confirma e permite tentar de novo", async () => {
  vi.mocked(copyToClipboard)
    .mockResolvedValueOnce(true)
    .mockResolvedValueOnce(false)
    .mockResolvedValueOnce(true);
  show({ ...initial, state: "ready", url: "https://meet.google.com/abc-defg-hij" });
  fireEvent.click(screen.getByRole("button", { name: textoEmIndonesio("Salin tautan") }));
  await screen.findByRole("button", { name: textoEmIndonesio("Tautan disalin") });
  expect(copyToClipboard).toHaveBeenCalledWith("https://meet.google.com/abc-defg-hij");
  fireEvent.click(screen.getByRole("button", { name: textoEmIndonesio("Tautan disalin") }));
  await screen.findByRole("alert");
  expect(screen.getByRole("button", { name: textoEmIndonesio("Salin tautan") })).toBeInTheDocument();
  expect(screen.queryByText(textoEmIndonesio("Tautan disalin"))).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: textoEmIndonesio("Salin tautan") }));
  await screen.findByRole("button", { name: textoEmIndonesio("Tautan disalin") });
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it.each([
  ["not_requested", "Enlace aún no solicitado"],
  ["pending", "Creando enlace de Google Meet"],
  ["ready", "Enlace de Google Meet listo"],
  ["failed", "No se pudo confirmar el enlace"],
  ["cancelled", "Solicitud de enlace cancelada"],
])("estado %s aparece em espanhol", (state, label) => {
  show({ ...initial, state }, "es");
  expect(screen.getByRole("status")).toHaveTextContent(textoEmIndonesio(label));
});

it.each(Object.entries(meetingErrors))("erro Google %s tem tradução aplicada", (error, message) => {
  show({ ...initial, state: "failed", error: error as MeetingDetail["error"] }, "es");
  expect(traduzir(message, "es")).not.toBe(message);
  expect(screen.getByRole("alert")).toHaveTextContent(traduzir(message, "es"));
});

it.each(Object.entries(meetingDeliveryErrors))(
  "erro de entrega %s tem tradução aplicada",
  (error, message) => {
    show({ ...initial, delivery_state: "blocked", delivery_error: error }, "es");
    expect(traduzir(message, "es")).not.toBe(message);
    expect(screen.getByText(traduzir(message, "es"))).toBeInTheDocument();
  },
);

it("ações e falha de cópia em espanhol não caem no português", async () => {
  vi.mocked(copyToClipboard).mockResolvedValue(false);
  show(
    { ...initial, state: "ready", url: "https://meet.google.com/abc-defg-hij", destinations: [] },
    "es",
  );
  expect(screen.getByRole("link", { name: textoEmIndonesio("Abrir reunión") })).toBeInTheDocument();
  expect(screen.getByLabelText(textoEmIndonesio("Conversación que recibirá el enlace"))).toBeInTheDocument();
  expect(
    screen.getByText(textoEmIndonesio("No hay ninguna atención abierta para este contacto")),
  ).toBeInTheDocument();
  expect(screen.getByRole("button", { name: textoEmIndonesio("Enviar enlace al cliente") })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: textoEmIndonesio("Copiar enlace") }));
  expect(await screen.findByRole("alert")).toHaveTextContent(textoEmIndonesio("No se pudo copiar."));
});
