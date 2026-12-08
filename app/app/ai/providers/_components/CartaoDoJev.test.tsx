import { nomeEmIndonesio } from "@/tests/helpers/nome-em-indonesio";
import { textoEmIndonesio } from "@/tests/helpers/nome-em-indonesio";
import { traduzir } from "@/lib/i18n/dicionario";
/**
 * O cartão do Jev tem seis estados, e cada um responde a pergunta que a pessoa
 * tem naquele momento: "o que é isto?", "por que a chave não passou?", "o que
 * acontece se eu ligar?", "ele concorda com a minha IA?", "quanto está custando?"
 * e "por que ele decide sozinho?". Os dados vêm de `GET /api/v1/ai/jev`.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  TAREFA_DA_MANIPULACAO,
  TAREFA_DO_CLIMA,
  TAREFA_DO_PEDIDO_DE_HUMANO,
  TAREFA_DO_PEDIDO_PARA_PARAR,
  TAREFA_DO_ROTEADOR,
  TAREFA_DO_FOLLOWUP,
} from "@/lib/ai/decisao/tarefas";
import { IdiomaProvider } from "@/lib/i18n/IdiomaProvider";

import { CartaoDoJev, jevNoPonto, useDadosDoJev, type DadosDoJev } from "./CartaoDoJev";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/app/app/ai/credentials/_actions", () => ({ refreshCredentialsView: vi.fn() }));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), loading: vi.fn(), dismiss: vi.fn() },
}));

type Aninhado = "provedor" | "chave" | "config" | "numeros";
type Parcial = Partial<Omit<DadosDoJev, Aninhado>> & {
  [K in Aninhado]?: Partial<DadosDoJev[K]>;
};

function dados(extra: Parcial = {}): DadosDoJev {
  const base: DadosDoJev = {
    provedor: {
      rotulo: "Jev (TypeSafe AI)",
      quandoUsar:
        "Não conversa com o cliente: toma decisões rápidas e baratas — como perceber se o cliente está irritado — geralmente em menos de um segundo. Trabalha junto com a sua IA principal.",
      ondePegarAChave: "https://console.typesafe.ai/keys",
      prefixoDaChave: "apikey_…",
    },
    chave: {
      existe: true,
      validada: true,
      credencial_id: "cred-1",
      rotulo: "Jev",
      erro_de_validacao: null,
    },
    config: { ligado: false, modo: "observacao", aceite: null },
    tarefas: [
      {
        id: "sentiment_classify",
        rotulo: "Medir o clima da conversa",
        oQueOJevFaz:
          "Percebe, geralmente em menos de um segundo, se o cliente está irritado — e avisa para passar a conversa a uma pessoa.",
      },
    ],
    tem_ia_de_sempre: true,
    numeros: {
      dias: 7,
      decisoes: 0,
      custo_cents: 0,
      custo_incompleto: false,
      latencia_media_ms: null,
      reservas: 0,
      irritados: 0,
      observacao: { dias: 30, comparadas: 0, concordaram: 0 },
    },
    ultima_falha: null,
    pode_editar: true,
  };
  return {
    ...base,
    ...extra,
    provedor: { ...base.provedor, ...extra.provedor },
    chave: { ...base.chave, ...extra.chave },
    config: { ...base.config, ...extra.config },
    numeros: { ...base.numeros, ...extra.numeros },
  };
}

const recarregar = vi.fn(async () => {});
let chamadas: Array<{ url: string; metodo: string; corpo: unknown }> = [];

beforeEach(() => {
  chamadas = [];
  recarregar.mockClear();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      chamadas.push({
        url,
        metodo: init?.method ?? "GET",
        corpo: init?.body ? JSON.parse(String(init.body)) : null,
      });
      return new Response(JSON.stringify({ data: { validated_at: "2026-09-23T00:00:00Z" } }), {
        status: 200,
      });
    }),
  );
});

afterEach(() => vi.unstubAllGlobals());

function montar(d: DadosDoJev | null, opcoes: { erro?: string; idioma?: string } = {}) {
  return render(
    <IdiomaProvider locale={opcoes.idioma ?? "id"}>
      <QueryClientProvider client={new QueryClient()}>
        <CartaoDoJev dados={d} erro={opcoes.erro ?? null} recarregar={recarregar} />
      </QueryClientProvider>
    </IdiomaProvider>,
  );
}

const cartao = () => screen.getByTestId("cartao-do-jev");

/**
 * "Deixar o Jev decidir" pede confirmação: o clique no cartão abre o diálogo, e
 * só o do diálogo muda alguma coisa. Devolve o diálogo, já confirmado.
 */
