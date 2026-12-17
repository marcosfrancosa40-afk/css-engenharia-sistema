require('dotenv').config();
const express = require('express');
const { Pool } = require('pg');
const multer = require('multer');
const xlsx = require('xlsx');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const { createClient } = require('@supabase/supabase-js');

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// --- BANCO: NEON ---
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

// --- STORAGE: SUPABASE ---
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;
if (!supabaseUrl || !supabaseKey) {
  console.error('Erro: SUPABASE_URL ou SUPABASE_KEY não definidos no .env');
  process.exit(1);
}
const supabase = createClient(supabaseUrl, supabaseKey);

// --- SESSÃO ---
app.set('trust proxy', 1);
const isLocalHost = process.env.NODE_ENV !== 'production';
app.use(session({
  secret: 'css_engenharia_segredo_super_seguro',
  resave: false,
  saveUninitialized: false,
  proxy: true,
  cookie: {
    secure: isLocalHost ? false : true,
    sameSite: isLocalHost ? 'lax' : 'none',
    httpOnly: false,
    maxAge: 1000 * 60 * 60 * 24
  }
}));

app.use(express.static('public'));

const storage = multer.memoryStorage();
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

// --- AUTH ---
function checkAuth(req, res, next) {
  if (req.path === '/login.html' || req.path === '/api/login') return next();
  if (!req.session.usuario) {
    if (req.path.startsWith('/api/')) return res.status(401).json({ erro: 'Não autorizado' });
    return res.redirect('/login.html');
  }
  next();
}
function checkAdmin(req, res, next) {
  if (!req.session.usuario || req.session.usuario.perfil !== 'admin') {
    return res.status(403).json({ erro: 'Acesso restrito ao administrador' });
  }
  next();
}
app.use(checkAuth);

// --- LOGIN ---
app.post('/api/login', async (req, res) => {
  const { email, senha } = req.body;
  try {
    const result = await pool.query('SELECT * FROM public.usuarios WHERE email = $1 AND ativo = true', [email]);
    if (result.rows.length === 0) return res.status(401).json({ erro: 'E-mail ou senha inválidos' });
    const usuario = result.rows[0];
    const senhaCorreta = await bcrypt.compare(senha, usuario.senha_hash);
    if (!senhaCorreta) return res.status(401).json({ erro: 'E-mail ou senha inválidos' });
    req.session.usuario = { id: usuario.id, nome: usuario.nome, perfil: usuario.perfil };
    res.json({ mensagem: 'Login realizado com sucesso!', nome: usuario.nome });
  } catch (err) { res.status(500).json({ erro: err.message }); }
});
app.get('/api/logout', (req, res) => { req.session.destroy(); res.redirect('/login.html'); });
app.get('/api/usuario-logado', (req, res) => { if (req.session.usuario) res.json(req.session.usuario); else res.status(401).json({ erro: 'Não logado' }); });

// --- USUÁRIOS (admin) ---
app.get('/api/usuarios', checkAdmin, async (req, res) => {
  try { const result = await pool.query('SELECT id, nome, email, perfil, ativo, criado_em FROM public.usuarios ORDER BY nome ASC'); res.json(result.rows); } catch (err) { res.status(500).json({ erro: err.message }); }
});
app.post('/api/usuarios', checkAdmin, async (req, res) => {
  const { nome, email, senha, perfil } = req.body;
  try {
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(senha, salt);
    const result = await pool.query(`INSERT INTO public.usuarios (nome, email, senha_hash, perfil, ativo) VALUES ($1, $2, $3, $4, true) RETURNING id, nome, email, perfil, ativo`, [nome, email, hash, perfil || 'comum']);
    res.status(201).json(result.rows[0]);
  } catch (err) { res.status(400).json({ erro: err.message }); }
});
app.put('/api/usuarios/:id', checkAdmin, async (req, res) => {
  const { id } = req.params; const { nome, email, perfil, ativo } = req.body;
  try {
    const result = await pool.query(`UPDATE public.usuarios SET nome=$1, email=$2, perfil=$3, ativo=$4 WHERE id=$5 RETURNING id, nome, email, perfil, ativo`, [nome, email, perfil, ativo, id]);
    res.json(result.rows[0]);
  } catch (err) { res.status(400).json({ erro: err.message }); }
});
app.put('/api/usuarios/:id/senha', checkAdmin, async (req, res) => {
  const { id } = req.params; const { senha } = req.body;
  try {
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(senha, salt);
    await pool.query('UPDATE public.usuarios SET senha_hash=$1 WHERE id=$2', [hash, id]);
    res.json({ mensagem: 'Senha atualizada com sucesso!' });
  } catch (err) { res.status(400).json({ erro: err.message }); }
});
app.delete('/api/usuarios/:id', checkAdmin, async (req, res) => {
  const { id } = req.params;
  try { await pool.query('DELETE FROM public.usuarios WHERE id=$1', [id]); res.json({ mensagem: 'Usuário excluído' }); } catch (err) { res.status(400).json({ erro: err.message }); }
});

