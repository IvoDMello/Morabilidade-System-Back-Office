import Anthropic from "@anthropic-ai/sdk";

let client: Anthropic | null = null;

/** Erro de configuração: a rota mostra uma mensagem amigável em vez de 500. */
export class IANaoConfiguradaError extends Error {
  constructor() {
    super("A IA não está configurada (falta ANTHROPIC_API_KEY).");
  }
}

/** Cliente Anthropic, só no servidor: a chave nunca vai para o navegador. */
export function getAnthropicClient(): Anthropic {
  if (!client) {
    if (!process.env.ANTHROPIC_API_KEY?.trim()) throw new IANaoConfiguradaError();
    client = new Anthropic();
  }
  return client;
}

/**
 * Modelo do "Preencher com IA". Opus 5.5 por padrão: uma captação lida custa
 * centavos de dólar, e um valor ou telefone lido errado custa bem mais que a
 * diferença para um modelo menor. Para trocar sem mexer no código, defina
 * AI_MODEL no ambiente (ex.: claude-sonnet-5-5).
 *
 * `||` e não `??`: uma linha `AI_MODEL=` vazia no .env vira string vazia, e a
 * API responderia 400 em vez de cair no padrão.
 */
export const AI_MODEL = process.env.AI_MODEL?.trim() || "claude-opus-5-5";
