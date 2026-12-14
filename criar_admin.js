require('dotenv').config();
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function criarAdmin() {
  try {
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash('admin123', salt);

    await pool.query("DELETE FROM public.usuarios WHERE email = 'admin@css.com'");
    await pool.query(
      `INSERT INTO public.usuarios (nome, email, senha_hash, perfil) VALUES ($1, $2, $3, $4)`,
      ['Administrador', 'admin@css.com', hash, 'admin']
    );

    console.log('✅ Usuário administrador criado no banco LOCAL com sucesso!');
    console.log('   E-mail: admin@css.com');
    console.log('   Senha: admin123');
    process.exit(0);
  } catch (err) {
    console.error('Erro ao criar admin:', err);
    process.exit(1);
  }
}

criarAdmin();