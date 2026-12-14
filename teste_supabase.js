require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY);

async function testarUpload() {
  try {
    console.log('Iniciando teste de upload...');
    console.log('URL:', process.env.SUPABASE_URL);
    
    // Lê uma imagem local pequena (coloque uma foto pequena na raiz do projeto com o nome teste.jpg)
    const arquivo = fs.readFileSync('./teste.jpg');
    
    const { data, error } = await supabase.storage
      .from('arquivos_css')
      .upload('teste/teste.jpg', arquivo, { contentType: 'image/jpeg', upsert: true });

    if (error) {
      console.error('❌ Erro no upload:', error);
      return;
    }

    console.log('✅ Upload realizado com sucesso!');
    const { data: urlData } = supabase.storage.from('arquivos_css').getPublicUrl('teste/teste.jpg');
    console.log('URL pública:', urlData.publicUrl);
  } catch (err) {
    console.error('❌ Exceção:', err);
    console.error('Causa:', err.cause);
  }
}

testarUpload();