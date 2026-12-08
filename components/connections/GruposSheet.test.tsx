import { textoEmIndonesio } from "@/tests/helpers/nome-em-indonesio";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GruposSheet } from "./GruposSheet";

const fetchMock = vi.fn();
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
const resposta = (data: unknown, status = 200) =>
  Promise.resolve(
    new Response(JSON.stringify(status < 400 ? { data } : { error: data }), { status }),
  );

describe("GruposSheet", () => {
  it("lista os grupos com o estado de cada um", async () => {
    fetchMock.mockReturnValueOnce(
      resposta([
        { chatId: "1@g.us", subject: "Cliente A", enabled: true, enabledAt: "2026-09-23T00:00:00Z", presente: true },
        { chatId: "2@g.us", subject: "Família", enabled: false, enabledAt: null, presente: true },
      ]),
    );
    render(<GruposSheet channelId="s1" onClose={() => {}} />);
    expect(await screen.findByText("Cliente A")).toBeInTheDocument();
    expect(screen.getByText("Família")).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: /Cliente A/ })).toBeChecked();
    expect(screen.getByRole("switch", { name: /Família/ })).not.toBeChecked();
  });

  it("ao ligar o primeiro grupo, avisa sobre o volume antes de enviar", async () => {
    fetchMock.mockReturnValueOnce(
      resposta([{ chatId: "2@g.us", subject: "Família", enabled: false, enabledAt: null, presente: true }]),
    );
    render(<GruposSheet channelId="s1" onClose={() => {}} />);
    fireEvent.click(await screen.findByRole("switch", { name: /Família/ }));
    expect(await screen.findByText(/mengirim pesan dari semua grup ke sistem/i)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("falha do WhatsApp mantém a chave desligada e mostra o erro", async () => {
    fetchMock
      .mockReturnValueOnce(
        resposta([
          { chatId: "1@g.us", subject: "A", enabled: false, enabledAt: null, presente: true },
          { chatId: "2@g.us", subject: "B", enabled: true, enabledAt: "x", presente: true },
        ]),
      )
      .mockReturnValueOnce(resposta({ code: "filtro_nao_confirmado", message: "x" }, 502));
    render(<GruposSheet channelId="s1" onClose={() => {}} />);
    const chave = await screen.findByRole("switch", { name: /^A/ });
    fireEvent.click(chave);
    await waitFor(() => expect(screen.getByText(/tidak mengonfirmasi/i)).toBeInTheDocument());
    expect(chave).not.toBeChecked();
  });

  it("grupo que o número não integra mais aparece com aviso para desligar", async () => {
    fetchMock.mockReturnValueOnce(
      resposta([
        { chatId: "3@g.us", subject: "Grupo Antigo", enabled: true, enabledAt: "x", presente: false },
      ]),
    );
    render(<GruposSheet channelId="s1" onClose={() => {}} />);
    expect(await screen.findByText("Grupo Antigo")).toBeInTheDocument();
    expect(screen.getByText(/Nomor sudah keluar dari grup ini/i)).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: /Grupo Antigo/ })).toBeChecked();
  });

  it("a lista rola dentro do próprio container, não a folha inteira", async () => {
    fetchMock.mockReturnValueOnce(
      resposta([{ chatId: "1@g.us", subject: "Cliente A", enabled: true, enabledAt: "x", presente: true }]),
    );
    render(<GruposSheet channelId="s1" onClose={() => {}} />);
    const item = await screen.findByText("Cliente A");
    const container = item.closest("ul")?.parentElement;
    expect(container).not.toBeNull();
    expect(container).toHaveClass("overflow-y-auto");
  });

  it("busca filtra a lista por assunto, ignorando maiúsculas e acentos", async () => {
    fetchMock.mockReturnValueOnce(
      resposta([
        { chatId: "1@g.us", subject: "Grupo São Paulo", enabled: false, enabledAt: null, presente: true },
        { chatId: "2@g.us", subject: "Família", enabled: false, enabledAt: null, presente: true },
      ]),
    );
    render(<GruposSheet channelId="s1" onClose={() => {}} />);
    await screen.findByText("Grupo São Paulo");
    const campo = screen.getByPlaceholderText(textoEmIndonesio("Cari grup"));
    fireEvent.change(campo, { target: { value: "grupo sao" } });
    expect(screen.getByText("Grupo São Paulo")).toBeInTheDocument();
    expect(screen.queryByText("Família")).not.toBeInTheDocument();
  });

  it("busca sem correspondência mostra 'Nenhum grupo encontrado'", async () => {
    fetchMock.mockReturnValueOnce(
      resposta([
        { chatId: "1@g.us", subject: "Cliente A", enabled: false, enabledAt: null, presente: true },
      ]),
    );
    render(<GruposSheet channelId="s1" onClose={() => {}} />);
    await screen.findByText("Cliente A");
    fireEvent.change(screen.getByPlaceholderText(textoEmIndonesio("Cari grup")), {
      target: { value: "não existe" },
    });
    expect(await screen.findByText(textoEmIndonesio("Tidak ada grup ditemukan"))).toBeInTheDocument();
  });

  it("mostra o contador de grupos ligados", async () => {
    fetchMock.mockReturnValueOnce(
      resposta([
        { chatId: "1@g.us", subject: "A", enabled: true, enabledAt: "x", presente: true },
        { chatId: "2@g.us", subject: "B", enabled: false, enabledAt: null, presente: true },
        { chatId: "3@g.us", subject: "C", enabled: true, enabledAt: "x", presente: true },
      ]),
    );
    render(<GruposSheet channelId="s1" onClose={() => {}} />);
    expect(await screen.findByText(textoEmIndonesio("2 dari 3 menyala"))).toBeInTheDocument();
  });

  it("'Desligar todos' fica oculto sem nenhum grupo ligado", async () => {
    fetchMock.mockReturnValueOnce(
      resposta([{ chatId: "1@g.us", subject: "A", enabled: false, enabledAt: null, presente: true }]),
    );
    render(<GruposSheet channelId="s1" onClose={() => {}} />);
    await screen.findByText("A");
    expect(screen.queryByRole("button", { name: textoEmIndonesio("Matikan semua") })).not.toBeInTheDocument();
  });

  it("'Desligar todos' confirma e envia um PUT por grupo, sequencialmente", async () => {
    fetchMock.mockReturnValueOnce(
      resposta([
        { chatId: "1@g.us", subject: "A", enabled: true, enabledAt: "x", presente: true },
        { chatId: "2@g.us", subject: "B", enabled: true, enabledAt: "x", presente: true },
        { chatId: "3@g.us", subject: "C", enabled: false, enabledAt: null, presente: true },
      ]),
    );

    const ordem: string[] = [];
    const estado: { resolver: (() => void) | null } = { resolver: null };
    fetchMock.mockImplementation((url: string, init?: RequestInit) => {
      if (init?.method === "PUT") {
        const body = JSON.parse(String(init.body)) as { group_chat_id: string };
        return new Promise((resolve) => {
          estado.resolver = () => {
            ordem.push(body.group_chat_id);
            resolve(new Response(JSON.stringify({ data: {} }), { status: 200 }));
          };
        });
      }
      return resposta([]);
    });

    render(<GruposSheet channelId="s1" onClose={() => {}} />);
    await screen.findByText("A");

    fireEvent.click(screen.getByRole("button", { name: textoEmIndonesio("Matikan semua") }));
    expect(
      await screen.findByText(/akan berhenti muncul di chat/i),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: textoEmIndonesio("Tetap matikan semua") }));

    // Só o primeiro PUT deve ter disparado até aqui — a prova de sequencial.
    await waitFor(() => expect(estado.resolver).not.toBeNull());
    const primeiraResolucao = estado.resolver;
    expect(ordem).toEqual([]);

    primeiraResolucao?.();
    await waitFor(() => expect(ordem).toEqual(["1@g.us"]));

    // O segundo PUT só é disparado DEPOIS do primeiro resolver.
    await waitFor(() => expect(estado.resolver).not.toBe(primeiraResolucao));
    fetchMock.mockReturnValueOnce(resposta([]));
    estado.resolver?.();
    await waitFor(() => expect(ordem).toEqual(["1@g.us", "2@g.us"]));
  });

  it("'Ligar todos' fica oculto quando nenhum grupo visível está desligado", async () => {
    fetchMock.mockReturnValueOnce(
      resposta([{ chatId: "1@g.us", subject: "A", enabled: true, enabledAt: "x", presente: true }]),
    );
    render(<GruposSheet channelId="s1" onClose={() => {}} />);
    await screen.findByText("A");
    expect(screen.queryByRole("button", { name: textoEmIndonesio("Nyalakan semua") })).not.toBeInTheDocument();
  });

  it("o rótulo muda para 'Ligar os N do filtro' quando a busca está ativa", async () => {
    fetchMock.mockReturnValueOnce(
      resposta([
        { chatId: "1@g.us", subject: "Cliente A", enabled: false, enabledAt: null, presente: true },
        { chatId: "2@g.us", subject: "Família", enabled: false, enabledAt: null, presente: true },
      ]),
    );
    render(<GruposSheet channelId="s1" onClose={() => {}} />);
    await screen.findByText("Cliente A");
    expect(screen.getByRole("button", { name: textoEmIndonesio("Nyalakan semua") })).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(textoEmIndonesio("Cari grup")), {
      target: { value: "cliente" },
    });
    expect(screen.queryByRole("button", { name: textoEmIndonesio("Nyalakan semua") })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: textoEmIndonesio("Nyalakan 1 dari filter") })).toBeInTheDocument();
  });

  it("'Ligar todos' age só sobre os visíveis desligados — já ligado e filtrado fora ficam de fora", async () => {
    fetchMock.mockReturnValueOnce(
      resposta([
        { chatId: "1@g.us", subject: "Cliente A", enabled: false, enabledAt: null, presente: true },
        { chatId: "2@g.us", subject: "Cliente B", enabled: true, enabledAt: "x", presente: true },
        { chatId: "3@g.us", subject: "Família", enabled: false, enabledAt: null, presente: true },
      ]),
    );
    fetchMock.mockImplementation((url: string, init?: RequestInit) => {
      if (init?.method === "PUT") return resposta({});
      return resposta([
        { chatId: "1@g.us", subject: "Cliente A", enabled: true, enabledAt: "x", presente: true },
        { chatId: "2@g.us", subject: "Cliente B", enabled: true, enabledAt: "x", presente: true },
        { chatId: "3@g.us", subject: "Família", enabled: false, enabledAt: null, presente: true },
      ]);
    });

    render(<GruposSheet channelId="s1" onClose={() => {}} />);
    await screen.findByText("Cliente A");
    fireEvent.change(screen.getByPlaceholderText(textoEmIndonesio("Cari grup")), {
      target: { value: "cliente" },
    });

    fireEvent.click(screen.getByRole("button", { name: textoEmIndonesio("Nyalakan 1 dari filter") }));
    fireEvent.click(await screen.findByRole("button", { name: textoEmIndonesio("Tetap nyalakan semua") }));

    await waitFor(() => expect(screen.getByText(textoEmIndonesio("2 dari 3 menyala"))).toBeInTheDocument());

    const putsDeLigar = fetchMock.mock.calls.filter(
      (call: unknown[]) => (call[1] as RequestInit | undefined)?.method === "PUT",
    );
    expect(putsDeLigar).toHaveLength(1);
    const corpo = JSON.parse(
      String((putsDeLigar[0]?.[1] as RequestInit | undefined)?.body),
    ) as { group_chat_id: string };
    expect(corpo.group_chat_id).toBe("1@g.us");
  });

  it("confirmação de 'Ligar todos' mostra a contagem e, sem nenhum ligado, também o aviso de volume", async () => {
    fetchMock.mockReturnValueOnce(
      resposta([
        { chatId: "1@g.us", subject: "A", enabled: false, enabledAt: null, presente: true },
        { chatId: "2@g.us", subject: "B", enabled: false, enabledAt: null, presente: true },
      ]),
    );
    render(<GruposSheet channelId="s1" onClose={() => {}} />);
    await screen.findByText("A");
    fireEvent.click(screen.getByRole("button", { name: textoEmIndonesio("Nyalakan semua") }));

    expect(await screen.findByText(/2 grup akan menyala dan muncul di chat/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Grup pribadi dan keluarga di daftar ini juga akan muncul/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/mengirim pesan dari semua grup ke sistem/i),
    ).toBeInTheDocument();
  });

  it("confirmação de 'Ligar todos' NÃO repete o aviso de volume quando já há grupo ligado", async () => {
    fetchMock.mockReturnValueOnce(
      resposta([
        { chatId: "1@g.us", subject: "A", enabled: false, enabledAt: null, presente: true },
        { chatId: "2@g.us", subject: "B", enabled: true, enabledAt: "x", presente: true },
      ]),
    );
    render(<GruposSheet channelId="s1" onClose={() => {}} />);
    await screen.findByText("A");
    fireEvent.click(screen.getByRole("button", { name: textoEmIndonesio("Nyalakan semua") }));

    expect(await screen.findByText(/1 grup akan menyala dan muncul di chat/i)).toBeInTheDocument();
    expect(
      screen.queryByText(/mengirim pesan dari semua grup ke sistem/i),
    ).not.toBeInTheDocument();
  });

  it("'Ligar todos' confirma e envia um PUT por grupo, sequencialmente", async () => {
    fetchMock.mockReturnValueOnce(
      resposta([
        { chatId: "1@g.us", subject: "A", enabled: false, enabledAt: null, presente: true },
        { chatId: "2@g.us", subject: "B", enabled: false, enabledAt: null, presente: true },
      ]),
    );

    const ordem: string[] = [];
    const estado: { resolver: (() => void) | null } = { resolver: null };
    fetchMock.mockImplementation((url: string, init?: RequestInit) => {
      if (init?.method === "PUT") {
        const body = JSON.parse(String(init.body)) as { group_chat_id: string };
        return new Promise((resolve) => {
          estado.resolver = () => {
            ordem.push(body.group_chat_id);
            resolve(new Response(JSON.stringify({ data: {} }), { status: 200 }));
          };
        });
      }
      return resposta([]);
    });

    render(<GruposSheet channelId="s1" onClose={() => {}} />);
    await screen.findByText("A");

    fireEvent.click(screen.getByRole("button", { name: textoEmIndonesio("Nyalakan semua") }));
    fireEvent.click(await screen.findByRole("button", { name: textoEmIndonesio("Tetap nyalakan semua") }));

    // Só o primeiro PUT deve ter disparado até aqui — a prova de sequencial.
    await waitFor(() => expect(estado.resolver).not.toBeNull());
    const primeiraResolucao = estado.resolver;
    expect(ordem).toEqual([]);

    primeiraResolucao?.();
    await waitFor(() => expect(ordem).toEqual(["1@g.us"]));

    // O segundo PUT só é disparado DEPOIS do primeiro resolver.
    await waitFor(() => expect(estado.resolver).not.toBe(primeiraResolucao));
    fetchMock.mockReturnValueOnce(resposta([]));
    estado.resolver?.();
    await waitFor(() => expect(ordem).toEqual(["1@g.us", "2@g.us"]));
  });

  it("'Ligar todos' para no primeiro erro e reporta qual grupo falhou", async () => {
    fetchMock
      .mockReturnValueOnce(
        resposta([
          { chatId: "1@g.us", subject: "A", enabled: false, enabledAt: null, presente: true },
          { chatId: "2@g.us", subject: "B", enabled: false, enabledAt: null, presente: true },
        ]),
      )
      .mockReturnValueOnce(resposta({ code: "filtro_nao_confirmado", message: "x" }, 502))
      .mockReturnValueOnce(
        resposta([
          { chatId: "1@g.us", subject: "A", enabled: false, enabledAt: null, presente: true },
          { chatId: "2@g.us", subject: "B", enabled: false, enabledAt: null, presente: true },
        ]),
      );

    render(<GruposSheet channelId="s1" onClose={() => {}} />);
    await screen.findByText("A");
    fireEvent.click(screen.getByRole("button", { name: textoEmIndonesio("Nyalakan semua") }));
    fireEvent.click(await screen.findByRole("button", { name: textoEmIndonesio("Tetap nyalakan semua") }));

    await waitFor(() =>
      expect(screen.getByText(/Gagal pada "A" setelah menyalakan 0/i)).toBeInTheDocument(),
    );
  });

  it("desligar todos para no primeiro erro e reporta qual grupo falhou", async () => {
    fetchMock
      .mockReturnValueOnce(
        resposta([
          { chatId: "1@g.us", subject: "A", enabled: true, enabledAt: "x", presente: true },
          { chatId: "2@g.us", subject: "B", enabled: true, enabledAt: "x", presente: true },
        ]),
      )
      .mockReturnValueOnce(resposta({ code: "filtro_nao_confirmado", message: "x" }, 502))
      .mockReturnValueOnce(
        resposta([
          { chatId: "1@g.us", subject: "A", enabled: false, enabledAt: null, presente: true },
          { chatId: "2@g.us", subject: "B", enabled: true, enabledAt: "x", presente: true },
        ]),
      );

    render(<GruposSheet channelId="s1" onClose={() => {}} />);
    await screen.findByText("A");
    fireEvent.click(screen.getByRole("button", { name: textoEmIndonesio("Matikan semua") }));
    fireEvent.click(await screen.findByRole("button", { name: textoEmIndonesio("Tetap matikan semua") }));

    await waitFor(() =>
      expect(screen.getByText(/Gagal pada "A" setelah mematikan 0/i)).toBeInTheDocument(),
    );
  });

  // ── #2729 — a chave POR GRUPO "Permitir que a IA responda neste grupo" ────
  //
  // Duas chaves lado a lado sem parecer uma: a de CIMA é quem entra na inbox
  // (e mexe no filtro do WhatsApp — por isso a confirmação de volume), a de
  // BAIXO é só a IA responder. Por isso ela só existe em grupo já LIGADO: em
  // grupo fora da fila não há mensagem nenhuma para a IA responder.
  it("#2729: a chave da IA só existe em grupo LIGADO, e vem no estado do servidor", async () => {
    fetchMock.mockReturnValueOnce(
      resposta([
        { chatId: "1@g.us", subject: "A", enabled: true, enabledAt: "x", presente: true, iaResponde: true },
        { chatId: "2@g.us", subject: "B", enabled: false, enabledAt: null, presente: true, iaResponde: false },
      ]),
    );
    render(<GruposSheet channelId="s1" onClose={() => {}} />);
    await screen.findByText("A");

    const linhaLigado = screen.getByText("A").closest("li")!;
    const linhaDesligado = screen.getByText("B").closest("li")!;
    const chaveLigado = within(linhaLigado).getByRole("switch", {
      name: /Izinkan AI membalas di grup ini/i,
    });
    expect(chaveLigado).toBeChecked();

    expect(
      within(linhaDesligado).queryByRole("switch", { name: /Izinkan AI membalas di grup ini/i }),
    ).not.toBeInTheDocument();

    // A descrição do topo já não promete a calos total da regra antiga.
    expect(screen.getByText(/AI hanya membalas di grup jika kamu menyalakan/i)).toBeInTheDocument();
  });

  it("#2729: acionar a chave manda { ia_responde } na rota de grupos e não toca no filtro", async () => {
    fetchMock.mockReturnValueOnce(
      resposta([{ chatId: "1@g.us", subject: "A", enabled: true, enabledAt: "x", presente: true, iaResponde: false }]),
    );
    render(<GruposSheet channelId="s1" onClose={() => {}} />);
    await screen.findByText("A");
    const chave = within(screen.getByText("A").closest("li")!).getByRole("switch", {
      name: /Izinkan AI membalas di grup ini/i,
    });
    expect(chave).not.toBeChecked();

    fetchMock.mockImplementation((url: string, init?: RequestInit) => {
      if (init?.method === "PUT") return resposta({});
      return resposta([{ chatId: "1@g.us", subject: "A", enabled: true, enabledAt: "x", presente: true, iaResponde: true }]);
    });

    fireEvent.click(chave);
    await waitFor(() => expect(chave).toBeChecked());

    const put = fetchMock.mock.calls.find((call: unknown[]) => (call[1] as RequestInit | undefined)?.method === "PUT");
    expect(put).toBeDefined();
    expect(String(put![0])).toContain("/groups");
    // Nem o endpoint do filtro do WhatsApp, nem o body `enabled` da outra chave.
    expect(String(put![0])).not.toContain("/intake");
    expect(JSON.parse(String((put![1] as RequestInit).body))).toEqual({
      group_chat_id: "1@g.us",
      subject: "A",
      ia_responde: true,
    });
  });

  it("#2729: recusa da rota (grupo fora da fila) mostra o erro e mantém a chave como estava", async () => {
    fetchMock.mockReturnValueOnce(
      resposta([{ chatId: "1@g.us", subject: "A", enabled: true, enabledAt: "x", presente: true, iaResponde: false }]),
    );
    render(<GruposSheet channelId="s1" onClose={() => {}} />);
    await screen.findByText("A");
    const chave = within(screen.getByText("A").closest("li")!).getByRole("switch", {
      name: /Izinkan AI membalas di grup ini/i,
    });

    fetchMock.mockImplementation((url: string, init?: RequestInit) => {
      if (init?.method === "PUT") return resposta({ code: "grupo_desligado", message: "x" }, 409);
      return resposta([{ chatId: "1@g.us", subject: "A", enabled: true, enabledAt: "x", presente: true, iaResponde: false }]);
    });

    fireEvent.click(chave);
    expect(await screen.findByText(/Tidak dapat menyimpan/i)).toBeInTheDocument();
    expect(chave).not.toBeChecked();
  });
});
