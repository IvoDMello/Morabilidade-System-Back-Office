// Regra de composição do total a pagar de um contrato de locação.
// Espelha `calcular_total_demonstrativo` da API (api/app/services/demonstrativo_pdf.py):
//   Aluguel + (Condomínio) − (Fundo de obra) + (IPTU/10) + (Seguro/12)
//          + (Internet) − Fundo de reserva

/** O IPTU é cobrado em 10 parcelas, de fevereiro (1/10) a novembro (10/10). */
export const PARCELAS_IPTU = 10;
const PRIMEIRO_MES_IPTU = 2; // fevereiro
const ULTIMO_MES_IPTU = 11; // novembro

/** `mes` de 1 a 12. Dezembro e janeiro não têm IPTU; a contagem recomeça em fevereiro. */
export function iptuCobradoNoMes(mes: number): boolean {
  return mes >= PRIMEIRO_MES_IPTU && mes <= ULTIMO_MES_IPTU;
}

type Valor = number | string | null | undefined;

export interface ValoresCobranca {
  aluguel_mensal: Valor;
  condominio_mensal?: Valor;
  incluir_condominio_cobranca?: boolean | null;
  fundo_obra?: Valor;
  incluir_fundo_obra_cobranca?: boolean | null;
  iptu_anual?: Valor;
  incluir_iptu_cobranca?: boolean | null;
  seguro_incendio_anual?: Valor;
  incluir_seguro_incendio_cobranca?: boolean | null;
  internet_mensal?: Valor;
  incluir_internet_cobranca?: boolean | null;
  fundo_reserva?: Valor;
}

const num = (v: Valor) => Number(v) || 0;

/** Total a pagar no mês `mes` (1 a 12). */
export function calcularTotalLocacao(v: ValoresCobranca, mes: number): number {
  const comIptu = Boolean(v.incluir_iptu_cobranca) && iptuCobradoNoMes(mes);
  return (
    num(v.aluguel_mensal) +
    (v.incluir_condominio_cobranca ? num(v.condominio_mensal) : 0) -
    (v.incluir_fundo_obra_cobranca ? num(v.fundo_obra) : 0) +
    (comIptu ? num(v.iptu_anual) / PARCELAS_IPTU : 0) +
    (v.incluir_seguro_incendio_cobranca ? num(v.seguro_incendio_anual) / 12 : 0) +
    (v.incluir_internet_cobranca ? num(v.internet_mensal) : 0) -
    num(v.fundo_reserva)
  );
}