async function confirmarDecidir(botao: HTMLElement): Promise<HTMLElement> {
  fireEvent.click(botao);
  const dialogo = await screen.findByRole("alertdialog");
  // Antes de confirmar, nada foi enviado.
  expect(chamadas.filter((c) => c.metodo === "PATCH")).toEqual([]);
  fireEvent.click(within(dialogo).getByRole("button", { name: textoEmIndonesio("Biarkan Jev memutuskan") }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  return dialogo;
}

describe("CartaoDoJev — (1) sem chave", () => {
  const semChave = () =>
    dados({ chave: { existe: false, validada: false, credencial_id: null, rotulo: null } });

  it("diz o que é e leva a quem pega e a quem cola a chave", () => {
    montar(semChave());
    expect(cartao()).toHaveAttribute("data-estado", "sem_chave");
    expect(screen.getByText(/AI ini tidak mengobrol dengan pelanggan\. Tugasnya membuat keputusan cepat dan murah, misalnya mendeteksi pelanggan yang kesal, biasanya dalam waktu kurang dari satu detik\. AI ini bekerja bersama AI utamamu\./)).toBeInTheDocument();
    const pegar = screen.getByRole("link", { name: /Dapatkan API key dari TypeSafe/ });
    expect(pegar).toHaveAttribute("href", "https://console.typesafe.ai/keys");
    expect(pegar).toHaveAttribute("target", "_blank");
    expect(screen.getByRole("button", { name: textoEmIndonesio("Tempelkan kuncinya") })).toBeInTheDocument();
    // O Jev é pago à parte: a pessoa sabe antes de ir à TypeSafe.
    expect(screen.getByTestId("jev-como-pegar-a-chave")).toHaveTextContent(/Untuk mendapatkan API key, buat akun TypeSafe AI dan tambahkan kredit\. Setiap pesan yang diukur dikenai biaya sepersekian sen di sana\. API key diawali/);
  });

  it("'Colar a chave' abre o cadastro já no Jev, e não na Anthropic", () => {
    montar(semChave());
    fireEvent.click(screen.getByRole("button", { name: textoEmIndonesio("Tempelkan kuncinya") }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByLabelText(textoEmIndonesio("API key"))).toHaveAttribute("placeholder", textoEmIndonesio("apikey_…"));
    expect(screen.getByRole("link", { name: textoEmIndonesio("Tempat mendapatkan API key") })).toHaveAttribute(
      "href",
      "https://console.typesafe.ai/keys",
    );
    // "API key" faz parte do glossário; detalhes internos continuam fora do diálogo.
    expect(screen.getByRole("dialog")).not.toHaveTextContent(nomeEmIndonesio(/AES|token|prompt/i));
  });

  it("quem não administra não vê o botão de colar, e sabe por quê", () => {
    montar({ ...semChave(), pode_editar: false });
    expect(screen.queryByRole("button", { name: textoEmIndonesio("Tempelkan kuncinya") })).toBeNull();
    expect(screen.getByText(/Hanya mereka yang mengelola perusahaan/)).toBeInTheDocument();
  });
});

describe("CartaoDoJev — (2) chave que não passou no teste", () => {
  it("diz o motivo em português de gente e testa de novo pela rota de revalidar", async () => {
    montar(dados({ chave: { validada: false, erro_de_validacao: "auth_failed_401" } }));
    expect(cartao()).toHaveAttribute("data-estado", "chave_nao_validada");
    expect(screen.getByText(/TypeSafe menolak API key/)).toBeInTheDocument();
    // "Gere uma nova" com o caminho para gerar.
    expect(screen.getByRole("link", { name: textoEmIndonesio("Dapatkan kunci baru dari TypeSafe") })).toHaveAttribute(
      "href",
      "https://console.typesafe.ai/keys",
    );

    fireEvent.click(screen.getByRole("button", { name: textoEmIndonesio("Uji lagi") }));
    await waitFor(() => expect(recarregar).toHaveBeenCalled());
    expect(chamadas).toEqual([
      { url: "/api/v1/ai/credentials/cred-1/revalidate", metodo: "POST", corpo: {} },
    ]);
  });

  it("chave recém-colada, sem resultado ainda, não é tratada como recusada", () => {
    montar(dados({ chave: { validada: false, erro_de_validacao: null } }));
    // A frase não promete que se resolve sozinha: aponta o botão.
    expect(screen.getByText(/Kuncinya sedang diuji\. Jika pesan ini tidak hilang dalam beberapa detik, klik “Uji lagi”\./)).toBeInTheDocument();
    expect(screen.queryByText(/menolak/)).toBeNull();
  });

  it("código sem tradução não vai para a frase: fica só no title", () => {
    montar(dados({ chave: { validada: false, erro_de_validacao: "SyntaxError" } }));
    const caixa = screen.getByTestId("jev-chave");
    expect(caixa).not.toHaveTextContent(textoEmIndonesio("SyntaxError"));
    expect(screen.getByText(textoEmIndonesio("Tidak bisa menguji kuncinya. Coba lagi sebentar lagi."))).toHaveAttribute(
      "title",
      textoEmIndonesio("SyntaxError"),
    );
  });
});

describe("CartaoDoJev — (3) pronto para ligar", () => {
  it("lista o que o Jev vai fazer e só liga depois do aceite marcado", async () => {
    montar(dados());
    expect(cartao()).toHaveAttribute("data-estado", "pronto");
    expect(screen.getByText(textoEmIndonesio("Ukur suasana percakapan"))).toBeInTheDocument();
    expect(
      screen.getByText(/Saat aktif, setiap pesan pelanggan dikirim satu per satu.*tanpa sisa percakapan/),
    ).toBeInTheDocument();

    const ligar = screen.getByRole("button", { name: textoEmIndonesio("Aktifkan Jev") });
    expect(ligar).toBeDisabled();

    fireEvent.click(screen.getByRole("checkbox", { name: /Saya setuju setiap pesan pelanggan dikirim/ }));
    expect(ligar).toBeEnabled();
    fireEvent.click(ligar);

    await waitFor(() => expect(recarregar).toHaveBeenCalled());
    expect(chamadas).toEqual([
      { url: "/api/v1/ai/jev", metodo: "PATCH", corpo: { ligado: true, aceite_lgpd: true } },
    ]);
  });

  it("religar depois do aceite gravado não pede a caixa de novo", async () => {
    montar(
      dados({
        config: { modo: "decide", aceite: { em: "2026-09-20T12:00:00Z", por: "u1" } },
      }),
    );
    expect(screen.queryByRole("checkbox")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: textoEmIndonesio("Aktifkan Jev") }));
    await waitFor(() => expect(recarregar).toHaveBeenCalled());
    expect(chamadas[0]?.corpo).toEqual({ ligado: true });
  });

  it("sem a IA de sempre, explica que ele começa decidindo sozinho", () => {
    // A falta da IA principal é avisada no topo da página, não aqui (ver o bloco
    // "sem a IA de sempre, em qualquer estado").
    montar(dados({ tem_ia_de_sempre: false }));
    expect(screen.getByText(/Tanpa AI utama untuk mendeteksi emosi, Jev mengambil keputusan sendiri pada tugas ini\. Tidak ada pembanding atau cadangan saat gagal\./)).toBeInTheDocument();
  });

  /**
   * O clima desligado guarda o `modo` de antes. Lido pelo `modo`, o cartão
   * prometia "volta decidindo" (ou, sem IA, "decidindo sozinho") e, ligado,
   * caía em pausa sem medir nada.
   */
  it.each([
    ["com a IA de sempre", true],
    ["sem a IA de sempre", false],
  ])("clima desligado (%s): diz que ele volta desligado, e não o que o `modo` diria", (_c, ia) => {
    montar(
      dados({
        config: { modo: "decide", aceite: { em: "2026-09-20T12:00:00Z", por: "u1" } },
        tem_ia_de_sempre: ia,
        por_tarefa: [
          {
            id: "clima",
            ponto: "sentiment_classify",
            rotulo: "Medir o clima da conversa",
            oQueFaz: "Percebe se o cliente está irritado.",
            estado: "desligada",
            ao_ligar: "desligada",
            novo: false,
          },
        ],
      }),
    );
    expect(cartao()).toHaveAttribute("data-estado", "pronto");
    expect(screen.getByTestId("jev-ao-ligar-clima")).toHaveTextContent(textoEmIndonesio("(Dijeda)"));
    expect(screen.getByTestId("jev-ao-ligar")).toHaveTextContent(/Tugas yang dijeda tetap dijeda\. Setelah mengaktifkan Jev, aktifkan lagi tugas lewat daftar yang muncul di sini\./);
    // Sem a IA de sempre, religar o clima é deixá-lo decidir sozinho: o aviso
    // vem ANTES de ligar, e só nesse caso.
    if (ia) expect(cartao()).not.toHaveTextContent(nomeEmIndonesio(/decidindo sozinho/));
    else expect(screen.getByTestId("jev-ao-ligar")).toHaveTextContent(/Tanpa AI utama, pengukuran suasana percakapan yang diaktifkan kembali akan memutuskan sendiri\. Tidak ada pembanding atau cadangan saat Jev gagal\./);
  });

  /**
   * A frase de baixo falava do clima como se fosse o Jev inteiro: "Ele começa
   * só observando" com o roteador voltando a decidir (o estado dele ficou
   * gravado), e "Ele volta decidindo" com as tarefas novas só observando.
   */
  it("cada tarefa diz como volta, e a frase de baixo não fala por todas", () => {
    montar(
      dados({
        config: { modo: "observacao", aceite: { em: "2026-09-20T12:00:00Z", por: "u1" } },
        por_tarefa: [
          { id: "clima", ponto: "sentiment_classify", rotulo: "Medir o clima da conversa", oQueFaz: "Mede.", estado: "desligada", ao_ligar: "observando", novo: false },
          { id: "roteador", ponto: "intent_router", rotulo: "Escolher qual agente atende", oQueFaz: "Escolhe.", estado: "desligada", ao_ligar: "decidindo", novo: false },
        ],
      }),
    );
    expect(screen.getByTestId("jev-ao-ligar-clima")).toHaveTextContent(textoEmIndonesio("(Hanya mengamati)"));
    expect(screen.getByTestId("jev-ao-ligar-roteador")).toHaveTextContent(textoEmIndonesio("(Memutuskan)"));
    expect(screen.getByTestId("jev-ao-ligar")).toHaveTextContent(/Untuk tugas yang diputuskan Jev, pilihan sebelum dimatikan tetap berlaku/);
    expect(screen.getByTestId("jev-ao-ligar")).not.toHaveTextContent(/^Ia /);
  });
});

describe("CartaoDoJev — (4) ligado, observando", () => {
  it("mostra a concordância e oferece deixar o Jev decidir", async () => {
    montar(
      dados({
        config: { ligado: true, modo: "observacao" },
        numeros: { observacao: { dias: 30, comparadas: 4, concordaram: 3 } },
      }),
    );
    expect(cartao()).toHaveAttribute("data-estado", "observando");
    expect(screen.getByTestId("jev-concordancia")).toHaveTextContent(/3 dari 4/);

    const dialogo = await confirmarDecidir(screen.getByRole("button", { name: textoEmIndonesio("Biarkan Jev memutuskan") }));
    // O efeito concreto daquela tarefa, e a volta.
    expect(dialogo).toHaveTextContent(traduzir(TAREFA_DO_CLIMA.aoConfirmarDecidir, "id"));
    expect(dialogo).toHaveTextContent(textoEmIndonesio("kamu dapat kembali mengamati kapan pun kamu mau."));
    await waitFor(() => expect(recarregar).toHaveBeenCalled());
    expect(chamadas[0]).toEqual({ url: "/api/v1/ai/jev", metodo: "PATCH", corpo: { modo: "decide" } });
  });

  it("cancelar o diálogo não muda nada", async () => {
    montar(dados({ config: { ligado: true, modo: "observacao" } }));
    fireEvent.click(screen.getByRole("button", { name: textoEmIndonesio("Biarkan Jev memutuskan") }));
    const dialogo = await screen.findByRole("alertdialog");
    fireEvent.click(within(dialogo).getByRole("button", { name: textoEmIndonesio("Batal") }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(chamadas).toEqual([]);
    expect(recarregar).not.toHaveBeenCalled();
  });

  /**
   * Os números da concordância no meio da frase: na fonte mono cada espaço tinha
   * a largura de um algarismo, e a frase lia "5  de  7". jsdom não carrega o CSS
   * do Tailwind, então o que se mede aqui é a classe; a fonte calculada é da
   * prova em tela.
   */
  it("os números da concordância usam a fonte do texto, com algarismos de largura igual", () => {
    montar(
      dados({
        config: { ligado: true, modo: "observacao" },
        numeros: { observacao: { dias: 30, comparadas: 7, concordaram: 5 } },
      }),
    );
    const numeros = screen.getByTestId("jev-concordancia-numeros-clima");
    expect(numeros).toHaveTextContent(textoEmIndonesio("5 dari 7"));
    expect(numeros).toHaveClass("tabular-nums");
    expect(numeros).not.toHaveClass("font-mono");
  });

  it("sem nada comparado ainda, não inventa porcentagem", () => {
    montar(dados({ config: { ligado: true, modo: "observacao" } }));
    expect(screen.getByTestId("jev-concordancia")).toHaveTextContent(
      /Belum ada pesan yang diukur oleh keduanya\. Perbandingannya akan muncul di sini segera setelah ada\./,
    );
  });
});

describe("CartaoDoJev — (5) ligado, decidindo", () => {
  const decidindo = () =>
    dados({
      config: { ligado: true, modo: "decide" },
      numeros: { decisoes: 1200, custo_cents: 0.21, latencia_media_ms: 361, reservas: 2, irritados: 7 },
    });

  /** O valor que acompanha o rótulo na grade de números. */
  const numero = (rotulo: string) => screen.getByText(textoEmIndonesio(rotulo)).nextElementSibling?.textContent;

  it("mostra os números da semana, com o custo em casas que não viram zero", () => {
    montar(decidindo());
    expect(cartao()).toHaveAttribute("data-estado", "decidindo");
    const numeros = screen.getByTestId("jev-numeros");
    expect(numeros).toHaveTextContent(/1\.200/);
    // 0,21 centavo de dólar = US$ 0,0021 — com 2 casas seria "US$ 0,00".
    expect(numeros).toHaveTextContent(/US\$\s?0,0021/);
    expect(numeros).toHaveTextContent(/0,4\s?s/);
    expect(numero("Jumlah pengambilalihan Jev oleh AI utama")).toBe("2");
    // O número que mostra o valor do Jev: quantos clientes irritados ele percebeu.
    expect(numero("Pelanggan yang kesal terdeteksi")).toBe("7");
    // "Respostas do Jev" segue o primeiro: é o que a spec do e2e lê.
    expect(numeros.querySelector("dt")).toHaveTextContent(textoEmIndonesio("Tanggapan Jev"));
  });

  it("a chave que passou no teste se diz conferida, em palavras", () => {
    montar(decidindo());
    expect(screen.getByTestId("jev-chave-conferida")).toHaveTextContent(textoEmIndonesio("API key diverifikasi dengan TypeSafe"));
  });

  it("controle: chave recusada não se diz conferida", () => {
    montar({ ...decidindo(), chave: { ...decidindo().chave, validada: false, erro_de_validacao: "auth_failed_401" } });
    expect(screen.queryByTestId("jev-chave-conferida")).toBeNull();
  });

  it("o link para as decisões tem alvo de toque maior que o texto", () => {
    montar(decidindo());
    expect(screen.getByRole("link", { name: /Lihat keputusan Jev/ }).className).toMatch(/\binline-block\b.*\bpy-1\b/);
  });

  it("a grade de números acompanha a largura do cartão, não a da tela", () => {
    // A 375 px, duas colunas punham "US$ 0,000049" fora do cartão; num tablet
    // com a barra lateral aberta, três colunas de 117 px o partiam em duas
    // linhas. Colunas por breakpoint de TELA erram nos dois casos; jsdom não
    // mede layout, então a garantia aqui é a classe e a medida é da prova em tela.
    montar(decidindo());
    const classes = screen.getByTestId("jev-numeros").className.split(/\s+/);
    expect(classes.filter((c) => /grid-cols-/.test(c))).toEqual([
      "grid-cols-[repeat(auto-fit,minmax(9rem,1fr))]",
    ]);
  });

  it("leva às decisões do Jev em Execuções, já filtradas", () => {
    montar(decidindo());
    expect(screen.getByRole("link", { name: /Lihat keputusan Jev/ })).toHaveAttribute(
      "href",
      "/app/ai/runs?provider=typesafe",
    );
  });

  it("desliga, e volta a só observar", async () => {
    montar(decidindo());
    fireEvent.click(screen.getByRole("button", { name: textoEmIndonesio("Matikan") }));
    await waitFor(() => expect(recarregar).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole("button", { name: textoEmIndonesio("Kembali ke hanya mengamati") }));
    await waitFor(() => expect(recarregar).toHaveBeenCalledTimes(2));
    expect(chamadas.map((c) => c.corpo)).toEqual([{ ligado: false }, { modo: "observacao" }]);
  });

  it("a última falha sai com o que fazer, não com o código", () => {
    montar({
      ...decidindo(),
      ultima_falha: { motivo: "jev_sem_credito", em: "2026-09-22T10:00:00Z" },
    });
    expect(screen.getByTestId("jev-ultima-falha")).toHaveTextContent(/TypeSafe menolak permintaan Jev, biasanya karena kehabisan kredit\. Periksa saldo di akun TypeSafe kamu\./);
    expect(screen.getByTestId("jev-ultima-falha")).not.toHaveTextContent(textoEmIndonesio("jev_sem_credito"));
  });

  it("a última falha diz de qual tarefa: o disjuntor da pergunta recusada é por tarefa", () => {
    montar({
      ...decidindo(),
      ultima_falha: { motivo: "jev_contrato_invalido", em: "2026-09-22T10:00:00Z", tarefa: "Escolher qual agente atende" },
    });
    expect(screen.getByTestId("jev-ultima-falha")).toHaveTextContent(/Kegagalan terakhir — Pilih agen mana yang menanganinya/);
  });

  it("chave que deixou de valer com o Jev ligado aparece, com o teste à mão", () => {
    montar({ ...decidindo(), chave: { ...decidindo().chave, validada: false } });
    expect(screen.getByRole("button", { name: textoEmIndonesio("Uji lagi") })).toBeInTheDocument();
  });

  it("ligado com a chave recusada: selo 'Parado', nunca 'Decidindo'", () => {
    // O worker só usa chave validada: com esta, o Jev não mede nada.
    montar({
      ...decidindo(),
      chave: { ...decidindo().chave, validada: false, erro_de_validacao: "auth_failed_401" },
    });
    expect(cartao()).toHaveAttribute("data-estado", "parado");
    expect(screen.getByText(textoEmIndonesio("Berhenti"))).toBeInTheDocument();
    expect(within(cartao().firstElementChild as HTMLElement).queryByText(textoEmIndonesio("Memutuskan"))).toBeNull();
    expect(screen.queryByText(/o Jev mede primeiro/)).toBeNull();
    expect(screen.getByText(/Aktif tetapi berhenti\. Jev baru mengukur lagi setelah API key lolos uji\./)).toBeInTheDocument();
  });

  it("custo sem preço conhecido: traço, e o aviso de conta parcial", () => {
    montar({
      ...decidindo(),
      numeros: { ...decidindo().numeros, custo_cents: null, custo_incompleto: true },
    });
    expect(screen.getByTestId("jev-numeros")).not.toHaveTextContent(/US\$\s?0,00/);
    expect(screen.getByTestId("jev-custo-parcial")).toBeInTheDocument();
  });

  it("ligado sem chave ativa (desativada em Credenciais) não finge que mede", () => {
    montar({
      ...decidindo(),
      chave: { existe: false, validada: false, credencial_id: null, rotulo: null, erro_de_validacao: null },
    });
    expect(screen.getByTestId("jev-chave")).toHaveTextContent(/Jev diaktifkan, tetapi belum ada API key aktif sehingga belum mengevaluasi apa pun\./);
    expect(screen.queryByRole("button", { name: textoEmIndonesio("Uji lagi") })).toBeNull();
  });
});

describe("CartaoDoJev — (6) sem a IA de sempre", () => {
  it("explica que o Jev decide sozinho e não oferece modo", () => {
    montar(dados({ config: { ligado: true, modo: "observacao" }, tem_ia_de_sempre: false }));
    expect(cartao()).toHaveAttribute("data-estado", "sozinho");
    expect(screen.getByText(/tanpa cadangan/)).toBeInTheDocument();
    // O topo da página já avisa que falta a IA principal; repetido aqui, com o
    // Jev funcionando, lia-se como erro dele (medido em campo).
    expect(cartao()).not.toHaveTextContent(/Jev tidak berbicara dengan pelanggan\. API key AI utama kamu belum ada\./);
    expect(screen.queryByRole("button", { name: textoEmIndonesio("Biarkan Jev memutuskan") })).toBeNull();
    expect(screen.queryByRole("button", { name: textoEmIndonesio("Kembali ke hanya mengamati") })).toBeNull();
    expect(screen.getByRole("button", { name: textoEmIndonesio("Matikan") })).toBeInTheDocument();
  });
});

describe("CartaoDoJev — sem a IA de sempre, em qualquer estado", () => {
  it.each([
    ["pronto", dados({ tem_ia_de_sempre: false })],
    [
      "parado",
      dados({
        config: { ligado: true, modo: "decide" },
        tem_ia_de_sempre: false,
        chave: { validada: false, erro_de_validacao: "auth_failed_401" },
      }),
    ],
    ["sozinho", dados({ config: { ligado: true, modo: "decide" }, tem_ia_de_sempre: false })],
  ])("%s: nem o aviso repetido, nem o zero de reserva que nunca muda", (estado, d) => {
    montar(d);
    expect(cartao()).toHaveAttribute("data-estado", estado);
    expect(cartao()).not.toHaveTextContent(/Jev tidak berbicara dengan pelanggan\. API key AI utama kamu belum ada\./);
    expect(screen.queryByText(textoEmIndonesio("Jumlah pengambilalihan Jev oleh AI utama"))).toBeNull();
  });
});

describe("CartaoDoJev — leitura e idioma", () => {
  it("quem não administra vê o estado, sem os botões de mudar", () => {
    montar({ ...dados({ config: { ligado: true, modo: "decide" } }), pode_editar: false });
    expect(screen.queryByRole("button", { name: textoEmIndonesio("Matikan") })).toBeNull();
    expect(screen.getByTestId("jev-numeros")).toBeInTheDocument();
  });

  it("falha ao carregar vira aviso com 'Tentar de novo', e não some", () => {
    montar(null, { erro: "sem permissão" });
    expect(screen.getByText("sem permissão")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: textoEmIndonesio("Coba lagi") }));
    expect(recarregar).toHaveBeenCalled();
  });

  it("fala espanhol com quem escolheu espanhol", () => {
    montar(dados({ config: { ligado: true, modo: "decide" } }), { idioma: "es" });
    expect(screen.getByRole("heading", { name: textoEmIndonesio("Jev: decisiones rápidas") })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: textoEmIndonesio("Desactivar") })).toBeInTheDocument();
  });
});

