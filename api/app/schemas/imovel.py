from pydantic import BaseModel, field_serializer, field_validator
from typing import Optional, List
from enum import Enum
from decimal import Decimal


class TipoNegocio(str, Enum):
    venda = "venda"
    locacao = "locacao"
    ambos = "ambos"


class Disponibilidade(str, Enum):
    disponivel = "disponivel"
    # Imóvel que já está na carteira mas ainda não foi anunciado: os corretores
    # o encontram no painel, o site não. Fica fora do site sem nenhum filtro a
    # mais porque todo endpoint público pede `disponivel` explicitamente.
    em_cadastro = "em_cadastro"
    reservado = "reservado"
    vendido_locado = "vendido_locado"


class TipoImovel(str, Enum):
    apartamento = "apartamento"
    casa = "casa"
    casa_vila = "casa_vila"
    casa_condominio = "casa_condominio"
    cobertura = "cobertura"


class Mobiliado(str, Enum):
    sim = "sim"
    nao = "nao"
    semi = "semi-mobiliado"


class CondicaoImovel(str, Enum):
    em_construcao = "em_construcao"
    na_planta = "na_planta"
    novo = "novo"
    usado = "usado"


class ImovelCreate(BaseModel):
    codigo: Optional[str] = None  # gerado automaticamente se None
    titulo: Optional[str] = None
    tipo_negocio: TipoNegocio
    disponibilidade: Disponibilidade = Disponibilidade.disponivel
    cidade: str
    bairro: str
    logradouro: str
    numero: Optional[str] = None
    complemento: Optional[str] = None
    cep: Optional[str] = None
    tipo_imovel: TipoImovel
    dormitorios: Optional[int] = None
    suites: Optional[int] = None
    banheiros: Optional[int] = None
    lavabos: Optional[int] = None
    vagas_garagem: Optional[int] = None
    mobiliado: Optional[Mobiliado] = None
    condicao: CondicaoImovel
    andar: Optional[int] = None
    ano_construcao: Optional[int] = None
    idade_predio: Optional[int] = None
    area_total: Optional[Decimal] = None
    area_util: Optional[Decimal] = None
    valor_venda: Optional[Decimal] = None
    valor_locacao: Optional[Decimal] = None
    valor_sob_consulta: bool = False  # esconde os valores no site público ("Sob consulta")
    iptu_mensal: Optional[Decimal] = None
    condominio_mensal: Optional[Decimal] = None
    inscricao_municipal: Optional[str] = None
    rgi: Optional[str] = None
    numero_matricula: Optional[str] = None
    descricao: Optional[str] = None
    observacoes_internas: Optional[str] = None  # visível para usuários autenticados; oculto no público
    instagram_url: Optional[str] = None  # link do anúncio/vídeo no Instagram; exibido no site público
    youtube_url: Optional[str] = None  # link do vídeo no YouTube; exibido no site público
    corretor_id: Optional[str] = None
    proprietario_id: Optional[str] = None  # FK para clientes; sincroniza com contratos_locacao
    destaque_ordem: Optional[int] = None  # 1-10 ou None
    tag_ids: Optional[List[str]] = []

    # Espaço sobrando na ponta ("Leblon ") duplicava o bairro no filtro do site.
    @field_validator("cidade", "bairro", "logradouro")
    @classmethod
    def _aparar_espacos(cls, v: Optional[str]) -> Optional[str]:
        return v.strip() if v else v


class ImovelUpdate(ImovelCreate):
    tipo_negocio: Optional[TipoNegocio] = None
    disponibilidade: Optional[Disponibilidade] = None
    cidade: Optional[str] = None
    bairro: Optional[str] = None
    logradouro: Optional[str] = None
    tipo_imovel: Optional[TipoImovel] = None
    condicao: Optional[CondicaoImovel] = None


class FotoOut(BaseModel):
    id: str
    url: str
    ordem: int


