/**
 * Estado da listagem de Imóveis (filtros e página) e onde ele fica guardado.
 *
 * ── Por que fora da memória do componente ──────────────────────────────────
 * O corretor filtra (Ipanema, valor crescente), vai para a página 2, abre um
 * imóvel para copiar o link e volta. Com o estado só no `useState`, a lista
 * reabria do zero: o Next desmonta a página ao sair dela, e a seta de voltar
 * apontava para `/imoveis` limpo.
 *
 * Duas camadas, cada uma cobrindo um caminho de volta:
 *
 * - A URL. Filtro e página viram query string (`?bairro=Ipanema&pagina=2`),
 *   atualizada no lugar a cada mudança, sem criar entrada nova no histórico.
 *   O "voltar" do navegador e o recarregar caem na mesma lista, e o link pode
 *   ser mandado para um colega.
 * - O sessionStorage, com a última query da aba. Serve a quem volta por um
 *   link sem parâmetro: a seta do imóvel, o "Imóveis" do menu, o voltar do
 *   cadastro. Por aba e só até ela fechar: amanhã a lista abre no padrão.
 *
 * Link COM parâmetro (os atalhos do painel, um link colado) é um pedido
 * explícito e ganha do guardado. "Limpar" na gaveta zera os dois.
 */

import { CRITERIOS, type ChaveOrdem, type OrdemEscolhida } from "@/lib/ordenacao-imoveis";
import { OPCOES_QUARTOS } from "@/lib/filtro-quartos";

export interface Filtros {
  busca: string;
  codigo: string;
  descricao: string;
  tipo_negocio: string;
  disponibilidade: string;
  cidade: string;
  /** Vários bairros: OR entre eles. Vazio = sem filtro. */
  bairros: string[];
  tipo_imovel: string;
  /** Chip de quartos escolhido: "1" | "2" | "3" | "4" ("4" = 4 ou mais). Vazio = sem filtro. */
  quartos: string;
  preco_min: string;
  preco_max: string;
  /** Metragem em m², só dígitos. Vazio = sem teto/piso. Ver o bloco "Metragem". */
  area_min: string;
  area_max: string;
  /** Critérios de ordenação, do que manda para o que desempata. Vazio = sem
      ordenação. Ver lib/ordenacao-imoveis.ts. */
  ordenar: OrdemEscolhida;
  sem_foto: boolean;
}

// Disponibilidade: a lista abre com o que está à venda/para alugar, contando o
// que ainda está em cadastro: o imóvel novo já é uma opção para o corretor
// oferecer, mesmo antes de ir para o site. Imóvel já fechado só interessa
// quando alguém pede. "Todos" continua a um clique no select, e um link pode
// pedir a lista inteira com `?disponibilidade=todos`.
//
// O filtro guarda uma string só (o select é de escolha única), e a opção que
// junta duas disponibilidades as separa por vírgula. Na hora de chamar a API
// a string vira lista, que o axios manda como parâmetro repetido.
export const DISP_PADRAO = "disponivel,em_cadastro";
const DISP_TODOS = "";
/** Como "Todos" aparece na URL: vazio lá seria o mesmo que ausente, o padrão. */
const DISP_TODOS_NA_URL = "todos";

function disponibilidadeDaUrl(valor: string | null): string {
  if (valor === null) return DISP_PADRAO;
  return valor === DISP_TODOS_NA_URL ? DISP_TODOS : valor;
}

// Estado inicial da gaveta e destino do botão "Limpar" — "limpo" aqui é o
// padrão da tela, não o filtro vazio.
export const FILTROS_PADRAO: Filtros = {
  busca: "",
  codigo: "",
  descricao: "",
  tipo_negocio: "",
  disponibilidade: DISP_PADRAO,
  cidade: "",
  bairros: [],
  tipo_imovel: "",
  quartos: "",
  preco_min: "",
  preco_max: "",
  area_min: "",
  area_max: "",
  ordenar: [],
  sem_foto: false,
};

export interface EstadoLista {
  filtros: Filtros;
  pagina: number;
}

// ── Tradução para a URL ──────────────────────────────────────────────────────
// Só vai para a URL o que difere do padrão: a lista que ninguém mexeu continua
// sendo `/imoveis`, sem query nenhuma. Os nomes são os da API quando existem
// (`q`, `bairro`), e `pagina` para não confundir com o `page` da requisição.

/** Campos de texto livre: entram e saem da URL como estão. */
const CAMPOS_TEXTO = ["codigo", "descricao", "cidade", "tipo_imovel"] as const;
/** Campos numéricos da gaveta, guardados só com dígitos (ver a máscara de moeda). */
const CAMPOS_NUMERO = ["preco_min", "preco_max", "area_min", "area_max"] as const;

const CHAVES_ORDEM = new Set<string>(
  CRITERIOS.flatMap((c) => [c.asc.chave, c.desc.chave]),
);

