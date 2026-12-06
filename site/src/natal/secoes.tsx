import { temaNatalAtivo } from "./config";
import {
  ALTURA_NAVBAR,
  Brilho,
  Brilhos,
  GorroLogo,
  Luzes,
  Particulas,
  Pendentes,
  Ramo,
  RenaCorrendo,
  RenaDourada,
} from "./pecas";

/**
 * Enfeites de Natal de cada seção do site (componentes de servidor). Cada um
 * confere a data e, fora do período, não desenha nada. As camadas
 * (`natal-camada`) recortam o que é delas, então a seção não precisa de
 * overflow: hidden (que cortaria a lista de sugestões da busca da MoraMétrica).
 */

// ── Home: hero ──────────────────────────────────────────────────────────────

/** Vai no hero, depois dos véus da foto e antes do conteúdo (que é z-10). */
export function NatalHero() {
  if (!temaNatalAtivo()) return null;
  return (
    <div aria-hidden className="natal-camada">
      <div
        className="natal-camada"
        style={{
          background:
            "radial-gradient(ellipse 30% 40% at 0% 0%, rgba(255,200,120,.16), transparent 70%), radial-gradient(ellipse 30% 40% at 100% 0%, rgba(255,200,120,.16), transparent 70%)",
        }}
      />
      <Particulas
        quantidade={26}
        celular={8}
        semente={21}
        zonas={[[2, 24, 12, 80], [76, 98, 12, 80], [24, 76, 8, 30], [8, 92, 70, 95]]}
      />
      <RenaCorrendo className="natal-rena-hero" />
      <Ramo nome="hero-sup-esq" cedo style={{ top: ALTURA_NAVBAR, left: 0, width: "clamp(130px, 19vw, 340px)" }} />
      <Ramo nome="hero-sup-dir" cedo style={{ top: ALTURA_NAVBAR, right: 0, width: "clamp(130px, 19vw, 340px)" }} />
      <span className="natal-so-desktop">
        <Pendentes
          semente={51}
          style={{ top: `calc(${ALTURA_NAVBAR} + 12px)`, left: "clamp(90px, 13vw, 260px)", gap: "clamp(14px, 2.2vw, 40px)" }}
          itens={[
            { tipo: "ouro", tamanho: 11, fio: 96 },
            { tipo: "estrela", tamanho: 9, fio: 150 },
            { tipo: "bordo", tamanho: 9, fio: 60 },
            { tipo: "champanhe", tamanho: 10, fio: 118 },
          ]}
        />
      </span>
      <Ramo nome="hero-inf-esq" cedo style={{ bottom: 0, left: 0, width: "clamp(150px, 22vw, 400px)" }} />
      <Ramo nome="hero-inf-dir" cedo style={{ bottom: 0, right: 0, width: "clamp(150px, 22vw, 400px)" }} />
    </div>
  );
}

/**
 * "Natal Morabilidade", acima do título do hero. Leva o `data-nav-limite`:
 * a Navbar fica sólida ao chegar no primeiro elemento marcado, e agora o
 * primeiro é este.
 */
export function NatalHeroSelo() {
  if (!temaNatalAtivo()) return null;
  return (
    <div data-nav-limite className="natal-selo">
      <span aria-hidden className="natal-selo-linha" />
      <Brilho tamanho={5.5} cor="#f1dfa8" />
      <span className="natal-selo-texto">Natal Morabilidade</span>
      <Brilho tamanho={5.5} cor="#f1dfa8" />
      <span aria-hidden className="natal-selo-linha natal-selo-linha-dir" />
    </div>
  );
}

/** Frase abaixo da busca do hero. */
export function NatalHeroFrase() {
  if (!temaNatalAtivo()) return null;
  return <p className="natal-frase-hero">Neste Natal, encontre o melhor lugar para chamar de lar.</p>;
}

/** Gorro na logo grande do hero (celular). Vai junto da imagem, num pai `relative`. */
export function NatalGorroHero() {
  if (!temaNatalAtivo()) return null;
  return <GorroLogo logo="transparente" cedo />;
}

// ── Home: destaques ─────────────────────────────────────────────────────────

/** Brilho dourado nas laterais da seção de destaques. */
export function NatalDestaques() {
  if (!temaNatalAtivo()) return null;
  return (
    <div
      aria-hidden
      className="natal-camada"
      style={{
        background:
          "radial-gradient(ellipse 22% 55% at 0% 50%, rgba(226,200,120,.22), transparent 75%), radial-gradient(ellipse 22% 55% at 100% 50%, rgba(226,200,120,.22), transparent 75%)",
      }}
    >
      <Brilhos semente={61} itens={[[3, 30, 5], [6, 62, 3.5], [2, 78, 4], [96, 24, 4], [93, 46, 5], [97, 70, 3.5]]} />
    </div>
  );
}

