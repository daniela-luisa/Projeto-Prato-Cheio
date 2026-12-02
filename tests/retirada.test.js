// História "Retirar doação" — critérios de aceite em docs/historias/retirardoacao.md.
// CA09 e CA10 (confirmação na tela e erro exibido) são verificados manualmente.
import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import { criarApp } from '../src/app.js';
import { query, migrar, limparBanco, encerrar } from '../src/db.js';

const app = criarApp();

function validadeFutura() {
  const data = new Date();
  data.setDate(data.getDate() + 30);
  return data.toISOString().slice(0, 10);
}

async function publicarDoacao(tipo = 'Sopa') {
  const res = await request(app)
    .post('/api/doacoes')
    .send({ tipo, quantidade: '10 porções', validade: validadeFutura() });

  expect(res.status).toBe(201);
  return res.body;
}

async function publicarEAceitar(tipo = 'Sopa') {
  const doacao = await publicarDoacao(tipo);
  const aceite = await request(app)
    .post(`/api/doacoes/${doacao.id}/aceitar`)
    .send({ ong: 'ONG Esperança' });

  expect(aceite.status).toBe(200);
  return aceite.body;
}

async function registroDaDoacao(id) {
  const { rows } = await query('SELECT * FROM doacoes WHERE id = ?', [id]);
  return rows[0];
}

describe('ONG confirma a retirada de uma doação aceita', () => {
  beforeEach(async () => { await migrar(); await limparBanco(); });
  afterAll(async () => { await encerrar(); });

  // CA01 e CA07
  it('muda de aceita para retirada, mantém os dados e sai da lista de entregas', async () => {
    const aceita = await publicarEAceitar();
    const outra = await publicarEAceitar('Arroz');

    const res = await request(app).post(`/api/doacoes/${aceita.id}/retirar`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ...aceita, status: 'retirada' });
    expect(res.body.ong).toBe('ONG Esperança');
    expect(await registroDaDoacao(aceita.id)).toEqual(res.body);
    expect(await registroDaDoacao(outra.id)).toEqual(outra);

    const entregas = await request(app).get('/api/entregas/disponiveis');
    expect(entregas.body.map(item => item.id)).toEqual([outra.id]);
  });

  // CA02
  it('recusa retirar uma doação que nenhuma ONG aceitou', async () => {
    const doacao = await publicarDoacao();

    const res = await request(app).post(`/api/doacoes/${doacao.id}/retirar`);

    expect(res.status).toBe(400);
    expect(res.body.erro).toMatch(/ainda não foi aceita/i);
    expect(await registroDaDoacao(doacao.id)).toEqual(doacao);
  });

  // CA03
  it('recusa retirar uma doação cancelada', async () => {
    const doacao = await publicarDoacao();
    const cancelamento = await request(app).post(`/api/doacoes/${doacao.id}/cancelar`);
    expect(cancelamento.status).toBe(200);

    const res = await request(app).post(`/api/doacoes/${doacao.id}/retirar`);

    expect(res.status).toBe(400);
    expect(res.body.erro).toMatch(/cancelada/i);
    expect(await registroDaDoacao(doacao.id)).toEqual(cancelamento.body);
  });

  // CA04
  it('informa erro ao retirar uma doação inexistente', async () => {
    const aceita = await publicarEAceitar();
    const idInexistente = aceita.id + 1;

    const res = await request(app).post(`/api/doacoes/${idInexistente}/retirar`);

    expect(res.status).toBe(400);
    expect(res.body.erro).toMatch(/não encontrada/i);
    expect(await registroDaDoacao(aceita.id)).toEqual(aceita);
  });

  // CA04
  it.each(['invalido', '-1', '0'])('recusa o identificador inválido %s sem alterar dados', async id => {
    const aceita = await publicarEAceitar();

    const res = await request(app).post(`/api/doacoes/${id}/retirar`);

    expect(res.status).toBe(400);
    expect(res.body.erro).toMatch(/inválido/i);
    expect(await registroDaDoacao(aceita.id)).toEqual(aceita);
  });

  // CA05
  it('recusa uma segunda confirmação de retirada', async () => {
    const aceita = await publicarEAceitar();
    const primeira = await request(app).post(`/api/doacoes/${aceita.id}/retirar`);
    expect(primeira.status).toBe(200);

    const segunda = await request(app).post(`/api/doacoes/${aceita.id}/retirar`);

    expect(segunda.status).toBe(400);
    expect(segunda.body.erro).toMatch(/já foi retirada/i);
    expect(await registroDaDoacao(aceita.id)).toEqual(primeira.body);
  });

  // CA06 — a trava é o UPDATE ... WHERE status = 'aceita'
  it('permite apenas uma retirada quando duas confirmações concorrem', async () => {
    const aceita = await publicarEAceitar();

    const respostas = await Promise.all([
      request(app).post(`/api/doacoes/${aceita.id}/retirar`),
      request(app).post(`/api/doacoes/${aceita.id}/retirar`),
    ]);

    expect(respostas.map(r => r.status).sort()).toEqual([200, 400]);
    expect((await registroDaDoacao(aceita.id)).status).toBe('retirada');
  });

  // CA08
  it('impede cancelar ou aceitar de novo uma doação retirada', async () => {
    const aceita = await publicarEAceitar();
    const retirada = await request(app).post(`/api/doacoes/${aceita.id}/retirar`);
    expect(retirada.status).toBe(200);

    const cancelamento = await request(app).post(`/api/doacoes/${aceita.id}/cancelar`);
    const novoAceite = await request(app)
      .post(`/api/doacoes/${aceita.id}/aceitar`)
      .send({ ong: 'Outra ONG' });

    expect(cancelamento.status).toBe(400);
    expect(novoAceite.status).toBe(400);
    expect(await registroDaDoacao(aceita.id)).toEqual(retirada.body);
  });
});
