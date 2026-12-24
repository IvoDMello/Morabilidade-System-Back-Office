"use client";

import { use, useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Upload, Trash2, Star, Loader2, ImageOff, RotateCw, GripVertical } from "lucide-react";
import { useDropzone } from "react-dropzone";
import { toast } from "sonner";
import { api, getErrorMessage } from "@/lib/api";
import { Sparkles } from "lucide-react";
import { ImovelForm, type ImovelFormData } from "@/components/imoveis/imovel-form";
import { CompartilharImovelButton } from "@/components/imoveis/compartilhar-imovel-button";
import { InteressadosImovel } from "@/components/imoveis/interessados-imovel";
import { AcompanhamentoImovel } from "@/components/imoveis/acompanhamento-imovel";
import { FichasImovel } from "@/components/fichas/fichas-imovel";
import { AutorizacaoImovel } from "@/components/fichas/autorizacao-imovel";
import { AudienciaImovel } from "@/components/imoveis/audiencia-imovel";
import { DocumentosImovel } from "@/components/imoveis/documentos-imovel";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { hrefDaUltimaLista } from "@/lib/filtros-imoveis";
import type { Imovel, Foto } from "@/types";

// Mesmos rótulos do site, usados no título público de fallback.
const TIPO_IMOVEL_LABEL: Record<string, string> = {
  casa: "Casa",
  casa_vila: "Casa de vila",
  casa_condominio: "Casa de condomínio",
  apartamento: "Apartamento",
  cobertura: "Cobertura",
};

const MAX_FOTOS = 30;

// ── Galeria de fotos ──────────────────────────────────────────────────────────