/** Raminho ao lado do título "Nossos destaques" (dentro do <h2>). */
export function NatalDestaquesTitulo() {
  if (!temaNatalAtivo()) return null;
  return (
    <Ramo
      nome="destaques-titulo"
      emLinha
      style={{ width: "clamp(84px, 9vw, 118px)", marginLeft: 14, marginTop: -16, marginBottom: -16 }}
    />
  );
}

// ── Home: chamada da MoraMétrica ────────────────────────────────────────────

/** Ramos para fora dos cantos do cartão. Vai num pai `relative` do tamanho do cartão. */
export function NatalMoraMetricaCantos() {
  if (!temaNatalAtivo()) return null;
  return (
    <>
      <Ramo nome="morametrica-sup-esq" style={{ left: -34, top: -34, width: "clamp(110px, 13vw, 190px)", zIndex: 2 }} />
      <Ramo nome="morametrica-inf-dir" style={{ right: -34, bottom: -34, width: "clamp(110px, 13vw, 190px)", zIndex: 2 }} />
    </>
  );
}

/** Dentro do cartão: brilho nos cantos, luzes no topo e a rena dourada. */
export function NatalMoraMetricaCartao() {
  if (!temaNatalAtivo()) return null;
  return (
    <div
      aria-hidden
      className="natal-camada"
      style={{
        borderRadius: "inherit",
        background:
          "radial-gradient(ellipse 40% 60% at 0% 0%, rgba(232,205,130,.13), transparent 70%), radial-gradient(ellipse 40% 60% at 100% 100%, rgba(232,205,130,.13), transparent 70%)",
      }}
    >
      <Luzes quantidade={34} vaos={6} flecha={9} semente={73} fio="rgba(226,207,108,.35)" className="natal-so-desktop" style={{ top: 0, left: "12%", right: "12%" }} />
      <Luzes quantidade={14} vaos={3} flecha={9} semente={73} fio="rgba(226,207,108,.35)" className="natal-so-celular" style={{ top: 0, left: "12%", right: "12%" }} />
      <RenaDourada style={{ left: "clamp(16px, 3vw, 40px)", bottom: 20, width: "clamp(70px, 8vw, 112px)", opacity: 0.8 }} />
    </div>
  );
}

// ── Home: faixa "Nossa região" ──────────────────────────────────────────────

/** Vai na faixa, depois dos véus do azulejo e antes do texto (que é z-10). */
export function NatalRegiao() {
  if (!temaNatalAtivo()) return null;
  return (
    <div aria-hidden className="natal-camada" style={{ boxShadow: "inset 0 0 60px rgba(255,214,140,.28)" }}>
      <Luzes quantidade={56} vaos={8} semente={81} fio="rgba(240,226,170,.5)" className="natal-so-desktop" style={{ top: 0 }} />
      <Luzes quantidade={20} vaos={4} semente={81} fio="rgba(240,226,170,.5)" className="natal-so-celular" style={{ top: 0 }} />
      <Ramo nome="regiao-inf-esq" style={{ left: 0, bottom: 0, width: "clamp(110px, 13vw, 220px)" }} />
      <Ramo nome="regiao-sup-dir" style={{ right: 0, top: 0, width: "clamp(110px, 13vw, 220px)" }} />
    </div>
  );
}

// ── Home: "Por que a Morabilidade" ──────────────────────────────────────────

/** Laço com pinheiro no canto da foto do Rodrigo. Vai dentro da coluna da foto. */
export function NatalPorQueLaco() {
  if (!temaNatalAtivo()) return null;
  return <Ramo nome="por-que-laco" style={{ left: -26, top: -30, width: "clamp(100px, 10vw, 140px)" }} />;
}

/** Raminho com estrela ao lado do rótulo "Por que a Morabilidade". */
export function NatalPorQueEstrela() {
  if (!temaNatalAtivo()) return null;
  return <Ramo nome="por-que-estrela" emLinha style={{ width: 46, marginLeft: 10, marginTop: -6, marginBottom: -6 }} />;
}

// ── Home: depoimentos ───────────────────────────────────────────────────────

/** Enfeites pendurados nos dois lados do topo da seção. */
export function NatalDepoimentos() {
  if (!temaNatalAtivo()) return null;
  return (
    <div aria-hidden className="natal-camada">
      <Pendentes
        semente={95}
        style={{ top: 0, left: "clamp(10px, 7vw, 140px)", gap: 22 }}
        itens={[
          { tipo: "estrela", tamanho: 8, fio: 90 },
          { tipo: "champanhe", tamanho: 8, fio: 54, soDesktop: true },
        ]}
      />
      <Pendentes
        semente={96}
        style={{ top: 0, right: "clamp(10px, 7vw, 140px)", gap: 22 }}
        itens={[
          { tipo: "ouro", tamanho: 8, fio: 60 },
          { tipo: "estrela", tamanho: 7, fio: 104, soDesktop: true },
        ]}
      />
    </div>
  );
}

