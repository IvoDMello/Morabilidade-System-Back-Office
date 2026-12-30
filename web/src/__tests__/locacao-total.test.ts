import { describe, it, expect } from "vitest";

import { calcularTotalLocacao, iptuCobradoNoMes } from "@/lib/locacao";

// Mesmo contrato da tela: 5570 + 393,90 (IPTU 3939/10) − 204,68 (fundo de reserva).
const CONTRATO = {
  aluguel_mensal: "5570.00",
  condominio_mensal: "0",
  incluir_condominio_cobranca: false,
  fundo_obra: "0",
  incluir_fundo_obra_cobranca: false,
  iptu_anual: "3939.00",
  incluir_iptu_cobranca: true,
  fundo_reserva: "204.68",
};

describe("calcularTotalLocacao", () => {
  it.each([2, 5, 11])("cobra a parcela do IPTU no mês %i", (mes) => {
    expect(calcularTotalLocacao(CONTRATO, mes)).toBeCloseTo(5759.22, 2);
  });

  it.each([12, 1])("não cobra IPTU no mês %i", (mes) => {
    expect(calcularTotalLocacao(CONTRATO, mes)).toBeCloseTo(5365.32, 2);
  });

  it("sem IPTU incluído, o mês não muda nada", () => {
    const semIptu = { ...CONTRATO, incluir_iptu_cobranca: false };
    expect(calcularTotalLocacao(semIptu, 3)).toBeCloseTo(5365.32, 2);
    expect(calcularTotalLocacao(semIptu, 12)).toBeCloseTo(5365.32, 2);
  });
});

describe("iptuCobradoNoMes", () => {
  it("vale de fevereiro a novembro", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(iptuCobradoNoMes)).toEqual([
      false, true, true, true, true, true, true, true, true, true, true, false,
    ]);
  });
});
