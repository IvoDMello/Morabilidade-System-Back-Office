import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { createClient } from "@/lib/supabase/server";
import { AI_MODEL, getAnthropicClient, IANaoConfiguradaError } from "@/lib/anthropic";
import { INSTRUCOES_IA, paraFormulario, saidaIASchema } from "@/lib/ia-captacao";

/**
 * Lê o material bruto de uma captação (texto + prints) e devolve a ficha
 * preenchida para REVISÃO. Não grava nada: quem salva é o formulário, quando
 * o operador clica em "Criar captação".
 *
 * Recebe multipart: `texto` e zero ou mais `imagens`. Os prints chegam já
 * reduzidos pelo navegador (a Vercel corta corpo acima de 4,5 MB).
 */

// Leitura com prints leva de 10 a 40 s; o padrão da Vercel é curto demais.
// 60 s é o teto que vale em qualquer plano.
export const maxDuration = 60;

const MAX_IMAGENS = 6;
const MAX_TEXTO = 40_000;
const TIPOS_IMAGEM = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
type TipoImagem = (typeof TIPOS_IMAGEM)[number];

function erro(status: number, mensagem: string) {
  return NextResponse.json({ error: mensagem }, { status });
}

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return erro(401, "Sessão expirada. Faça login novamente.");

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return erro(400, "Envio inválido.");
  }

  const texto = String(form.get("texto") ?? "").trim().slice(0, MAX_TEXTO);
  const imagens = form
    .getAll("imagens")
    .filter((v): v is File => typeof v !== "string" && v.size > 0);

  if (!texto && imagens.length === 0) return erro(400, "Cole um texto ou anexe um print.");
  if (imagens.length > MAX_IMAGENS) return erro(400, `Mande no máximo ${MAX_IMAGENS} prints por vez.`);
  if (imagens.some((f) => !TIPOS_IMAGEM.includes(f.type as TipoImagem))) {
    return erro(400, "Formato de imagem não suportado. Use JPG, PNG ou WebP.");
  }

  let client: Anthropic;
  try {
    client = getAnthropicClient();
  } catch (e) {
    if (e instanceof IANaoConfiguradaError) return erro(503, e.message);
    throw e;
  }

  const conteudo: Anthropic.Beta.BetaContentBlockParam[] = [];
  for (const img of imagens) {
    conteudo.push({
      type: "image",
      source: {
        type: "base64",
        media_type: img.type as TipoImagem,
        data: Buffer.from(await img.arrayBuffer()).toString("base64"),
      },
    });
  }
  conteudo.push({
    type: "text",
    text: texto
      ? `Material da captação:\n\n<material>\n${texto}\n</material>`
      : "Material da captação: só os prints acima.",
  });

  try {
    const resposta = await client.beta.messages.parse(
      {
        model: AI_MODEL,
        max_tokens: 16000,
        // Se o modelo recusar por política (improvável num anúncio de
        // imóvel), a API refaz a leitura num modelo substituto na mesma
        // chamada, em vez de o operador ver um erro.
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system: INSTRUCOES_IA,
        output_config: { effort: "medium", format: betaZodOutputFormat(saidaIASchema) },
        messages: [{ role: "user", content: conteudo }],
      },
      // Sem nova tentativa e com prazo abaixo do limite da função: melhor um
      // erro claro ("tente de novo") do que a Vercel derrubar a requisição.
      { timeout: 55_000, maxRetries: 0 }
    );

    if (resposta.stop_reason === "refusal") {
      return erro(422, "A IA não conseguiu ler este material. Preencha à mão.");
    }
    if (!resposta.parsed_output) {
      return erro(502, "A IA não devolveu uma ficha válida. Tente de novo.");
    }
    return NextResponse.json(paraFormulario(resposta.parsed_output));
  } catch (e) {
    console.error("[extrair] falha ao ler captação com IA:", e);
    if (e instanceof Anthropic.RateLimitError) {
      return erro(429, "Muitas leituras seguidas. Espere um minuto e tente de novo.");
    }
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
      return erro(503, "A chave da IA foi recusada. Confira ANTHROPIC_API_KEY.");
    }
    if (e instanceof Anthropic.APIConnectionTimeoutError) {
      return erro(504, "A leitura demorou demais. Tente com menos prints.");
    }
    return erro(502, "Não foi possível ler o material agora. Tente de novo.");
  }
}
