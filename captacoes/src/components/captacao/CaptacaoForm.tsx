"use client";

import { useEffect } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { captacaoSchema, type CaptacaoInput } from "@/lib/schemas";
import { maskTelefone } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AvisosIA, CampoCaptacao } from "@/lib/ia-captacao";
import { TelefoneJaCadastrado } from "./TelefoneJaCadastrado";

/**
 * Rótulo em versalete: o formulário é longo e quase todo campo de texto — com
 * rótulo do mesmo peso do conteúdo, a coluna virava uma parede cinza. Miúdo e
 * espaçado, ele sai da frente e o valor preenchido é que lidera.
 */
const ROTULO = "text-[10px] font-semibold uppercase tracking-[0.1em] text-[#7a7d70]";

/** Campo alto o bastante para o polegar, que é como este app é preenchido. */
const CAMPO = "h-12 rounded-xl border-[#e2e3dd] bg-white px-3.5 text-[15px]";

/**
 * Número dentro da caixinha de composição. Sem as setinhas do `number`: elas
 * roubam metade da largura útil de uma caixa de 58px e ninguém incrementa
 * metragem de um em um.
 */
const NUMERO =
  "w-full bg-transparent text-center text-[17px] font-bold leading-none text-[#2e302a] outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none";

/** Campo que a IA marcou para conferir: borda e fundo âmbar. */
const CONFERIR = "border-amber-400 bg-amber-50";

/** Motivo da IA para conferir o campo, logo abaixo dele. */
function AvisoIA({ texto }: { texto?: string }) {
  if (!texto) return null;
  return (
    <p className="flex items-start gap-1 text-xs text-amber-700">
      <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" />
      <span>{texto}</span>
    </p>
  );
}

/** Uma caixa da composição: o número grande e a unidade miúda por baixo. */
function CaixaNumero({
  id,
  rotulo,
  destaque = false,
  conferir = false,
  children,
}: {
  id: string;
  rotulo: string;
  /** A metragem puxa a cor da casa: é o número que define o imóvel. */
  destaque?: boolean;
  /** A IA marcou este número para conferir. */
  conferir?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label
      htmlFor={id}
      className={cn(
        "flex cursor-text flex-col items-center rounded-xl border px-1 pb-1.5 pt-2.5 focus-within:ring-2 focus-within:ring-ring",
        destaque ? "border-[#e6dfb8] bg-[#f7f3e8]" : "border-[#e2e3dd] bg-white",
        conferir && CONFERIR
      )}
    >
      {children}
      <span className="mt-1.5 text-[8.5px] font-semibold uppercase tracking-[0.06em] text-[#8b8e82]">
        {rotulo}
      </span>
    </label>
  );
}

