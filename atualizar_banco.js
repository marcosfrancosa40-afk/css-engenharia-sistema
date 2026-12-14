require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function atualizar() {
  const queries = [
    "ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS rg VARCHAR(20);",
    "ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS pis VARCHAR(20);",
    "ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS cnh VARCHAR(20);",
    "ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS titulo_eleitor VARCHAR(20);",
    "ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS ctps VARCHAR(20);",
    "ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS nr10 BOOLEAN DEFAULT FALSE;",
    "ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS nr11 BOOLEAN DEFAULT FALSE;",
    "ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS nr12 BOOLEAN DEFAULT FALSE;",
    "ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS nr18 BOOLEAN DEFAULT FALSE;",
    "ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS nr35 BOOLEAN DEFAULT FALSE;",
    "ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS sep BOOLEAN DEFAULT FALSE;",
    "ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS nome_pai VARCHAR(150);",
    "ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS nome_mae VARCHAR(150);",
    "ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS cor VARCHAR(30);",
    "ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS cabelo VARCHAR(30);",
    "ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS olhos VARCHAR(30);",
    "ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS altura VARCHAR(10);",
    "ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS peso VARCHAR(10);",
    "ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS sinais VARCHAR(100);",
    "ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS ctps_serie VARCHAR(20);",
    "ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS ctps_uf VARCHAR(5);",
    "ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS rg_data_expedicao DATE;",
    "ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS rg_uf VARCHAR(5);",
    "ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS titulo_secao VARCHAR(10);",
    "ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS titulo_zona VARCHAR(10);",
    "ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS banco_depositario VARCHAR(100);",
    "ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS agencia_banco VARCHAR(20);",
    "ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS nome_conjuge VARCHAR(150);",
    "ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS filhos_brasileiros VARCHAR(10);",
    "ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS quantidade_filhos INTEGER;",
    "ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS cert_militar_serie VARCHAR(20);",
    "ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS cert_militar_categoria VARCHAR(20);",
    "ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS cert_militar_decreto VARCHAR(50);",
    "ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS naturalizado VARCHAR(50);",
    "ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS data_chegada_brasil DATE;",
    "ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS beneficiarios TEXT;",
    "ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS observacoes_gerais TEXT;"
  ];

  for (const q of queries) {
    try {
      await pool.query(q);
      console.log('✅ OK:', q.substring(0, 50) + '...');
    } catch (err) {
      console.error('❌ Erro:', q.substring(0, 50), err.message);
    }
  }
  process.exit(0);
}

atualizar();