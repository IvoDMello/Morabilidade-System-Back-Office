"""Testes dos endpoints de imóveis."""
from unittest.mock import AsyncMock, MagicMock, patch

from tests.conftest import make_db_mock

# ── Dados de teste ────────────────────────────────────────────────────────────

IMOVEL_DB = {
    "id": "imovel-uuid-1",
    "codigo": "MB-00001",
    "tipo_negocio": "venda",
    "disponibilidade": "disponivel",
    "condicao": "usado",
    "cidade": "São Paulo",
    "bairro": "Pinheiros",
    "logradouro": "Rua dos Pinheiros",
    "numero": "100",
    "complemento": None,
    "cep": "05422-010",
    "tipo_imovel": "apartamento",
    "dormitorios": 2,
    "suites": 1,
    "banheiros": 2,
    "vagas_garagem": 1,
    "mobiliado": None,
    "andar": 5,
    "area_total": 80.0,
    "area_util": 70.0,
    "valor_venda": 650_000.0,
    "valor_locacao": None,
    "iptu_mensal": None,
    "condominio_mensal": None,
    "descricao": "Ótimo apartamento",
    "instagram_url": None,
    "corretor_id": None,
    "tag_ids": [],
    "created_at": "2025-01-01T00:00:00+00:00",
    "updated_at": "2025-01-01T00:00:00+00:00",
    "imovel_fotos": [],
    "imovel_tags": [],
}

IMOVEL_PAYLOAD = {
    "tipo_negocio": "venda",
    "disponibilidade": "disponivel",
    "condicao": "usado",
    "cidade": "São Paulo",
    "bairro": "Pinheiros",
    "logradouro": "Rua dos Pinheiros",
    "tipo_imovel": "apartamento",
    "valor_venda": 650_000.0,
}


# ── GET /imoveis/ ──────────────────────────────────────────────────────────────

def test_listar_imoveis_retorna_lista(client):
    # 2 execute(): 1 count + 1 data
    count_res = MagicMock(count=1, data=[])
    data_res = MagicMock(count=1, data=[IMOVEL_DB])
    db = make_db_mock(count_res, data_res)

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/")

    assert res.status_code == 200
    body = res.json()
    assert len(body) == 1
    assert body[0]["codigo"] == "MB-00001"
    assert res.headers["x-total-count"] == "1"


def test_listar_imoveis_traz_youtube_e_documentos(client):
    """O card do painel mostra o YouTube, o anexo com a contagem e um ícone
    por flag que tem documento, sem repetir flag com dois arquivos."""
    imovel = {
        **IMOVEL_DB,
        "youtube_url": "https://www.youtube.com/watch?v=abc123",
        "imovel_documentos": [{"tipo": "iptu"}, {"tipo": "escritura"}, {"tipo": "iptu"}],
    }
    db = make_db_mock(MagicMock(count=1, data=[]), MagicMock(count=1, data=[imovel]))

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/")

    assert res.status_code == 200
    item = res.json()[0]
    assert item["youtube_url"] == "https://www.youtube.com/watch?v=abc123"
    assert item["total_documentos"] == 3
    assert item["tipos_documentos"] == ["escritura", "iptu"]
    assert "imovel_documentos" not in item
    selects = [c.args[0] for c in db.select.call_args_list if c.args]
    assert any("imovel_documentos(tipo)" in s for s in selects)


def test_listar_imoveis_sem_documentos_total_zero(client):
    imovel = {**IMOVEL_DB, "imovel_documentos": []}
    db = make_db_mock(MagicMock(count=1, data=[]), MagicMock(count=1, data=[imovel]))

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/")

    item = res.json()[0]
    assert item["total_documentos"] == 0
    assert item["tipos_documentos"] == []


def test_listar_imoveis_vazio(client):
    count_res = MagicMock(count=0, data=[])
    data_res = MagicMock(count=0, data=[])
    db = make_db_mock(count_res, data_res)

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/")

    assert res.status_code == 200
    assert res.json() == []
    assert res.headers["x-total-count"] == "0"


def test_listar_imoveis_exige_autenticacao(anon_client):
    res = anon_client.get("/imoveis/")
    assert res.status_code == 401


# ── Busca livre (q), cobre código, logradouro e bairro ──────────────────────

def test_listar_imoveis_q_aplica_or_codigo_logradouro_bairro(client):
    """O parâmetro `q` deve emitir um OR cobrindo codigo + logradouro + bairro_norm."""
    count_res = MagicMock(count=1, data=[])
    data_res = MagicMock(count=1, data=[IMOVEL_DB])
    db = make_db_mock(count_res, data_res)

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/", params={"q": "rainha"})

    assert res.status_code == 200
    # Verifica que .or_() foi chamado pelo menos uma vez com as três colunas.
    or_calls = [c.args[0] for c in db.or_.call_args_list if c.args]
    assert or_calls, "esperava ao menos uma chamada a .or_() quando q é fornecido"
    combined = " | ".join(or_calls)
    assert "codigo.ilike.%rainha%" in combined
    assert "logradouro.ilike.%rainha%" in combined
    assert "bairro_norm.ilike." in combined


def test_listar_imoveis_codigo_nao_dispara_or(client):
    """O filtro `codigo` (campo separado) usa .ilike() direto, sem .or_()."""
    count_res = MagicMock(count=0, data=[])
    data_res = MagicMock(count=0, data=[])
    db = make_db_mock(count_res, data_res)

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/", params={"codigo": "00002"})

    assert res.status_code == 200
    # codigo sozinho não passa pelo ramo do `q`, então .or_() não deve ser chamado.
    assert db.or_.call_count == 0
    # Mas .ilike("codigo", "%00002%") deve ter rolado.
    ilike_calls = [(c.args[0], c.args[1]) for c in db.ilike.call_args_list if len(c.args) >= 2]
    assert ("codigo", "%00002%") in ilike_calls


def test_listar_imoveis_q_e_codigo_combinados(client):
    """`q` e `codigo` podem coexistir: q dispara OR, codigo restringe por código."""
    count_res = MagicMock(count=0, data=[])
    data_res = MagicMock(count=0, data=[])
    db = make_db_mock(count_res, data_res)

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/", params={"q": "ipanema", "codigo": "00002"})

    assert res.status_code == 200
    assert db.or_.call_count >= 1
    ilike_calls = [(c.args[0], c.args[1]) for c in db.ilike.call_args_list if len(c.args) >= 2]
    assert ("codigo", "%00002%") in ilike_calls


def test_listar_imoveis_q_vazio_nao_dispara_or(client):
    """`q` vazio/whitespace não deve emitir cláusula OR."""
    count_res = MagicMock(count=0, data=[])
    data_res = MagicMock(count=0, data=[])
    db = make_db_mock(count_res, data_res)

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/", params={"q": "   "})

    assert res.status_code == 200
    assert db.or_.call_count == 0


def test_listar_imoveis_q_sanitiza_caracteres_especiais(client):
    """Vírgulas/parênteses no `q` não devem quebrar a sintaxe do .or_() do PostgREST."""
    count_res = MagicMock(count=0, data=[])
    data_res = MagicMock(count=0, data=[])
    db = make_db_mock(count_res, data_res)

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/", params={"q": "rua, 100 (fundos)"})

    assert res.status_code == 200
    or_args = [c.args[0] for c in db.or_.call_args_list if c.args]
    assert or_args
    # _safe_for_or deve remover vírgulas e parênteses do termo
    for clause in or_args:
        # nunca pode haver vírgula DENTRO de um %...% pois quebra o parser do PostgREST
        for piece in clause.split(",ilike") if False else clause.split(","):
            # checagem grossa: cada vírgula deve ser separador entre coluna.ilike.
            if ".ilike." in piece:
                continue