class ImovelOut(ImovelCreate):
    id: str
    codigo: str
    tag_ids: List[str] = []
    fotos: List[FotoOut] = []
    tags: List[dict] = []
    proprietario: Optional[dict] = None  # {id, nome_completo, telefone, email} se houver
    created_at: str
    updated_at: str

    @field_serializer(
        "area_total", "area_util", "valor_venda", "valor_locacao",
        "iptu_mensal", "condominio_mensal"
    )
    def serializar_decimal(self, v: Optional[Decimal]) -> Optional[float]:
        return float(v) if v is not None else None


class TipoDocumentoImovel(str, Enum):
    """Flag do documento interno. `matricula` é o que o painel chama de RGI
    (certidão de matrícula do Registro Geral de Imóveis); o valor ficou com o
    nome antigo para não mexer no banco nem no CRM do WhatsApp."""
    contrato = "contrato"
    matricula = "matricula"
    iptu = "iptu"
    escritura = "escritura"
    planta = "planta"
    condominio = "condominio"
    outro = "outro"


class ImovelListOut(BaseModel):
    id: str
    codigo: str
    titulo: Optional[str] = None
    tipo_negocio: TipoNegocio
    disponibilidade: Disponibilidade
    cidade: str
    bairro: str
    logradouro: str
    numero: Optional[str] = None
    tipo_imovel: TipoImovel
    dormitorios: Optional[int] = None
    suites: Optional[int] = None
    banheiros: Optional[int] = None
    lavabos: Optional[int] = None
    vagas_garagem: Optional[int] = None
    area_total: Optional[Decimal] = None
    area_util: Optional[Decimal] = None
    valor_venda: Optional[Decimal] = None
    valor_locacao: Optional[Decimal] = None
    valor_sob_consulta: bool = False  # esconde os valores no site público ("Sob consulta")
    condominio_mensal: Optional[Decimal] = None
    iptu_mensal: Optional[Decimal] = None
    foto_capa: Optional[str] = None
    fotos: List[str] = []  # todas as fotos, na ordem, para o carrossel do card no site
    tags: List[dict] = []
    destaque_ordem: Optional[int] = None
    proprietario_id: Optional[str] = None
    proprietario: Optional[dict] = None  # {id, nome_completo, telefone} se houver
    instagram_url: Optional[str] = None  # link do anúncio no Instagram; indicador na listagem
    youtube_url: Optional[str] = None  # link do vídeo no YouTube; indicador na listagem
    # Quantos documentos internos o imóvel tem e de quais tipos (ícone de anexo
    # e ícones das flags no card do painel). Só a listagem autenticada
    # preenche; nas públicas vêm sempre null.
    total_documentos: Optional[int] = None
    tipos_documentos: Optional[List[TipoDocumentoImovel]] = None
    created_at: str

    @field_serializer(
        "area_total", "area_util", "valor_venda", "valor_locacao",
        "condominio_mensal", "iptu_mensal"
    )
    def serializar_decimal(self, v: Optional[Decimal]) -> Optional[float]:
        return float(v) if v is not None else None


# ── Documentos internos do imóvel ────────────────────────────────────────────
# (TipoDocumentoImovel fica lá em cima, antes de ImovelListOut, que o usa.)

class DocumentoImovelUpdate(BaseModel):
    """Troca a flag (tipo) de um documento já enviado."""
    tipo: TipoDocumentoImovel


class DocumentoImovelOut(BaseModel):
    id: str
    imovel_id: str
    tipo: TipoDocumentoImovel
    nome_arquivo: str
    firebase_path: str
    tamanho_bytes: Optional[int] = None
    mime_type: Optional[str] = None
    uploaded_by: Optional[str] = None
    created_at: Optional[str] = None
    url: Optional[str] = None  # signed URL resolvida na hora, não persistida.


class ImovelFiltros(BaseModel):
    codigo: Optional[str] = None
    tipo_negocio: Optional[TipoNegocio] = None
    disponibilidade: Optional[Disponibilidade] = None
    cidade: Optional[str] = None
    bairro: Optional[str] = None
    tipo_imovel: Optional[TipoImovel] = None
    dormitorios_min: Optional[int] = None
    preco_min: Optional[Decimal] = None
    preco_max: Optional[Decimal] = None
    condicao: Optional[CondicaoImovel] = None
    mobiliado: Optional[Mobiliado] = None
    page: int = 1
    page_size: int = 20
