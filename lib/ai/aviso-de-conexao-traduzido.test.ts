import { describe, expect, it } from "vitest";
import { avisoDeConexaoTraduzido } from "./aviso-de-conexao-traduzido";
import { traduzir } from "@/lib/i18n/dicionario";

const t = (texto: string) => traduzir(texto, "id");
const base = {
  kind: "channel_number_alert",
  ref_kind: "channel_session",
  body: "Nenhuma mensagem entra nem sai por esta conexão até ela voltar.",
};

describe("avisos de conexão em indonésio", () => {
  it("traduz o aviso já gravado sem reescrever o nome escolhido", () => {
    expect(
      avisoDeConexaoTraduzido({ ...base, title: 'WhatsApp "Pedidos $&" fora do ar (FAILED)' }, t),
    ).toEqual({
      title: 'WhatsApp "Pedidos $&" tidak aktif (FAILED)',
      body: "Pesan tidak dapat diterima atau dikirim melalui koneksi ini sampai koneksi pulih.",
    });
  });
  it("traduz o QR e o nome de reserva do sistema", () => {
    expect(
      avisoDeConexaoTraduzido(
        {
          ...base,
          kind: "qr_rescan",
          title: 'WhatsApp "sem nome" desconectado — precisa escanear o QR de novo',
          body: "Enquanto isso não acontecer, nenhuma mensagem entra nem sai por esta conexão.",
        },
        t,
      ),
    ).toEqual({
      title: 'WhatsApp "tanpa nama" terputus — pindai ulang kode QR',
      body: "Pesan tidak dapat diterima atau dikirim melalui koneksi ini sampai kode QR dipindai ulang.",
    });
  });
  it("preserva avisos de outras origens e texto livre", () => {
    const item = { ...base, ref_kind: "contact", title: 'WhatsApp "Pedidos" fora do ar (FAILED)' };
    expect(avisoDeConexaoTraduzido(item, t)).toEqual({ title: item.title, body: item.body });
    const custom = { ...base, title: "Pedidos", body: "Mensagem do cliente" };
    expect(avisoDeConexaoTraduzido(custom, t)).toEqual({ title: custom.title, body: custom.body });
  });
  it("preserva detalhes técnicos livres ao traduzir a falha de verificação", () => {
    expect(
      avisoDeConexaoTraduzido(
        { ...base, title: 'Não foi possível verificar a conexão "Suporte"', body: "HTTP 503" },
        t,
      ),
    ).toEqual({ title: 'Tidak dapat memeriksa koneksi "Suporte"', body: "HTTP 503" });
  });
});