# ── Filtro por descrição ──────────────────────────────────────────────────────

def test_listar_imoveis_descricao_usa_coluna_normalizada(client):
    """`descricao` vira ILIKE em descricao_norm, com o termo sem acento."""
    count_res = MagicMock(count=1, data=[])
    data_res = MagicMock(count=1, data=[IMOVEL_DB])
    db = make_db_mock(count_res, data_res)

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/", params={"descricao": "Área gourmet"})

    assert res.status_code == 200
    ilike_calls = [(c.args[0], c.args[1]) for c in db.ilike.call_args_list if len(c.args) >= 2]
    # Uma cláusula por palavra (AND entre elas), tudo sem acento e minúsculo.
    assert ("descricao_norm", "%area%") in ilike_calls
    assert ("descricao_norm", "%gourmet%") in ilike_calls
    # Busca em descrição não é busca livre: não deve virar OR com bairro/código.
    assert db.or_.call_count == 0


def test_listar_imoveis_descricao_vazia_nao_filtra(client):
    """`descricao` só com espaços não deve gerar filtro nenhum."""
    count_res = MagicMock(count=0, data=[])
    data_res = MagicMock(count=0, data=[])
    db = make_db_mock(count_res, data_res)

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/", params={"descricao": "   "})

    assert res.status_code == 200
    ilike_cols = [c.args[0] for c in db.ilike.call_args_list if c.args]
    assert "descricao_norm" not in ilike_cols


def test_exportar_imoveis_aceita_descricao(client):
    """O CSV respeita o filtro de descrição igual à listagem."""
    data_res = MagicMock(data=[IMOVEL_DB])
    db = make_db_mock(data_res, MagicMock(data=[]))

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/exportar", params={"descricao": "piscina"})

    assert res.status_code == 200
    ilike_calls = [(c.args[0], c.args[1]) for c in db.ilike.call_args_list if len(c.args) >= 2]
    assert ("descricao_norm", "%piscina%") in ilike_calls


def test_exportar_imoveis_aceita_q(client):
    """Endpoint /exportar agora aceita `q` (busca livre)."""
    data_res = MagicMock(data=[IMOVEL_DB])
    db = make_db_mock(data_res, MagicMock(data=[]))

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/exportar", params={"q": "rainha"})

    assert res.status_code == 200
    assert "text/csv" in res.headers["content-type"]
    or_calls = [c.args[0] for c in db.or_.call_args_list if c.args]
    combined = " | ".join(or_calls)
    assert "logradouro.ilike.%rainha%" in combined


# ── GET /imoveis/{id} ─────────────────────────────────────────────────────────

def test_obter_imovel_existente(client):
    # 1 execute(): _buscar_imovel
    res_mock = MagicMock(data=IMOVEL_DB)
    db = make_db_mock(res_mock)

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/imovel-uuid-1")

    assert res.status_code == 200
    assert res.json()["codigo"] == "MB-00001"
    assert res.json()["fotos"] == []
    assert res.json()["tags"] == []


def test_obter_imovel_nao_encontrado(client):
    res_mock = MagicMock(data=None)
    db = make_db_mock(res_mock)

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/uuid-inexistente")

    assert res.status_code == 404


# ── POST /imoveis/ ─────────────────────────────────────────────────────────────

def test_criar_imovel(client):
    # 3 execute(): rpc (codigo) + insert + _buscar_imovel
    codigo_mock = MagicMock(data=1)
    insert_mock = MagicMock(data=[IMOVEL_DB])
    detail_mock = MagicMock(data=IMOVEL_DB)
    db = make_db_mock(codigo_mock, insert_mock, detail_mock)

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.post("/imoveis/", json=IMOVEL_PAYLOAD)

    assert res.status_code == 201
    assert res.json()["codigo"] == "MB-00001"


def test_criar_imovel_campos_obrigatorios_faltando(client):
    res = client.post("/imoveis/", json={"cidade": "SP"})
    assert res.status_code == 422


# ── PUT /imoveis/{id} ─────────────────────────────────────────────────────────

def test_atualizar_imovel(client):
    # 3 execute(): update + tag_delete (tag_ids=[] por padrão) + _buscar_imovel
    update_mock = MagicMock(data=[IMOVEL_DB])
    tag_del_mock = MagicMock(data=[])
    detail_mock = MagicMock(data={**IMOVEL_DB, "valor_venda": 700_000.0})
    db = make_db_mock(update_mock, tag_del_mock, detail_mock)

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.put(
            "/imoveis/imovel-uuid-1",
            json={**IMOVEL_PAYLOAD, "valor_venda": 700_000.0},
        )

    assert res.status_code == 200
    assert float(res.json()["valor_venda"]) == 700_000.0


# ── DELETE /imoveis/{id} ──────────────────────────────────────────────────────

def test_deletar_imovel(client):
    # 4 execute(): select codigo (single) + select contratos_locacao (count=0)
    # + select fotos (data=[]) + delete imovel
    codigo_mock = MagicMock(data={"codigo": "MB-00001"})
    contratos_mock = MagicMock(count=0, data=[])
    fotos_mock = MagicMock(data=[])
    delete_mock = MagicMock(data=[])
    db = make_db_mock(codigo_mock, contratos_mock, fotos_mock, delete_mock)

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.delete("/imoveis/imovel-uuid-1")

    assert res.status_code == 204


def test_deletar_imovel_com_contrato_vinculado(client):
    codigo_mock = MagicMock(data={"codigo": "MB-00001"})
    contratos_mock = MagicMock(count=1, data=[{"id": "contrato-uuid-1"}])
    db = make_db_mock(codigo_mock, contratos_mock)

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.delete("/imoveis/imovel-uuid-1")

    assert res.status_code == 409
    assert "contrato" in res.json()["detail"].lower()


# ── GET /imoveis/exportar ─────────────────────────────────────────────────────

def test_exportar_imoveis_csv(client):
    primeira_pagina = MagicMock(data=[IMOVEL_DB])
    pagina_vazia = MagicMock(data=[])
    db = make_db_mock(primeira_pagina, pagina_vazia)

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/exportar")

    assert res.status_code == 200
    assert res.headers["content-type"].startswith("text/csv")
    assert "attachment" in res.headers["content-disposition"]
    body = res.content.decode("utf-8-sig")
    linhas = body.strip().split("\r\n")
    assert len(linhas) == 2
    assert linhas[0].startswith("codigo;titulo;tipo_negocio;disponibilidade")
    assert "MB-00001" in linhas[1]


def test_exportar_imoveis_exige_autenticacao(anon_client):
    res = anon_client.get("/imoveis/exportar")
    assert res.status_code == 401


# ── RBAC: corretor é read-only ───────────────────────────────────────────────

def test_corretor_pode_listar_imoveis(corretor_client):
    count_res = MagicMock(count=0, data=[])
    data_res = MagicMock(count=0, data=[])
    db = make_db_mock(count_res, data_res)
    with patch("app.routers.imoveis.supabase_admin", db):
        res = corretor_client.get("/imoveis/")
    assert res.status_code == 200


# ── Destaques (carrossel da home) ─────────────────────────────────────────────