// --- CONTRATOS ---
app.get('/api/contratos', async (req, res) => {
  try { const result = await pool.query('SELECT * FROM public.contratos ORDER BY numero_contrato ASC'); res.json(result.rows); } catch (err) { res.status(500).json({ erro: err.message }); }
});
app.post('/api/contratos', async (req, res) => {
  const { numero_contrato, cliente, estado, descricao } = req.body;
  try { const result = await pool.query(`INSERT INTO public.contratos (numero_contrato, cliente, estado, descricao) VALUES ($1, $2, $3, $4) RETURNING *`, [numero_contrato, cliente, estado, descricao]); res.status(201).json(result.rows[0]); } catch (err) { res.status(400).json({ erro: err.message }); }
});

// --- OBRAS ---
app.get('/api/obras', async (req, res) => {
  try {
    const query = `SELECT o.*, COALESCE(string_agg(c.numero_contrato, ', '), 'Sem Contrato') as contratos_vinculados FROM public.obras o LEFT JOIN public.obras_contratos oc ON o.id = oc.obra_id LEFT JOIN public.contratos c ON oc.contrato_id = c.id GROUP BY o.id ORDER BY o.id DESC`;
    const result = await pool.query(query); res.json(result.rows);
  } catch (err) { res.status(500).json({ erro: err.message }); }
});
app.post('/api/obras', async (req, res) => {
  const { codigo_obra, nome_obra, municipio, uf, contratos_ids } = req.body;
  try {
    const result = await pool.query(`INSERT INTO public.obras (codigo_obra, nome_obra, municipio, uf) VALUES ($1, $2, $3, $4) RETURNING *`, [codigo_obra, nome_obra, municipio, uf]);
    const novaObraId = result.rows[0].id;
    if (contratos_ids && contratos_ids.length > 0) {
      for (const cId of contratos_ids) {
        await pool.query(`INSERT INTO public.obras_contratos (obra_id, contrato_id) VALUES ($1, $2)`, [novaObraId, cId]);
      }
    }
    res.status(201).json(result.rows[0]);
  } catch (err) { res.status(400).json({ erro: err.message }); }
});

// --- HELPER UPLOAD SUPABASE ---
function getContentType(nomeArquivo) {
  const ext = nomeArquivo.split('.').pop().toLowerCase();
  const mapa = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', pdf: 'application/pdf' };
  return mapa[ext] || 'application/octet-stream';
}
async function uploadArquivoSupabase(buffer, nomeOriginal, pasta) {
  const ext = nomeOriginal.split('.').pop();
  const fileName = `${Date.now()}-${Math.random().toString(36).substring(2)}.${ext}`;
  const filePath = `${pasta}/${fileName}`;
  const { error } = await supabase.storage.from('arquivos_css').upload(filePath, buffer, { contentType: getContentType(nomeOriginal), upsert: false });
  if (error) throw error;
  const { data: urlData } = supabase.storage.from('arquivos_css').getPublicUrl(filePath);
  return urlData.publicUrl;
}

