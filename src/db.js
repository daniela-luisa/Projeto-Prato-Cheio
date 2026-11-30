// Conexão com o banco — PostgreSQL (ADR 0001).
//
// A interface (`query` devolvendo `{ rows }`) é a mesma de quando o banco era
// SQLite, então o resto do código (repositorio.js, doacoes.js) não mudou: a troca
// ficou contida aqui. O banco é acessado pela variável DATABASE_URL (ver .env.example).
import pg from 'pg';

let pool;

export function conexao() {
  if (!pool) {
    const url = process.env.DATABASE_URL;
    if (!url) {
      throw new Error('DATABASE_URL não definida. Copie .env.example para .env (ou defina a variável).');
    }
    // Pool de conexões, como prevê o ADR 0003.
    pool = new pg.Pool({ connectionString: url });
    // Erro numa conexão ociosa (ex.: banco reiniciou) não deve derrubar o processo.
    pool.on('error', (erro) => console.error('erro numa conexão ociosa do banco:', erro.message));
  }
  return pool;
}

// O PostgreSQL usa $1, $2... como marcadores de parâmetro. O código do projeto
// escreve `?`, então convertemos aqui, ignorando `?` dentro de texto entre aspas simples.
function paraMarcadoresPostgres(sql) {
  let numero = 0;
  let dentroDeTexto = false;
  let saida = '';
  for (const caractere of sql) {
    if (caractere === "'") dentroDeTexto = !dentroDeTexto;
    saida += caractere === '?' && !dentroDeTexto ? `$${++numero}` : caractere;
  }
  return saida;
}

/**
 * Executa uma consulta e devolve { rows, alteradas }.
 * Use `?` como marcador de parâmetro (evita injeção de SQL):
 *   query('SELECT * FROM doacoes WHERE id = ?', [id])
 */
export async function query(sql, valores = []) {
  const resultado = await conexao().query(paraMarcadoresPostgres(sql), valores);
  return { rows: resultado.rows, alteradas: resultado.rowCount };
}

/** Cria o schema, se ainda não existir. Rodado por `npm run db:migrar` e ao subir o servidor. */
export async function migrar() {
  // `criada_em` continua TEXT no formato 'AAAA-MM-DD HH:MM:SS' (UTC), o mesmo que o
  // SQLite gravava, para que a migração não mude o formato devolvido pela API.
  await query(`
    CREATE TABLE IF NOT EXISTS doacoes (
      id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      tipo        TEXT NOT NULL,
      quantidade  TEXT NOT NULL,
      validade    TEXT NOT NULL,
      status      TEXT NOT NULL DEFAULT 'disponivel',
      ong         TEXT,
      criada_em   TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
    )
  `);
  // Índices nas colunas mais consultadas (consequência prevista no ADR 0003).
  await query('CREATE INDEX IF NOT EXISTS idx_doacoes_status ON doacoes (status)');
  await query('CREATE INDEX IF NOT EXISTS idx_doacoes_criada_em ON doacoes (criada_em)');
}

/** Apaga todos os dados. Usado pelos testes. */
export async function limparBanco() {
  await query('DELETE FROM doacoes');
}

export async function encerrar() {
  if (pool) {
    await pool.end();
    pool = undefined;
  }
}