export function CaptacaoForm({
  defaultValues,
  onSubmit,
  submitLabel = "Salvar",
  checarTelefone = false,
  avisos,
}: {
  defaultValues?: Partial<CaptacaoInput>;
  /**
   * Campos que a IA preencheu com dúvida (ver PreencherComIA). Ficam em âmbar,
   * com o motivo embaixo, até o operador mexer neles.
   */
  avisos?: AvisosIA;
  /** Retornar false sinaliza falha: o formulário continua marcado como sujo. */
  onSubmit: (data: CaptacaoInput) => Promise<void | boolean>;
  submitLabel?: string;
  /**
   * Avisa, ao digitar o WhatsApp, se o número já tem captação. Só faz sentido
   * onde o store do quadro está hidratado (é dele que sai a lista) — hoje, no
   * cadastro de captação nova.
   */
  checarTelefone?: boolean;
}) {
  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting, isDirty, dirtyFields },
  } = useForm<CaptacaoInput>({
    resolver: zodResolver(captacaoSchema),
    defaultValues,
  });

  // Mexeu no campo, conferiu: o aviso da IA sai da frente.
  const aviso = (campo: CampoCaptacao) => (dirtyFields[campo] ? undefined : avisos?.[campo]);

  // Alterações não salvas: avisa antes de fechar/recarregar a aba.
  useEffect(() => {
    if (!isDirty) return;
    const avisar = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [isDirty]);

  async function submeter(data: CaptacaoInput) {
    const ok = await onSubmit(data);
    // Salvou: os valores atuais viram a nova base (limpa o estado "sujo").
    if (ok !== false) reset(data);
  }

  return (
    <form onSubmit={handleSubmit(submeter)} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="endereco" className={ROTULO}>
          Endereço *
        </Label>
        <Input
          id="endereco"
          className={cn(CAMPO, aviso("endereco") && CONFERIR)}
          {...register("endereco")}
        />
        {errors.endereco && <p className="text-xs text-destructive">{errors.endereco.message}</p>}
        <AvisoIA texto={aviso("endereco")} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="apto" className={ROTULO}>
            Apto
          </Label>
          <Input
            id="apto"
            placeholder="302"
            className={cn(CAMPO, aviso("apto") && CONFERIR)}
            {...register("apto")}
          />
          <AvisoIA texto={aviso("apto")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="unidade" className={ROTULO}>
            Unidade
          </Label>
          <Input
            id="unidade"
            placeholder="—"
            className={cn(CAMPO, aviso("unidade") && CONFERIR)}
            {...register("unidade")}
          />
          <AvisoIA texto={aviso("unidade")} />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="bairro" className={ROTULO}>
          Bairro
        </Label>
        <Input
          id="bairro"
          className={cn(CAMPO, aviso("bairro") && CONFERIR)}
          {...register("bairro")}
        />
        <AvisoIA texto={aviso("bairro")} />
      </div>

      {/* Composição em caixinhas: são cinco números de um ou dois dígitos que
          se leem juntos ("2/1/1/1/210"), não cinco campos de texto. Assim
          cabem numa linha só no celular e a ficha do imóvel se lê de relance,
          do mesmo jeito que aparece no cartão da fila. */}
      <div className="space-y-1.5">
        <span className={cn(ROTULO, "block")}>Composição</span>
        <div className="grid grid-cols-5 gap-2">
          <CaixaNumero id="quartos" rotulo="quartos" conferir={!!aviso("quartos")}>
            <input id="quartos" type="number" min={0} className={NUMERO} {...register("quartos")} />
          </CaixaNumero>
          <CaixaNumero id="suites" rotulo="suítes" conferir={!!aviso("suites")}>
            <input id="suites" type="number" min={0} className={NUMERO} {...register("suites")} />
          </CaixaNumero>
          <CaixaNumero id="banheiros" rotulo="banh." conferir={!!aviso("banheiros")}>
            <input id="banheiros" type="number" min={0} className={NUMERO} {...register("banheiros")} />
          </CaixaNumero>
          <CaixaNumero id="vagas" rotulo="vagas" conferir={!!aviso("vagas")}>
            <input id="vagas" type="number" min={0} className={NUMERO} {...register("vagas")} />
          </CaixaNumero>
          <CaixaNumero id="metragem" rotulo="m²" destaque conferir={!!aviso("metragem")}>
            <input
              id="metragem"
              type="number"
              min={0}
              step="0.01"
              className={NUMERO}
              {...register("metragem")}
            />
          </CaixaNumero>
        </div>
        {/* As caixas são estreitas demais para o motivo caber embaixo de cada
            uma: os avisos da composição vêm juntos, nomeando o número. */}
        {(
          [
            ["quartos", "Quartos"],
            ["suites", "Suítes"],
            ["banheiros", "Banheiros"],
            ["vagas", "Vagas"],
            ["metragem", "m²"],
          ] as const
        ).map(([campo, nome]) =>
          aviso(campo) ? <AvisoIA key={campo} texto={`${nome}: ${aviso(campo)}`} /> : null
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="tipo_portaria" className={ROTULO}>
          Tipo de portaria
        </Label>
        <Input
          id="tipo_portaria"
          className={cn(CAMPO, aviso("tipo_portaria") && CONFERIR)}
          {...register("tipo_portaria")}
        />
        <AvisoIA texto={aviso("tipo_portaria")} />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="proprietario_nome" className={ROTULO}>
            Nome do proprietário
          </Label>
          <Input
            id="proprietario_nome"
            className={cn(CAMPO, aviso("proprietario_nome") && CONFERIR)}
            {...register("proprietario_nome")}
          />
          <AvisoIA texto={aviso("proprietario_nome")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="whatsapp" className={ROTULO}>
            WhatsApp
          </Label>
          <Controller
            control={control}
            name="whatsapp"
            render={({ field }) => (
              <Input
                id="whatsapp"
                className={cn(CAMPO, aviso("whatsapp") && CONFERIR)}
                inputMode="tel"
                placeholder="(11) 98888-7777"
                value={field.value ?? ""}
                onChange={(e) => field.onChange(maskTelefone(e.target.value))}
              />
            )}
          />
          {errors.whatsapp && <p className="text-xs text-destructive">{errors.whatsapp.message}</p>}
          <AvisoIA texto={aviso("whatsapp")} />
        </div>
      </div>

      {checarTelefone && (
        <TelefoneJaCadastrado
          whatsapp={watch("whatsapp")}
          onUsarProprietario={(nome) =>
            setValue("proprietario_nome", nome, { shouldDirty: true })
          }
        />
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="space-y-1.5">
          <Label htmlFor="valor_venda" className={ROTULO}>
            Valor de venda (R$)
          </Label>
          <Input
            id="valor_venda"
            className={cn(CAMPO, aviso("valor_venda") && CONFERIR)}
            inputMode="decimal"
            placeholder="0,00"
            {...register("valor_venda")}
          />
          <AvisoIA texto={aviso("valor_venda")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="valor_aluguel" className={ROTULO}>
            Aluguel pedido (R$)
          </Label>
          <Input
            id="valor_aluguel"
            className={cn(CAMPO, aviso("valor_aluguel") && CONFERIR)}
            inputMode="decimal"
            placeholder="0,00"
            {...register("valor_aluguel")}
          />
          <AvisoIA texto={aviso("valor_aluguel")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="valor_condominio" className={ROTULO}>
            Condomínio (R$)
          </Label>
          <Input
            id="valor_condominio"
            className={cn(CAMPO, aviso("valor_condominio") && CONFERIR)}
            inputMode="decimal"
            placeholder="0,00"
            {...register("valor_condominio")}
          />
          <AvisoIA texto={aviso("valor_condominio")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="valor_iptu" className={ROTULO}>
            IPTU (R$)
          </Label>
          <Input
            id="valor_iptu"
            className={cn(CAMPO, aviso("valor_iptu") && CONFERIR)}
            inputMode="decimal"
            placeholder="0,00"
            {...register("valor_iptu")}
          />
          <AvisoIA texto={aviso("valor_iptu")} />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="anuncio_url" className={ROTULO}>
            Link do anúncio
          </Label>
        <Input
          id="anuncio_url"
          className={cn(CAMPO, aviso("anuncio_url") && CONFERIR)}
          inputMode="url"
          placeholder="https://..."
          {...register("anuncio_url")}
        />
        {errors.anuncio_url && <p className="text-xs text-destructive">{errors.anuncio_url.message}</p>}
        <AvisoIA texto={aviso("anuncio_url")} />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="observacoes" className={ROTULO}>
            Observações
          </Label>
        <Textarea
          id="observacoes"
          className={cn(
            "rounded-xl border-[#e2e3dd] bg-white text-[15px]",
            aviso("observacoes") && CONFERIR
          )}
          {...register("observacoes")}
        />
        <AvisoIA texto={aviso("observacoes")} />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="pendencias" className={ROTULO}>
            Pendências / dificuldades
          </Label>
        <Textarea
          id="pendencias"
          className={cn(
            "rounded-xl border-[#e2e3dd] bg-white text-[15px]",
            aviso("pendencias") && CONFERIR
          )}
          placeholder="O que trava esta captação"
          {...register("pendencias")}
        />
        <AvisoIA texto={aviso("pendencias")} />
      </div>

      <div className="flex items-center justify-end gap-3">
        {isDirty && !isSubmitting && (
          <span className="text-xs font-medium text-amber-600">Alterações não salvas</span>
        )}
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Salvando..." : submitLabel}
        </Button>
      </div>
    </form>
  );
}