// --- COLABORADORES (compatível com nomes antigos e novos) ---
app.get('/api/colaboradores', async (req, res) => {
  try {
    const query = `
      SELECT c.id,
             COALESCE(c.nome_completo, c.complete_nome) AS nome_completo,
             COALESCE(c.matricula, c.registration) AS matricula,
             c.cpf, c.funcao,
             COALESCE(c.url_foto, c.photo_url) AS url_foto,
             COALESCE(c.ativo, c.active) AS ativo,
             c.*,
             COALESCE(string_agg(o.nome_obra, ', '), 'Sem Obra') AS nomes_obras,
             MAX(CASE WHEN co.principal = true THEN o.id END) AS obra_principal_id
      FROM public.colaboradores c
      LEFT JOIN public.colaboradores_obras co ON c.id = co.colaborador_id
      LEFT JOIN public.obras o ON co.obra_id = o.id
      GROUP BY c.id
      ORDER BY COALESCE(c.nome_completo, c.complete_nome) ASC
    `;
    const result = await pool.query(query);
    res.json(result.rows);
  } catch (err) { res.status(500).json({ erro: err.message }); }
});

// --- RELATÓRIO COM FILTROS ---
app.get('/api/colaboradores/relatorio', async (req, res) => {
  const { obra_id, ativo } = req.query;
  try {
    let where = []; let params = []; let i = 1;
    if (obra_id) { where.push(`o.id = $${i++}`); params.push(obra_id); }
    if (ativo === 'true' || ativo === 'false') { where.push(`COALESCE(c.ativo, c.active) = $${i++}`); params.push(ativo === 'true'); }
    const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';
    const query = `
      SELECT c.id,
             COALESCE(c.nome_completo, c.complete_nome) AS nome_completo,
             COALESCE(c.matricula, c.registration) AS matricula,
             c.cpf, c.funcao,
             COALESCE(c.url_foto, c.photo_url) AS url_foto,
             COALESCE(c.ativo, c.active) AS ativo,
             COALESCE(string_agg(o.nome_obra, ', '), 'Sem Obra') AS nomes_obras
      FROM public.colaboradores c
      LEFT JOIN public.colaboradores_obras co ON c.id = co.colaborador_id
      LEFT JOIN public.obras o ON co.obra_id = o.id
      ${whereSql}
      GROUP BY c.id
      ORDER BY COALESCE(c.nome_completo, c.complete_nome) ASC
    `;
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) { res.status(500).json({ erro: err.message }); }
});

// --- EXPORTAR ---
app.get('/api/colaboradores/exportar', async (req, res) => {
  try {
    const query = `
      SELECT COALESCE(c.matricula, c.registration) AS "Matrícula",
             COALESCE(c.nome_completo, c.complete_nome) AS "Nome Completo",
             c.cpf AS "CPF", c.funcao AS "Função",
             COALESCE(c.ativo, c.active) AS "Status"
      FROM public.colaboradores c
      ORDER BY COALESCE(c.nome_completo, c.complete_nome) ASC
    `;
    const result = await pool.query(query);
    const worksheet = xlsx.utils.json_to_sheet(result.rows);
    const workbook = xlsx.utils.book_new();
    xlsx.utils.book_append_sheet(workbook, worksheet, 'Colaboradores');
    const buffer = xlsx.write(workbook, { type: 'buffer', bookType: 'xlsx' });
    res.setHeader('Content-Disposition', 'attachment; filename="relatorio_colaboradores.xlsx"');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buffer);
  } catch (err) { res.status(500).json({ erro: err.message }); }
});

