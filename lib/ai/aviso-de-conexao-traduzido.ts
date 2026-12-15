/** Só os modelos do sistema são traduzidos; nomes e avisos livres são preservados. */
export function avisoDeConexaoTraduzido(
  item: { kind: string; ref_kind: string | null; title: string; body: string | null },
  t: (texto: string) => string,
): { title: string; body: string | null } {
  if (
    item.ref_kind !== "channel_session" ||
    !["qr_rescan", "channel_number_alert"].includes(item.kind)
  ) {
    return { title: item.title, body: item.body };
  }
  const modelos = [
    {
      padrao: /^WhatsApp "([\s\S]*)" desconectado — precisa escanear o QR de novo$/,
      titulo: 'WhatsApp "{nome}" desconectado — precisa escanear o QR de novo',
    },
    {
      padrao: /^WhatsApp "([\s\S]*)" fora do ar \((FAILED|STOPPED)\)$/,
      titulo: 'WhatsApp "{nome}" fora do ar ({status})',
    },
    {
      padrao: /^Conexão "([\s\S]*)": o servidor de WhatsApp recusou a chave de acesso$/,
      titulo: 'Conexão "{nome}": o servidor de WhatsApp recusou a chave de acesso',
    },
    {
      padrao: /^Não foi possível verificar a conexão "([\s\S]*)"$/,
      titulo: 'Não foi possível verificar a conexão "{nome}"',
    },
  ];
  for (const modelo of modelos) {
    const captura = modelo.padrao.exec(item.title);
    if (!captura) continue;
    const nome = captura[1] === "sem nome" ? t("sem nome") : captura[1]!;
    const title = t(modelo.titulo).replace(/\{(nome|status)\}/g, (_, campo: string) =>
      campo === "nome" ? nome : (captura[2] ?? ""),
    );
    const corpos = [
      "Enquanto isso não acontecer, nenhuma mensagem entra nem sai por esta conexão.",
      "Nenhuma mensagem entra nem sai por esta conexão até ela voltar.",
      "Escanear o QR não resolve: a chave que o CRM usa para falar com o servidor de WhatsApp não confere com a que o servidor espera. Enquanto isso durar, nenhuma mensagem entra nem sai por NENHUMA conexão. Quem cuida do servidor precisa conferir a WAHA_API_KEY do .env e recriar o contêiner do WhatsApp.",
    ];
    return { title, body: item.body && corpos.includes(item.body) ? t(item.body) : item.body };
  }
  return { title: item.title, body: item.body };
}
