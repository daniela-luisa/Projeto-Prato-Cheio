// Testes de integração específicos da migração para PostgreSQL (ADR 0001).
// Cobrem o que muda de comportamento entre SQLite e PostgreSQL e a garantia que
// motivou a migração: a trava por linha do UPDATE com vários acessos simultâneos.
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

async function publicar() {
  const res = await request(app)
    .post('/api/doacoes')
    .send({ tipo: 'Sopa', quantidade: '10 porções', validade: validadeFutura() });
  return res.body.id;
}

beforeEach(async () => { await migrar(); await limparBanco(); });
afterAll(async () => { await encerrar(); });

describe('PostgreSQL — vários acessos simultâneos', () => {
  // Dado uma doação disponível
  // Quando várias ONGs tentam aceitá-la ao mesmo tempo
  // Então exatamente uma consegue e as outras são recusadas
  it('só uma ONG consegue aceitar quando várias disputam a mesma doação', async () => {
    const id = await publicar();

    const respostas = await Promise.all(
      ['ONG A', 'ONG B', 'ONG C', 'ONG D', 'ONG E'].map(ong =>
        request(app).post(`/api/doacoes/${id}/aceitar`).send({ ong })
      )
    );

    expect(respostas.filter(r => r.status === 200)).toHaveLength(1);
    expect(respostas.filter(r => r.status === 400)).toHaveLength(4);

    const { rows } = await query('SELECT status, ong FROM doacoes WHERE id = ?', [id]);
    const vencedora = respostas.find(r => r.status === 200).body.ong;
    expect(rows[0]).toEqual({ status: 'aceita', ong: vencedora });
  });
});

describe('PostgreSQL — diferenças em relação ao SQLite', () => {
  // O PostgreSQL rejeita um id não numérico com erro técnico; o usuário deve ver
  // a mesma mensagem de "não encontrada" que via antes da migração.
  it('aceitar com id não numérico recusa sem expor erro do banco', async () => {
    const res = await request(app).post('/api/doacoes/abc/aceitar').send({ ong: 'ONG X' });

    expect(res.status).toBe(400);
    expect(res.body.erro).toBe('doação não encontrada ou não está mais disponível');
    expect(res.body.erro).not.toMatch(/invalid input syntax/i);
  });

  // criada_em continua texto 'AAAA-MM-DD HH:MM:SS', o mesmo formato de antes.
  it('mantém o formato de criada_em depois da migração', async () => {
    const id = await publicar();
    const { rows } = await query('SELECT criada_em FROM doacoes WHERE id = ?', [id]);

    expect(rows[0].criada_em).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
  });

  // O marcador `?` vira $1, $2... mas um `?` dentro de texto entre aspas não é parâmetro.
  it('não converte "?" que está dentro de texto entre aspas', async () => {
    const { rows } = await query("SELECT '?' AS texto, ? AS valor", ['ok']);

    expect(rows[0]).toEqual({ texto: '?', valor: 'ok' });
  });
});