// --- POST COLABORADOR ---
app.post('/api/colaboradores', upload.single('foto'), async (req, res) => {
  const c = req.body;
  let nome_foto = null;
  try {
    if (req.file) nome_foto = await uploadArquivoSupabase(req.file.buffer, req.file.originalname, 'colaboradores');
    const query = `INSERT INTO public.colaboradores (matricula, nome_completo, cpf, funcao, data_nascimento, naturalidade, estado_civil, escolaridade, endereco, telefone, rg, pis, cnh, titulo_eleitor, ctps, nr10, nr11, nr12, nr18, nr35, sep, url_foto, ativo, nome_pai, nome_mae, cor, cabelo, olhos, altura, peso, sinais, ctps_serie, ctps_uf, ctps_rural_numero, ctps_rural_serie, rg_data_expedicao, rg_uf, titulo_secao, titulo_zona, banco_depositario, agencia_banco, endereco_agencia, nome_conjuge, filhos_brasileiros, quantidade_filhos, cert_militar_serie, cert_militar_categoria, cert_militar_decreto, naturalizado, data_chegada_brasil, beneficiarios, observacoes_gerais) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30, $31, $32, $33, $34, $35, $36, $37, $38, $39, $40, $41, $42, $43, $44, $45, $46, $47, $48, $49, $50, $51, $52) RETURNING *`;
    const values = [c.matricula, c.nome_completo, c.cpf, c.funcao, c.data_nascimento || null, c.naturalidade, c.estado_civil, c.escolaridade, c.endereco, c.telefone, c.rg, c.pis, c.cnh, c.titulo_eleitor, c.ctps, c.nr10 === 'true', c.nr11 === 'true', c.nr12 === 'true', c.nr18 === 'true', c.nr35 === 'true', c.sep === 'true', nome_foto, c.ativo !== 'false', c.nome_pai, c.nome_mae, c.cor, c.cabelo, c.olhos, c.altura, c.peso, c.sinais, c.ctps_serie, c.ctps_uf, c.ctps_rural_numero, c.ctps_rural_serie, c.rg_data_expedicao || null, c.rg_uf, c.titulo_secao, c.titulo_zona, c.banco_depositario, c.agencia_banco, c.endereco_agencia, c.nome_conjuge, c.filhos_brasileiros, c.quantidade_filhos || null, c.cert_militar_serie, c.cert_militar_categoria, c.cert_militar_decreto, c.naturalizado, c.data_chegada_brasil || null, c.beneficiarios, c.observacoes_gerais];
    const result = await pool.query(query, values);
    if (c.obras_ids) {
      const obrasArray = JSON.parse(c.obras_ids);
      for (const obraId of obrasArray) {
        await pool.query(`INSERT INTO public.colaboradores_obras (colaborador_id, obra_id, principal) VALUES ($1, $2, true)`, [result.rows[0].id, obraId]);
      }
    }
    res.status(201).json(result.rows[0]);
  } catch (err) { res.status(400).json({ erro: err.message }); }
});

// --- TRANSFERIR (importante vir antes de /:id) ---
app.put('/api/colaboradores/transferir', async (req, res) => {
  const { colaboradores_ids, nova_obra_id } = req.body;
  if (!colaboradores_ids || colaboradores_ids.length === 0) return res.status(400).json({ erro: 'Nenhum colaborador selecionado.' });
  try {
    const idsString = colaboradores_ids.join(',');
    await pool.query(`DELETE FROM public.colaboradores_obras WHERE colaborador_id IN (${idsString})`);
    for (const colabId of colaboradores_ids) {
      await pool.query(`INSERT INTO public.colaboradores_obras (colaborador_id, obra_id, principal) VALUES ($1, $2, true)`, [colabId, nova_obra_id || null]);
    }
    res.json({ mensagem: 'Transferência realizada com sucesso!' });
  } catch (err) { res.status(400).json({ erro: err.message }); }
});

