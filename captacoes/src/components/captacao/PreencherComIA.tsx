"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, ImagePlus, Loader2, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { prepararPrint } from "@/lib/image";
import type { ResultadoIA } from "@/lib/ia-captacao";

const MAX_PRINTS = 6;

/**
 * Painel do "Preencher com IA" na nova captação: cola o material, a IA lê e
 * o formulário abaixo vem preenchido. Este componente só busca a leitura —
 * quem decide o que entra é o operador, no formulário.
 */
export function PreencherComIA({
  resultado,
  onPreenchido,
}: {
  /** Última leitura aplicada (mostra o resumo em vez do painel aberto). */
  resultado: ResultadoIA | null;
  onPreenchido: (r: ResultadoIA) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const [texto, setTexto] = useState("");
  const [prints, setPrints] = useState<File[]>([]);
  const [lendo, setLendo] = useState(false);

  const previews = useMemo(() => prints.map((f) => URL.createObjectURL(f)), [prints]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  function adicionar(arquivos: File[]) {
    const imagens = arquivos.filter((f) => f.type.startsWith("image/"));
    if (prints.length + imagens.length > MAX_PRINTS) {
      toast.warning(`Até ${MAX_PRINTS} prints por leitura.`);
    }
    setPrints([...prints, ...imagens].slice(0, MAX_PRINTS));
  }

  async function ler() {
    setLendo(true);
    try {
      const fd = new FormData();
      fd.set("texto", texto);
      for (const p of prints) fd.append("imagens", await prepararPrint(p));

      const res = await fetch("/api/captacao/extrair", { method: "POST", body: fd });
      const corpo = await res.json().catch(() => null);
      if (!res.ok || !corpo) {
        toast.error(corpo?.error ?? "Não foi possível ler o material agora.");
        return;
      }
      const r = corpo as ResultadoIA;
      if (r.preenchidos === 0) {
        toast.warning("A IA não encontrou dados do imóvel nesse material.");
        return;
      }
      onPreenchido(r);
      setAberto(false);
    } catch {
      toast.error("Falha ao preparar os prints. Tente outro formato.");
    } finally {
      setLendo(false);
    }
  }

  if (!aberto) {
    const nAvisos = resultado ? Object.keys(resultado.avisos).length : 0;
    return resultado ? (
      <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
        <div className="flex-1 space-y-1">
          <p>
            A IA preencheu {resultado.preenchidos}{" "}
            {resultado.preenchidos === 1 ? "campo" : "campos"}
            {nAvisos > 0 && (
              <>
                {" "}— <strong>{nAvisos} para conferir</strong>, em amarelo
              </>
            )}
            .
          </p>
          <p className="text-xs text-emerald-800">
            Revise tudo abaixo. Nada é salvo até você clicar em &quot;Criar captação&quot;.
          </p>
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={() => setAberto(true)}>
          Ler de novo
        </Button>
      </div>
    ) : (
      <Button type="button" variant="outline" className="w-full" onClick={() => setAberto(true)}>
        <Sparkles className="h-4 w-4" /> Preencher com IA
      </Button>
    );
  }

  return (
    <div className="space-y-3 rounded-lg border bg-muted/30 p-3">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-1.5 text-sm font-medium">
          <Sparkles className="h-4 w-4" /> Preencher com IA
        </p>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          onClick={() => setAberto(false)}
          aria-label="Fechar"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      <Textarea
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        onPaste={(e) => {
          // Print colado (Ctrl+V) entra como imagem, não como texto.
          const imagens = Array.from(e.clipboardData.files).filter((f) =>
            f.type.startsWith("image/")
          );
          if (imagens.length) {
            e.preventDefault();
            adicionar(imagens);
          }
        }}
        rows={6}
        className="bg-white text-[15px]"
        placeholder="Cole aqui a conversa com o proprietário, o texto do anúncio, o que tiver. Prints podem ser colados aqui também."
        disabled={lendo}
      />

      {prints.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {previews.map((src, i) => (
            <div key={src} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" className="h-16 w-16 rounded-md border object-cover" />
              <button
                type="button"
                onClick={() => setPrints(prints.filter((_, j) => j !== i))}
                className="absolute -right-1.5 -top-1.5 rounded-full bg-foreground p-0.5 text-background"
                aria-label="Remover print"
                disabled={lendo}
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <label>
          <input
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            disabled={lendo}
            onChange={(e) => {
              adicionar(Array.from(e.target.files ?? []));
              e.target.value = "";
            }}
          />
          <Button type="button" variant="outline" size="sm" asChild disabled={lendo}>
            <span>
              <ImagePlus className="h-4 w-4" /> Prints
            </span>
          </Button>
        </label>
        <Button
          type="button"
          size="sm"
          onClick={ler}
          disabled={lendo || (!texto.trim() && prints.length === 0)}
        >
          {lendo ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Lendo...
            </>
          ) : (
            "Ler e preencher"
          )}
        </Button>
      </div>

      {resultado && (
        <p className="text-xs text-muted-foreground">
          Ler de novo substitui o que estiver no formulário.
        </p>
      )}
    </div>
  );
}