describe("jevNoPonto — a linha do cartão do ponto", () => {
  it("só aparece no ponto que o Jev atende, e com ele ligado", () => {
    expect(jevNoPonto(dados(), "sentiment_classify")).toBeNull();
    expect(jevNoPonto(null, "sentiment_classify")).toBeNull();
    const ligado = dados({ config: { ligado: true } });
    expect(jevNoPonto(ligado, "stage_classify")).toBeNull();
    expect(jevNoPonto(ligado, "sentiment_classify")).toBe("observacao");
    expect(jevNoPonto(dados({ config: { ligado: true, modo: "decide" } }), "sentiment_classify")).toEqual({
      decide: TAREFA_DO_CLIMA.aoDecidirNoPonto,
    });
    expect(
      jevNoPonto(dados({ config: { ligado: true }, tem_ia_de_sempre: false }), "sentiment_classify"),
    ).toBe("sozinho");
    // Parado (chave sem passar no teste): o ponto não diz que o Jev mede.
    expect(jevNoPonto(dados({ config: { ligado: true }, chave: { validada: false } }), "sentiment_classify")).toBeNull();
  });
});

describe("useDadosDoJev — falha de rede", () => {
  it("vira frase em português, não o inglês do navegador", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    const { result } = renderHook(() => useDadosDoJev(), {
      wrapper: ({ children }) => <IdiomaProvider locale="id">{children}</IdiomaProvider>,
    });
    await waitFor(() => expect(result.current.erro).not.toBeNull());
    expect(result.current.erro).toBe("Tidak bisa menjangkau server. Periksa koneksi internet kamu dan coba lagi.");
  });
});