// --- PUT COLABORADOR (agora com regex numérica para não capturar "transferir") ---
app.put('/api/colaboradores/:id(\\d+)', upload.single('foto'), async (req, res) => {
  const { id } = req.params; const c = req.body;
  try {
    let nome_foto = c.url_foto;
    if (req.file) nome_foto = await uploadArquivoSupabase(req.file.buffer, req.file.originalname, 'colaboradores');
    const query = `UPDATE public.colaboradores SET matricula=$1, nome_completo=$2, cpf=$3, funcao=$4, data_nascimento=$5, naturalidade=$6, estado_civil=$7, escolaridade=$8, endereco=$9, telefone=$10, rg=$11, pis=$12, cnh=$13, titulo_eleitor=$14, ctps=$15, nr10=$16, nr11=$17, nr12=$18, nr18=$19, nr35=$20, sep=$21, url_foto=$22, ativo=$23, nome_pai=$24, nome_mae=$25, cor=$26, cabelo=$27, olhos=$28, altura=$29, peso=$30, sinais=$31, ctps_serie=$32, ctps_uf=$33, ctps_rural_numero=$34, ctps_rural_serie=$35, rg_data_expedicao=$36, rg_uf=$37, titulo_secao=$38, titulo_zona=$39, banco_depositario=$40, agencia_banco=$41, endereco_agencia=$42, nome_conjuge=$43, filhos_brasileiros=$44, quantidade_filhos=$45, cert_militar_serie=$46, cert_militar_categoria=$47, cert_militar_decreto=$48, naturalizado=$49, data_chegada_brasil=$50, beneficiarios=$51, observacoes_gerais=$52 WHERE id=$53 RETURNING *`;
    const ativoBooleano = (String(c.ativo) === 'true' || c.ativo === true);
    const values = [c.matricula, c.nome_completo, c.cpf, c.funcao, c.data_nascimento || null, c.naturalidade, c.estado_civil, c.escolaridade, c.endereco, c.telefone, c.rg, c.pis, c.cnh, c.titulo_eleitor, c.ctps, c.nr10 === 'true' || c.nr10 === true, c.nr11 === 'true' || c.nr11 === true, c.nr12 === 'true' || c.nr12 === true, c.nr18 === 'true' || c.nr18 === true, c.nr35 === 'true' || c.nr35 === true, c.sep === 'true' || c.sep === true, nome_foto, ativoBooleano, c.nome_pai, c.nome_mae, c.cor, c.cabelo, c.olhos, c.altura, c.peso, c.sinais, c.ctps_serie, c.ctps_uf, c.ctps_rural_numero, c.ctps_rural_serie, c.rg_data_expedicao || null, c.rg_uf, c.titulo_secao, c.titulo_zona, c.banco_depositario, c.agencia_banco, c.endereco_agencia, c.nome_conjuge, c.filhos_brasileiros, c.quantidade_filhos || null, c.cert_militar_serie, c.cert_militar_categoria, c.cert_militar_decreto, c.naturalizado, c.data_chegada_brasil || null, c.beneficiarios, c.observacoes_gerais, id];
    const result = await pool.query(query, values);
    if (c.obras_ids) {
      const obrasArray = JSON.parse(c.obras_ids);
      await pool.query(`DELETE FROM public.colaboradores_obras WHERE colaborador_id = $1`, [id]);
      for (const obraId of obrasArray) {
        await pool.query(`INSERT INTO public.colaboradores_obras (colaborador_id, obra_id, principal) VALUES ($1, $2, true)`, [id, obraId]);
      }
    }
    res.json(result.rows[0]);
  } catch (err) { res.status(400).json({ erro: err.message }); }
});

app.put('/api/colaboradores/:id/status', async (req, res) => {
  const { id } = req.params; const { ativo } = req.body;
  try { const result = await pool.query(`UPDATE public.colaboradores SET ativo = $1 WHERE id = $2 RETURNING *`, [ativo, id]); res.json(result.rows[0]); } catch (err) { res.status(400).json({ erro: err.message }); }
});

