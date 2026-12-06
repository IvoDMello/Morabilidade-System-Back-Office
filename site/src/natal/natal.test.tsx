import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import { temaNatalAtivo } from "./config";
import { NatalHeroSelo, NatalRodape } from "./secoes";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("temaNatalAtivo", () => {
  it("fica no ar durante dezembro, no horário de Brasília", () => {
    expect(temaNatalAtivo(new Date("2026-12-01T00:00:00-03:00"))).toBe(true);
    expect(temaNatalAtivo(new Date("2026-12-31T23:59:59-03:00"))).toBe(true);
    // 01:00 de 1º de janeiro em UTC ainda é 31 de dezembro em Brasília
    expect(temaNatalAtivo(new Date("2027-01-01T01:00:00Z"))).toBe(true);
  });

  it("sai sozinho fora de dezembro", () => {
    expect(temaNatalAtivo(new Date("2026-11-30T23:59:59-03:00"))).toBe(false);
    expect(temaNatalAtivo(new Date("2027-01-01T00:00:00-03:00"))).toBe(false);
  });

  it("TEMA_NATAL força ligado ou desligado, sem olhar a data", () => {
    vi.stubEnv("TEMA_NATAL", "desligado");
    expect(temaNatalAtivo(new Date("2026-12-15T12:00:00-03:00"))).toBe(false);
    vi.stubEnv("TEMA_NATAL", " Ligado ");
    expect(temaNatalAtivo(new Date("2027-03-01T12:00:00-03:00"))).toBe(true);
  });
});

describe("seções de Natal", () => {
  it("não desenham nada com o tema desligado", () => {
    vi.stubEnv("TEMA_NATAL", "desligado");
    const { container } = render(
      <>
        <NatalHeroSelo />
        <NatalRodape />
      </>,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("mostram selo e mensagem com o tema ligado", () => {
    vi.stubEnv("TEMA_NATAL", "ligado");
    const { getByText } = render(
      <>
        <NatalHeroSelo />
        <NatalRodape />
      </>,
    );
    expect(getByText("Natal Morabilidade")).toBeInTheDocument();
    expect(getByText("Que neste Natal, o melhor lugar do mundo seja o seu lar.")).toBeInTheDocument();
  });
});
