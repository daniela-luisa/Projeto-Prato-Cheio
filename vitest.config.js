import { loadEnv } from 'vite';

export default ({ mode }) => ({
  test: {
    // Os testes usam o PostgreSQL indicado em DATABASE_URL: no CI vem do ambiente,
    // localmente vem do arquivo .env (ver .env.example).
    env: loadEnv(mode, process.cwd(), 'DATABASE_'),
    // Todos os arquivos de teste usam o MESMO banco (e limpam a tabela antes de cada
    // teste), então não podem rodar em paralelo.
    fileParallelism: false,
  },
});
