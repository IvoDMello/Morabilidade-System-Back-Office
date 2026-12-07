/* eslint-disable @next/next/no-img-element -- enfeites são SVGs locais e só
   decorativos; o next/image mandaria tudo pelo loader do Supabase. */
import type { CSSProperties } from "react";
import medidas from "./enfeites.json";

/**
 * Peças do tema de Natal: pinheiros, luzes, partículas, brilhos, enfeites
 * pendurados, rena e gorro. Sem hooks e sem ler a data, para servirem tanto
 * nas páginas (servidor) quanto na Navbar (cliente). Quem decide se o tema
 * está no ar é secoes.tsx (servidor) e a Navbar (pelo contexto).
 *
 * Os desenhos estão em public/natal/, gerados por gerar-svgs.mjs.
 */

export type NomeRamo = keyof typeof medidas.ramos;

/** Mesmo sorteio do protótipo: posições e ritmos iguais a cada renderização. */
export function aleatorio(semente: number) {
  let s = (semente * 2654435761) >>> 0 || 7;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const pct = (n: number) => `${+n.toFixed(3)}%`;
const seg = (n: number) => `${+n.toFixed(2)}s`;

/** Altura da Navbar (NAVBAR_ALTURA). Repetida aqui porque a Navbar é módulo de cliente. */
export const ALTURA_NAVBAR = "clamp(64px, 7vw, 72px)";

/**
 * Ramo de pinheiro decorado. `style` posiciona a caixa e dá a largura; a
 * altura vem da proporção do desenho. A imagem passa da caixa porque o
 * desenho passa (galhos e halo saem pelo canto, como no protótipo).
 * `cedo`: carrega junto com a página (o que aparece sem rolar).
 */
export function Ramo({
  nome,
  style,
  cedo = false,
  emLinha = false,
}: {
  nome: NomeRamo;
  style?: CSSProperties;
  cedo?: boolean;
  emLinha?: boolean;
}) {
  const m = medidas.ramos[nome];
  const imagem: CSSProperties = {
    left: pct((m.x0 / m.w) * 100),
    top: pct((m.y0 / m.h) * 100),
    width: pct(((m.x1 - m.x0) / m.w) * 100),
    height: pct(((m.y1 - m.y0) / m.h) * 100),
  };
  const carga = cedo ? ({ fetchPriority: "low" } as const) : ({ loading: "lazy" } as const);
  return (
    <span
      aria-hidden
      className={emLinha ? "natal-peca natal-em-linha" : "natal-peca"}
      style={{ aspectRatio: `${m.w} / ${m.h}`, ...style }}
    >
      <img src={`/natal/${nome}.svg`} alt="" decoding="async" {...carga} style={imagem} />
      {m.brilho && (
        <img src={`/natal/${nome}-brilho.svg`} alt="" decoding="async" {...carga} style={imagem} />
      )}
    </span>
  );
}

/** Fio de luzinhas em arcos, esticado na largura de quem o contém. */
export function Luzes({
  quantidade,
  vaos,
  flecha = 10,
  semente,
  fio,
  className,
  style,
}: {
  quantidade: number;
  vaos: number;
  flecha?: number;
  semente: number;
  fio: string;
  className?: string;
  style?: CSSProperties;
}) {
  const r = aleatorio(semente);
  const W = 1000;
  let d = "";
  for (let s = 0; s < vaos; s++) {
    const x0 = (s * W) / vaos;
    const x1 = ((s + 1) * W) / vaos;
    d += `M${+x0.toFixed(1)} 1Q${+((x0 + x1) / 2).toFixed(1)} ${1 + flecha * 2} ${+x1.toFixed(1)} 1`;
  }
  return (
    <span aria-hidden className={className ? `natal-luzes ${className}` : "natal-luzes"} style={style}>
      <svg viewBox={`0 0 ${W} ${flecha + 4}`} preserveAspectRatio="none" style={{ height: flecha + 4 }}>
        <path d={d} stroke={fio} strokeWidth={1} fill="none" vectorEffect="non-scaling-stroke" />
      </svg>
      {Array.from({ length: quantidade }, (_, i) => {
        const u = (i + 0.5) / quantidade;
        const f = u * vaos - Math.floor(u * vaos);
        const rv = r();
        return (
          <span
            key={i}
            className="natal-lampada"
            style={
              {
                left: pct(u * 100),
                top: +(1 + flecha * 4 * f * (1 - f)).toFixed(1),
                "--d": seg(3.2 + rv * 2.8),
                "--a": seg(-rv * 6),
              } as CSSProperties
            }
          />
        );
      })}
    </span>
  );
}

/**
 * Pontinhos de luz subindo devagar. Zonas em % da área: [x0, x1, y0, y1].
 * No celular só as `celular` primeiras aparecem.
 */
export function Particulas({
  quantidade,
  celular,
  semente,
  zonas,
}: {
  quantidade: number;
  celular: number;
  semente: number;
  zonas: [number, number, number, number][];
}) {
  const r = aleatorio(semente);
  return (
    <>
      {Array.from({ length: quantidade }, (_, i) => {
        const z = zonas[i % zonas.length];
        const x = z[0] + r() * (z[1] - z[0]);
        const y = z[2] + r() * (z[3] - z[2]);
        const s = 2 + r() * 3.5;
        const rv = r();
        return (
          <span
            key={i}
            className={i < celular ? "natal-particula" : "natal-particula natal-so-desktop"}
            style={{
              left: pct(x),
              top: pct(y),
              width: +s.toFixed(1),
              height: +s.toFixed(1),
              boxShadow: `0 0 ${+(6 + s * 2).toFixed(1)}px ${+(1 + s * 0.6).toFixed(1)}px rgba(255,214,140,.45)`,
              animationDuration: seg(9 + rv * 8),
              animationDelay: seg(-rv * 16),
            }}
          />
        );
      })}
    </>
  );
}

const CAMINHO_BRILHO = "M0 -10Q0 0 10 0Q0 0 0 10Q0 0-10 0Q0 0 0-10Z";

/** Estrelinha de quatro pontas. `tamanho` é o raio, em px. */
export function Brilho({
  tamanho,
  cor = "#fbe9b8",
  pisca,
  style,
}: {
  tamanho: number;
  cor?: string;
  /** [duração, atraso] da piscada, em segundos. */
  pisca?: [number, number];
  style?: CSSProperties;
}) {
  return (
    <svg
      aria-hidden
      width={tamanho * 2}
      height={tamanho * 2}
      viewBox="-10 -10 20 20"
      className={pisca ? "natal-brilho natal-pisca-estrela" : "natal-brilho"}
      style={pisca ? { animationDuration: seg(pisca[0]), animationDelay: seg(pisca[1]), ...style } : style}
    >
      <path d={CAMINHO_BRILHO} fill={cor} />
    </svg>
  );
}

/** Brilhos espalhados pela área: [x %, y %, raio, cor?]. */
export function Brilhos({ itens, semente }: { itens: [number, number, number, string?][]; semente: number }) {
  const r = aleatorio(semente);
  return (
    <>
      {itens.map(([x, y, R, cor], i) => {
        const rv = r();
        return (
          <Brilho
            key={i}
            tamanho={R}
            cor={cor}
            pisca={[3.5 + rv * 3, -rv * 5]}
            style={{ position: "absolute", left: pct(x), top: pct(y), marginLeft: -R, marginTop: -R }}
          />
        );
      })}
    </>
  );
}

const ARQUIVO_PENDENTE = {
  ouro: "bola-ouro",
  bordo: "bola-bordo",
  champanhe: "bola-champanhe",
  estrela: "estrela",
} as const;

export interface Pendente {
  tipo: keyof typeof ARQUIVO_PENDENTE;
  /** Raio do enfeite, em px. */
  tamanho: number;
  /** Comprimento do fio, em px. */
  fio: number;
  /** Some no celular. */
  soDesktop?: boolean;
}

/** Enfeites pendurados por um fio, balançando. */
export function Pendentes({ itens, semente, style }: { itens: Pendente[]; semente: number; style?: CSSProperties }) {
  const r = aleatorio(semente);
  return (
    <span aria-hidden className="natal-pendentes" style={style}>
      {itens.map((o, i) => {
        const rv = r();
        const estrela = o.tipo === "estrela";
        return (
          <span
            key={i}
            className={o.soDesktop ? "natal-pendente natal-so-desktop" : "natal-pendente"}
            style={{ animationDuration: seg(6 + rv * 3), animationDelay: seg(-rv * 6) }}
          >
            <span className="natal-fio" style={{ height: o.fio }} />
            <img
              src={`/natal/${ARQUIVO_PENDENTE[o.tipo]}.svg`}
              alt=""
              loading="lazy"
              decoding="async"
              className={estrela ? "natal-pisca-estrela" : undefined}
              style={{
                width: +(o.tamanho * 2.8).toFixed(1),
                height: +(o.tamanho * 3.2).toFixed(1),
                marginTop: estrela ? -2 : 0,
                ...(estrela ? { animationDuration: seg(4 + rv * 3), animationDelay: seg(-rv * 5) } : null),
              }}
            />
          </span>
        );
      })}
    </span>
  );
}

/** Rena dourada atravessando a área da direita para a esquerda, com rastro. */
export function RenaCorrendo({ className }: { className?: string }) {
  return (
    <span aria-hidden className={className ? `natal-rena-pista ${className}` : "natal-rena-pista"}>
      <span className="natal-rena-corre">
        <span className="natal-rena-galope">
          <img src="/natal/rena.svg" alt="" decoding="async" fetchPriority="low" className="natal-rena" />
        </span>
      </span>
    </span>
  );
}

/** Rena dourada parada (MoraMétrica). */
export function RenaDourada({ style }: { style?: CSSProperties }) {
  return (
    <span aria-hidden className="natal-rena-parada" style={style}>
      <img src="/natal/rena-dourada.svg" alt="" loading="lazy" decoding="async" className="natal-rena" />
    </span>
  );
}

/**
 * Onde o desenho da logo fica dentro de cada arquivo, em % da imagem
 * (medido nos pixels). As três logos têm o mesmo desenho, só a margem muda.
 */
const CAIXA_DA_LOGO = {
  /** /logo-marca.png (Navbar) */
  marca: { left: 0.27, top: 0.45, width: 99.51, height: 99.1 },
  /** /Logo_fundoTransparente.png (logo grande do hero no celular) */
  transparente: { left: 26.8, top: 29.12, width: 48.07, height: 40.83 },
  /** /logo.jpeg (rodapé) */
  rodape: { left: 11.53, top: 11.92, width: 79.72, height: 74.53 },
} as const;

/**
 * Onde o gorro fica, em unidades de 1/240 da largura do desenho da logo
 * (medido nos pixels): o prédio mais alto vai de 102,6 a 139,9 na horizontal
 * e o telhado dele de 0,1 a 4,8 na vertical.
 *
 * A aba é centrada no telhado. Na escala 0,96 ela mede 44,2 e passa 3,3 de
 * cada lado do prédio: as pontas da aba são arredondadas, e com menos folga
 * os cantos do telhado aparecem (no protótipo, escala 0,86, o direito aparecia).
 */
const GORRO = { escala: 0.96, centroAbaX: 121.2, centroAbaY: 2.8 };
/** Largura ÷ altura do desenho, igual nas três logos. */
const PROPORCAO_LOGO = 2.093;

/**
 * Gorro de Papai Noel no prédio mais alto da logo. Vai dentro de um elemento
 * `position: relative` do tamanho exato da imagem da logo.
 */
export function GorroLogo({ logo, cedo = false }: { logo: keyof typeof CAIXA_DA_LOGO; cedo?: boolean }) {
  const c = CAIXA_DA_LOGO[logo];
  const [vx, vy, vw] = medidas.gorro.viewBox;
  const [ax, ay] = medidas.gorro.centroAba;
  const s = GORRO.escala;
  const alturaLogo = 240 / PROPORCAO_LOGO;
  const x = GORRO.centroAbaX - s * (ax - vx);
  const y = GORRO.centroAbaY - s * (ay - vy);
  return (
    <span
      aria-hidden
      className="natal-peca"
      style={{ left: pct(c.left), top: pct(c.top), width: pct(c.width), height: pct(c.height) }}
    >
      <img
        src="/natal/gorro.svg"
        alt=""
        decoding="async"
        {...(cedo ? ({ fetchPriority: "low" } as const) : ({ loading: "lazy" } as const))}
        style={{
          left: pct((x / 240) * 100),
          top: pct((y / alturaLogo) * 100),
          width: pct(((s * vw) / 240) * 100),
          height: "auto",
        }}
      />
    </span>
  );
}

/** Luzes e pinheirinhos da Navbar no desktop. Vai dentro do <header>. */
export function NatalCabecalho() {
  return (
    <>
      <Luzes quantidade={64} vaos={9} semente={5} fio="rgba(214,200,150,.45)" style={{ top: "100%" }} />
      {/* Recortados no cabeçalho: nas páginas em que ele é sticky (e não
          fixed), as pontas dos galhos alargariam a página. */}
      <span aria-hidden className="natal-camada">
        <Ramo nome="cabecalho-esq" cedo style={{ left: 0, top: 0, width: 58 }} />
        <Ramo nome="cabecalho-dir" cedo style={{ right: 0, top: 0, width: 58 }} />
      </span>
    </>
  );
}

/** Luzes penduradas na faixa da marca no celular (Imóveis, MoraMétrica). */
export function NatalFaixaCelular() {
  return <Luzes quantidade={22} vaos={4} semente={5} fio="rgba(214,200,150,.45)" style={{ top: "100%" }} />;
}