/** Lista de hoje → query string sem o "?". Vazia quando tudo está no padrão. */
export function queryDaLista({ filtros: f, pagina }: EstadoLista): string {
  const p = new URLSearchParams();
  if (f.busca) p.set("q", f.busca);
  if (f.codigo) p.set("codigo", f.codigo);
  if (f.descricao) p.set("descricao", f.descricao);
  if (f.tipo_negocio) p.set("tipo_negocio", f.tipo_negocio);
  if (f.disponibilidade !== DISP_PADRAO) {
    p.set("disponibilidade", f.disponibilidade || DISP_TODOS_NA_URL);
  }
  if (f.cidade) p.set("cidade", f.cidade);
  // Repetido, e não separado por vírgula: nome de bairro é texto livre.
  for (const b of f.bairros) p.append("bairro", b);
  if (f.tipo_imovel) p.set("tipo_imovel", f.tipo_imovel);
  if (f.quartos) p.set("quartos", f.quartos);
  for (const campo of CAMPOS_NUMERO) if (f[campo]) p.set(campo, f[campo]);
  if (f.ordenar.length) p.set("ordenar", f.ordenar.join(","));
  if (f.sem_foto) p.set("sem_foto", "1");
  if (pagina > 1) p.set("pagina", String(pagina));
  return p.toString();
}

/**
 * Query string → lista. O que não for reconhecível volta ao padrão em vez de
 * chegar na API: uma URL editada à mão, ou guardada antes de um filtro mudar
 * de formato, não pode virar erro 422 na tela.
 */
export function listaDaQuery(params: URLSearchParams): EstadoLista {
  const filtros: Filtros = {
    ...FILTROS_PADRAO,
    busca: params.get("q") ?? "",
    disponibilidade: disponibilidadeDaUrl(params.get("disponibilidade")),
    bairros: params.getAll("bairro").filter(Boolean),
    sem_foto: params.get("sem_foto") === "1",
  };
  for (const campo of CAMPOS_TEXTO) filtros[campo] = params.get(campo) ?? "";

  const negocio = params.get("tipo_negocio");
  if (negocio === "venda" || negocio === "locacao") filtros.tipo_negocio = negocio;

  const quartos = params.get("quartos");
  if (quartos && (OPCOES_QUARTOS as readonly string[]).includes(quartos)) {
    filtros.quartos = quartos;
  }

  for (const campo of CAMPOS_NUMERO) {
    const valor = params.get(campo);
    if (valor && /^\d{1,12}$/.test(valor)) filtros[campo] = valor;
  }

  filtros.ordenar = (params.get("ordenar") ?? "")
    .split(",")
    .filter((c): c is ChaveOrdem => CHAVES_ORDEM.has(c));

  const pagina = Number(params.get("pagina"));
  return {
    filtros,
    pagina: Number.isInteger(pagina) && pagina > 1 ? pagina : 1,
  };
}

// ── Memória da aba ───────────────────────────────────────────────────────────
// sessionStorage pode lançar (Safari em aba privada, armazenamento bloqueado).
// Sem ele a lista só deixa de lembrar; nunca pode deixar de abrir.

const CHAVE_LISTA = "imoveis:ultima-lista";
const CHAVE_ROLAGEM = "imoveis:rolagem";

function ler(chave: string): string | null {
  try {
    return window.sessionStorage.getItem(chave);
  } catch {
    return null;
  }
}

function gravar(chave: string, valor: string) {
  try {
    window.sessionStorage.setItem(chave, valor);
  } catch {
    /* sem memória, segue a vida */
  }
}

/** Anota a lista que está na tela, para quem voltar por um link sem parâmetro. */
export function guardarUltimaLista(query: string) {
  gravar(CHAVE_LISTA, query);
}

/** Endereço da última lista vista nesta aba; `/imoveis` se não houver. */
export function hrefDaUltimaLista(): string {
  const query = ler(CHAVE_LISTA);
  return query ? `/imoveis?${query}` : "/imoveis";
}

/**
 * Quanto a lista estava rolada ao sair, e de qual lista. A rolagem só vale
 * para a mesma query: voltar para outra página ou outro filtro na altura em
 * que a anterior estava cairia no meio de imóveis que ninguém viu.
 */
export function guardarRolagem(query: string, topo: number) {
  gravar(CHAVE_ROLAGEM, JSON.stringify({ query, topo }));
}

function rolagemGuardada(query: string): number | null {
  try {
    const salvo = JSON.parse(ler(CHAVE_ROLAGEM) ?? "null") as
      | { query?: unknown; topo?: unknown }
      | null;
    return salvo?.query === query && typeof salvo.topo === "number" && salvo.topo > 0
      ? salvo.topo
      : null;
  } catch {
    return null;
  }
}

/**
 * Com o que a tela abre. A URL manda quando traz qualquer parâmetro; sem
 * nenhum, vale a última lista desta aba. A query volta normalizada (mesma
 * ordem de parâmetros que `queryDaLista` escreve), e é com ela que se procura
 * a rolagem guardada.
 */
export function listaInicial(daUrl: URLSearchParams): EstadoLista & {
  query: string;
  rolagem: number | null;
} {
  const origem = daUrl.toString() ? daUrl : new URLSearchParams(ler(CHAVE_LISTA) ?? "");
  const estado = listaDaQuery(origem);
  const query = queryDaLista(estado);
  return { ...estado, query, rolagem: rolagemGuardada(query) };
}
