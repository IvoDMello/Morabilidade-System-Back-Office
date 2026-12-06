/**
 * Quando o tema de Natal aparece no site.
 *
 * Ele entra e sai sozinho pelas datas abaixo (horário de Brasília). Para
 * forçar sem esperar a data, crie a variável TEMA_NATAL na Vercel com
 * "ligado" ou "desligado" e faça um novo deploy. Para tirar o tema do código
 * de vez, siga o LEIA-ME.md desta pasta.
 */
export const NATAL_INICIO = "2026-12-01T00:00:00-03:00";
export const NATAL_FIM = "2027-01-01T00:00:00-03:00";

export function temaNatalAtivo(agora: Date = new Date()): boolean {
  const forcado = process.env.TEMA_NATAL?.trim().toLowerCase();
  if (forcado === "ligado") return true;
  if (forcado === "desligado") return false;
  const t = agora.getTime();
  return t >= Date.parse(NATAL_INICIO) && t < Date.parse(NATAL_FIM);
}