describe("CartaoDoJev — por tarefa", () => {
  const CLIMA = {
    id: "clima",
    ponto: "sentiment_classify",
    rotulo: "Medir o clima da conversa",
    oQueFaz: "Percebe se o cliente está irritado.",
    novo: false,
  } as const;
  /** Uma tarefa que a rota ainda não devolve: o cartão desenha o que vier. */
  const NOVA = {
    id: "manipulacao",
    ponto: "jailbreak_detect",
    rotulo: "Perceber manipulação",
    oQueFaz: "Percebe quem tenta enganar o agente.",
    estado: "observando",
    novo: true,
  } as const;

  it("resposta sem `por_tarefa` (a imagem anterior): o clima numa linha, pelo `modo`", () => {
    montar(dados({ config: { ligado: true, modo: "decide" } }));
    expect(cartao()).toHaveAttribute("data-estado", "decidindo");
    expect(screen.getByTestId("jev-tarefa-clima")).toHaveAttribute("data-estado", "decidindo");
  });

  it("cada tarefa na sua linha, com o seu estado, o selo Novo e o seu botão", async () => {
    montar(
      dados({
        config: { ligado: true, modo: "decide" },
        por_tarefa: [{ ...CLIMA, estado: "decidindo" }, NOVA],
      }),
    );
    expect(cartao()).toHaveAttribute("data-estado", "decidindo");
    const nova = screen.getByTestId("jev-tarefa-manipulacao");
    expect(nova).toHaveAttribute("data-estado", "observando");
    expect(nova).toHaveTextContent(textoEmIndonesio("Baru"));
    // O selo diz o que quer dizer, e não é mais ruído permanente.
    expect(screen.getByTestId("jev-nova-manipulacao")).toHaveTextContent(/tidak ada perubahan untuk pelanggan/);
    expect(screen.getByTestId("jev-tarefa-clima")).not.toHaveTextContent(textoEmIndonesio("Nova"));

    // Deixar decidir a tarefa nova não é deixar decidir o clima (que já decide).
    await confirmarDecidir(screen.getByRole("button", { name: textoEmIndonesio("Biarkan Jev memutuskan") }));
    await waitFor(() => expect(recarregar).toHaveBeenCalledTimes(1));
    // Voltar a só observar não pede confirmação: tira o Jev do caminho do cliente.
    fireEvent.click(screen.getByRole("button", { name: textoEmIndonesio("Kembali ke hanya mengamati") }));
    await waitFor(() => expect(recarregar).toHaveBeenCalledTimes(2));
    expect(chamadas.map((c) => c.corpo)).toEqual([
      { tarefa: "manipulacao", estado: "decidindo" },
      // O clima segue pelo `modo`, o nome que a imagem anterior também entende.
      { modo: "observacao" },
    ]);
  });

  /** Cada tarefa diz no diálogo o que muda NELA — decidir o clima não é decidir o roteador. */
  it.each([
    [TAREFA_DO_CLIMA, { modo: "decide" }],
    [TAREFA_DA_MANIPULACAO, { tarefa: "manipulacao", estado: "decidindo" }],
    [TAREFA_DO_ROTEADOR, { tarefa: "roteador", estado: "decidindo" }],
  ])("o diálogo de $id diz o efeito dela antes de mudar", async (tarefa, corpo) => {
    montar(
      dados({
        config: { ligado: true, modo: "observacao" },
        por_tarefa: [
          { id: tarefa.id, ponto: tarefa.ponto, rotulo: tarefa.rotulo, oQueFaz: tarefa.oQueFaz, estado: "observando", novo: false },
        ],
      }),
    );
    const dialogo = await confirmarDecidir(screen.getByRole("button", { name: textoEmIndonesio("Biarkan Jev memutuskan") }));
    expect(dialogo).toHaveAttribute("data-tarefa", tarefa.id);
    expect(dialogo).toHaveTextContent(traduzir(tarefa.rotulo, "id"));
    expect(dialogo).toHaveTextContent(traduzir(tarefa.aoConfirmarDecidir, "id"));
    await waitFor(() => expect(recarregar).toHaveBeenCalledTimes(1));
    expect(chamadas.map((c) => c.corpo)).toEqual([corpo]);
  });

  it("'Manter só observando' grava o estado que já vale — e o selo 'Nova' sai sem mudar nada", async () => {
    montar(dados({ config: { ligado: true, modo: "observacao" }, por_tarefa: [{ ...CLIMA, estado: "observando" }, NOVA] }));
    fireEvent.click(within(screen.getByTestId("jev-tarefa-manipulacao")).getByRole("button", { name: textoEmIndonesio("Tetap hanya mengamati") }));
    await waitFor(() => expect(recarregar).toHaveBeenCalledTimes(1));
    expect(chamadas.map((c) => c.corpo)).toEqual([{ tarefa: "manipulacao", estado: "observando" }]);
    // Só a tarefa nova tem o botão.
    expect(within(screen.getByTestId("jev-tarefa-clima")).queryByRole("button", { name: textoEmIndonesio("Tetap hanya mengamati") })).toBeNull();
  });

  /**
   * O clima desligado sozinho guarda o `modo` de antes. O cartão dizia
   * "Observando — a sua IA de sempre ainda decide" (ou, sem IA, "Decidindo
   * sozinho") para um Jev que não mede nada, e não havia botão de volta.
   */
  it.each([
    ["com a IA de sempre", true],
    ["sem a IA de sempre", false],
  ])("tarefa desligada (%s): o cartão diz em pausa, sem concordância, e oferece religar observando", async (_c, ia) => {
    montar(
      dados({
        config: { ligado: true, modo: "decide" },
        tem_ia_de_sempre: ia,
        por_tarefa: [{ ...CLIMA, estado: "desligada" }],
      }),
    );
    expect(cartao()).toHaveAttribute("data-estado", "em_pausa");
    // "pausadas", o verbo que cada linha já usa ("Pausada").
    expect(cartao()).toHaveTextContent(textoEmIndonesio("Aktif, tetapi semua tugas dijeda"));
    expect(screen.getByTestId("jev-tarefa-clima")).toHaveAttribute("data-estado", "desligada");
    expect(screen.queryByRole("button", { name: textoEmIndonesio("Biarkan Jev memutuskan") })).toBeNull();
    expect(screen.queryByTestId("jev-concordancia")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: textoEmIndonesio("Hidupkan kembali") }));
    await waitFor(() => expect(recarregar).toHaveBeenCalledTimes(1));
    expect(chamadas.map((c) => c.corpo)).toEqual([{ modo: "observacao" }]);
  });

  it("uma tarefa desligada não apaga o estado geral das que rodam", () => {
    montar(
      dados({
        config: { ligado: true, modo: "observacao" },
        por_tarefa: [{ ...CLIMA, estado: "desligada" }, NOVA],
      }),
    );
    expect(cartao()).toHaveAttribute("data-estado", "observando");
    expect(screen.getByTestId("jev-tarefa-manipulacao")).toHaveAttribute("data-estado", "observando");
  });

  it("o selo de cada tarefa sai em espanhol", () => {
    montar(dados({ config: { ligado: true, modo: "observacao" }, por_tarefa: [{ ...CLIMA, estado: "observando" }] }), {
      idioma: "es",
    });
    expect(screen.getByTestId("jev-tarefa-clima")).toHaveTextContent(textoEmIndonesio("Solo observa"));
  });

  it("jevNoPonto segue o estado da tarefa daquele ponto", () => {
    const d = (estado: "observando" | "decidindo" | "desligada") =>
      dados({ config: { ligado: true, modo: "decide" }, por_tarefa: [{ ...CLIMA, estado }] });
    expect(jevNoPonto(d("desligada"), "sentiment_classify")).toBeNull();
    expect(jevNoPonto(d("observando"), "sentiment_classify")).toBe("observacao");
    expect(jevNoPonto(d("decidindo"), "sentiment_classify")).toEqual({ decide: TAREFA_DO_CLIMA.aoDecidirNoPonto });
    // Só o clima decide sem a IA de sempre (DEC-012 #5); a tarefa nova, não.
    const semIa = dados({ config: { ligado: true }, tem_ia_de_sempre: false, por_tarefa: [NOVA] });
    expect(jevNoPonto(semIa, "jailbreak_detect")).toBe("observacao");
  });

  it("jevNoPonto: a manipulação decidindo SOMA — o modelo do ponto segue decidindo, não vira reserva", () => {
    const d = dados({ config: { ligado: true }, por_tarefa: [{ ...NOVA, estado: "decidindo" }] });
    expect(jevNoPonto(d, "jailbreak_detect")).toEqual({ decide: TAREFA_DA_MANIPULACAO.aoDecidirNoPonto });
    expect(TAREFA_DA_MANIPULACAO.aoDecidirNoPonto).not.toMatch(/cadangan/);
  });

  /**
   * O roteador decidindo herdava a frase do clima ("o Jev mede primeiro; a sua
   * IA de sempre só entra se ele não responder"). Falsa: no roteador os dois
   * são perguntados a cada mensagem, e sem a IA de sempre a escolha do Jev não
   * vale (R2). Quem acreditasse tiraria a IA de sempre — e o roteamento voltaria
   * ao agente de antes com o cartão dizendo que o Jev decide.
   */
  it("o roteador decidindo diz que a IA de sempre segue sendo perguntada, e que sem ela o Jev não escolhe", () => {
    const ROTEADOR = {
      id: "roteador",
      ponto: "intent_router",
      rotulo: "Escolher qual agente atende",
      oQueFaz: "Escolhe o agente.",
      estado: "decidindo",
      novo: false,
    } as const;
    const d = dados({ config: { ligado: true, modo: "decide" }, por_tarefa: [{ ...CLIMA, estado: "decidindo" }, ROTEADOR] });
    montar(d);
    const linha = screen.getByTestId("jev-decide-roteador");
    expect(linha).not.toHaveTextContent(/mengukur terlebih dahulu|hanya akan turun tangan jika tidak merespons/);
    expect(linha).toHaveTextContent(/setiap pesan/);
    expect(linha).toHaveTextContent(/Keputusan tidak hanya bergantung pada Jev/);
    expect(jevNoPonto(d, "intent_router")).toEqual({ decide: TAREFA_DO_ROTEADOR.aoDecidirNoPonto });
    expect(TAREFA_DO_ROTEADOR.aoDecidirNoPonto).not.toMatch(/mede primeiro/);
  });

  it("a tarefa nova mostra a concordância dela (de jev_observacoes), e o clima a dele", () => {
    montar(
      dados({
        config: { ligado: true, modo: "observacao" },
        numeros: { observacao: { dias: 30, comparadas: 10, concordaram: 9 } },
        por_tarefa: [
          { ...CLIMA, estado: "observando", observacao: { dias: 30, comparadas: 10, concordaram: 9 } },
          { ...NOVA, observacao: { dias: 30, comparadas: 4, concordaram: 3 } },
        ],
      }),
    );
    expect(screen.getByTestId("jev-concordancia")).toHaveTextContent(/9 dari 10/);
    const daNova = screen.getByTestId("jev-concordancia-manipulacao");
    // Diz EM QUE os dois concordaram — o nível do alerta.
    expect(daNova).toHaveTextContent(/memberikan peringatan yang sama \(tidak ada, ringan, atau kuat\) di 3 dari 4 pesan/);
    // A frase da passagem para humano é do clima, e só dele.
    expect(daNova).not.toHaveTextContent(/memanggil bantuan manusia/);
  });

  it("o clima que bateu no teto da amostra diz que a conta usa só as mais recentes", () => {
    montar(
      dados({
        config: { ligado: true, modo: "observacao" },
        por_tarefa: [{ ...CLIMA, estado: "observando", observacao: { dias: 30, comparadas: 500, concordaram: 480, teto_da_amostra: 500 } }],
      }),
    );
    expect(screen.getByTestId("jev-concordancia")).toHaveTextContent(/480 dari 500 .* Perhitungan hanya memakai 500 pesan terbaru pada periode tersebut/);
  });

  it("a manipulação mostra quantas vezes só o Jev daria o alerta forte — o que decidir muda nela", () => {
    montar(
      dados({
        config: { ligado: true, modo: "observacao" },
        por_tarefa: [{ ...NOVA, observacao: { dias: 30, comparadas: 40, concordaram: 39, so_o_jev_alto: 1 } }],
      }),
    );
    expect(screen.getByTestId("jev-concordancia-manipulacao")).toHaveTextContent(/Hanya Jev yang akan memberikan peringatan kuat 1 di antaranya/);
  });

  /**
   * As tarefas em cascata não concordam com nada — o Jev só é perguntado onde a
   * regra de hoje disse não —: contam as MENSAGENS em que ele percebeu o pedido
   * que a regra não reconheceu, com as conversas. A unidade é a mensagem: o
   * worker pergunta antes da janela do turno, e a rajada com duas frases
   * naturais conta duas. O `decidindo` delas é "Avisar a equipe": um aviso na
   * Central, nunca "Deixar o Jev decidir".
   */
  describe("as tarefas em cascata", () => {
    const HUMANO = {
      id: "humano",
      ponto: null,
      rotulo: TAREFA_DO_PEDIDO_DE_HUMANO.rotulo,
      oQueFaz: TAREFA_DO_PEDIDO_DE_HUMANO.oQueFaz,
      estado: "observando",
      novo: true,
      observacao: null,
    } as const;
    const conversa = (n: number) => ({ href: `/app/inbox/c-${n}`, em: `2026-09-2${n}T14:3${n}:00.000Z` });

    it("uma mensagem: singular, com o link para a conversa — e nenhuma concordância", () => {
      montar(
        dados({
          config: { ligado: true, modo: "observacao" },
          por_tarefa: [{ ...HUMANO, percebidos: { dias: 30, mensagens: 1, conversas: [conversa(1)] } }],
        }),
      );
      const frase = screen.getByTestId("jev-percebidos-humano");
      expect(frase).toHaveTextContent(
        textoEmIndonesio("Dalam 30 hari terakhir, Jev mendeteksi 1 pesan yang meminta bicara dengan manusia tetapi tidak dikenali aturan saat ini."),
      );
      const links = within(screen.getByTestId("jev-percebidos-conversas-humano")).getAllByRole("link");
      expect(links.map((l) => l.getAttribute("href"))).toEqual(["/app/inbox/c-1"]);
      expect(links[0]).toHaveAccessibleName(/^Buka percakapan permintaan /);
      expect(screen.queryByTestId("jev-concordancia-humano")).toBeNull();
    });

    it("várias mensagens: plural, e um link por conversa; nenhuma: frase própria, sem número e sem links", () => {
      const { unmount } = montar(
        dados({
          config: { ligado: true, modo: "observacao" },
          por_tarefa: [
            { ...HUMANO, percebidos: { dias: 30, mensagens: 7, conversas: [conversa(1), conversa(2), conversa(3)] } },
            {
              ...HUMANO,
              id: "opt_out",
              rotulo: TAREFA_DO_PEDIDO_PARA_PARAR.rotulo,
              oQueFaz: TAREFA_DO_PEDIDO_PARA_PARAR.oQueFaz,
              percebidos: { dias: 30, mensagens: 0, conversas: [] },
            },
          ],
        }),
      );
      expect(screen.getByTestId("jev-percebidos-humano")).toHaveTextContent(
        textoEmIndonesio("Dalam 30 hari terakhir, Jev menemukan 7 pesan yang meminta berbicara dengan manusia tetapi terlewat oleh aturan saat ini."),
      );
      expect(within(screen.getByTestId("jev-percebidos-conversas-humano")).getAllByRole("link")).toHaveLength(3);
      // Zero não é "percebeu 0": lia-se como defeito, e a frase é outra.
      const nenhuma = screen.getByTestId("jev-percebidos-opt_out");
      expect(nenhuma).toHaveTextContent(
        textoEmIndonesio("Dalam 30 hari terakhir, Jev belum mendeteksi permintaan berhenti menerima pesan yang terlewat oleh aturan saat ini."),
      );
      expect(nenhuma).not.toHaveTextContent(nomeEmIndonesio(/\b0\b/));
      expect(screen.queryByTestId("jev-percebidos-conversas-opt_out")).toBeNull();
      unmount();
    });

    it("observando: o botão é 'Avisar a equipe', nunca 'Deixar o Jev decidir' — com pausar e manter", () => {
      montar(
        dados({
          config: { ligado: true, modo: "observacao" },
          por_tarefa: [
            { ...CLIMA, estado: "observando" },
            { ...HUMANO, percebidos: { dias: 30, mensagens: 0, conversas: [] } },
          ],
        }),
      );
      const linha = within(screen.getByTestId("jev-tarefa-humano"));
      expect(linha.queryByRole("button", { name: textoEmIndonesio("Biarkan Jev memutuskan") })).toBeNull();
      expect(linha.getByRole("button", { name: textoEmIndonesio("Beri tahu tim") })).toBeInTheDocument();
      expect(linha.getByRole("button", { name: textoEmIndonesio("Jeda tugas ini") })).toBeInTheDocument();
      expect(linha.getByRole("button", { name: textoEmIndonesio("Tetap hanya mengamati") })).toBeInTheDocument();
      // A tarefa nova diz o que o selo quer dizer — sem prometer decisão.
      expect(screen.getByTestId("jev-nova-humano")).toHaveTextContent(
        textoEmIndonesio("Dimulai otomatis dalam mode pengamatan. Tidak ada perubahan sampai kamu meminta Jev memberi tahu tim."),
      );
      // Controle: o clima, na mesma tela, decide.
      expect(
        within(screen.getByTestId("jev-tarefa-clima")).getByRole("button", { name: textoEmIndonesio("Biarkan Jev memutuskan") }),
      ).toBeInTheDocument();
    });

    it.each([
      ["humano", TAREFA_DO_PEDIDO_DE_HUMANO],
      ["opt_out", TAREFA_DO_PEDIDO_PARA_PARAR],
    ] as const)("%s: 'Avisar a equipe' pede confirmação com o efeito — e só o diálogo grava", async (id, registro) => {
      montar(
        dados({
          config: { ligado: true, modo: "observacao" },
          por_tarefa: [{ ...HUMANO, id, rotulo: registro.rotulo, oQueFaz: registro.oQueFaz }],
        }),
      );
      fireEvent.click(within(screen.getByTestId(`jev-tarefa-${id}`)).getByRole("button", { name: textoEmIndonesio("Beri tahu tim") }));
      const dialogo = await screen.findByRole("alertdialog");
      expect(dialogo).toHaveAttribute("data-tarefa", id);
      expect(within(dialogo).getByRole("heading")).toHaveTextContent(textoEmIndonesio("Beritahu tim?"));
      expect(dialogo).toHaveTextContent(traduzir(registro.aoConfirmarDecidir, "id"));
      expect(dialogo).not.toHaveTextContent(textoEmIndonesio("Deixar o Jev decidir"));
      expect(chamadas.filter((c) => c.metodo === "PATCH")).toEqual([]);
      fireEvent.click(within(dialogo).getByRole("button", { name: textoEmIndonesio("Beri tahu tim") }));
      await waitFor(() => expect(recarregar).toHaveBeenCalledTimes(1));
      expect(chamadas.filter((c) => c.metodo === "PATCH").map((c) => c.corpo)).toEqual([{ tarefa: id, estado: "decidindo" }]);
    });

    it("avisando: o selo diz 'Avisa a equipe', a frase diz o que acontece, e dá para voltar a só observar", () => {
      montar(
        dados({
          config: { ligado: true, modo: "observacao" },
          por_tarefa: [{ ...HUMANO, estado: "decidindo", novo: false, percebidos: { dias: 30, mensagens: 0, conversas: [] } }],
        }),
      );
      const linha = screen.getByTestId("jev-tarefa-humano");
      expect(linha).toHaveAttribute("data-estado", "decidindo");
      expect(linha).toHaveTextContent(textoEmIndonesio("Memberi tahu tim"));
      expect(linha).not.toHaveTextContent(/\bMemutuskan\b/);
      expect(screen.getByTestId("jev-decide-humano")).toHaveTextContent(traduzir(TAREFA_DO_PEDIDO_DE_HUMANO.aoDecidir, "id"));
      expect(within(linha).getByRole("button", { name: textoEmIndonesio("Kembali ke hanya mengamati") })).toBeInTheDocument();
    });

    /**
     * O cartão inteiro não diz "Decide" onde o Jev só avisa: com o clima
     * observando e o pedido de pessoa em "Avisar a equipe", o cliente não sente
     * nada — o selo, a frase e o `data-estado` são os de quem observa. Só a
     * linha da tarefa diz "Avisa a equipe".
     */
    it.each([
      ["com o clima observando", [{ ...CLIMA, estado: "observando" }]],
      ["sozinha", []],
    ] as const)("avisando a equipe %s, o cartão diz que o Jev observa, e não que decide", (_caso, outras) => {
      montar(
        dados({
          config: { ligado: true, modo: "observacao" },
          por_tarefa: [...outras, { ...HUMANO, estado: "decidindo", novo: false, percebidos: { dias: 30, mensagens: 0, conversas: [] } }],
        }),
      );
      expect(cartao()).toHaveAttribute("data-estado", "observando");
      expect(cartao()).not.toHaveTextContent(nomeEmIndonesio(/Sebagian keputusan|Memutuskan|Decide\b/));
      expect(screen.getByTestId("jev-tarefas").previousElementSibling).toHaveTextContent(/^Mengamati — /);
      expect(screen.getByTestId("jev-tarefa-humano")).toHaveTextContent(textoEmIndonesio("Memberi tahu tim"));
    });

    /**
     * A frase de estado do cartão é verdadeira para o que DE FATO roda. Só as
     * tarefas de pedidos rodando: não há o que comparar, e a "sua IA de sempre"
     * pode nem existir — a frase fala só do que o Jev faz nelas. Com tarefas
     * que comparam, a frase delas vale, e os pedidos ganham a sua. Decidindo em
     * parte, a frase nomeia também quem só avisa a equipe.
     */
    const PARAR = { ...HUMANO, id: "opt_out", rotulo: TAREFA_DO_PEDIDO_PARA_PARAR.rotulo, oQueFaz: TAREFA_DO_PEDIDO_PARA_PARAR.oQueFaz };
    const pedidos = (humano: "observando" | "decidindo", parar: "observando" | "decidindo" = "observando") => [
      { ...HUMANO, estado: humano, novo: false },
      { ...PARAR, estado: parar, novo: false },
    ];
    const frase = () => screen.getByTestId("jev-tarefas").previousElementSibling?.textContent ?? "";
    it.each([
      [
        "só os pedidos, observando",
        { ia: true, tarefas: [{ ...CLIMA, estado: "desligada" }, ...pedidos("observando")] },
        "observando",
        "Observando — o Jev só conta as mensagens em que o cliente faz um pedido que a regra de hoje não reconheceu. Nada muda no atendimento.",
      ],
      [
        "só os pedidos, um avisando a equipe",
        { ia: true, tarefas: [{ ...CLIMA, estado: "desligada" }, ...pedidos("decidindo")] },
        "observando",
        "Observando — o Jev conta as mensagens em que o cliente faz um pedido que a regra de hoje não reconheceu, e avisa a equipe na Central. Ele não decide nada no atendimento.",
      ],
      [
        "só os pedidos, e sem a IA de sempre",
        { ia: false, tarefas: [{ ...CLIMA, estado: "desligada" }, ...pedidos("observando", "decidindo")] },
        "observando",
        "Observando — o Jev conta as mensagens em que o cliente faz um pedido que a regra de hoje não reconheceu, e avisa a equipe na Central. Ele não decide nada no atendimento.",
      ],
      [
        "o clima observando e os pedidos observando",
        { ia: true, tarefas: [{ ...CLIMA, estado: "observando" }, ...pedidos("observando")] },
        "observando",
        "Observando — onde o Jev compara, a sua IA de sempre ainda decide: compare os dois antes de deixar o Jev decidir. Nos pedidos do cliente, ele só conta as mensagens em que a regra de hoje não reconheceu o pedido.",
      ],
      [
        "o clima observando e um pedido avisando",
        { ia: true, tarefas: [{ ...CLIMA, estado: "observando" }, ...pedidos("decidindo")] },
        "observando",
        "Observando — onde o Jev compara, a sua IA de sempre ainda decide: compare os dois antes de deixar o Jev decidir. Nos pedidos do cliente, ele conta as mensagens em que a regra de hoje não reconheceu o pedido, e avisa a equipe.",
      ],
      [
        "o clima decidindo e um pedido avisando",
        { ia: true, tarefas: [{ ...CLIMA, estado: "decidindo" }, ...pedidos("decidindo")] },
        "decidindo",
        "Decidindo em parte — cada tarefa abaixo diz se o Jev decide, só observa ou avisa a equipe nela.",
      ],
      [
        "o clima decidindo e os pedidos só observando (controle)",
        { ia: true, tarefas: [{ ...CLIMA, estado: "decidindo" }, ...pedidos("observando")] },
        "decidindo",
        "Decidindo em parte — cada tarefa abaixo diz se o Jev decide ou só observa nela.",
      ],
      [
        "só o clima, observando (controle: a frase de sempre)",
        { ia: true, tarefas: [{ ...CLIMA, estado: "observando" }] },
        "observando",
        "Observando — a sua IA de sempre ainda decide. Compare os dois antes de deixar o Jev decidir.",
      ],
    ] as const)("a frase do cartão, com %s, diz o que de fato roda", (_caso, c, estado, esperada) => {
      montar(dados({ config: { ligado: true, modo: "observacao" }, tem_ia_de_sempre: c.ia, por_tarefa: [...c.tarefas] }));
      expect(cartao()).toHaveAttribute("data-estado", estado);
      expect(frase()).toBe(traduzir(esperada, "id"));
    });

    it("com o clima decidindo, o pedido avisando conta como a parte que não decide (controle)", () => {
      montar(
        dados({
          config: { ligado: true, modo: "decide" },
          por_tarefa: [
            { ...CLIMA, estado: "decidindo" },
            { ...HUMANO, estado: "decidindo", novo: false, percebidos: { dias: 30, mensagens: 0, conversas: [] } },
          ],
        }),
      );
      expect(cartao()).toHaveAttribute("data-estado", "decidindo");
      expect(cartao()).toHaveTextContent(textoEmIndonesio("Sebagian keputusan"));
    });

    it("antes de ligar, avisar a equipe não é 'Onde ele decide'", () => {
      montar(
        dados({
          por_tarefa: [
            { ...CLIMA, estado: "observando", ao_ligar: "observando" },
            { ...HUMANO, estado: "decidindo", ao_ligar: "decidindo", novo: false },
          ],
        }),
      );
      expect(screen.getByTestId("jev-ao-ligar-humano")).toHaveTextContent(textoEmIndonesio("(Memberi tahu tim)"));
      expect(screen.getByTestId("jev-ao-ligar")).not.toHaveTextContent(/Untuk tugas yang diputuskan Jev/);
      expect(screen.getByTestId("jev-ao-ligar")).toHaveTextContent(/Jika hanya mengamati/);
    });

    /**
     * O worker só pergunta os pedidos onde o atendimento automático rodaria. Numa
     * empresa em que ele não roda em número nenhum — ninguém no ar sem pausa, ou
     * o atendimento com um sistema de fora —, "Só observa" com "nenhuma
     * mensagem" seria para sempre: a tarefa diz "Não roda", e por quê.
     */
    it.each([
      ["ninguem_no_ar", /tidak ada layanan otomatis yang aktif.*Jev hanya dipanggil saat AI agent akan membalas/, true],
      ["externo", /percakapan perusahaan ini ditangani sistem eksternal/, false],
    ] as const)("sem atendimento automático (%s): 'Não roda' com o motivo, sem contar nem avisar", (motivo, frase, comLink) => {
      montar(
        dados({
          config: { ligado: true, modo: "observacao" },
          por_tarefa: [
            { ...CLIMA, estado: "observando" },
            { ...HUMANO, sem_atendente: motivo, percebidos: { dias: 30, mensagens: 0, conversas: [] } },
          ],
        }),
      );
      const linha = screen.getByTestId("jev-tarefa-humano");
      expect(linha).toHaveTextContent(textoEmIndonesio("Tidak berjalan"));
      expect(linha).not.toHaveTextContent(textoEmIndonesio("Só observa"));
      const porQue = screen.getByTestId("jev-sem-atendente-humano");
      expect(porQue).toHaveTextContent(frase);
      expect(within(porQue).queryAllByRole("link").map((l) => l.getAttribute("href"))).toEqual(comLink ? ["/app/ai/agents"] : []);
      // Nada do que só vale rodando: nem a contagem, nem "começou observando", nem avisar.
      expect(screen.queryByTestId("jev-percebidos-humano")).toBeNull();
      expect(screen.queryByTestId("jev-nova-humano")).toBeNull();
      expect(within(linha).queryByRole("button", { name: textoEmIndonesio("Beri tahu tim") })).toBeNull();
      // Parada, ela não observa nada: "Manter só observando" prometeria o contrário.
      expect(within(linha).queryByRole("button", { name: textoEmIndonesio("Tetap hanya mengamati") })).toBeNull();
      expect(within(linha).getByRole("button", { name: textoEmIndonesio("Jeda tugas ini") })).toBeInTheDocument();
      // A tarefa parada não entra na frase do cartão: só o clima roda.
      expect(screen.getByTestId("jev-tarefas").previousElementSibling).toHaveTextContent(
        textoEmIndonesio("Mengamati - AI kamu yang biasa masih memutuskan. Bandingkan keduanya sebelum membiarkan Jev memutuskan."),
      );
    });

    it("sem atendimento automático e só os pedidos ligados: o cartão diz que nada está rodando", () => {
      montar(
        dados({
          config: { ligado: true, modo: "observacao" },
          por_tarefa: [
            { ...CLIMA, estado: "desligada" },
            { ...HUMANO, sem_atendente: "ninguem_no_ar" },
            { ...HUMANO, id: "opt_out", rotulo: TAREFA_DO_PEDIDO_PARA_PARAR.rotulo, sem_atendente: "ninguem_no_ar" },
          ],
        }),
      );
      expect(cartao()).toHaveAttribute("data-estado", "em_pausa");
      expect(cartao()).toHaveTextContent(/Aktif, tetapi belum ada tugas berjalan sehingga Jev belum mengevaluasi apa pun\. Periksa keterangan "Tidak berjalan" di bawah atau aktifkan lagi tugas yang dijeda\./);
    });

    it("controle: com quem atenda, a mesma tarefa só observa, conta e oferece avisar", () => {
      montar(
        dados({
          config: { ligado: true, modo: "observacao" },
          por_tarefa: [{ ...HUMANO, sem_atendente: null, percebidos: { dias: 30, mensagens: 0, conversas: [] } }],
        }),
      );
      const linha = screen.getByTestId("jev-tarefa-humano");
      expect(linha).toHaveTextContent(textoEmIndonesio("Hanya mengamati"));
      expect(screen.queryByTestId("jev-sem-atendente-humano")).toBeNull();
      expect(screen.getByTestId("jev-percebidos-humano")).toBeInTheDocument();
      expect(screen.getByTestId("jev-nova-humano")).toBeInTheDocument();
      expect(within(linha).getByRole("button", { name: textoEmIndonesio("Beri tahu tim") })).toBeInTheDocument();
    });

    /**
     * A frase de ANTES de ligar é verdadeira para o que vai rodar, como a do
     * cartão ligado: nos pedidos não há IA de sempre nem o que comparar, e com
     * só eles rodando (o clima pausado) a frase de comparar era falsa por
     * inteiro — sem a IA principal, contradizia a frase seguinte.
     */
    const ANTES_OBSERVA = "Onde ele só observa, a sua IA de sempre continua decidindo, e você compara os dois antes de deixar o Jev decidir.";
    const ANTES_DECIDE =
      "Onde ele decide, vale a escolha que você fez antes de desligá-lo; onde só observa, a sua IA de sempre continua decidindo, e você compara os dois antes de deixar o Jev decidir.";
    const PEDIDOS_OBSERVAM = "Nos pedidos do cliente, o Jev só conta as mensagens em que a regra de hoje não reconheceu o pedido — nada muda no atendimento.";
    const PEDIDOS_AVISAM =
      "Nos pedidos do cliente, o Jev conta as mensagens em que a regra de hoje não reconheceu o pedido e avisa a equipe na Central — ele não decide nada no atendimento.";
    const RELIGAR = "As tarefas pausadas continuam assim: depois de ligar o Jev, religue-as na lista que aparece aqui.";
    const SEM_IA_RELIGADO = "Sem uma IA principal, o clima religado volta decidindo sozinho: não há com quem comparar nem quem cubra uma falha do Jev.";
    type AoLigar = "observando" | "decidindo" | "desligada";
    const aoLigar = (clima: AoLigar, humano: AoLigar, parar: AoLigar, extra: { semAtendente?: boolean } = {}) => [
      { ...CLIMA, estado: clima, ao_ligar: clima },
      { ...HUMANO, estado: humano, ao_ligar: humano, novo: false, ...(extra.semAtendente ? { sem_atendente: "ninguem_no_ar" as const } : {}) },
      { ...PARAR, estado: parar, ao_ligar: parar, novo: false, ...(extra.semAtendente ? { sem_atendente: "ninguem_no_ar" as const } : {}) },
    ];
    it.each([
      ["só os pedidos, observando (o clima pausado)", true, aoLigar("desligada", "observando", "observando"), [PEDIDOS_OBSERVAM, RELIGAR]],
      ["só os pedidos, um avisando", true, aoLigar("desligada", "decidindo", "observando"), [PEDIDOS_AVISAM, RELIGAR]],
      ["só os pedidos, sem a IA de sempre", false, aoLigar("desligada", "observando", "observando"), [PEDIDOS_OBSERVAM, RELIGAR, SEM_IA_RELIGADO]],
      ["o clima observando e os pedidos observando", true, aoLigar("observando", "observando", "observando"), [ANTES_OBSERVA, PEDIDOS_OBSERVAM]],
      ["o clima decidindo e um pedido avisando", true, aoLigar("decidindo", "observando", "decidindo"), [ANTES_DECIDE, PEDIDOS_AVISAM]],
      ["o clima observando e os pedidos sem quem atenda", true, aoLigar("observando", "observando", "decidindo", { semAtendente: true }), [ANTES_OBSERVA]],
    ] as const)("antes de ligar, com %s, a frase diz o que vai rodar", (_caso, ia, tarefas, frases) => {
      montar(dados({ tem_ia_de_sempre: ia, por_tarefa: [...tarefas] }));
      const texto = screen.getByTestId("jev-ao-ligar").textContent?.replace(/\s+/g, " ").trim() ?? "";
      expect(texto).toBe(frases.map((frase) => traduzir(frase, "id")).join(" "));
    });

    it("antes de ligar, a tarefa de pedido que não vai rodar diz por quê — e a que vai rodar não (controle)", () => {
      montar(dados({ por_tarefa: [...aoLigar("observando", "observando", "observando", { semAtendente: true })] }));
      expect(screen.getByTestId("jev-ao-ligar-humano")).toHaveTextContent(textoEmIndonesio("(Tidak berjalan)"));
      expect(screen.getByTestId("jev-ao-ligar-sem-atendente-humano")).toHaveTextContent(
        /Belum berjalan karena tidak ada layanan otomatis yang aktif\. Jev hanya dipanggil saat AI agent akan membalas\. Publikasikan AI agent pada nomor tertentu atau aktifkan kembali AI agent yang dijeda di menu AI agent\./,
      );
      expect(screen.queryByTestId("jev-ao-ligar-sem-atendente-clima")).toBeNull();
      cleanup();
      montar(dados({ por_tarefa: [...aoLigar("observando", "observando", "observando")] }));
      expect(screen.queryByTestId("jev-ao-ligar-sem-atendente-humano")).toBeNull();
    });

    it("antes de ligar, só o clima observando: a frase de sempre, sem a dos pedidos (controle)", () => {
      montar(dados({ por_tarefa: [{ ...CLIMA, estado: "observando", ao_ligar: "observando" }] }));
      expect(screen.getByTestId("jev-ao-ligar").textContent?.replace(/\s+/g, " ").trim()).toBe(traduzir(ANTES_OBSERVA, "id"));
    });

    it("fala espanhol com quem escolheu espanhol, no singular e no plural", () => {
      montar(
        dados({
          config: { ligado: true, modo: "observacao" },
          por_tarefa: [{ ...HUMANO, percebidos: { dias: 30, mensagens: 1, conversas: [conversa(1)] } }],
        }),
        { idioma: "es" },
      );
      expect(screen.getByTestId("jev-percebidos-humano")).toHaveTextContent(
        textoEmIndonesio("En los últimos 30 días, Jev detectó 1 mensaje que pide hablar con una persona en el que la regla de hoy no reconoció el pedido."),
      );
      expect(screen.getByTestId("jev-tarefa-humano")).toHaveTextContent(textoEmIndonesio("Detectar pedidos de hablar con una persona"));
      cleanup();
      // A frase é traduzida INTEIRA, no plural também — nenhum pedaço em português.
      montar(
        dados({
          config: { ligado: true, modo: "observacao" },
          por_tarefa: [{ ...HUMANO, percebidos: { dias: 30, mensagens: 7, conversas: [conversa(1)] } }],
        }),
        { idioma: "es" },
      );
      expect(screen.getByTestId("jev-percebidos-humano")).toHaveTextContent(
        textoEmIndonesio("En los últimos 30 días, Jev detectó 7 mensajes que piden hablar con una persona en los que la regla de hoy no reconoció el pedido."),
      );
      // O número segue em destaque, onde a tradução o pôs.
      expect(within(screen.getByTestId("jev-percebidos-humano")).getByText(textoEmIndonesio("7"))).toHaveClass("font-medium");
      cleanup();
      // E o zero, com a frase própria dele, também inteira.
      montar(
        dados({
          config: { ligado: true, modo: "observacao" },
          por_tarefa: [{ ...HUMANO, percebidos: { dias: 30, mensagens: 0, conversas: [] } }],
        }),
        { idioma: "es" },
      );
      expect(screen.getByTestId("jev-percebidos-humano")).toHaveTextContent(
        textoEmIndonesio("En los últimos 30 días, Jev todavía no detectó ningún mensaje que pida hablar con una persona en el que la regla de hoy no haya reconocido el pedido."),
      );
    });
  });

  it("o roteador diz que concordar é levar ao mesmo agente", () => {
    const ROTEADOR = { id: "roteador", ponto: "intent_router", rotulo: "Escolher qual agente atende", oQueFaz: "Escolhe.", estado: "observando", novo: false } as const;
    montar(dados({ config: { ligado: true, modo: "observacao" }, por_tarefa: [{ ...ROTEADOR, observacao: { dias: 30, comparadas: 4, concordaram: 3 } }] }));
    expect(screen.getByTestId("jev-concordancia-roteador")).toHaveTextContent(/mengarahkan pelanggan ke AI agent yang sama pada 3 dari 4/);
  });

  it("pausar uma tarefa só: a nova (que começou sozinha) e o clima, cada um pela tarefa — o Jev segue ligado", async () => {
    montar(
      dados({
        config: { ligado: true, modo: "observacao" },
        por_tarefa: [{ ...CLIMA, estado: "observando" }, NOVA],
      }),
    );
    const pausar = within(screen.getByTestId("jev-tarefa-manipulacao")).getByRole("button", {
      name: textoEmIndonesio("Jeda tugas ini"),
    });
    fireEvent.click(pausar);
    await waitFor(() => expect(recarregar).toHaveBeenCalledTimes(1));
    fireEvent.click(
      within(screen.getByTestId("jev-tarefa-clima")).getByRole("button", { name: textoEmIndonesio("Jeda tugas ini") }),
    );
    await waitFor(() => expect(recarregar).toHaveBeenCalledTimes(2));
    // "Desligada" não tem nome no `modo`: o clima também vai pela tarefa.
    expect(chamadas.map((c) => c.corpo)).toEqual([
      { tarefa: "manipulacao", estado: "desligada" },
      { tarefa: "clima", estado: "desligada" },
    ]);
  });

  /**
   * O clima observando e a manipulação decidindo: o cartão dizia "Decidindo —
   * o Jev mede primeiro, e a sua IA de sempre só entra se ele não responder",
   * falso para as duas (uma só observa; na outra a IA de sempre segue
   * decidindo e o Jev só soma).
   */
  it("decidindo numa tarefa e observando noutra: o cartão não fala por todas, e cada linha diz o que é decidir nela", () => {
    montar(
      dados({
        config: { ligado: true, modo: "observacao" },
        por_tarefa: [
          { ...CLIMA, estado: "observando" },
          { ...NOVA, estado: "decidindo", novo: false },
        ],
      }),
    );
    expect(cartao()).toHaveAttribute("data-estado", "decidindo");
    expect(screen.getByText(textoEmIndonesio("Sebagian keputusan"))).toBeInTheDocument();
    expect(within(cartao().firstElementChild as HTMLElement).queryByText(textoEmIndonesio("Memutuskan"))).toBeNull();
    expect(cartao()).toHaveTextContent(textoEmIndonesio("Memutuskan sebagian - setiap tugas di bawah menyatakan apakah Jev memutuskan atau hanya mengamati saja."));
    expect(screen.queryByText(/Jev mengukur terlebih dahulu/i)).toBeNull();
    // Sem "a sua IA segue decidindo" ao lado do selo "Decide": o verbo era o mesmo para os dois.
    expect(screen.getByTestId("jev-decide-manipulacao")).toHaveTextContent(
      textoEmIndonesio("Peringatan Jev kini digabungkan dengan AI utama. Peringatan yang lebih kuat dipakai"),
    );
    expect(screen.queryByTestId("jev-decide-clima")).toBeNull();
  });

  it("as duas decidindo: selo inteiro, e o clima diz que o Jev mede primeiro — só na linha dele", () => {
    montar(
      dados({
        config: { ligado: true, modo: "decide" },
        por_tarefa: [
          { ...CLIMA, estado: "decidindo" },
          { ...NOVA, estado: "decidindo", novo: false },
        ],
      }),
    );
    expect(within(cartao().firstElementChild as HTMLElement).getByText(textoEmIndonesio("Memutuskan"))).toBeInTheDocument();
    expect(screen.getByTestId("jev-decide-clima")).toHaveTextContent(
      textoEmIndonesio("Jev mengukur terlebih dahulu; AI utama kamu hanya akan turun tangan jika tidak merespons."),
    );
    expect(screen.getByTestId("jev-decide-manipulacao")).not.toHaveTextContent(/mengukur terlebih dahulu/);
  });

  /**
   * A camada anti-manipulação desligada pela empresa: o turno não pergunta ao
   * Jev, e o cartão dizia "Só observa" esperando uma comparação que nunca vem.
   */
  it("tarefa parada pela camada desligada: diz que não roda, sem comparação nem 'Deixar decidir', e não faz o cartão observar", () => {
    montar(
      dados({
        config: { ligado: true, modo: "decide" },
        por_tarefa: [
          { ...CLIMA, estado: "decidindo" },
          { ...NOVA, sem_camada: true, observacao: { dias: 30, comparadas: 0, concordaram: 0 } },
        ],
      }),
    );
    const nova = screen.getByTestId("jev-tarefa-manipulacao");
    expect(nova).toHaveTextContent(textoEmIndonesio("Tidak berjalan"));
    expect(nova).not.toHaveTextContent(textoEmIndonesio("Hanya mengamati"));
    // O nome que a tela do agente mostra ("Segurança" é só o nosso), com o caminho.
    const semCamada = screen.getByTestId("jev-sem-camada-manipulacao");
    expect(semCamada).toHaveTextContent(/Belum berjalan karena pemeriksaan "Deteksi upaya memanipulasi asisten" nonaktif\. Pengaturan ini berlaku untuk seluruh perusahaan\. Buka salah satu AI agent, lalu tab "Periksa sebelum kirim" › "Sebelum asisten membaca" untuk mengaktifkannya\. Jev hanya dipanggil pada bagian yang juga memanggil AI utama\./);
    expect(semCamada).not.toHaveTextContent(/Keamanan/);
    expect(within(semCamada).getByRole("link", { name: textoEmIndonesio("Buka agent") })).toHaveAttribute("href", "/app/ai/agents");
    expect(screen.queryByTestId("jev-concordancia-manipulacao")).toBeNull();
    expect(within(nova).queryByRole("button", { name: textoEmIndonesio("Biarkan Jev memutuskan") })).toBeNull();
    // A saída de quem não a quer continua lá.
    expect(within(nova).getByRole("button", { name: textoEmIndonesio("Jeda tugas ini") })).toBeInTheDocument();
    // O clima decide; a tarefa parada não faz o selo virar "Decide em parte".
    expect(within(cartao().firstElementChild as HTMLElement).getByText(textoEmIndonesio("Memutuskan"))).toBeInTheDocument();
    expect(screen.queryByText(textoEmIndonesio("Sebagian keputusan"))).toBeNull();
    expect(jevNoPonto(dados({ config: { ligado: true }, por_tarefa: [{ ...NOVA, sem_camada: true }] }), "jailbreak_detect")).toBeNull();
  });

  it("controle: com a camada ligada, a mesma tarefa só observa e oferece decidir", () => {
    montar(dados({ config: { ligado: true, modo: "observacao" }, por_tarefa: [{ ...NOVA, sem_camada: false }] }));
    const nova = screen.getByTestId("jev-tarefa-manipulacao");
    expect(nova).toHaveTextContent(textoEmIndonesio("Hanya mengamati"));
    expect(screen.queryByTestId("jev-sem-camada-manipulacao")).toBeNull();
    expect(within(nova).getByRole("button", { name: textoEmIndonesio("Biarkan Jev memutuskan") })).toBeInTheDocument();
  });

  /**
   * O roteador numa empresa sem roteador de intenção ativo: o turno não escolhe
   * agente, e "Só observa" prometeria uma comparação que nunca vem.
   */
  it("roteador sem roteador ativo: diz que não roda e aponta onde ativar, sem comparação nem 'Deixar decidir'", () => {
    const ROTEADOR = {
      id: "roteador",
      ponto: "intent_router",
      rotulo: "Escolher qual agente atende",
      oQueFaz: "Escolhe o agente.",
      estado: "observando",
      novo: true,
    } as const;
    montar(
      dados({
        config: { ligado: true, modo: "decide" },
        por_tarefa: [
          { ...CLIMA, estado: "decidindo" },
          { ...ROTEADOR, sem_roteador: true, observacao: { dias: 30, comparadas: 0, concordaram: 0 } },
        ],
      }),
    );
    const roteador = screen.getByTestId("jev-tarefa-roteador");
    expect(roteador).toHaveTextContent(textoEmIndonesio("Tidak berjalan"));
    const semRoteador = screen.getByTestId("jev-sem-roteador-roteador");
    expect(semRoteador).toHaveTextContent(/Belum berjalan karena tidak ada router intent aktif dengan intent yang bisa dipilih Jev\. Jev hanya memilih agent yang sudah diatur router\. Aktifkan router beserta intent-nya di Router\./);
    expect(within(semRoteador).getByRole("link", { name: textoEmIndonesio("Buka router") })).toHaveAttribute("href", "/app/ai/routers");
    expect(screen.queryByTestId("jev-concordancia-roteador")).toBeNull();
    expect(within(roteador).queryByRole("button", { name: textoEmIndonesio("Biarkan Jev memutuskan") })).toBeNull();
    expect(screen.queryByText(textoEmIndonesio("Sebagian keputusan"))).toBeNull();
    expect(jevNoPonto(dados({ config: { ligado: true }, por_tarefa: [{ ...ROTEADOR, sem_roteador: true }] }), "intent_router")).toBeNull();

    // Controle: com roteador ativo, a mesma tarefa observa e oferece decidir.
    cleanup();
    montar(dados({ config: { ligado: true, modo: "observacao" }, por_tarefa: [{ ...ROTEADOR, sem_roteador: false }] }));
    const ativa = screen.getByTestId("jev-tarefa-roteador");
    expect(ativa).toHaveTextContent(textoEmIndonesio("Hanya mengamati"));
    expect(screen.queryByTestId("jev-sem-roteador-roteador")).toBeNull();
    expect(within(ativa).getByRole("button", { name: textoEmIndonesio("Biarkan Jev memutuskan") })).toBeInTheDocument();
  });

  it("tarefa nova sem observação na resposta não inventa concordância", () => {
    montar(dados({ config: { ligado: true, modo: "observacao" }, por_tarefa: [NOVA] }));
    expect(screen.queryByTestId("jev-concordancia-manipulacao")).toBeNull();
  });
});