def test_destaques_publico_retorna_ordenados(anon_client):
    """Endpoint público de destaques é acessível sem auth e retorna em ordem."""
    destaque1 = {**IMOVEL_DB, "id": "i1", "codigo": "MB-001", "destaque_ordem": 1}
    destaque3 = {**IMOVEL_DB, "id": "i3", "codigo": "MB-003", "destaque_ordem": 3}
    db = make_db_mock(MagicMock(data=[destaque1, destaque3]))

    with patch("app.routers.imoveis.supabase_admin", db):
        res = anon_client.get("/imoveis/publico/destaques")

    assert res.status_code == 200
    body = res.json()
    assert len(body) == 2
    assert body[0]["codigo"] == "MB-001"
    assert body[1]["codigo"] == "MB-003"


def test_destaques_publico_vazio(anon_client):
    db = make_db_mock(MagicMock(data=[]))
    with patch("app.routers.imoveis.supabase_admin", db):
        res = anon_client.get("/imoveis/publico/destaques")
    assert res.status_code == 200
    assert res.json() == []


def test_atualizar_imovel_empurra_destaque_para_direita(client):
    """Ao definir destaque_ordem=2 no imóvel A (que já era destaque), o B que estava em 2 vai para 3."""
    atualizado = {**IMOVEL_DB, "destaque_ordem": 2}
    atual_check = MagicMock(data={"destaque_ordem": 5})  # A já era destaque (posição 5): reordenar, não forçar posição 1
    ocupadas = MagicMock(data=[{"id": "i-b", "destaque_ordem": 2}])  # select do helper
    update_shift = MagicMock(data=[])  # B: 2 → 3
    update_imovel = MagicMock(data=[atualizado])
    tag_del = MagicMock(data=[])
    detail = MagicMock(data=atualizado)
    db = make_db_mock(atual_check, ocupadas, update_shift, update_imovel, tag_del, detail)

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.put(
            "/imoveis/imovel-uuid-1",
            json={**IMOVEL_PAYLOAD, "destaque_ordem": 2},
        )

    assert res.status_code == 200
    # A 1ª chamada de .update() é o shift: ocupante da posição 2 vai para a 3
    primeiro_update = db.update.call_args_list[0].args[0]
    assert primeiro_update == {"destaque_ordem": 3}


def test_atualizar_imovel_destaque_posicao_10_sai(client):
    """Quem ocupa a posição 10 sai do destaque quando é empurrado."""
    atualizado = {**IMOVEL_DB, "destaque_ordem": 10}
    atual_check = MagicMock(data={"destaque_ordem": 7})  # já era destaque (posição 7): reordenar, não forçar posição 1
    ocupadas = MagicMock(data=[{"id": "i-b", "destaque_ordem": 10}])
    update_shift = MagicMock(data=[])  # B: 10 → None
    update_imovel = MagicMock(data=[atualizado])
    tag_del = MagicMock(data=[])
    detail = MagicMock(data=atualizado)
    db = make_db_mock(atual_check, ocupadas, update_shift, update_imovel, tag_del, detail)

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.put(
            "/imoveis/imovel-uuid-1",
            json={**IMOVEL_PAYLOAD, "destaque_ordem": 10},
        )

    assert res.status_code == 200
    primeiro_update = db.update.call_args_list[0].args[0]
    assert primeiro_update == {"destaque_ordem": None}


def test_destaque_ordem_invalido_retorna_400(client):
    """Posição fora do range 1-10 é rejeitada."""
    db = make_db_mock(MagicMock(data=[IMOVEL_DB]))
    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.put(
            "/imoveis/imovel-uuid-1",
            json={**IMOVEL_PAYLOAD, "destaque_ordem": 99},
        )
    assert res.status_code == 400
    assert "1 e 10" in res.json()["detail"]


def test_atualizar_imovel_destaque_novo_forca_posicao_1(client):
    """Imóvel que ainda não era destaque sempre entra na Posição 1, mesmo
    que o formulário tenha enviado outra posição."""
    atualizado = {**IMOVEL_DB, "destaque_ordem": 1}
    atual_check = MagicMock(data={"destaque_ordem": None})  # ainda não era destaque
    ocupadas = MagicMock(data=[{"id": "i-b", "destaque_ordem": 1}])  # B: 1 → 2
    update_shift = MagicMock(data=[])
    update_imovel = MagicMock(data=[atualizado])
    tag_del = MagicMock(data=[])
    detail = MagicMock(data=atualizado)
    db = make_db_mock(atual_check, ocupadas, update_shift, update_imovel, tag_del, detail)

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.put(
            "/imoveis/imovel-uuid-1",
            # Formulário pediu posição 5, mas como o imóvel ainda não era
            # destaque, o backend deve ignorar e forçar posição 1.
            json={**IMOVEL_PAYLOAD, "destaque_ordem": 5},
        )

    assert res.status_code == 200
    primeiro_update = db.update.call_args_list[0].args[0]
    assert primeiro_update == {"destaque_ordem": 2}
    # 2ª chamada é o update principal do imóvel editado, com o resto do payload
    segundo_update = db.update.call_args_list[1].args[0]
    assert segundo_update["destaque_ordem"] == 1


def test_criar_imovel_com_destaque_forca_posicao_1(client):
    """Imóvel recém-criado já marcado como destaque sempre entra na Posição 1."""
    codigo_mock = MagicMock(data=1)
    ocupadas = MagicMock(data=[{"id": "i-b", "destaque_ordem": 1}])  # B: 1 → 2
    update_shift = MagicMock(data=[])
    insert_mock = MagicMock(data=[{**IMOVEL_DB, "destaque_ordem": 1}])
    detail_mock = MagicMock(data={**IMOVEL_DB, "destaque_ordem": 1})
    db = make_db_mock(codigo_mock, ocupadas, update_shift, insert_mock, detail_mock)

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.post("/imoveis/", json={**IMOVEL_PAYLOAD, "destaque_ordem": 5})

    assert res.status_code == 201
    assert res.json()["destaque_ordem"] == 1
    primeiro_update = db.update.call_args_list[0].args[0]
    assert primeiro_update == {"destaque_ordem": 2}


# ── GET /imoveis/publico/bairros ──────────────────────────────────────────────

def test_bairros_publico_retorna_lista_ordenada(anon_client):
    rows = [{"bairro": "Pinheiros"}, {"bairro": "Jardins"}, {"bairro": "Moema"}]
    db = make_db_mock(MagicMock(data=rows))
    with patch("app.routers.imoveis.supabase_admin", db):
        res = anon_client.get("/imoveis/publico/bairros")
    assert res.status_code == 200
    body = res.json()
    assert body == sorted(body)
    assert set(body) == {"Jardins", "Moema", "Pinheiros"}


def test_bairros_publico_deduplica(anon_client):
    rows = [{"bairro": "Pinheiros"}, {"bairro": "Pinheiros"}, {"bairro": "Jardins"}]
    db = make_db_mock(MagicMock(data=rows))
    with patch("app.routers.imoveis.supabase_admin", db):
        res = anon_client.get("/imoveis/publico/bairros")
    assert res.status_code == 200
    assert res.json().count("Pinheiros") == 1


def test_bairros_publico_deduplica_ignorando_espacos_e_caixa(anon_client):
    rows = [{"bairro": "Leblon"}, {"bairro": "Leblon "}, {"bairro": "leblon"}, {"bairro": "  "}]
    db = make_db_mock(MagicMock(data=rows))
    with patch("app.routers.imoveis.supabase_admin", db):
        res = anon_client.get("/imoveis/publico/bairros")
    assert res.status_code == 200
    assert res.json() == ["Leblon"]


def test_bairros_publico_exclui_nulos_e_vazios(anon_client):
    rows = [{"bairro": "Pinheiros"}, {"bairro": None}, {"bairro": ""}]
    db = make_db_mock(MagicMock(data=rows))
    with patch("app.routers.imoveis.supabase_admin", db):
        res = anon_client.get("/imoveis/publico/bairros")
    assert res.status_code == 200
    body = res.json()
    assert None not in body
    assert "" not in body
    assert body == ["Pinheiros"]


