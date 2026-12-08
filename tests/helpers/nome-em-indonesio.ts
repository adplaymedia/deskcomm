import { readFileSync } from "node:fs";

const catalogo = JSON.parse(readFileSync("lib/i18n/traducoes/id.json", "utf8")) as Record<string, string>;
const cache = new Map<string, RegExp>();
const escapar = (texto: string) => texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const padraoTraduzido = (texto: string) => texto.split(/(\{\{?[A-Za-z_0-9][A-Za-z0-9_]*\}?\})/g)
  .map((parte) => /^\{/.test(parte) ? "[\\s\\S]+?" : escapar(parte)).join("");

export function nomeEmIndonesio(padrao: RegExp): RegExp {
  const chave = padrao.source + "\0" + padrao.flags;
  const existente = cache.get(chave);
  if (existente) return existente;
  const opcoes = Object.entries(catalogo)
    .filter(([origem]) => { padrao.lastIndex = 0; return padrao.test(origem); })
    .map(([, traducao]) => padraoTraduzido(traducao));
  if (opcoes.length === 0) {
    const origem = padrao.source.replace(/^\^/, "").replace(/\$$/, "").replace(/\\([()])/g, "$1");
    const texto = textoEmIndonesio(origem);
    if (texto === origem) throw new Error(`Nenhuma tradução para ${padrao}`);
    opcoes.push(padraoTraduzido(texto));
  }
  const inicio = padrao.source.startsWith("^") ? "^" : "";
  const fim = padrao.source.endsWith("$") ? "$" : "";
  const traduzido = new RegExp(inicio + "(?:" + [...new Set(opcoes)].join("|") + ")" + fim, padrao.ignoreCase ? "i" : "");
  cache.set(chave, traduzido);
  return traduzido;
}

const textos = new Map<string, string>();

export function textoEmIndonesio(texto: string): string;
export function textoEmIndonesio(texto: RegExp): RegExp;
export function textoEmIndonesio(texto: string | RegExp): string | RegExp {
  if (texto instanceof RegExp) return nomeEmIndonesio(texto);
  const conhecido = textos.get(texto);
  if (conhecido !== undefined) return conhecido;
  if (catalogo[texto]) return catalogo[texto];
  for (const [origem, traducao] of Object.entries(catalogo)) {
    const nomes = [...origem.matchAll(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g)].map((m) => m[1]!);
    if (nomes.length === 0 || origem.replace(/\{[^}]+\}/g, "").replace(/[^A-Za-zÀ-ÿ]/g, "").length < 3) continue;
    const partes = origem.split(/\{[A-Za-z_][A-Za-z0-9_]*\}/g).map(escapar);
    const encontrado = texto.match(new RegExp("^" + partes.join("([\\s\\S]*?)") + "$"));
    if (!encontrado) continue;
    const resultado = nomes.reduce((resultado, nome, indice) => resultado.replaceAll("{" + nome + "}", encontrado[indice + 1]!), traducao);
    textos.set(texto, resultado);
    return resultado;
  }
  if (texto.length >= 10) {
    const opcoes = [...new Set(Object.entries(catalogo).filter(([origem]) => origem.includes(texto) && !origem.includes("{")).map(([, valor]) => valor))];
    if (opcoes.length === 1) return opcoes[0]!;
  }
  const numero = texto.match(/^(\d+)(.*)$/);
  if (numero && /[A-Za-zÀ-ÿ]/.test(numero[2]!)) {
    const entrada = Object.entries(catalogo).find(([origem]) => {
      const modelo = origem.match(/^\{[A-Za-z_][A-Za-z0-9_]*\}(.*)$/);
      return modelo && modelo[1]!.startsWith(numero[2]!) && !/\{/.test(modelo[1]!);
    });
    if (entrada) {
      const resultado = entrada[1].replace(/\{[A-Za-z_][A-Za-z0-9_]*\}/, numero[1]!);
      textos.set(texto, resultado);
      return resultado;
    }
  }
  const rotulo = texto.match(/^(.+?): (.+)$/);
  if (rotulo && catalogo[rotulo[1]!]) return catalogo[rotulo[1]!] + ": " + rotulo[2];
  const prefixo = Object.entries(catalogo).filter(([origem]) => origem.length >= 5 && !origem.includes("{") && texto.startsWith(origem + " ") && (origem.includes(" ") || /[:?]$/.test(origem) || catalogo[texto.slice(origem.length + 1)] !== undefined)).sort((a, b) => b[0].length - a[0].length)[0];
  if (prefixo) {
    const resto = texto.slice(prefixo[0].length + 1);
    const final = /[:?]$/.test(prefixo[0]) ? resto : (catalogo[resto] ?? (/^\d/.test(resto) ? textoEmIndonesio(resto) : resto));
    return prefixo[1] + " " + final;
  }
  const sufixo = Object.entries(catalogo).filter(([origem]) => origem.length >= 5 && origem.includes(" ") && !origem.includes("{") && texto.endsWith(" " + origem)).sort((a, b) => b[0].length - a[0].length)[0];
  if (sufixo) return texto.slice(0, -sufixo[0].length) + sufixo[1];
  textos.set(texto, texto);
  return texto;
}