// --- IMPORTAR ---
app.post('/api/colaboradores/importar', upload.single('planilha'), async (req, res) => {
  if (!req.file) return res.status(400).json({ erro: 'Nenhum arquivo enviado.' });
  try {
    const workbook = xlsx.read(req.file.buffer, { type: 'buffer' });
    const worksheet = workbook.Sheets[workbook.SheetNames[0]];
    const dados = xlsx.utils.sheet_to_json(worksheet, { defval: '' });
    let importados = 0; let atualizados = 0; let erros = 0;
    for (const linha of dados) {
      try {
        const nome = linha['Nome'] || linha['NOME'] || null;
        const cpf = linha['CPF'] || null;
        let funcao = linha['Função'] || linha['FUNÇÃO'] || null;
        if (!funcao || String(funcao).trim() === '') funcao = 'Não Informado';
        let matricula = linha['Matrícula'] || linha['MATRÍCULA'] || null;
        const obra_nome = linha['Obra'] || linha['OBRA'] || null;
        const rg = linha['RG'] || null; const pis = linha['PIS (000.00000.00-0)'] || linha['PIS'] || null;
        const cnh = linha['CNH'] || null; const ctps = linha['CTPS'] || null;
        const dataNascRaw = linha['Data de Nascimento'] || null; const dataExpedicaoRaw = linha['Data da Expedição'] || null;
        const formatarDataExcel = (val) => {
          if (!val || val === '-' || String(val).trim() === '') return null;
          if (typeof val === 'number') { const date = new Date(Math.round((val - 25569) * 86400 * 1000)); return date.toISOString().split('T')[0]; }
          if (typeof val === 'string' && val.includes('/')) { const parts = val.split('/'); if (parts.length === 3) return `${parts[2]}-${parts[1]}-${parts[0]}`; }
          return null;
        };
        if (!nome || !cpf) continue;
        if (matricula) { const checkMat = await pool.query('SELECT id FROM public.colaboradores WHERE matricula = $1', [String(matricula)]); if (checkMat.rows.length > 0) matricula = null; }
        const checkCpf = await pool.query('SELECT id FROM public.colaboradores WHERE cpf = $1', [cpf]);
        if (checkCpf.rows.length > 0) {
          await pool.query(`UPDATE public.colaboradores SET nome_completo = $1, matricula = $2, funcao = $3, rg = $4, pis = $5, cnh = $6, ctps = $7, data_nascimento = $8, rg_data_expedicao = $9 WHERE id = $10`, [nome, matricula, funcao, rg, pis, cnh, ctps, formatarDataExcel(dataNascRaw), formatarDataExcel(dataExpedicaoRaw), checkCpf.rows[0].id]);
          atualizados++;
        } else {
          await pool.query(`INSERT INTO public.colaboradores (nome_completo, cpf, matricula, funcao, rg, pis, cnh, ctps, data_nascimento, rg_data_expedicao, ativo) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, true)`, [nome, cpf, matricula, funcao, rg, pis, cnh, ctps, formatarDataExcel(dataNascRaw), formatarDataExcel(dataExpedicaoRaw)]);
          importados++;
        }
      } catch (err) { console.error('Erro:', err.message); erros++; }
    }
    res.json({ mensagem: `Importação concluída! ${importados} novos. ${atualizados} atualizados. ${erros} erros.` });
  } catch (err) { res.status(500).json({ erro: 'Erro ao ler a planilha: ' + err.message }); }
});