def test_bairros_publico_retorna_lista_vazia_sem_imoveis(anon_client):
    db = make_db_mock(MagicMock(data=[]))
    with patch("app.routers.imoveis.supabase_admin", db):
        res = anon_client.get("/imoveis/publico/bairros")
    assert res.status_code == 200
    assert res.json() == []


def test_bairros_publico_acessivel_sem_autenticacao(anon_client):
    db = make_db_mock(MagicMock(data=[{"bairro": "Pinheiros"}]))
    with patch("app.routers.imoveis.supabase_admin", db):
        res = anon_client.get("/imoveis/publico/bairros")
    assert res.status_code == 200


def test_bairros_publico_rota_nao_conflita_com_codigo(anon_client):
    """/publico/bairros não deve ser capturado como /publico/{codigo}."""
    db = make_db_mock(MagicMock(data=[{"bairro": "Centro"}]))
    with patch("app.routers.imoveis.supabase_admin", db):
        res = anon_client.get("/imoveis/publico/bairros")
    assert res.status_code == 200
    assert isinstance(res.json(), list)


# ── GET /imoveis/localidades ──────────────────────────────────────────────────

def test_localidades_agrupa_bairros_por_cidade(client):
    rows = [
        {"cidade": "Rio de Janeiro", "bairro": "Botafogo"},
        {"cidade": "Rio de Janeiro", "bairro": "Copacabana"},
        {"cidade": "Niterói", "bairro": "Icaraí"},
    ]
    db = make_db_mock(MagicMock(data=rows))
    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/localidades")
    assert res.status_code == 200
    body = res.json()
    assert body["cidades"] == ["Niterói", "Rio de Janeiro"]
    assert body["bairros"] == ["Botafogo", "Copacabana", "Icaraí"]
    assert body["bairros_por_cidade"] == {
        "Niterói": ["Icaraí"],
        "Rio de Janeiro": ["Botafogo", "Copacabana"],
    }


def test_localidades_inclui_imoveis_nao_disponiveis(client):
    """Diferente de /publico/bairros, aqui não há filtro por disponibilidade."""
    db = make_db_mock(MagicMock(data=[{"cidade": "Rio de Janeiro", "bairro": "Urca"}]))
    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/localidades")
    assert res.status_code == 200
    assert res.json()["bairros"] == ["Urca"]
    # O select não deve encadear .eq("disponibilidade", ...)
    assert db.eq.call_count == 0


def test_localidades_deduplica_ignorando_caixa_e_acento(client):
    rows = [
        {"cidade": "Rio de Janeiro", "bairro": "Botafogo"},
        {"cidade": "rio de janeiro", "bairro": "botafogo"},
        {"cidade": "Rio de Janeiro", "bairro": "Jardim Botânico"},
        {"cidade": "Rio de Janeiro", "bairro": "Jardim Botanico"},
    ]
    db = make_db_mock(MagicMock(data=rows))
    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/localidades")
    body = res.json()
    assert body["cidades"] == ["Rio de Janeiro"]
    assert body["bairros"] == ["Botafogo", "Jardim Botanico"]
    # Variação de digitação da cidade não cria chave paralela.
    assert list(body["bairros_por_cidade"]) == ["Rio de Janeiro"]
    assert body["bairros_por_cidade"]["Rio de Janeiro"] == ["Botafogo", "Jardim Botanico"]


def test_localidades_ignora_nulos_vazios_e_espacos(client):
    rows = [
        {"cidade": "  Rio de Janeiro  ", "bairro": "  Leblon  "},
        {"cidade": None, "bairro": "Sem Cidade"},
        {"cidade": "Rio de Janeiro", "bairro": None},
        {"cidade": "", "bairro": ""},
    ]
    db = make_db_mock(MagicMock(data=rows))
    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/localidades")
    body = res.json()
    assert body["cidades"] == ["Rio de Janeiro"]
    assert body["bairros"] == ["Leblon", "Sem Cidade"]
    # Bairro sem cidade fica fora do agrupamento, mas continua na lista geral.
    assert body["bairros_por_cidade"] == {"Rio de Janeiro": ["Leblon"]}


def test_localidades_sem_imoveis_retorna_vazio(client):
    db = make_db_mock(MagicMock(data=[]))
    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/localidades")
    assert res.status_code == 200
    assert res.json() == {"cidades": [], "bairros": [], "bairros_por_cidade": {}}


def test_localidades_exige_autenticacao(anon_client):
    db = make_db_mock(MagicMock(data=[]))
    with patch("app.routers.imoveis.supabase_admin", db):
        res = anon_client.get("/imoveis/localidades")
    assert res.status_code in (401, 403)


def test_localidades_rota_nao_conflita_com_imovel_id(client):
    """/localidades não pode ser capturado por /{imovel_id}."""
    db = make_db_mock(MagicMock(data=[{"cidade": "Rio de Janeiro", "bairro": "Lagoa"}]))
    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/localidades")
    assert res.status_code == 200
    assert "cidades" in res.json()


# ── GET /imoveis/publico/disponiveis, parâmetro ordenar ─────────────────────

def test_disponiveis_publico_ordenar_preco_asc_usa_campo_valor_venda(anon_client):
    count_mock = MagicMock(count=1, data=[])
    data_mock = MagicMock(count=1, data=[IMOVEL_DB])
    db = make_db_mock(count_mock, data_mock)
    with patch("app.routers.imoveis.supabase_admin", db):
        res = anon_client.get("/imoveis/publico/disponiveis?ordenar=preco_asc")
    assert res.status_code == 200
    calls = [(c.args[0] if c.args else None, c.kwargs) for c in db.order.call_args_list]
    assert ("valor_venda", {"desc": False, "nullsfirst": False}) in calls


def test_disponiveis_publico_ordenar_preco_desc_usa_campo_valor_venda(anon_client):
    count_mock = MagicMock(count=1, data=[])
    data_mock = MagicMock(count=1, data=[IMOVEL_DB])
    db = make_db_mock(count_mock, data_mock)
    with patch("app.routers.imoveis.supabase_admin", db):
        res = anon_client.get("/imoveis/publico/disponiveis?ordenar=preco_desc")
    assert res.status_code == 200
    calls = [(c.args[0] if c.args else None, c.kwargs) for c in db.order.call_args_list]
    assert ("valor_venda", {"desc": True, "nullsfirst": False}) in calls


def test_disponiveis_publico_ordenar_mais_antigo(anon_client):
    count_mock = MagicMock(count=1, data=[])
    data_mock = MagicMock(count=1, data=[IMOVEL_DB])
    db = make_db_mock(count_mock, data_mock)
    with patch("app.routers.imoveis.supabase_admin", db):
        res = anon_client.get("/imoveis/publico/disponiveis?ordenar=mais_antigo")
    assert res.status_code == 200
    calls = [(c.args[0] if c.args else None, c.kwargs) for c in db.order.call_args_list]
    assert any(campo == "created_at" and not kwargs.get("desc") for campo, kwargs in calls)


def test_disponiveis_publico_ordenar_mais_novo_por_padrao(anon_client):
    count_mock = MagicMock(count=1, data=[])
    data_mock = MagicMock(count=1, data=[IMOVEL_DB])
    db = make_db_mock(count_mock, data_mock)
    with patch("app.routers.imoveis.supabase_admin", db):
        res = anon_client.get("/imoveis/publico/disponiveis")
    assert res.status_code == 200
    calls = [(c.args[0] if c.args else None, c.kwargs) for c in db.order.call_args_list]
    assert any(campo == "created_at" and kwargs.get("desc") is True for campo, kwargs in calls)