/** Estrelinha dos dois lados do rótulo "Depoimentos". */
export function NatalBrilhoRotulo() {
  if (!temaNatalAtivo()) return null;
  return <Brilho tamanho={5} cor="#d9c56a" style={{ display: "inline-block", verticalAlign: "middle", margin: "-3px 12px 0" }} />;
}

// ── Imóveis ─────────────────────────────────────────────────────────────────

/** Vai no cabeçalho da listagem, antes do conteúdo. */
export function NatalImoveisHero() {
  if (!temaNatalAtivo()) return null;
  return (
    <div
      aria-hidden
      className="natal-camada"
      style={{
        background:
          "radial-gradient(ellipse 26% 70% at 0% 60%, rgba(232,205,130,.16), transparent 70%), radial-gradient(ellipse 26% 70% at 100% 60%, rgba(232,205,130,.16), transparent 70%)",
      }}
    >
      <Brilhos semente={111} itens={[[12, 30, 5], [22, 62, 3.5], [86, 34, 4.5], [78, 70, 3.5]]} />
      <Ramo nome="imoveis-inf-esq" cedo style={{ left: 0, bottom: 0, width: "clamp(120px, 17vw, 300px)" }} />
      <Ramo nome="imoveis-inf-dir" cedo style={{ right: 0, bottom: 0, width: "clamp(120px, 17vw, 300px)" }} />
      <span className="natal-so-desktop">
        <Pendentes
          semente={114}
          style={{ top: 0, left: "clamp(40px, 9vw, 190px)", gap: 26 }}
          itens={[
            { tipo: "bordo", tamanho: 9, fio: 70 },
            { tipo: "estrela", tamanho: 8, fio: 120 },
          ]}
        />
        <Pendentes
          semente={115}
          style={{ top: 0, right: "clamp(40px, 9vw, 190px)", gap: 26 }}
          itens={[
            { tipo: "estrela", tamanho: 8, fio: 110 },
            { tipo: "ouro", tamanho: 9, fio: 64 },
          ]}
        />
      </span>
    </div>
  );
}

// ── MoraMétrica ─────────────────────────────────────────────────────────────

/** Vai no topo da página da MoraMétrica, antes do conteúdo. */
export function NatalMoraMetricaHero() {
  if (!temaNatalAtivo()) return null;
  return (
    <div
      aria-hidden
      className="natal-camada"
      style={{
        background:
          "radial-gradient(ellipse 24% 60% at 0% 100%, rgba(232,205,130,.15), transparent 70%), radial-gradient(ellipse 24% 60% at 100% 100%, rgba(232,205,130,.15), transparent 70%)",
      }}
    >
      <Ramo nome="morametrica-pagina-inf-esq" cedo style={{ left: 0, bottom: 0, width: "clamp(110px, 14vw, 250px)" }} />
      <Ramo nome="morametrica-pagina-inf-dir" cedo style={{ right: 0, bottom: 0, width: "clamp(110px, 14vw, 250px)" }} />
      <RenaDourada style={{ right: "clamp(24px, 6vw, 120px)", top: 26, width: "clamp(90px, 9vw, 150px)", opacity: 0.75 }} />
    </div>
  );
}

// ── Rodapé ──────────────────────────────────────────────────────────────────

/** Guirlanda sobre a borda do rodapé e a mensagem de Boas Festas. Primeiro filho do <footer>. */
export function NatalRodape() {
  if (!temaNatalAtivo()) return null;
  return (
    <>
      <div aria-hidden className="natal-guirlanda">
        <img src="/natal/guirlanda.svg" alt="" loading="lazy" decoding="async" />
        <img src="/natal/guirlanda-brilho.svg" alt="" loading="lazy" decoding="async" />
      </div>
      <div className="natal-rodape-topo">
        <div className="natal-rodape-mensagem">
          <p className="natal-rodape-frase">Que neste Natal, o melhor lugar do mundo seja o seu lar.</p>
          <p className="natal-rodape-assinatura">
            <span aria-hidden className="natal-rodape-linha" />
            Boas festas! · Morabilidade
            <span aria-hidden className="natal-rodape-linha" />
          </p>
        </div>
      </div>
    </>
  );
}

/** Gorro na logo do rodapé. Vai junto da imagem, num pai `relative`. */
export function NatalGorroRodape() {
  if (!temaNatalAtivo()) return null;
  return <GorroLogo logo="rodape" />;
}
