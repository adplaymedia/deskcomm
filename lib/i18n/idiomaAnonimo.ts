import { IDIOMA_PADRAO, normalizarIdioma, type Idioma } from "@/lib/i18n/idiomas";

/**
 * O idioma de quem ainda não tem sessão (ou cujo perfil não tem `locale` salvo):
 * preferência salva, senão o padrão do produto (indonésio). O `Accept-Language`
 * não é consultado: um navegador em inglês não deve tirar a tela do indonésio.
 */
export async function idiomaDoVisitante(
  localeBruto: string | null | undefined,
): Promise<Idioma> {
  return localeBruto ? normalizarIdioma(localeBruto) : IDIOMA_PADRAO;
}