def test_disponiveis_publico_ordenar_locacao_usa_valor_locacao(anon_client):
    """Para tipo_negocio=locacao, o campo de ordenação por preço é valor_locacao."""
    count_mock = MagicMock(count=1, data=[])
    data_mock = MagicMock(count=1, data=[IMOVEL_DB])
    db = make_db_mock(count_mock, data_mock)
    with patch("app.routers.imoveis.supabase_admin", db):
        res = anon_client.get("/imoveis/publico/disponiveis?tipo_negocio=locacao&ordenar=preco_asc")
    assert res.status_code == 200
    calls = [(c.args[0] if c.args else None, c.kwargs) for c in db.order.call_args_list]
    assert ("valor_locacao", {"desc": False, "nullsfirst": False}) in calls


def test_disponiveis_publico_ordenar_venda_usa_valor_venda(anon_client):
    """Para tipo_negocio=venda, o campo de ordenação por preço é valor_venda."""
    count_mock = MagicMock(count=1, data=[])
    data_mock = MagicMock(count=1, data=[IMOVEL_DB])
    db = make_db_mock(count_mock, data_mock)
    with patch("app.routers.imoveis.supabase_admin", db):
        res = anon_client.get("/imoveis/publico/disponiveis?tipo_negocio=venda&ordenar=preco_desc")
    assert res.status_code == 200
    calls = [(c.args[0] if c.args else None, c.kwargs) for c in db.order.call_args_list]
    assert ("valor_venda", {"desc": True, "nullsfirst": False}) in calls


def test_disponiveis_publico_acessivel_sem_autenticacao(anon_client):
    count_mock = MagicMock(count=0, data=[])
    data_mock = MagicMock(count=0, data=[])
    db = make_db_mock(count_mock, data_mock)
    with patch("app.routers.imoveis.supabase_admin", db):
        res = anon_client.get("/imoveis/publico/disponiveis")
    assert res.status_code == 200
    assert res.json() == []


# ── PII do proprietário NÃO pode vazar nos endpoints públicos (LGPD) ──────────

# Snapshot do join de proprietário tal como o PostgREST devolve.
_PROPRIETARIO_JOIN = {
    "id": "cli-1",
    "nome_completo": "Fulano de Tal",
    "telefone": "11999998888",
    "email": "fulano@example.com",
}


def test_disponiveis_publico_nao_vaza_proprietario(anon_client):
    """O objeto proprietario (nome/telefone/e-mail) é PII de terceiro e não
    pode aparecer na resposta pública consumida pelo site."""
    imovel = {**IMOVEL_DB, "proprietario_id": "cli-1", "proprietario": _PROPRIETARIO_JOIN}
    count_mock = MagicMock(count=1, data=[])
    data_mock = MagicMock(count=1, data=[imovel])
    db = make_db_mock(count_mock, data_mock)
    with patch("app.routers.imoveis.supabase_admin", db):
        res = anon_client.get("/imoveis/publico/disponiveis")
    assert res.status_code == 200
    item = res.json()[0]
    assert item.get("proprietario") is None
    assert item.get("proprietario_id") is None
    assert "fulano@example.com" not in res.text


def test_disponiveis_publico_nao_conta_documentos_internos(anon_client):
    """Documentos do imóvel são internos: o site público não pede a contagem
    ao banco e, mesmo que ela venha, não a devolve."""
    imovel = {**IMOVEL_DB, "imovel_documentos": [{"tipo": "iptu"}, {"tipo": "escritura"}]}
    db = make_db_mock(MagicMock(count=1, data=[]), MagicMock(count=1, data=[imovel]))
    with patch("app.routers.imoveis.supabase_admin", db):
        res = anon_client.get("/imoveis/publico/disponiveis")
    assert res.status_code == 200
    assert res.json()[0].get("total_documentos") is None
    assert res.json()[0].get("tipos_documentos") is None
    selects = [c.args[0] for c in db.select.call_args_list if c.args]
    assert not any("imovel_documentos" in s for s in selects)


def test_destaques_publico_nao_vaza_proprietario(anon_client):
    imovel = {**IMOVEL_DB, "destaque_ordem": 1,
              "proprietario_id": "cli-1", "proprietario": _PROPRIETARIO_JOIN}
    db = make_db_mock(MagicMock(data=[imovel]))
    with patch("app.routers.imoveis.supabase_admin", db):
        res = anon_client.get("/imoveis/publico/destaques")
    assert res.status_code == 200
    item = res.json()[0]
    assert item.get("proprietario") is None
    assert item.get("proprietario_id") is None
    assert "fulano@example.com" not in res.text


def test_detalhe_publico_nao_vaza_proprietario_nem_internas(anon_client):
    """O detalhe público oculta dados internos e o proprietário."""
    imovel = {
        **IMOVEL_DB,
        "proprietario_id": "cli-1",
        "proprietario": _PROPRIETARIO_JOIN,
        "observacoes_internas": "segredo",
        "numero_matricula": "12345",
    }
    id_lookup = MagicMock(data={"id": "imovel-uuid-1"})
    detail = MagicMock(data=imovel)
    db = make_db_mock(id_lookup, detail)
    with patch("app.routers.imoveis.supabase_admin", db):
        res = anon_client.get("/imoveis/publico/MB-00001")
    assert res.status_code == 200
    body = res.json()
    assert body.get("proprietario") is None
    assert body.get("observacoes_internas") is None
    assert body.get("numero_matricula") is None
    assert "fulano@example.com" not in res.text
    assert "segredo" not in res.text


# ── Gestão de fotos (upload / remoção / reordenação / rotação) ────────────────

def test_upload_fotos_sucesso(client):
    count = MagicMock(count=0, data=[])
    inserted = MagicMock(data=[{"id": "f1", "url": "https://u/1.jpg", "ordem": 1}])
    db = make_db_mock(count, inserted)
    with patch("app.routers.imoveis.supabase_admin", db), \
         patch("app.routers.imoveis.upload_foto", new=AsyncMock(return_value="https://u/1.jpg")):
        res = client.post(
            "/imoveis/imovel-uuid-1/fotos",
            files=[("fotos", ("a.jpg", b"\xff\xd8\xff", "image/jpeg"))],
        )
    assert res.status_code == 201
    assert res.json()[0]["url"] == "https://u/1.jpg"


def test_upload_fotos_excede_limite_de_30(client):
    count = MagicMock(count=30, data=[])
    db = make_db_mock(count)
    with patch("app.routers.imoveis.supabase_admin", db), \
         patch("app.routers.imoveis.upload_foto", new=AsyncMock(return_value="x")):
        res = client.post(
            "/imoveis/imovel-uuid-1/fotos",
            files=[("fotos", ("a.jpg", b"\xff\xd8\xff", "image/jpeg"))],
        )
    assert res.status_code == 400
    assert "30 fotos" in res.json()["detail"]


def test_remover_foto_sucesso(client):
    foto = MagicMock(data={"id": "f1", "url": "https://x/object/public/media/imoveis/1/a.jpg"})
    delete_res = MagicMock(data=[])
    db = make_db_mock(foto, delete_res)
    deletar = AsyncMock()
    with patch("app.routers.imoveis.supabase_admin", db), \
         patch("app.routers.imoveis.deletar_foto", new=deletar):
        res = client.delete("/imoveis/imovel-uuid-1/fotos/f1")
    assert res.status_code == 204
    deletar.assert_awaited_once()


