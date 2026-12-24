import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ImoveisPage from "@/app/(dashboard)/imoveis/page";

/**
 * Voltar para a lista de Imóveis sem perder onde se estava.
 *
 * O caso que motivou: filtrar Ipanema por valor crescente, ir para a página 2,
 * abrir um imóvel para copiar o link e voltar. A lista reabria do zero. Os
 * testes cobrem os dois caminhos de volta: pela URL (o "voltar" do navegador,
 * que reabre a página com a query que ela mesma escreveu) e por um link sem
 * parâmetro (seta do imóvel, menu), que lê a última lista da aba.
 *
 * O Next desmonta a página ao sair dela, então "sair e voltar" aqui é
 * desmontar e montar de novo, com a URL que o navegador teria.
 */

const apiGetMock = vi.fn();
vi.mock("@/lib/api", () => ({
  api: { get: (...args: unknown[]) => apiGetMock(...args) },
}));

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

let searchParams = new URLSearchParams();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => searchParams,
}));

vi.mock("@/lib/auth-store", () => ({
  useAuthStore: (seletor: (s: unknown) => unknown) => seletor({ user: { perfil: "admin" } }),
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const IMOVEL = {
  id: "i-1",
  codigo: "MB-00042",
  tipo_negocio: "venda",
  disponibilidade: "disponivel",
  cidade: "Rio de Janeiro",
  bairro: "Ipanema",
  logradouro: "Rua Visconde de Pirajá",
  numero: "10",
  tipo_imovel: "apartamento",
  valor_venda: 900000,
  foto_capa: null,
  fotos: [],
  tags: [],
};

function ultimosParams(): Record<string, string | string[]> {
  const chamadas = apiGetMock.mock.calls.filter((c) => c[0] === "/imoveis/");
  return (chamadas[chamadas.length - 1]?.[1]?.params ?? {}) as Record<string, string | string[]>;
}

/** Como o navegador reabriria a tela: com a query que estiver na barra. */
function abrirComUrlAtual() {
  searchParams = new URLSearchParams(window.location.search);
  return render(<ImoveisPage />);
}

/** Abrir por um link sem parâmetro: seta do imóvel, "Imóveis" do menu. */
function abrirSemParametro() {
  window.history.replaceState(null, "", "/imoveis");
  searchParams = new URLSearchParams();
  return render(<ImoveisPage />);
}

/** O caso do cliente: Ipanema, valor crescente, página 2. Devolve o unmount. */
async function filtrarIpanemaPorValorNaPagina2() {
  const user = userEvent.setup();
  const tela = abrirSemParametro();

  const bairros = await screen.findByRole("button", { name: "Todos os bairros" });
  await waitFor(() => expect(bairros).not.toBeDisabled());
  await user.click(bairros);
  await user.click(await screen.findByRole("menuitemcheckbox", { name: "Ipanema" }));
  await user.keyboard("{Escape}");
  await user.click(screen.getByRole("button", { name: "Ordenar por valor, crescente" }));
  await user.click(await screen.findByRole("button", { name: "2" }));

  await waitFor(() =>
    expect(ultimosParams()).toMatchObject({
      bairro: ["Ipanema"],
      ordenar: "preco_asc",
      page: "2",
    }),
  );
  return tela;
}

beforeEach(() => {
  vi.clearAllMocks();
  window.history.replaceState(null, "", "/imoveis");
  searchParams = new URLSearchParams();
  apiGetMock.mockImplementation((url: string) => {
    if (url === "/imoveis/localidades") {
      return Promise.resolve({
        data: {
          cidades: ["Rio de Janeiro"],
          bairros: ["Ipanema", "Leblon"],
          bairros_por_cidade: { "Rio de Janeiro": ["Ipanema", "Leblon"] },
        },
      });
    }
    return Promise.resolve({ data: [IMOVEL], headers: { "x-total-count": "60" } });
  });
});

describe("a URL acompanha a lista", () => {
  it("filtro, ordem e página vão para a query", async () => {
    await filtrarIpanemaPorValorNaPagina2();

    const query = new URLSearchParams(window.location.search);
    expect(query.getAll("bairro")).toEqual(["Ipanema"]);
    expect(query.get("ordenar")).toBe("preco_asc");
    expect(query.get("pagina")).toBe("2");
  });

  it("a lista sem filtro nenhum continua sendo /imoveis, sem query", async () => {
    abrirSemParametro();
    await waitFor(() => expect(ultimosParams().page).toBe("1"));
    expect(window.location.search).toBe("");
  });

  it('"Todos" na disponibilidade vira ?disponibilidade=todos, o mesmo do link do painel', async () => {
    searchParams = new URLSearchParams("disponibilidade=todos");
    render(<ImoveisPage />);
    await waitFor(() => expect(ultimosParams().page).toBe("1"));

    expect(ultimosParams()).not.toHaveProperty("disponibilidade");
    expect(window.location.search).toBe("?disponibilidade=todos");
  });
});

describe("voltar para a lista", () => {
  it("pelo voltar do navegador: reabre no mesmo filtro e na mesma página", async () => {
    const tela = await filtrarIpanemaPorValorNaPagina2();
    tela.unmount();
    apiGetMock.mockClear();

    abrirComUrlAtual();

    await waitFor(() =>
      expect(ultimosParams()).toMatchObject({
        bairro: ["Ipanema"],
        ordenar: "preco_asc",
        page: "2",
      }),
    );
    // E a gaveta mostra o que está valendo, não só a requisição.
    expect(screen.getByRole("button", { name: "Ordenar por valor, crescente" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    // O gatilho de bairros resume o que está marcado.
    expect(screen.getByRole("button", { name: "Todos os bairros" })).toHaveTextContent("Ipanema");
  });

  it("por um link sem parâmetro: reabre a última lista desta aba", async () => {
    const tela = await filtrarIpanemaPorValorNaPagina2();
    tela.unmount();
    apiGetMock.mockClear();

    abrirSemParametro();

    await waitFor(() =>
      expect(ultimosParams()).toMatchObject({
        bairro: ["Ipanema"],
        ordenar: "preco_asc",
        page: "2",
      }),
    );
    // A barra volta a dizer qual lista é, para o próximo "voltar" e para o F5.
    expect(new URLSearchParams(window.location.search).get("pagina")).toBe("2");
  });

  it("link com parâmetro é pedido explícito e ganha do que estava guardado", async () => {
    const tela = await filtrarIpanemaPorValorNaPagina2();
    tela.unmount();
    apiGetMock.mockClear();

    // Atalho "Reservados" do painel.
    searchParams = new URLSearchParams("disponibilidade=reservado");
    render(<ImoveisPage />);

    await waitFor(() => expect(ultimosParams().disponibilidade).toEqual(["reservado"]));
    expect(ultimosParams().page).toBe("1");
    expect(ultimosParams()).not.toHaveProperty("bairro");
    expect(ultimosParams()).not.toHaveProperty("ordenar");
  });

  it('"Limpar" esquece a lista: a próxima volta abre no padrão', async () => {
    const tela = await filtrarIpanemaPorValorNaPagina2();
    await userEvent.setup().click(screen.getByRole("button", { name: "Limpar" }));
    await waitFor(() => expect(window.location.search).toBe(""));
    tela.unmount();
    apiGetMock.mockClear();

    abrirSemParametro();

    await waitFor(() => expect(ultimosParams().page).toBe("1"));
    expect(ultimosParams()).not.toHaveProperty("bairro");
    expect(ultimosParams()).not.toHaveProperty("ordenar");
  });

  it("página que a lista já não tem cai na última que existe", async () => {
    // 60 imóveis = 3 páginas; o link guardado era de quando havia mais.
    searchParams = new URLSearchParams("pagina=9");
    render(<ImoveisPage />);

    await waitFor(() => expect(ultimosParams().page).toBe("3"));
    expect(new URLSearchParams(window.location.search).get("pagina")).toBe("3");
  });

  it("parâmetro irreconhecível na URL volta ao padrão em vez de ir para a API", async () => {
    searchParams = new URLSearchParams("ordenar=preco_asc,qualquer&quartos=9&preco_min=abc");
    render(<ImoveisPage />);

    await waitFor(() => expect(ultimosParams().ordenar).toBe("preco_asc"));
    expect(ultimosParams()).not.toHaveProperty("dormitorios_min");
    expect(ultimosParams()).not.toHaveProperty("preco_min");
  });
});

describe("rolagem da lista", () => {
  // O jsdom não faz layout: scrollTop é sempre 0 e atribuir não muda nada.
  // Aqui ele passa a guardar o valor, como o navegador faria.
  const rolagens = new WeakMap<Element, number>();
  beforeEach(() => {
    Object.defineProperty(HTMLElement.prototype, "scrollTop", {
      configurable: true,
      get() { return rolagens.get(this) ?? 0; },
      set(v: number) { rolagens.set(this, v); },
    });
  });
  afterEach(() => {
    // Sai a versão de teste e volta a do jsdom, que fica em Element.
    delete (HTMLElement.prototype as { scrollTop?: number }).scrollTop;
  });

  function listaRolavel(): HTMLElement {
    const card = screen.getByText("Rua Visconde de Pirajá, 10");
    return card.closest(".overflow-y-auto") as HTMLElement;
  }

  it("volta na altura em que estava, na mesma lista", async () => {
    const tela = await filtrarIpanemaPorValorNaPagina2();
    const lista = listaRolavel();
    lista.scrollTop = 640;
    fireEvent.scroll(lista);
    tela.unmount();

    abrirComUrlAtual();

    await screen.findByText("Rua Visconde de Pirajá, 10");
    await waitFor(() => expect(listaRolavel().scrollTop).toBe(640));
  });

  it("outra lista abre no topo", async () => {
    const tela = await filtrarIpanemaPorValorNaPagina2();
    const lista = listaRolavel();
    lista.scrollTop = 640;
    fireEvent.scroll(lista);
    tela.unmount();

    searchParams = new URLSearchParams("disponibilidade=reservado");
    render(<ImoveisPage />);

    await screen.findByText("Rua Visconde de Pirajá, 10");
    expect(listaRolavel().scrollTop).toBe(0);
  });
});