// --- ASO, EPI, DOCUMENTOS ---
app.get('/api/asos', async (req, res) => { try { const result = await pool.query(`SELECT a.*, c.nome_completo as colaborador_nome FROM public.asos a JOIN public.colaboradores c ON a.colaborador_id = c.id ORDER BY a.data_validade ASC`); res.json(result.rows); } catch (err) { res.status(500).json({ erro: err.message }); } });
app.post('/api/asos', async (req, res) => { const { colaborador_id, tipo_exame, data_realizacao, data_validade, clinica, medico, resultado, observacoes } = req.body; try { const result = await pool.query(`INSERT INTO public.asos (colaborador_id, tipo_exame, data_realizacao, data_validade, clinica, medico, resultado, observacoes) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`, [colaborador_id, tipo_exame, data_realizacao, data_validade || null, clinica, medico, resultado, observacoes]); res.status(201).json(result.rows[0]); } catch (err) { res.status(400).json({ erro: err.message }); } });
app.get('/api/epis', async (req, res) => { try { const result = await pool.query('SELECT * FROM public.epis ORDER BY nome_epi ASC'); res.json(result.rows); } catch (err) { res.status(500).json({ erro: err.message }); } });
app.post('/api/epis', async (req, res) => { const { nome_epi, ca, tamanho, estoque_atual } = req.body; try { const result = await pool.query(`INSERT INTO public.epis (nome_epi, ca, tamanho, estoque_atual) VALUES ($1, $2, $3, $4) RETURNING *`, [nome_epi, ca, tamanho, estoque_atual || 0]); res.status(201).json(result.rows[0]); } catch (err) { res.status(400).json({ erro: err.message }); } });
app.delete('/api/epis/:id', async (req, res) => { const { id } = req.params; try { await pool.query('DELETE FROM public.epis WHERE id = $1', [id]); res.json({ mensagem: 'EPI excluído' }); } catch (err) { res.status(400).json({ erro: err.message }); } });
app.get('/api/entregas_epi', async (req, res) => { try { const query = `SELECT e.*, c.nome_completo as colaborador_nome, c.matricula, c.cpf, c.funcao, ep.nome_epi, ep.ca FROM public.entregas_epi e JOIN public.colaboradores c ON e.colaborador_id = c.id JOIN public.epis ep ON e.epi_id = ep.id ORDER BY e.data_entrega DESC`; const result = await pool.query(query); res.json(result.rows); } catch (err) { res.status(500).json({ erro: err.message }); } });
app.post('/api/entregas_epi', async (req, res) => { const { colaborador_id, epi_id, quantidade, data_entrega, motivo } = req.body; try { const epiAtual = await pool.query('SELECT estoque_atual FROM public.epis WHERE id = $1', [epi_id]); if (epiAtual.rows[0].estoque_atual < quantidade) return res.status(400).json({ erro: 'Estoque insuficiente.' }); const result = await pool.query(`INSERT INTO public.entregas_epi (colaborador_id, epi_id, quantidade, data_entrega, motivo) VALUES ($1, $2, $3, $4, $5) RETURNING *`, [colaborador_id, epi_id, quantidade, data_entrega, motivo]); await pool.query('UPDATE public.epis SET estoque_atual = estoque_atual - $1 WHERE id = $2', [quantidade, epi_id]); res.status(201).json(result.rows[0]); } catch (err) { res.status(400).json({ erro: err.message }); } });

app.get('/api/documentos', async (req, res) => { try { const query = `SELECT d.*, c.numero_contrato FROM public.documentos_legais d LEFT JOIN public.contratos c ON d.contrato_id = c.id ORDER BY d.data_validade ASC`; const result = await pool.query(query); res.json(result.rows); } catch (err) { res.status(500).json({ erro: err.message }); } });
app.post('/api/documentos', upload.single('arquivo_pdf'), async (req, res) => {
  const { tipo_documento, numero_registro, elaborado_por, data_elaboracao, data_validade, observacoes, revisao, contrato_id } = req.body;
  let nome_arquivo = null;
  try {
    if (req.file) nome_arquivo = await uploadArquivoSupabase(req.file.buffer, req.file.originalname, 'documentos');
    const result = await pool.query(`INSERT INTO public.documentos_legais (tipo_documento, numero_registro, elaborado_por, data_elaboracao, data_validade, observacoes, arquivo_pdf, revisao, contrato_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`, [tipo_documento, numero_registro, elaborado_por, data_elaboracao, data_validade || null, observacoes, nome_arquivo, revisao || 'Rev. 00', contrato_id || null]);
    res.status(201).json(result.rows[0]);
  } catch (err) { res.status(400).json({ erro: err.message }); }
});
app.delete('/api/documentos/:id', async (req, res) => { const { id } = req.params; try { await pool.query('DELETE FROM public.documentos_legais WHERE id = $1', [id]); res.json({ mensagem: 'Documento excluído' }); } catch (err) { res.status(400).json({ erro: err.message }); } });

// --- START ---
const port = Number(process.env.PORT) || 3000;
app.listen(port, '0.0.0.0', () => {
  console.log(`Servidor CSS Engenharia ativo na porta ${port}`);
});