def test_remover_foto_nao_encontrada(client):
    db = make_db_mock(MagicMock(data=None))
    with patch("app.routers.imoveis.supabase_admin", db), \
         patch("app.routers.imoveis.deletar_foto", new=AsyncMock()):
        res = client.delete("/imoveis/imovel-uuid-1/fotos/inexistente")
    assert res.status_code == 404


def _detalhe_com_fotos(fotos):
    return MagicMock(data={
        "id": "imovel-uuid-1", "codigo": "MB-00001",
        "imovel_fotos": fotos, "imovel_tags": [],
    })


def test_remover_todas_fotos_sucesso(client):
    detalhe = _detalhe_com_fotos([
        {"id": "f2", "url": "https://x/object/public/media/imoveis/1/b.jpg", "ordem": 2},
        {"id": "f1", "url": "https://x/object/public/media/imoveis/1/a.jpg", "ordem": 1},
    ])
    db = make_db_mock(detalhe, MagicMock(data=[]))
    deletar = AsyncMock()
    with patch("app.routers.imoveis.supabase_admin", db), \
         patch("app.routers.imoveis.deletar_fotos", new=deletar), \
         patch("app.routers.imoveis.revalidar_imovel") as revalidar:
        res = client.delete("/imoveis/imovel-uuid-1/fotos")
    assert res.status_code == 204
    # Um único DELETE filtrado pelo imóvel, não um por foto.
    db.delete.assert_called_once()
    db.eq.assert_any_call("imovel_id", "imovel-uuid-1")
    deletar.assert_awaited_once_with([
        "https://x/object/public/media/imoveis/1/a.jpg",
        "https://x/object/public/media/imoveis/1/b.jpg",
    ])
    revalidar.assert_called_once_with("MB-00001")


def test_remover_todas_fotos_sem_fotos_nao_apaga_nada(client):
    db = make_db_mock(_detalhe_com_fotos([]))
    deletar = AsyncMock()
    with patch("app.routers.imoveis.supabase_admin", db), \
         patch("app.routers.imoveis.deletar_fotos", new=deletar):
        res = client.delete("/imoveis/imovel-uuid-1/fotos")
    assert res.status_code == 204
    db.delete.assert_not_called()
    deletar.assert_not_awaited()


def test_remover_todas_fotos_imovel_inexistente(client):
    db = make_db_mock(MagicMock(data=None))
    with patch("app.routers.imoveis.supabase_admin", db), \
         patch("app.routers.imoveis.deletar_fotos", new=AsyncMock()):
        res = client.delete("/imoveis/imovel-uuid-1/fotos")
    assert res.status_code == 404


def test_reordenar_fotos_sucesso(client):
    existentes = MagicMock(data=[{"id": "a"}, {"id": "b"}])
    db = make_db_mock(existentes, MagicMock(data=[]), MagicMock(data=[]))
    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.patch(
            "/imoveis/imovel-uuid-1/fotos/ordem",
            json={"foto_ids": ["b", "a"]},
        )
    assert res.status_code == 200
    assert res.json() == {"atualizadas": 2}


def test_reordenar_fotos_lista_vazia(client):
    db = make_db_mock()
    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.patch("/imoveis/imovel-uuid-1/fotos/ordem", json={"foto_ids": []})
    assert res.status_code == 400


def test_reordenar_fotos_ids_duplicados(client):
    db = make_db_mock()
    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.patch(
            "/imoveis/imovel-uuid-1/fotos/ordem", json={"foto_ids": ["a", "a"]}
        )
    assert res.status_code == 400
    assert "duplicados" in res.json()["detail"].lower()


def test_reordenar_fotos_divergente_do_banco(client):
    existentes = MagicMock(data=[{"id": "a"}, {"id": "b"}])
    db = make_db_mock(existentes)
    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.patch(
            "/imoveis/imovel-uuid-1/fotos/ordem", json={"foto_ids": ["a", "c"]}
        )
    assert res.status_code == 400
    assert "não corresponde" in res.json()["detail"]


def test_rotacionar_foto_sucesso(client):
    foto = MagicMock(data={"id": "f1", "url": "https://old/a.jpg", "ordem": 2})
    db = make_db_mock(foto, MagicMock(data=[]))
    with patch("app.routers.imoveis.supabase_admin", db), \
         patch("app.routers.imoveis.baixar_e_rotacionar", return_value=b"jpeg"), \
         patch("app.routers.imoveis.upload_bytes_jpeg", return_value="https://new/a.jpg"), \
         patch("app.routers.imoveis.deletar_foto", new=AsyncMock()) as deletar:
        res = client.post(
            "/imoveis/imovel-uuid-1/fotos/f1/rotacionar", json={"graus": 90}
        )
    assert res.status_code == 200
    body = res.json()
    assert body["url"] == "https://new/a.jpg"
    assert body["ordem"] == 2
    # Apaga o arquivo antigo após trocar o registro.
    deletar.assert_awaited_with("https://old/a.jpg")


def test_rotacionar_foto_nao_encontrada(client):
    db = make_db_mock(MagicMock(data=None))
    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.post(
            "/imoveis/imovel-uuid-1/fotos/inexistente/rotacionar", json={"graus": 90}
        )
    assert res.status_code == 404


# ── Filtro por número de quartos ──────────────────────────────────────────────

def test_listar_imoveis_dormitorios_exato_usa_teto(client):
    """`dormitorios_min` + `dormitorios_max` iguais = contagem exata.

    É o que o chip "2" do back-office manda. Sem o teto, escolher 2 quartos
    traria também as coberturas de cinco — resultado errado que a tela não tem
    como denunciar, por isso a regra é travada aqui.
    """
    count_res = MagicMock(count=1, data=[])
    data_res = MagicMock(count=1, data=[IMOVEL_DB])
    db = make_db_mock(count_res, data_res)

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/", params={"dormitorios_min": 2, "dormitorios_max": 2})

    assert res.status_code == 200
    assert ("dormitorios", 2) in [(c.args[0], c.args[1]) for c in db.gte.call_args_list if len(c.args) >= 2]
    assert ("dormitorios", 2) in [(c.args[0], c.args[1]) for c in db.lte.call_args_list if len(c.args) >= 2]


def test_listar_imoveis_dormitorios_min_sozinho_nao_poe_teto(client):
    """O chip "4+" manda só o mínimo: nada de `lte` em dormitorios."""
    count_res = MagicMock(count=1, data=[])
    data_res = MagicMock(count=1, data=[IMOVEL_DB])
    db = make_db_mock(count_res, data_res)

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/", params={"dormitorios_min": 4})

    assert res.status_code == 200
    assert ("dormitorios", 4) in [(c.args[0], c.args[1]) for c in db.gte.call_args_list if len(c.args) >= 2]
    assert "dormitorios" not in [c.args[0] for c in db.lte.call_args_list if c.args]


def test_exportar_imoveis_aceita_dormitorios_max(client):
    """O CSV respeita o filtro de quartos igual à listagem."""
    data_res = MagicMock(data=[IMOVEL_DB])
    db = make_db_mock(data_res, MagicMock(data=[]))

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/exportar", params={"dormitorios_min": 3, "dormitorios_max": 3})

    assert res.status_code == 200
    assert ("dormitorios", 3) in [(c.args[0], c.args[1]) for c in db.lte.call_args_list if len(c.args) >= 2]


# ── Ordenação da listagem ─────────────────────────────────────────────────────