describe("CartaoDoJev — sem a IA de sempre, as tarefas seguem com a linha delas", () => {
  const CLIMA = { id: "clima", ponto: "sentiment_classify", rotulo: "Medir o clima da conversa", oQueFaz: "Mede.", novo: false } as const;
  const NOVA = { id: "manipulacao", ponto: "jailbreak_detect", rotulo: "Perceber tentativa de manipulação", oQueFaz: "Percebe.", estado: "observando", novo: true } as const;

  /**
   * Decidindo sozinho, as linhas ficavam sem selo e sem botão: a única saída de
   * uma tarefa nova era "Desligar" o Jev inteiro — e o clima junto.
   */
  it("decidindo sozinho: o clima diz que decide sozinho e só pausa; a tarefa nova observa, com os botões dela", () => {
    montar(dados({ config: { ligado: true }, tem_ia_de_sempre: false, por_tarefa: [{ ...CLIMA, estado: "observando" }, NOVA] }));
    expect(cartao()).toHaveAttribute("data-estado", "sozinho");
    expect(cartao()).toHaveTextContent(/Jev memutuskan sendiri untuk deteksi emosi karena perusahaan belum punya AI utama untuk tugas ini\. Jev bekerja tanpa cadangan\. Perilaku tugas lainnya dijelaskan di bawah\./);
    const clima = screen.getByTestId("jev-tarefa-clima");
    expect(clima).toHaveTextContent(textoEmIndonesio("Memutuskan sendiri"));
    expect(within(clima).getByRole("button", { name: textoEmIndonesio("Jeda tugas ini") })).toBeInTheDocument();
    expect(within(clima).queryByRole("button", { name: textoEmIndonesio("Biarkan Jev memutuskan") })).toBeNull();
    expect(screen.queryByTestId("jev-concordancia")).toBeNull();
    const nova = screen.getByTestId("jev-tarefa-manipulacao");
    expect(nova).toHaveTextContent(textoEmIndonesio("Hanya mengamati"));
    expect(within(nova).getByRole("button", { name: textoEmIndonesio("Jeda tugas ini") })).toBeInTheDocument();
    expect(within(nova).getByRole("button", { name: textoEmIndonesio("Biarkan Jev memutuskan") })).toBeInTheDocument();
  });

  it("o clima pausado sem a IA de sempre avisa ANTES de religar que ele volta decidindo sozinho", () => {
    montar(dados({ config: { ligado: true }, tem_ia_de_sempre: false, por_tarefa: [{ ...CLIMA, estado: "desligada" }, NOVA] }));
    expect(screen.getByTestId("jev-religar-clima-sozinho")).toHaveTextContent(/Tanpa AI utama, pengukuran suasana percakapan yang diaktifkan kembali akan memutuskan sendiri\. Tidak ada pembanding atau cadangan saat Jev gagal\./);
    expect(screen.getByTestId("jev-tarefa-clima")).toHaveTextContent(textoEmIndonesio("Dijeda"));
  });

  it("controle: com a IA de sempre, religar o clima não traz esse aviso", () => {
    montar(dados({ config: { ligado: true }, por_tarefa: [{ ...CLIMA, estado: "desligada" }, NOVA] }));
    expect(screen.queryByTestId("jev-religar-clima-sozinho")).toBeNull();
  });

  it("em pausa com uma tarefa que só 'Não roda': não diz que todas estão desligadas", () => {
    montar(
      dados({
        config: { ligado: true },
        por_tarefa: [
          { ...CLIMA, estado: "desligada" },
          { id: "roteador", ponto: "intent_router", rotulo: "Escolher qual agente atende", oQueFaz: "Escolhe.", estado: "observando", novo: false, sem_roteador: true },
        ],
      }),
    );
    expect(cartao()).toHaveAttribute("data-estado", "em_pausa");
    expect(cartao()).not.toHaveTextContent(/Aktif, tetapi semua tugas dijeda\. Jev belum mengukur apa pun sampai kamu mengaktifkan lagi salah satu tugas di bawah\./);
    expect(cartao()).toHaveTextContent(/Aktif, tetapi belum ada tugas berjalan sehingga Jev belum mengevaluasi apa pun\. Periksa keterangan "Tidak berjalan" di bawah atau aktifkan lagi tugas yang dijeda\./);
  });
});


