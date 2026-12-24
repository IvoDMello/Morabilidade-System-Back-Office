import "@testing-library/jest-dom";
import { beforeEach } from "vitest";

/**
 * Lacunas do jsdom que os componentes do Radix esperam encontrar no navegador.
 *
 * O Select do Radix usa Pointer Capture para não perder o arrasto quando o
 * ponteiro sai do item, e chama `scrollIntoView` ao abrir para trazer a opção
 * marcada à vista. O jsdom não implementa nenhum dos dois, então abrir um
 * `<FiltroSelect>` num teste estoura com "hasPointerCapture is not a function"
 * — falha do ambiente, não do componente.
 *
 * Ficam aqui, e não em cada arquivo, porque a alternativa é lembrar de stubar
 * em todo teste novo que abra um select.
 */
if (typeof Element !== "undefined") {
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.setPointerCapture ??= () => {};
  Element.prototype.releasePointerCapture ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
}

/**
 * A tela de Imóveis guarda no sessionStorage a última lista vista na aba, e o
 * jsdom mantém o mesmo storage durante um arquivo de testes inteiro. Sem
 * limpar, o filtro que um teste aplicou reabriria no teste seguinte, e o
 * resultado dependeria da ordem em que eles rodam.
 */
beforeEach(() => {
  if (typeof window !== "undefined") window.sessionStorage.clear();
});