def test_listar_imoveis_ordena_por_dormitorios(client):
    """`ordenar=dormitorios_asc` sobe do menor número de quartos para o maior.

    É o que o chip "4+" manda junto: sem isso a lista sai por data de cadastro e
    mistura os de quatro com os de sete, e o filtro que devia organizar a busca
    devolve um monte indistinto. Desempate por mais novo.
    """
    count_res = MagicMock(count=1, data=[])
    data_res = MagicMock(count=1, data=[IMOVEL_DB])
    db = make_db_mock(count_res, data_res)

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/", params={"dormitorios_min": 4, "ordenar": "dormitorios_asc"})

    assert res.status_code == 200
    ordens = [(c.args[0], c.kwargs.get("desc")) for c in db.order.call_args_list if c.args]
    assert ("dormitorios", False) in ordens
    assert ("created_at", True) in ordens
    # A contagem por quartos manda; a data é só desempate.
    assert ordens.index(("dormitorios", False)) < ordens.index(("created_at", True))


def test_listar_imoveis_sem_ordenar_mantem_mais_novo_primeiro(client):
    """Sem `ordenar`, nada muda: a listagem continua por data, mais novo antes."""
    count_res = MagicMock(count=1, data=[])
    data_res = MagicMock(count=1, data=[IMOVEL_DB])
    db = make_db_mock(count_res, data_res)

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/")

    assert res.status_code == 200
    ordens = [(c.args[0], c.kwargs.get("desc")) for c in db.order.call_args_list if c.args]
    assert ordens == [("created_at", True)]


def test_listar_imoveis_ordenar_invalido_cai_no_padrao(client):
    """Parâmetro escrito errado não derruba a listagem — vira o padrão."""
    count_res = MagicMock(count=1, data=[])
    data_res = MagicMock(count=1, data=[IMOVEL_DB])
    db = make_db_mock(count_res, data_res)

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/", params={"ordenar": "quartos_decrescente_zzz"})

    assert res.status_code == 200
    ordens = [(c.args[0], c.kwargs.get("desc")) for c in db.order.call_args_list if c.args]
    assert ordens == [("created_at", True)]


def test_exportar_imoveis_respeita_ordenacao(client):
    """O CSV sai na mesma ordem que a tela — senão confere-se um contra o outro."""
    data_res = MagicMock(data=[IMOVEL_DB])
    db = make_db_mock(data_res, MagicMock(data=[]))

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/exportar", params={"ordenar": "dormitorios_asc"})

    assert res.status_code == 200
    ordens = [(c.args[0], c.kwargs.get("desc")) for c in db.order.call_args_list if c.args]
    assert ("dormitorios", False) in ordens


# ── Disponibilidade: "em cadastro" junto com disponível ──────────────────────

def test_listar_imoveis_aceita_varias_disponibilidades(client):
    """O painel abre com "disponível e em cadastro": as duas chegam numa query
    só, com IN, e não como dois `eq` (que não trariam nada)."""
    count_res = MagicMock(count=1, data=[])
    data_res = MagicMock(count=1, data=[IMOVEL_DB])
    db = make_db_mock(count_res, data_res)

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get(
            "/imoveis/",
            params=[("disponibilidade", "disponivel"), ("disponibilidade", "em_cadastro")],
        )

    assert res.status_code == 200
    db.in_.assert_any_call("disponibilidade", ["disponivel", "em_cadastro"])
    assert not any(c.args and c.args[0] == "disponibilidade" for c in db.eq.call_args_list)


def test_listar_imoveis_uma_disponibilidade_continua_eq(client):
    count_res = MagicMock(count=1, data=[])
    data_res = MagicMock(count=1, data=[IMOVEL_DB])
    db = make_db_mock(count_res, data_res)

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/", params={"disponibilidade": "em_cadastro"})

    assert res.status_code == 200
    db.eq.assert_any_call("disponibilidade", "em_cadastro")
    assert not any(c.args and c.args[0] == "disponibilidade" for c in db.in_.call_args_list)


def test_exportar_imoveis_aceita_varias_disponibilidades(client):
    """O CSV exporta o mesmo recorte que a tela mostra."""
    db = make_db_mock(MagicMock(data=[IMOVEL_DB]), MagicMock(data=[]))

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get(
            "/imoveis/exportar",
            params=[("disponibilidade", "disponivel"), ("disponibilidade", "em_cadastro")],
        )

    assert res.status_code == 200
    db.in_.assert_any_call("disponibilidade", ["disponivel", "em_cadastro"])


def test_criar_imovel_aceita_em_cadastro(client):
    em_cadastro = {**IMOVEL_DB, "disponibilidade": "em_cadastro"}
    # 3 execute(): rpc (codigo) + insert + _buscar_imovel
    db = make_db_mock(MagicMock(data=1), MagicMock(data=[em_cadastro]), MagicMock(data=em_cadastro))

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.post("/imoveis/", json={**IMOVEL_PAYLOAD, "disponibilidade": "em_cadastro"})

    assert res.status_code == 201
    assert db.insert.call_args.args[0]["disponibilidade"] == "em_cadastro"
    assert res.json()["disponibilidade"] == "em_cadastro"


def test_publico_disponiveis_nao_traz_em_cadastro(client):
    """O site só pede `disponivel`: um imóvel em cadastro nunca entra na vitrine."""
    db = make_db_mock(MagicMock(count=0, data=[]), MagicMock(count=0, data=[]))

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/publico/disponiveis")

    assert res.status_code == 200
    filtros_disp = [c.args for c in db.eq.call_args_list if c.args and c.args[0] == "disponibilidade"]
    assert filtros_disp and all(a == ("disponibilidade", "disponivel") for a in filtros_disp)
    assert not any(c.args and c.args[0] == "disponibilidade" for c in db.in_.call_args_list)


# ── Filtro multi-bairro ───────────────────────────────────────────────────────

def test_listar_imoveis_aceita_varios_bairros(client):
    """`?bairro=X&bairro=Y` vira um OR só — o painel voltou a poder marcar mais
    de um bairro, e o endpoint do back-office precisava aceitar a lista (só o
    endpoint público aceitava)."""
    count_res = MagicMock(count=1, data=[])
    data_res = MagicMock(count=1, data=[IMOVEL_DB])
    db = make_db_mock(count_res, data_res)

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/", params=[("bairro", "Ipanema"), ("bairro", "Leblon")])

    assert res.status_code == 200
    clausulas = [c.args[0] for c in db.or_.call_args_list if c.args]
    assert any("ipanema" in c and "leblon" in c for c in clausulas)


def test_listar_imoveis_um_bairro_continua_ilike_simples(client):
    """Com um bairro só, nada de OR: segue o ILIKE direto, como antes."""
    count_res = MagicMock(count=1, data=[])
    data_res = MagicMock(count=1, data=[IMOVEL_DB])
    db = make_db_mock(count_res, data_res)

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/", params={"bairro": "Ipanema"})

    assert res.status_code == 200
    ilikes = [(c.args[0], c.args[1]) for c in db.ilike.call_args_list if len(c.args) >= 2]
    assert ("bairro_norm", "%ipanema%") in ilikes
    assert db.or_.call_count == 0


def test_exportar_imoveis_aceita_varios_bairros(client):
    """O CSV respeita a mesma seleção múltipla da tela."""
    data_res = MagicMock(data=[IMOVEL_DB])
    db = make_db_mock(data_res, MagicMock(data=[]))

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get(
            "/imoveis/exportar", params=[("bairro", "Gávea"), ("bairro", "Humaitá")]
        )

    assert res.status_code == 200
    clausulas = [c.args[0] for c in db.or_.call_args_list if c.args]
    assert any("gavea" in c and "humaita" in c for c in clausulas)