describe("modo independente do roteador", () => {
  const comRoteador = (podeEditar = true, temIa = true) => dados({
    config: { ligado: true, modo_roteador: "comparacao" }, pode_editar: podeEditar, roteador_tem_ia_de_sempre: temIa,
    por_tarefa: [{ id: "roteador", ponto: "intent_router", rotulo: "Escolher qual agente atende",
      oQueFaz: "Escolhe.", estado: "decidindo", novo: false }],
  });

  it("explica o modo independente no cartão e no seletor do modelo, sem afirmar cobrança paralela", () => {
    const d = comRoteador();
    d.config.modo_roteador = "sob_demanda";
    montar(d);
    expect(screen.getByTestId("jev-decide-roteador")).toHaveTextContent(textoEmIndonesio("AI utama hanya bertindak jika terjadi kegagalan"));
    expect(screen.getByTestId("jev-decide-roteador")).not.toHaveTextContent(textoEmIndonesio("nunca só o Jev"));
    expect(jevNoPonto(d, "intent_router")).toEqual({ decide: "O Jev escolhe primeiro. A IA de sempre só entra em caso de falha, baixa confiança ou intenção inválida." });
  });

  it("oferece comparar ou chamar a reserva sob demanda, e grava a escolha", async () => {
    montar(comRoteador());
    const modo = screen.getByLabelText(textoEmIndonesio("Cara router menghubungi AI"));
    expect(modo).toHaveValue("comparacao");
    fireEvent.change(modo, { target: { value: "sob_demanda" } });
    await waitFor(() => expect(chamadas.some((c) => c.metodo === "PATCH")).toBe(true));
    expect(chamadas.find((c) => c.metodo === "PATCH")?.corpo).toEqual({ modo_roteador: "sob_demanda" });
    expect(screen.getByRole("link", { name: textoEmIndonesio("Lihat hasil penyaluran") })).toHaveAttribute("href", "/app/ai/runs?tab=roteamento");
  });

  it("sem a IA de sempre (decisão B), a opção sob demanda não liga, e o cartão diz por quê", () => {
    montar(comRoteador(true, false));
    const modo = screen.getByLabelText(textoEmIndonesio("Cara router menghubungi AI"));
    expect(within(modo).getByRole("option", { name: textoEmIndonesio("Jev; AI biasa hanya sebagai cadangan") })).toBeDisabled();
    expect(screen.getByTestId("jev-modo-roteador-sem-ia")).toHaveTextContent(textoEmIndonesio("Tanpa AI utama kamu, Jev tidak bisa memilih agen sendiri"));
  });

  it("sem a IA de sempre, um sob demanda gravado antes vale comparação: o seletor e a frase do cartão dizem isso", () => {
    const d = comRoteador(true, false);
    d.config.modo_roteador = "sob_demanda";
    montar(d);
    expect(screen.getByLabelText(textoEmIndonesio("Cara router menghubungi AI"))).toHaveValue("comparacao");
    expect(jevNoPonto(d, "intent_router")).not.toEqual({ decide: expect.stringContaining("escolhe primeiro") });
  });

  it("quem só consulta vê o modo, mas não o altera", () => {
    montar(comRoteador(false));
    expect(screen.getByLabelText(textoEmIndonesio("Cara router menghubungi AI"))).toBeDisabled();
  });
});

