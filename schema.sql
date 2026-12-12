-- =========================================================
-- SCHEMA BASE - CSS ENGENHARIA (OBRAS, COLABORADORES, ASO, EPI, CONTRATOS)
-- =========================================================

-- 1. Tabela de Contratos
CREATE TABLE IF NOT EXISTS public.contratos (
    id SERIAL PRIMARY KEY,
    numero_contrato VARCHAR(50) UNIQUE NOT NULL,
    cliente VARCHAR(100) NOT NULL,
    estado VARCHAR(2) NOT NULL,
    descricao TEXT,
    ativo BOOLEAN DEFAULT TRUE,
    criado_em TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Tabela de Obras
CREATE TABLE IF NOT EXISTS public.obras (
    id SERIAL PRIMARY KEY,
    codigo_obra VARCHAR(40) UNIQUE NOT NULL,
    nome_obra VARCHAR(150) NOT NULL,
    cliente_concessionaria VARCHAR(120),
    municipio VARCHAR(100),
    uf CHAR(2),
    status VARCHAR(30) NOT NULL DEFAULT 'ativa',
    observacoes TEXT,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Tabela de Ligação Obras <-> Contratos
CREATE TABLE IF NOT EXISTS public.obras_contratos (
    obra_id INTEGER REFERENCES public.obras(id) ON DELETE CASCADE,
    contrato_id INTEGER REFERENCES public.contratos(id) ON DELETE CASCADE,
    PRIMARY KEY (obra_id, contrato_id)
);

-- 4. Tabela de Colaboradores
CREATE TABLE IF NOT EXISTS public.colaboradores (
    id SERIAL PRIMARY KEY,
    matricula VARCHAR(40) UNIQUE,
    nome_completo VARCHAR(150) NOT NULL,
    cpf VARCHAR(14) UNIQUE NOT NULL,
    funcao VARCHAR(120) NOT NULL,
    status_mobilizacao VARCHAR(40) NOT NULL DEFAULT 'em_triagem',
    origem_cadastro VARCHAR(80) DEFAULT 'sesmt_local',
    observacoes TEXT,
    -- Dados complementares (Ficha de Registro)
    data_nascimento DATE,
    naturalidade VARCHAR(100),
    estado_civil VARCHAR(30),
    escolaridade VARCHAR(50),
    endereco TEXT,
    telefone VARCHAR(20),
    rg VARCHAR(20),
    pis VARCHAR(20),
    cnh VARCHAR(20),
    titulo_eleitor VARCHAR(20),
    ctps VARCHAR(20),
    nr10 BOOLEAN DEFAULT FALSE,
    nr11 BOOLEAN DEFAULT FALSE,
    nr12 BOOLEAN DEFAULT FALSE,
    nr18 BOOLEAN DEFAULT FALSE,
    nr35 BOOLEAN DEFAULT FALSE,
    sep BOOLEAN DEFAULT FALSE,
    url_foto TEXT,
    ativo BOOLEAN DEFAULT TRUE,
    nome_pai VARCHAR(150),
    nome_mae VARCHAR(150),
    cor VARCHAR(30),
    cabelo VARCHAR(30),
    olhos VARCHAR(30),
    altura VARCHAR(10),
    peso VARCHAR(10),
    sinais VARCHAR(100),
    ctps_serie VARCHAR(20),
    ctps_uf VARCHAR(5),
    ctps_rural_numero VARCHAR(20),
    ctps_rural_serie VARCHAR(20),
    rg_data_expedicao DATE,
    rg_uf VARCHAR(5),
    titulo_secao VARCHAR(10),
    titulo_zona VARCHAR(10),
    banco_depositario VARCHAR(100),
    agencia_banco VARCHAR(20),
    endereco_agencia TEXT,
    nome_conjuge VARCHAR(150),
    filhos_brasileiros VARCHAR(10),
    quantidade_filhos INTEGER,
    cert_militar_serie VARCHAR(20),
    cert_militar_categoria VARCHAR(20),
    cert_militar_decreto VARCHAR(50),
    naturalizado VARCHAR(50),
    data_chegada_brasil DATE,
    beneficiarios TEXT,
    observacoes_gerais TEXT,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Tabela de Ligação Colaboradores <-> Obras
CREATE TABLE IF NOT EXISTS public.colaboradores_obras (
    colaborador_id INTEGER REFERENCES public.colaboradores(id) ON DELETE CASCADE,
    obra_id INTEGER REFERENCES public.obras(id) ON DELETE CASCADE,
    principal BOOLEAN DEFAULT FALSE,
    PRIMARY KEY (colaborador_id, obra_id)
);

-- 6. Tabela de ASO
CREATE TABLE IF NOT EXISTS public.asos (
    id SERIAL PRIMARY KEY,
    colaborador_id INTEGER NOT NULL REFERENCES public.colaboradores(id) ON DELETE CASCADE,
    tipo_exame VARCHAR(40) NOT NULL,
    data_realizacao DATE NOT NULL,
    data_validade DATE,
    resultado VARCHAR(30) NOT NULL DEFAULT 'apto',
    clinica_responsavel VARCHAR(150),
    medico_responsavel VARCHAR(150),
    numero_aso VARCHAR(60),
    observacoes TEXT,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Tabela de EPIs (Catálogo)
CREATE TABLE IF NOT EXISTS public.epis (
    id SERIAL PRIMARY KEY,
    nome_epi VARCHAR(150) NOT NULL,
    ca VARCHAR(50) NOT NULL,
    tamanho VARCHAR(20),
    estoque_atual INTEGER DEFAULT 0,
    criado_em TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Tabela de Entregas de EPI
CREATE TABLE IF NOT EXISTS public.entregas_epi (
    id SERIAL PRIMARY KEY,
    colaborador_id INTEGER NOT NULL REFERENCES public.colaboradores(id) ON DELETE CASCADE,
    epi_id INTEGER NOT NULL REFERENCES public.epis(id) ON DELETE CASCADE,
    quantidade INTEGER NOT NULL DEFAULT 1,
    data_entrega DATE NOT NULL DEFAULT CURRENT_DATE,
    motivo VARCHAR(50) NOT NULL DEFAULT '1ª Aquisição',
    data_devolucao DATE,
    criado_em TIMESTAMPTZ DEFAULT NOW()
);

-- 9. Tabela de Documentos Legais
CREATE TABLE IF NOT EXISTS public.documentos_legais (
    id SERIAL PRIMARY KEY,
    tipo_documento VARCHAR(50) NOT NULL,
    numero_registro VARCHAR(50),
    elaborado_por VARCHAR(150),
    data_elaboracao DATE,
    data_validade DATE,
    observacoes TEXT,
    arquivo_pdf VARCHAR(255),
    revisao VARCHAR(20) DEFAULT 'Rev. 00',
    contrato_id INTEGER REFERENCES public.contratos(id) ON DELETE SET NULL,
    criado_em TIMESTAMPTZ DEFAULT NOW()
);

-- 10. Tabela de Usuários (Login)
CREATE TABLE IF NOT EXISTS public.usuarios (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    senha_hash VARCHAR(255) NOT NULL,
    perfil VARCHAR(20) DEFAULT 'comum',
    ativo BOOLEAN DEFAULT TRUE,
    criado_em TIMESTAMPTZ DEFAULT NOW()
);

-- Índices para acelerar consultas
CREATE INDEX IF NOT EXISTS idx_colaboradores_nome ON colaboradores(nome_completo);
CREATE INDEX IF NOT EXISTS idx_asos_colaborador ON asos(colaborador_id);
CREATE INDEX IF NOT EXISTS idx_asos_validade ON asos(data_validade);
CREATE INDEX IF NOT EXISTS idx_entregas_epi_colaborador ON entregas_epi(colaborador_id);