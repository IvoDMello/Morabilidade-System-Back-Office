import { describe, expect, it } from "vitest";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { CAMPOS_CAPTACAO, paraFormulario, saidaIASchema, type SaidaIA } from "./ia-captacao";

/** Resposta da IA com tudo vazio; cada teste preenche só o que interessa. */
function saida(parcial: Partial<SaidaIA> = {}): SaidaIA {
  const vazia = Object.fromEntries(CAMPOS_CAPTACAO.map((c) => [c, null])) as Omit<SaidaIA, "conferir">;
  return { ...vazia, conferir: [], ...parcial };
}

describe("paraFormulario", () => {
  it("devolve só os campos preenchidos, para não apagar valores iniciais do formulário", () => {
    const r = paraFormulario(
      saida({ endereco: "  Rua Harmonia, 123 ", bairro: "", quartos: 3, valor_venda: 950000 })
    );
    expect(r.valores).toEqual({ endereco: "Rua Harmonia, 123", quartos: 3, valor_venda: 950000 });
    expect(r.preenchidos).toBe(3);
    expect(r.avisos).toEqual({});
  });

  it("formata o WhatsApp como o formulário digita, com ou sem 55", () => {
    expect(paraFormulario(saida({ whatsapp: "11988887777" })).valores.whatsapp).toBe("(11) 98888-7777");
    expect(paraFormulario(saida({ whatsapp: "5511988887777" })).valores.whatsapp).toBe("(11) 98888-7777");
  });

  it("descarta telefone sem DDD e avisa, em vez de travar o formulário na validação", () => {
    const r = paraFormulario(saida({ whatsapp: "98888-7777" }));
    expect(r.valores.whatsapp).toBeUndefined();
    expect(r.avisos.whatsapp).toMatch(/incompleto/);
  });

  it("descarta número fora da faixa do formulário e avisa", () => {
    const r = paraFormulario(saida({ quartos: 150, vagas: -1, metragem: 72.5 }));
    expect(r.valores.quartos).toBeUndefined();
    expect(r.valores.vagas).toBeUndefined();
    expect(r.valores.metragem).toBe(72.5);
    expect(r.avisos.quartos).toMatch(/150/);
    expect(r.avisos.vagas).toMatch(/-1/);
  });

  it("aceita só link http(s) no anúncio", () => {
    expect(paraFormulario(saida({ anuncio_url: "https://zap.com.br/x" })).valores.anuncio_url).toBe(
      "https://zap.com.br/x"
    );
    const r = paraFormulario(saida({ anuncio_url: "zap.com.br/x" }));
    expect(r.valores.anuncio_url).toBeUndefined();
    expect(r.avisos.anuncio_url).toMatch(/não é um link válido/);
  });

  it("junta os motivos de conferência da IA por campo", () => {
    const r = paraFormulario(
      saida({
        valor_iptu: 150,
        conferir: [
          { campo: "valor_iptu", motivo: "anúncio diz IPTU anual R$ 1.800; dividi por 12" },
          { campo: "valor_iptu", motivo: "  " },
          { campo: "metragem", motivo: "só há área total" },
        ],
      })
    );
    expect(r.avisos).toEqual({
      valor_iptu: "anúncio diz IPTU anual R$ 1.800; dividi por 12",
      metragem: "só há área total",
    });
  });

  it("acumula aviso de formato com o motivo da IA no mesmo campo", () => {
    const r = paraFormulario(
      saida({ whatsapp: "9888", conferir: [{ campo: "whatsapp", motivo: "número cortado no print" }] })
    );
    expect(r.avisos.whatsapp).toBe('a IA leu "9888", incompleto (falta DDD?) · número cortado no print');
  });
});

describe("saidaIASchema", () => {
  it("vira um JSON Schema com todos os campos obrigatórios (exigência da saída estruturada)", () => {
    const { schema } = betaZodOutputFormat(saidaIASchema);
    expect(schema.required).toEqual(expect.arrayContaining([...CAMPOS_CAPTACAO, "conferir"]));
    expect(schema.additionalProperties).toBe(false);
  });
});