/**
 * A resposta ao follow-up SÓ OBSERVA nesta versão: a saída dela move o cliente
 * no fluxo. O cartão mostra a concordância (a mesma saída, em respostas), diz
 * por que não há "Deixar o Jev decidir" — e não oferece o botão —, e diz "Não
 * roda" onde nenhum follow-up publicado tem o passo "Classificar (IA)".
 */
describe("CartaoDoJev — a tarefa do follow-up, que só observa", () => {
  const CLIMA = { id: "clima", ponto: "sentiment_classify", rotulo: "Medir o clima da conversa", oQueFaz: "Mede.", novo: false } as const;
  const FOLLOWUP = {
    id: "followup",
    ponto: "followup_classify",
    rotulo: TAREFA_DO_FOLLOWUP.rotulo,
    oQueFaz: TAREFA_DO_FOLLOWUP.oQueFaz,
    estado: "observando",
    novo: true,
    sem_fluxo: false,
    observacao: { dias: 30, comparadas: 4, concordaram: 3 },
  } as const;
  const HUMANO = {
    id: "humano",
    ponto: null,
    rotulo: TAREFA_DO_PEDIDO_DE_HUMANO.rotulo,
    oQueFaz: TAREFA_DO_PEDIDO_DE_HUMANO.oQueFaz,
    estado: "observando",
    novo: false,
    sem_atendente: null,
    percebidos: { dias: 30, mensagens: 0, conversas: [] as Array<{ href: string; em: string }> },
  } as const;

  it("observando: a concordância é a mesma saída, diz por que não há o botão, e só as saídas de quem não a quer", () => {
    montar(dados({ config: { ligado: true, modo: "observacao" }, por_tarefa: [{ ...CLIMA, estado: "observando" }, FOLLOWUP] }));
    const linha = screen.getByTestId("jev-tarefa-followup");
    expect(linha).toHaveTextContent(textoEmIndonesio("Hanya mengamati"));
    expect(screen.getByTestId("jev-concordancia-followup")).toHaveTextContent(
      textoEmIndonesio("Dalam 30 hari, Jev dan AI utama kamu memasukkan balasan pelanggan dalam keluaran alur yang sama 3 dari 4 pesan."),
    );
    expect(screen.getByTestId("jev-concordancia-numeros-followup")).toHaveTextContent(textoEmIndonesio("3 dari 4"));
    expect(screen.getByTestId("jev-so-observa-followup")).toHaveTextContent(traduzir(TAREFA_DO_FOLLOWUP.soObserva, "id"));
    // "Nova" sem prometer o botão que ela não tem.
    expect(screen.getByTestId("jev-nova-followup")).toHaveTextContent(textoEmIndonesio("Memulai sendiri, hanya mengamati: tidak ada perubahan untuk pelanggan."));
    expect(screen.getByTestId("jev-nova-followup")).not.toHaveTextContent(/memutuskan/);
    expect(within(linha).queryByRole("button", { name: textoEmIndonesio("Biarkan Jev memutuskan") })).toBeNull();
    expect(within(linha).getByRole("button", { name: textoEmIndonesio("Tetap hanya mengamati") })).toBeInTheDocument();
    expect(within(linha).getByRole("button", { name: textoEmIndonesio("Jeda tugas ini") })).toBeInTheDocument();
    // O clima segue oferecendo decidir, e a frase do cartão fala dele (controle).
    expect(within(screen.getByTestId("jev-tarefa-clima")).getByRole("button", { name: textoEmIndonesio("Biarkan Jev memutuskan") })).toBeInTheDocument();
    expect(screen.getByTestId("jev-tarefas").previousElementSibling).toHaveTextContent(
      textoEmIndonesio("Mengamati - AI kamu yang biasa masih memutuskan. Bandingkan keduanya sebelum membiarkan Jev memutuskan."),
    );
    // No cartão do ponto: o Jev observa, o modelo decide.
    expect(jevNoPonto(dados({ config: { ligado: true }, por_tarefa: [FOLLOWUP] }), "followup_classify")).toBe("observacao");
  });

  it("só ela compara: a frase do cartão não promete deixar o Jev decidir", () => {
    montar(dados({ config: { ligado: true, modo: "observacao" }, por_tarefa: [{ ...CLIMA, estado: "desligada" }, FOLLOWUP] }));
    const frase = screen.getByTestId("jev-tarefas").previousElementSibling;
    expect(frase).toHaveTextContent(textoEmIndonesio("Mengamati — AI kamu yang biasa memutuskan, dan Jev hanya dibandingkan dengannya."));
    expect(frase).not.toHaveTextContent(/membiarkan Jev memutuskan/);
  });

  it.each([
    [
      "observando",
      "Observando — onde o Jev compara, a sua IA de sempre decide, e ele só é comparado com ela. Nos pedidos do cliente, ele só conta as mensagens em que a regra de hoje não reconheceu o pedido.",
    ],
    [
      "decidindo",
      "Observando — onde o Jev compara, a sua IA de sempre decide, e ele só é comparado com ela. Nos pedidos do cliente, ele conta as mensagens em que a regra de hoje não reconheceu o pedido, e avisa a equipe.",
    ],
  ] as const)("ela e um pedido %s: a frase diz o que cada uma faz, sem o botão que não há", (estadoDoPedido, esperada) => {
    montar(
      dados({
        config: { ligado: true, modo: "observacao" },
        por_tarefa: [{ ...CLIMA, estado: "desligada" }, FOLLOWUP, { ...HUMANO, estado: estadoDoPedido }],
      }),
    );
    expect(screen.getByTestId("jev-tarefas").previousElementSibling).toHaveTextContent(traduzir(esperada, "id"));
  });

  it("sem follow-up publicado com o passo: diz que não roda e aponta onde publicar, sem comparação nem o porquê de só observar", () => {
    montar(
      dados({
        config: { ligado: true, modo: "observacao" },
        por_tarefa: [{ ...CLIMA, estado: "observando" }, { ...FOLLOWUP, sem_fluxo: true, observacao: { dias: 30, comparadas: 0, concordaram: 0 } }],
      }),
    );
    const linha = screen.getByTestId("jev-tarefa-followup");
    expect(linha).toHaveTextContent(textoEmIndonesio("Tidak berjalan"));
    expect(linha).not.toHaveTextContent(textoEmIndonesio("Hanya mengamati"));
    const semFluxo = screen.getByTestId("jev-sem-fluxo-followup");
    expect(semFluxo).toHaveTextContent(textoEmIndonesio("Belum ada follow-up terpublikasi dengan langkah “Klasifikasi (AI)”"));
    expect(within(semFluxo).getByRole("link", { name: textoEmIndonesio("Buka tindak lanjut") })).toHaveAttribute("href", "/app/ai/followups");
    expect(screen.queryByTestId("jev-concordancia-followup")).toBeNull();
    expect(screen.queryByTestId("jev-so-observa-followup")).toBeNull();
    expect(screen.queryByTestId("jev-nova-followup")).toBeNull();
    expect(within(linha).getByRole("button", { name: textoEmIndonesio("Jeda tugas ini") })).toBeInTheDocument();
    expect(jevNoPonto(dados({ config: { ligado: true }, por_tarefa: [{ ...FOLLOWUP, sem_fluxo: true }] }), "followup_classify")).toBeNull();
  });

  it("antes de ligar: sem follow-up que classifique, diz que não roda e por quê — e a frase não promete decidir", () => {
    montar(
      dados({
        por_tarefa: [
          { ...CLIMA, estado: "desligada", ao_ligar: "desligada" },
          { ...FOLLOWUP, estado: "desligada", ao_ligar: "observando", novo: false },
        ],
      }),
    );
    expect(screen.getByTestId("jev-ao-ligar-followup")).toHaveTextContent(textoEmIndonesio("(Hanya mengamati)"));
    expect(screen.queryByTestId("jev-ao-ligar-sem-fluxo-followup")).toBeNull();
    expect(screen.getByTestId("jev-ao-ligar").textContent?.replace(/\s+/g, " ").trim()).toBe(
      [traduzir("Onde ele só observa, a sua IA de sempre continua decidindo.", "id"), traduzir("As tarefas pausadas continuam assim: depois de ligar o Jev, religue-as na lista que aparece aqui.", "id")].join(" "),
    );

    cleanup();
    montar(
      dados({
        por_tarefa: [
          { ...CLIMA, estado: "desligada", ao_ligar: "observando" },
          { ...FOLLOWUP, estado: "desligada", ao_ligar: "observando", novo: false, sem_fluxo: true },
        ],
      }),
    );
    expect(screen.getByTestId("jev-ao-ligar-followup")).toHaveTextContent(textoEmIndonesio("(Tidak berjalan)"));
    const semFluxoAoLigar = screen.getByTestId("jev-ao-ligar-sem-fluxo-followup");
    expect(semFluxoAoLigar).toHaveTextContent(/Belum berjalan\. Belum ada follow-up terpublikasi dengan langkah “Klasifikasi \(AI\)” dan minimal dua keluaran\. Jev hanya membaca balasan pelanggan di langkah saat AI utama memilih keluaran\. Publikasikan alur dengan langkah tersebut di Follow-up\./);
    // O caminho para resolver, antes de ligar também — é a primeira impressão de quem ainda não publicou.
    expect(within(semFluxoAoLigar).getByRole("link", { name: textoEmIndonesio("Buka tindak lanjut") })).toHaveAttribute(
      "href",
      "/app/ai/followups",
    );
    // O clima observa e pode decidir: a frase de sempre (controle).
    expect(screen.getByTestId("jev-ao-ligar")).toHaveTextContent(
      textoEmIndonesio("Jika hanya mengamati, AI utama kamu terus memutuskan, dan kamu membandingkan keduanya sebelum membiarkan Jev memutuskan."),
    );
  });

  it("em espanhol, o porquê de só observar e o 'Não roda' saem em frase inteira", () => {
    montar(
      dados({
        config: { ligado: true, modo: "observacao" },
        por_tarefa: [{ ...CLIMA, estado: "observando" }, FOLLOWUP, { ...FOLLOWUP, id: "followup_2", ponto: null, sem_fluxo: true }],
      }),
      { idioma: "es" },
    );
    expect(screen.getByTestId("jev-so-observa-followup")).toHaveTextContent(/^En esta versión, Jev solo observa esta tarea/);
    expect(screen.getByTestId("jev-sem-fluxo-followup_2")).toHaveTextContent(/^No se ejecuta ahora: ningún seguimiento publicado/);
    expect(screen.getByTestId("jev-concordancia-followup")).toHaveTextContent(/pusieron la respuesta del cliente en la misma salida del flujo en 3 de 4 mensajes\./);
  });
});