function GaleriaFotos({ imovelId, fotos: fotosProp, onAtualizar }: {
  imovelId: string;
  fotos: Foto[];
  onAtualizar: () => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [confirmFoto, setConfirmFoto] = useState<Foto | null>(null);
  const [deletandoLoading, setDeletandoLoading] = useState(false);
  const [rotacionandoId, setRotacionandoId] = useState<string | null>(null);
  const [reordenando, setReordenando] = useState(false);
  const [confirmApagarTodas, setConfirmApagarTodas] = useState(false);
  const [apagandoTodas, setApagandoTodas] = useState(false);

  // Cópia local da lista para suportar reordenação otimista (rollback em erro).
  const [fotos, setFotos] = useState<Foto[]>(fotosProp);
  useEffect(() => { setFotos(fotosProp); }, [fotosProp]);

  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const onDrop = useCallback(
    async (files: File[]) => {
      if (fotos.length + files.length > MAX_FOTOS) {
        toast.error(`Limite de ${MAX_FOTOS} fotos. Você pode adicionar ainda ${MAX_FOTOS - fotos.length}.`);
        return;
      }
      setUploading(true);
      try {
        const formData = new FormData();
        files.forEach((f) => formData.append("fotos", f));
        // O interceptor do `api` remove o Content-Type quando o body é FormData
        // (do contrário axios v1 converte o FormData em JSON e o server responde 422).
        await api.post(`/imoveis/${imovelId}/fotos`, formData);
        toast.success(`${files.length} foto${files.length > 1 ? "s" : ""} enviada${files.length > 1 ? "s" : ""} com sucesso.`);
        onAtualizar();
      } catch (err: unknown) {
        console.error("[upload fotos] erro completo:", err);
        toast.error(getErrorMessage(err, "Erro ao enviar fotos. Tente novamente."));
      } finally {
        setUploading(false);
      }
    },
    [imovelId, fotos.length, onAtualizar]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "image/jpeg": [], "image/png": [], "image/webp": [] },
    disabled: uploading || fotos.length >= MAX_FOTOS,
  });

  async function handleDeletarFoto() {
    if (!confirmFoto) return;
    setDeletandoLoading(true);
    try {
      await api.delete(`/imoveis/${imovelId}/fotos/${confirmFoto.id}`);
      toast.success("Foto excluída.");
      setConfirmFoto(null);
      onAtualizar();
    } catch {
      toast.error("Erro ao excluir foto.");
    } finally {
      setDeletandoLoading(false);
    }
  }

  async function handleApagarTodas() {
    const qtd = fotos.length;
    setApagandoTodas(true);
    try {
      await api.delete(`/imoveis/${imovelId}/fotos`);
      toast.success(qtd === 1 ? "Foto excluída." : `${qtd} fotos excluídas.`);
      setConfirmApagarTodas(false);
      onAtualizar();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Erro ao excluir as fotos."));
    } finally {
      setApagandoTodas(false);
    }
  }

  async function rotacionarFoto(foto: Foto) {
    setRotacionandoId(foto.id);
    try {
      await api.post(`/imoveis/${imovelId}/fotos/${foto.id}/rotacionar`, { graus: 90 });
      toast.success("Foto girada.");
      onAtualizar();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Erro ao girar a foto."));
    } finally {
      setRotacionandoId(null);
    }
  }

  async function persistirNovaOrdem(novaLista: Foto[]) {
    setReordenando(true);
    try {
      await api.patch(`/imoveis/${imovelId}/fotos/ordem`, {
        foto_ids: novaLista.map((f) => f.id),
      });
      // Atualização leve: a chamada onAtualizar refaz o GET para refletir
      // o `ordem` persistido, garantindo consistência se outra aba mudar.
      onAtualizar();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Erro ao reordenar fotos. Restaurando."));
      setFotos(fotosProp); // rollback
    } finally {
      setReordenando(false);
    }
  }

  function moverFoto(de: number, para: number) {
    if (de === para || para < 0 || para >= fotos.length) return;
    const novaLista = [...fotos];
    const [moved] = novaLista.splice(de, 1);
    novaLista.splice(para, 0, moved);
    setFotos(novaLista);
    persistirNovaOrdem(novaLista);
  }

  function handleDragStart(e: React.DragEvent<HTMLDivElement>, index: number) {
    setDragIndex(index);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", String(index));
  }
  function handleDragOver(e: React.DragEvent<HTMLDivElement>, index: number) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverIndex !== index) setDragOverIndex(index);
  }
  function handleDrop(e: React.DragEvent<HTMLDivElement>, index: number) {
    e.preventDefault();
    if (dragIndex === null) return;
    moverFoto(dragIndex, index);
    setDragIndex(null);
    setDragOverIndex(null);
  }
  function handleDragEnd() {
    setDragIndex(null);
    setDragOverIndex(null);
  }

  // Mostra apenas o que o usuário enxergaria pela ordem atual (índice = capa).
  const cabecalhoAjuda = useMemo(
    () => "A primeira foto é a capa. Arraste para reordenar. Use o ícone de girar para corrigir a orientação.",
    []
  );

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-6">
      <div className="pb-2 mb-4 border-b border-slate-100">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Fotos</h3>
          <div className="flex items-center gap-3">
            {reordenando && (
              <span className="flex items-center gap-1 text-xs text-slate-400">
                <Loader2 className="w-3 h-3 animate-spin" /> salvando ordem…
              </span>
            )}
            <span className="text-xs text-slate-400">{fotos.length}/{MAX_FOTOS}</span>
            {fotos.length > 0 && (
              <button
                type="button"
                onClick={() => setConfirmApagarTodas(true)}
                disabled={uploading || reordenando || apagandoTodas}
                className="flex items-center gap-1 px-2 py-1 text-xs font-medium text-red-600 border border-red-200 rounded-md hover:bg-red-50 transition disabled:opacity-50"
              >
                <Trash2 className="w-3 h-3" />
                Apagar todas
              </button>
            )}
          </div>
        </div>
        {fotos.length > 0 && (
          <p className="mt-2 text-xs text-slate-400">{cabecalhoAjuda}</p>
        )}
      </div>

      {/* Dropzone */}
      {fotos.length < MAX_FOTOS && (
        <div
          {...getRootProps()}
          className={`mb-4 border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition ${
            isDragActive
              ? "border-[#585a4f] bg-[#585a4f]/5"
              : "border-slate-200 hover:border-[#585a4f]/40 hover:bg-slate-50"
          } ${uploading ? "opacity-50 cursor-not-allowed" : ""}`}
        >
          <input {...getInputProps()} />
          {uploading ? (
            <div className="flex flex-col items-center gap-2" style={{ color: "#585a4f" }}>
              <Loader2 className="w-6 h-6 animate-spin" />
              <p className="text-sm font-medium">Enviando fotos...</p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 text-slate-400">
              <Upload className="w-6 h-6" />
              <p className="text-sm font-medium text-slate-600">
                {isDragActive ? "Solte as fotos aqui" : "Clique ou arraste fotos aqui"}
              </p>
              <p className="text-xs">JPEG, PNG, WebP · Até {MAX_FOTOS - fotos.length} foto{MAX_FOTOS - fotos.length !== 1 ? "s" : ""}</p>
            </div>
          )}
        </div>
      )}

      {/* Grid de fotos */}
      {fotos.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-8 text-slate-300">
          <ImageOff className="w-8 h-8" />
          <p className="text-sm">Nenhuma foto cadastrada</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {fotos.map((foto, index) => {
            const isDragging = dragIndex === index;
            const isOver = dragOverIndex === index && dragIndex !== index;
            const isRotating = rotacionandoId === foto.id;
            return (
              <div
                key={foto.id}
                draggable={!reordenando && !isRotating}
                onDragStart={(e) => handleDragStart(e, index)}
                onDragOver={(e) => handleDragOver(e, index)}
                onDrop={(e) => handleDrop(e, index)}
                onDragEnd={handleDragEnd}
                className={`relative group aspect-square rounded-lg border transition cursor-grab active:cursor-grabbing ${
                  isDragging ? "opacity-40 border-[#585a4f]" : "border-slate-100"
                } ${isOver ? "ring-2 ring-[#585a4f] ring-offset-1" : ""}`}
                title="Arraste para reordenar"
              >
                <img
                  src={foto.url}
                  alt={`Foto ${index + 1}`}
                  draggable={false}
                  loading="lazy"
                  decoding="async"
                  width={400}
                  height={400}
                  className="w-full h-full object-cover rounded-lg pointer-events-none select-none"
                />
                {index === 0 && (
                  <div className="absolute top-1 left-1 flex items-center gap-0.5 bg-amber-400 text-white text-xs px-1.5 py-0.5 rounded-md font-medium shadow">
                    <Star className="w-3 h-3 fill-current" />
                    Capa
                  </div>
                )}

                <div className="absolute bottom-1 left-1 p-0.5 bg-black/40 text-white rounded-md opacity-0 group-hover:opacity-100 transition">
                  <GripVertical className="w-3 h-3" />
                </div>

                <div className="absolute top-1 right-1 flex gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100 transition">
                  <button
                    type="button"
                    draggable={false}
                    disabled={isRotating}
                    onClick={(e) => { e.stopPropagation(); rotacionarFoto(foto); }}
                    className="p-1 bg-slate-700 hover:bg-slate-800 text-white rounded-md disabled:opacity-60"
                    title="Girar 90°"
                  >
                    <RotateCw className={`w-3 h-3 ${isRotating ? "animate-spin" : ""}`} />
                  </button>
                  <button
                    type="button"
                    draggable={false}
                    onClick={(e) => { e.stopPropagation(); setConfirmFoto(foto); }}
                    className="p-1 bg-red-500 hover:bg-red-600 text-white rounded-md"
                    title="Excluir foto"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>

                <div className="absolute bottom-1 right-1 flex flex-col gap-0.5 opacity-0 group-hover:opacity-100 [@media(hover:none)]:opacity-100 transition">
                  <button
                    type="button"
                    draggable={false}
                    disabled={index === 0 || reordenando}
                    onClick={(e) => { e.stopPropagation(); moverFoto(index, index - 1); }}
                    className="px-1.5 text-[10px] leading-none bg-white/90 hover:bg-white border border-slate-200 text-slate-700 rounded disabled:opacity-30"
                    title="Mover para frente"
                  >
                    ◀
                  </button>
                  <button
                    type="button"
                    draggable={false}
                    disabled={index === fotos.length - 1 || reordenando}
                    onClick={(e) => { e.stopPropagation(); moverFoto(index, index + 1); }}
                    className="px-1.5 text-[10px] leading-none bg-white/90 hover:bg-white border border-slate-200 text-slate-700 rounded disabled:opacity-30"
                    title="Mover para trás"
                  >
                    ▶
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={!!confirmFoto}
        onOpenChange={(open) => { if (!open) setConfirmFoto(null); }}
        title="Excluir foto"
        description="Tem certeza que deseja excluir esta foto? A ação não pode ser desfeita."
        loading={deletandoLoading}
        onConfirm={handleDeletarFoto}
      />

      <ConfirmDialog
        open={confirmApagarTodas}
        onOpenChange={(open) => { if (!open && !apagandoTodas) setConfirmApagarTodas(false); }}
        title="Apagar todas as fotos"
        description={
          fotos.length === 1
            ? "Tem certeza que deseja excluir a única foto deste imóvel? A ação não pode ser desfeita."
            : `Tem certeza que deseja excluir as ${fotos.length} fotos deste imóvel? A ação não pode ser desfeita.`
        }
        confirmLabel="Apagar todas"
        loading={apagandoTodas}
        onConfirm={handleApagarTodas}
      />
    </div>
  );
}

// ── Página principal ──────────────────────────────────────────────────────────

export default function EditarImovelPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();

  const [imovel, setImovel] = useState<Imovel | null>(null);
  const [loadingDados, setLoadingDados] = useState(true);
  const [salvando, setSalvando] = useState(false);
  // ?aba=documentos: o ícone de anexo do card da listagem abre direto nos documentos.
  const [abaAtiva, setAbaAtiva] = useState<"dados" | "documentos" | "acompanhamento" | "fichas" | "autorizacao">(
    () => (searchParams.get("aba") === "documentos" ? "documentos" : "dados"),
  );
  // A seta de voltar leva para a lista de onde o corretor veio, com filtro e
  // página. Lido no efeito, e não no render, porque o sessionStorage não
  // existe no servidor; até lá, `/imoveis` puro também reabre essa lista.
  const [hrefLista, setHrefLista] = useState("/imoveis");
  useEffect(() => setHrefLista(hrefDaUltimaLista()), []);

  const carregarImovel = useCallback(async () => {
    try {
      const res = await api.get<Imovel>(`/imoveis/${id}`);
      setImovel(res.data);
    } catch {
      toast.error("Imóvel não encontrado.");
      router.push("/imoveis");
    } finally {
      setLoadingDados(false);
    }
  }, [id, router]);

  useEffect(() => {
    carregarImovel();
  }, [carregarImovel]);

  async function handleSubmit(data: ImovelFormData) {
    setSalvando(true);
    try {
      const payload = {
        ...data,
        corretor_id: data.corretor_id || null,
        proprietario_id: data.proprietario_id || null,
        mobiliado: data.mobiliado || null,
      };
      await api.put(`/imoveis/${id}`, payload);
      toast.success("Imóvel atualizado com sucesso!");
      carregarImovel();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Erro ao salvar. Verifique os dados."));
    } finally {
      setSalvando(false);
    }
  }

  if (loadingDados) {
    return (
      <div className="flex items-center justify-center h-64 gap-2 text-slate-400 text-sm">
        <div className="w-4 h-4 border-2 border-slate-200 border-t-[#585a4f] rounded-full animate-spin" />
        Carregando imóvel...
      </div>
    );
  }

  if (!imovel) return null;

  // Mesmo título que a página pública do imóvel usa (e que vai na mensagem
  // de compartilhamento): título cadastrado ou fallback tipo + bairro/cidade.
  const tituloPublico =
    imovel.titulo?.trim() ||
    `${TIPO_IMOVEL_LABEL[imovel.tipo_imovel] ?? imovel.tipo_imovel} em ${imovel.bairro}, ${imovel.cidade}`;

  // Monta defaultValues a partir do imóvel carregado
  const defaultValues: Partial<ImovelFormData> = {
    codigo: imovel.codigo,
    titulo: imovel.titulo ?? "",
    tipo_negocio: imovel.tipo_negocio,
    disponibilidade: imovel.disponibilidade,
    condicao: imovel.condicao,
    cep: imovel.cep ?? "",
    logradouro: imovel.logradouro,
    numero: imovel.numero ?? "",
    complemento: imovel.complemento ?? "",
    bairro: imovel.bairro,
    cidade: imovel.cidade,
    tipo_imovel: imovel.tipo_imovel,
    dormitorios: imovel.dormitorios ?? null,
    suites: imovel.suites ?? null,
    banheiros: imovel.banheiros ?? null,
    lavabos: imovel.lavabos ?? null,
    vagas_garagem: imovel.vagas_garagem ?? null,
    mobiliado: imovel.mobiliado ?? null,
    andar: imovel.andar ?? null,
    ano_construcao: imovel.ano_construcao ?? null,
    idade_predio: imovel.idade_predio ?? null,
    area_total: imovel.area_total ?? null,
    area_util: imovel.area_util ?? null,
    valor_venda: imovel.valor_venda ?? null,
    valor_locacao: imovel.valor_locacao ?? null,
    valor_sob_consulta: imovel.valor_sob_consulta ?? false,
    iptu_mensal: imovel.iptu_mensal ?? null,
    condominio_mensal: imovel.condominio_mensal ?? null,
    inscricao_municipal: imovel.inscricao_municipal ?? "",
    rgi: imovel.rgi ?? "",
    numero_matricula: imovel.numero_matricula ?? "",
    descricao: imovel.descricao ?? "",
    observacoes_internas: imovel.observacoes_internas ?? "",
    instagram_url: imovel.instagram_url ?? "",
    youtube_url: imovel.youtube_url ?? "",
    corretor_id: imovel.corretor_id ?? null,
    proprietario_id: imovel.proprietario_id ?? null,
    destaque_ordem: imovel.destaque_ordem ?? null,
    tag_ids: imovel.tags?.map((t) => t.id) ?? [],
  };

  return (
    <div>
      {/* Cabeçalho */}
      <div className="flex items-center gap-3 mb-6">
        <Link
          href={hrefLista}
          aria-label="Voltar para a lista de imóveis"
          className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Editar imóvel</h1>
            <span className="font-mono text-sm font-medium text-slate-400 bg-slate-100 px-2 py-0.5 rounded">
              {imovel.codigo}
            </span>
          </div>
          <p className="text-slate-500 text-sm truncate">
            {imovel.logradouro}{imovel.numero ? `, ${imovel.numero}` : ""}, {imovel.bairro}, {imovel.cidade}
          </p>
        </div>
      </div>

      {/* Tabs, rolagem horizontal no mobile para não estourar a largura */}
      <div className="flex gap-1 mb-4 border-b border-slate-200 overflow-x-auto whitespace-nowrap [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
        {(
          [
            { key: "dados", label: "Dados do imóvel" },
            { key: "documentos", label: "Documentos" },
            { key: "acompanhamento", label: "Acompanhamento" },
            { key: "fichas", label: "Fichas de visita" },
            { key: "autorizacao", label: "Autorização" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setAbaAtiva(tab.key)}
            className={`shrink-0 px-4 py-2 text-sm font-medium border-b-2 transition ${
              abaAtiva === tab.key
                ? "border-[#585a4f] text-[#585a4f]"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {abaAtiva === "dados" && (
        <>
          {/* Audiência no site (público) */}
          <AudienciaImovel codigo={imovel.codigo} />

          {/* Formulário de dados */}
          <ImovelForm
            key={imovel.id}
            defaultValues={defaultValues}
            onSubmit={handleSubmit}
            isLoading={salvando}
            submitLabel="Salvar alterações"
            acoesSecundarias={
              <CompartilharImovelButton
                codigo={imovel.codigo}
                titulo={tituloPublico}
              />
            }
          />

          {/* Galeria de fotos */}
          <div className="mt-8">
            <GaleriaFotos
              imovelId={id}
              fotos={imovel.fotos ?? []}
              onAtualizar={carregarImovel}
            />
          </div>

          {/* Clientes interessados (matches) */}
          <div className="mt-4 bg-white rounded-xl border border-slate-200 p-4 sm:p-6">
            <div className="flex items-center gap-2 mb-4 pb-2 border-b border-slate-100">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <h2 className="text-sm font-semibold text-slate-700">Clientes interessados</h2>
              <span className="text-xs text-slate-400">
                · clientes cuja preferência ativa casa com este imóvel
              </span>
            </div>
            <InteressadosImovel
              imovelId={imovel.id}
              imovelCodigo={imovel.codigo}
              imovelBairro={imovel.bairro}
              imovelCidade={imovel.cidade}
              imovelTipoImovel={imovel.tipo_imovel}
              imovelTipoNegocio={imovel.tipo_negocio}
              imovelDormitorios={imovel.dormitorios}
              imovelValorVenda={imovel.valor_venda}
              imovelValorLocacao={imovel.valor_locacao}
            />
          </div>
        </>
      )}

      {abaAtiva === "documentos" && <DocumentosImovel imovelId={imovel.id} />}

      {abaAtiva === "acompanhamento" && (
        <AcompanhamentoImovel
          imovelId={imovel.id}
          createdAt={imovel.created_at}
          relatorio30diasEnviadoEm={imovel.relatorio_30dias_enviado_em ?? null}
        />
      )}

      {abaAtiva === "fichas" && <FichasImovel imovelId={imovel.id} imovelCodigo={imovel.codigo} />}

      {abaAtiva === "autorizacao" && <AutorizacaoImovel imovelId={imovel.id} />}
    </div>
  );
}
