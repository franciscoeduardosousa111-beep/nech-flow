import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { buildPayload } from '../src/components/customers/CustomerForm';

const form = fs.readFileSync(path.join(process.cwd(), 'src/components/customers/CustomerForm.tsx'), 'utf8');

const vazio = { name: '', phone: '', email: '', birth_date: '', document: '', notes: '', tags: '' };

describe('Etapa 6b-3a - formulário do cliente no visual novo', () => {
  it('usa os componentes do tema', () => {
    expect(form).toContain('<Input');
    expect(form).toContain('<Button');
    expect(form).toContain('<Button type="submit" variant="primary" isLoading={saving}>');
  });

  it('quem não pode escrever não vê os botões e vê os campos bloqueados', () => {
    expect(form).toContain('{!disabled && (');
    expect(form).toContain('const off = disabled || saving;');
    expect(form.split('disabled={off}').length - 1).toBe(7);
  });

  it('mantém os limites dos campos', () => {
    for (const limite of ['maxLength={120}', 'maxLength={32}', 'maxLength={254}', 'maxLength={14}', 'maxLength={2000}']) {
      expect(form).toContain(limite);
    }
  });

  it('o envio continua mandando só o que foi preenchido', () => {
    expect(buildPayload({ ...vazio, name: '  Maria  ', tags: 'vip, retorno' }, null)).toEqual({
      name: 'Maria',
      tags: ['vip', 'retorno'],
    });
  });
});