describe("CartaoDoJev — o aviso da área da saúde (DEC-012 #2)", () => {
  it("avisa quem é da área da saúde que o dado é sensível e que o contrato da TypeSafe precisa cobri-lo", () => {
    montar(dados());
    const aviso = screen.getByTestId("jev-aviso-area-saude");
    expect(aviso).toHaveTextContent(/Jika perusahaan kamu bergerak di bidang perawatan kesehatan: pesan yang dibaca Jev mungkin berisi data kesehatan, yang dianggap sensitif oleh LGPD\. Sebelum menyalakannya, tanyakan kepada siapa pun yang menangani LGPD perusahaan apakah kontrak TypeSafe mencakup data semacam itu\./);
    expect(aviso).toHaveTextContent(/Jika perusahaan kamu bergerak di bidang perawatan kesehatan: pesan yang dibaca Jev mungkin berisi data kesehatan, yang dianggap sensitif oleh LGPD\. Sebelum menyalakannya, tanyakan kepada siapa pun yang menangani LGPD perusahaan apakah kontrak TypeSafe mencakup data semacam itu\./);
    expect(aviso).toHaveTextContent(/Jika perusahaan kamu bergerak di bidang perawatan kesehatan: pesan yang dibaca Jev mungkin berisi data kesehatan, yang dianggap sensitif oleh LGPD\. Sebelum menyalakannya, tanyakan kepada siapa pun yang menangani LGPD perusahaan apakah kontrak TypeSafe mencakup data semacam itu\./);
  });
});
