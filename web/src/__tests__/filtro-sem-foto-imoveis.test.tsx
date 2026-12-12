import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ImoveisPage from "@/app/(dashboard)/imoveis/page";

/**
 * Chave "Apenas imóveis sem foto" da tela de Imóveis. Quem separa os imóveis é
 * a API; aqui o que pode dar errado é o pedido sair sem o filtro ou continuar
 * numa página que a lista filtrada, bem mais curta, já não tem.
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

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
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
  bairro: "Botafogo",
  logradouro: "Rua Voluntários da Pátria",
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

beforeEach(() => {
  vi.clearAllMocks();
  apiGetMock.mockImplementation((url: string) => {
    if (url === "/imoveis/localidades") {
      return Promise.resolve({ data: { cidades: [], bairros: [], bairros_por_cidade: {} } });
    }
    return Promise.resolve({ data: [IMOVEL], headers: { "x-total-count": "60" } });
  });
});

describe("filtro sem foto", () => {
  it("ligar a chave pede só os sem foto, e desligar volta à lista toda", async () => {
    const user = userEvent.setup();
    render(<ImoveisPage />);
    await waitFor(() => expect(ultimosParams().page).toBe("1"));
    expect(ultimosParams()).not.toHaveProperty("sem_foto");

    const chave = screen.getByRole("switch", { name: "Apenas imóveis sem foto" });
    await user.click(chave);
    await waitFor(() => expect(ultimosParams().sem_foto).toBe("true"));

    await user.click(chave);
    await waitFor(() => expect(ultimosParams()).not.toHaveProperty("sem_foto"));
  });

  it("ligar a chave na página 2 volta para a primeira", async () => {
    const user = userEvent.setup();
    render(<ImoveisPage />);
    await user.click(await screen.findByRole("button", { name: "2" }));
    await waitFor(() => expect(ultimosParams().page).toBe("2"));

    await user.click(screen.getByRole("switch", { name: "Apenas imóveis sem foto" }));
    await waitFor(() => expect(ultimosParams().sem_foto).toBe("true"));
    expect(ultimosParams().page).toBe("1");
  });
});