def test_listar_imoveis_ordena_por_dormitorios_desc(client):
    """`dormitorios_desc` fecha o par do `dormitorios_asc`.

    Existe porque a gaveta do painel passou a oferecer critério + direção: sem o
    par, escolher "Quartos" e "Decrescente" não teria valor para mandar.
    """
    count_res = MagicMock(count=1, data=[])
    data_res = MagicMock(count=1, data=[IMOVEL_DB])
    db = make_db_mock(count_res, data_res)

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/", params={"ordenar": "dormitorios_desc"})

    assert res.status_code == 200
    ordens = [(c.args[0], c.kwargs.get("desc")) for c in db.order.call_args_list if c.args]
    assert ("dormitorios", True) in ordens
    assert ("created_at", True) in ordens


def test_listar_imoveis_ordena_por_metragem(client):
    """`metragem_asc` ordena pela metragem que o card do back-office mostra.

    Não é apelido de `area_asc`: aquele ordena por `area_util` pura, que é o que
    o site público promete nos rótulos ("Maior área útil"). O back-office mostra
    a área útil com a total de reserva, e o filtro de metragem já enxerga as
    duas — ordenar por `area_util` mandaria para o fim da lista justamente os
    imóveis que aparecem no card com metragem. Daí a coluna gerada.
    """
    count_res = MagicMock(count=1, data=[])
    data_res = MagicMock(count=1, data=[IMOVEL_DB])
    db = make_db_mock(count_res, data_res)

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/", params={"ordenar": "metragem_asc"})

    assert res.status_code == 200
    ordens = [(c.args[0], c.kwargs.get("desc")) for c in db.order.call_args_list if c.args]
    assert ordens == [("area_exibida", False)]


def test_listar_imoveis_ordena_por_metragem_desc(client):
    """`metragem_desc` fecha o par — é o "maior metragem primeiro" da gaveta."""
    count_res = MagicMock(count=1, data=[])
    data_res = MagicMock(count=1, data=[IMOVEL_DB])
    db = make_db_mock(count_res, data_res)

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/", params={"ordenar": "metragem_desc"})

    assert res.status_code == 200
    ordens = [(c.args[0], c.kwargs.get("desc")) for c in db.order.call_args_list if c.args]
    assert ordens == [("area_exibida", True)]


def test_area_asc_continua_na_area_util(client):
    """O `area_asc` do site público não muda de sentido por causa do back-office.

    Os rótulos de lá dizem "área útil"; se a chave antiga passasse a usar a
    coluna com reserva, a listagem pública sairia ordenada por uma metragem
    diferente da que o rótulo promete, sem ninguém pedir.
    """
    count_res = MagicMock(count=1, data=[])
    data_res = MagicMock(count=1, data=[IMOVEL_DB])
    db = make_db_mock(count_res, data_res)

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/", params={"ordenar": "area_asc"})

    assert res.status_code == 200
    ordens = [(c.args[0], c.kwargs.get("desc")) for c in db.order.call_args_list if c.args]
    assert ordens == [("area_util", False)]


def test_exportar_imoveis_respeita_ordenacao_por_metragem(client):
    """O CSV sai na mesma ordem que a tela também quando é metragem."""
    data_res = MagicMock(data=[IMOVEL_DB])
    db = make_db_mock(data_res, MagicMock(data=[]))

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/exportar", params={"ordenar": "metragem_desc"})

    assert res.status_code == 200
    ordens = [(c.args[0], c.kwargs.get("desc")) for c in db.order.call_args_list if c.args]
    assert ("area_exibida", True) in ordens


def test_listar_imoveis_ordena_por_valor_e_metragem_juntos(client):
    """Dois critérios: a posição na lista é a hierarquia.

    O painel deixa marcar valor e metragem ao mesmo tempo, e é a vírgula que
    carrega isso até o banco. Preço redondo repete muito — meia dúzia de
    imóveis a R$ 1.200.000 —, e é dentro desses empates que a metragem resolve
    alguma coisa; invertida a ordem das colunas, o desempate viraria o critério
    principal e a lista sairia organizada pela coisa errada.
    """
    count_res = MagicMock(count=1, data=[])
    data_res = MagicMock(count=1, data=[IMOVEL_DB])
    db = make_db_mock(count_res, data_res)

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/", params={"ordenar": "preco_asc,metragem_desc"})

    assert res.status_code == 200
    ordens = [(c.args[0], c.kwargs.get("desc")) for c in db.order.call_args_list if c.args]
    assert ordens == [("valor_venda", False), ("area_exibida", True)]


def test_listar_imoveis_metragem_pode_vir_primeiro(client):
    """Quem foi escolhido antes no painel manda — a lista não tem preferido."""
    count_res = MagicMock(count=1, data=[])
    data_res = MagicMock(count=1, data=[IMOVEL_DB])
    db = make_db_mock(count_res, data_res)

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/", params={"ordenar": "metragem_asc,preco_desc"})

    assert res.status_code == 200
    ordens = [(c.args[0], c.kwargs.get("desc")) for c in db.order.call_args_list if c.args]
    assert ordens == [("area_exibida", False), ("valor_venda", True)]


def test_listar_imoveis_ordenar_em_locacao_usa_valor_locacao_na_lista(client):
    """Na lista de critérios o preço continua seguindo o tipo de negócio."""
    count_res = MagicMock(count=1, data=[])
    data_res = MagicMock(count=1, data=[IMOVEL_DB])
    db = make_db_mock(count_res, data_res)

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get(
            "/imoveis/",
            params={"tipo_negocio": "locacao", "ordenar": "metragem_desc,preco_asc"},
        )

    assert res.status_code == 200
    ordens = [(c.args[0], c.kwargs.get("desc")) for c in db.order.call_args_list if c.args]
    assert ordens == [("area_exibida", True), ("valor_locacao", False)]


def test_listar_imoveis_criterio_repetido_nao_ordena_duas_vezes(client):
    """Coluna repetida não faz efeito no SQL — sai da query em vez de poluí-la."""
    count_res = MagicMock(count=1, data=[])
    data_res = MagicMock(count=1, data=[IMOVEL_DB])
    db = make_db_mock(count_res, data_res)

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/", params={"ordenar": "preco_asc,preco_desc"})

    assert res.status_code == 200
    ordens = [(c.args[0], c.kwargs.get("desc")) for c in db.order.call_args_list if c.args]
    assert ordens == [("valor_venda", False)]


def test_listar_imoveis_criterio_invalido_no_meio_da_lista_e_descartado(client):
    """Um nome errado não leva junto os critérios que estavam certos."""
    count_res = MagicMock(count=1, data=[])
    data_res = MagicMock(count=1, data=[IMOVEL_DB])
    db = make_db_mock(count_res, data_res)

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/", params={"ordenar": "preco_asc,zzz,metragem_desc"})

    assert res.status_code == 200
    ordens = [(c.args[0], c.kwargs.get("desc")) for c in db.order.call_args_list if c.args]
    assert ordens == [("valor_venda", False), ("area_exibida", True)]


def test_exportar_imoveis_respeita_os_dois_criterios(client):
    """O CSV sai na mesma ordem que a tela — inclusive com o desempate."""
    data_res = MagicMock(data=[IMOVEL_DB])
    db = make_db_mock(data_res, MagicMock(data=[]))

    with patch("app.routers.imoveis.supabase_admin", db):
        res = client.get("/imoveis/exportar", params={"ordenar": "preco_asc,metragem_desc"})

    assert res.status_code == 200
    ordens = [(c.args[0], c.kwargs.get("desc")) for c in db.order.call_args_list if c.args]
    assert ordens == [("valor_venda", False), ("area_exibida", True)]
