import { beforeEach, describe, expect, it, vi } from "vitest";
import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@/lib/supabase/server";
import { getAnthropicClient, IANaoConfiguradaError } from "@/lib/anthropic";
import { CAMPOS_CAPTACAO } from "@/lib/ia-captacao";
import { POST } from "./route";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/anthropic", async () => {
  class IANaoConfiguradaError extends Error {
    constructor() {
      super("A IA não está configurada (falta ANTHROPIC_API_KEY).");
    }
  }
  return { AI_MODEL: "modelo-de-teste", getAnthropicClient: vi.fn(), IANaoConfiguradaError };
});

const parse = vi.fn();

function logado(sim: boolean) {
  vi.mocked(createClient).mockResolvedValue({
    auth: { getUser: async () => ({ data: { user: sim ? { id: "u1" } : null } }) },
  } as never);
}

function pedido(texto: string, imagens: File[] = []) {
  const fd = new FormData();
  fd.set("texto", texto);
  for (const img of imagens) fd.append("imagens", img);
  return new Request("https://captacoes.test/api/captacao/extrair", { method: "POST", body: fd });
}

/** Resposta do modelo com a ficha toda vazia, exceto o que for passado. */
function respostaDoModelo(parcial: Record<string, unknown>, stop_reason = "end_turn") {
  const vazia = Object.fromEntries(CAMPOS_CAPTACAO.map((c) => [c, null]));
  return { stop_reason, parsed_output: { ...vazia, conferir: [], ...parcial } };
}

describe("POST /api/captacao/extrair", () => {
  beforeEach(() => {
    parse.mockReset();
    vi.mocked(getAnthropicClient).mockReset();
    vi.mocked(getAnthropicClient).mockReturnValue({ beta: { messages: { parse } } } as never);
    logado(true);
  });

  it("sem sessão responde 401 e não chama a IA", async () => {
    logado(false);
    const res = await POST(pedido("Rua Harmonia, 123"));
    expect(res.status).toBe(401);
    expect(parse).not.toHaveBeenCalled();
  });

  it("sem texto nem print responde 400", async () => {
    const res = await POST(pedido("   "));
    expect(res.status).toBe(400);
    expect(parse).not.toHaveBeenCalled();
  });

  it("recusa formato de imagem que o modelo não lê", async () => {
    const res = await POST(pedido("", [new File(["x"], "a.heic", { type: "image/heic" })]));
    expect(res.status).toBe(400);
    expect(parse).not.toHaveBeenCalled();
  });

  it("sem ANTHROPIC_API_KEY responde 503 com mensagem que o operador entende", async () => {
    vi.mocked(getAnthropicClient).mockImplementation(() => {
      throw new IANaoConfiguradaError();
    });
    const res = await POST(pedido("Rua Harmonia, 123"));
    expect(res.status).toBe(503);
    expect((await res.json()).error).toMatch(/ANTHROPIC_API_KEY/);
  });

  it("manda prints antes do texto e devolve a ficha pronta para o formulário", async () => {
    parse.mockResolvedValue(
      respostaDoModelo({
        endereco: "Rua Harmonia, 123",
        whatsapp: "11988887777",
        valor_iptu: 150,
        conferir: [{ campo: "valor_iptu", motivo: "IPTU anual de R$ 1.800" }],
      })
    );
    const print = new File([new Uint8Array([1, 2, 3])], "print.png", { type: "image/png" });

    const res = await POST(pedido("Proprietário: Ana, 3 dorms", [print]));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      valores: { endereco: "Rua Harmonia, 123", whatsapp: "(11) 98888-7777", valor_iptu: 150 },
      avisos: { valor_iptu: "IPTU anual de R$ 1.800" },
      preenchidos: 3,
    });

    const [params] = parse.mock.calls[0];
    expect(params.model).toBe("modelo-de-teste");
    expect(params.fallbacks).toBe("default");
    const [imagem, texto] = params.messages[0].content;
    expect(imagem).toEqual({
      type: "image",
      source: { type: "base64", media_type: "image/png", data: "AQID" },
    });
    expect(texto.text).toContain("Proprietário: Ana, 3 dorms");
  });

  it("recusa do modelo vira 422, não ficha vazia", async () => {
    parse.mockResolvedValue({ stop_reason: "refusal", parsed_output: null });
    const res = await POST(pedido("texto"));
    expect(res.status).toBe(422);
  });

  it("limite de uso da API vira 429 com mensagem de esperar", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    parse.mockRejectedValue(
      new Anthropic.RateLimitError(429, { type: "error" }, "rate limited", new Headers())
    );
    const res = await POST(pedido("texto"));
    expect(res.status).toBe(429);
    expect((await res.json()).error).toMatch(/Espere/);
  });
});
