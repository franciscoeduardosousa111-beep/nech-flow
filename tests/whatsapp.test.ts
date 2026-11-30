import { describe, it, expect } from 'vitest'
import { buildLeadWhatsAppLink } from '../src/lib/leadWhatsApp'

describe('buildLeadWhatsAppLink', () => {
  it('retorna null quando o telefone não é fornecido', () => {
    const result = buildLeadWhatsAppLink(null, 'Olá!')
    expect(result).toBeNull()

    const result2 = buildLeadWhatsAppLink(undefined, 'Olá!')
    expect(result2).toBeNull()
  })

  it('retorna link para número com 11 dígitos (acrescenta 55)', () => {
    const result = buildLeadWhatsAppLink('11987654321', 'Olá!')
    expect(result).not.toBeNull()
    // O buildWhatsAppLink faz encodeURIComponent, então espaços e acentos são codificados
    expect(result).toBe('https://wa.me/5511987654321?text=Ol%C3%A1!')
  })

  it('retorna link para número com 10 dígitos (acrescenta 55)', () => {
    const result = buildLeadWhatsAppLink('1987654321', 'Olá!')
    expect(result).not.toBeNull()
    expect(result).toBe('https://wa.me/551987654321?text=Ol%C3%A1!')
  })

  it('mantém número já com 55 (12 dígitos)', () => {
    const result = buildLeadWhatsAppLink('5511987654321', 'Olá!')
    expect(result).not.toBeNull()
    expect(result).toBe('https://wa.me/5511987654321?text=Ol%C3%A1!')
  })

  it('mantém número já com 55 (13 dígitos)', () => {
    const result = buildLeadWhatsAppLink('5511987654321', 'Olá!')
    expect(result).not.toBeNull()
    expect(result).toBe('https://wa.me/5511987654321?text=Ol%C3%A1!')
  })

  it('retorna null para número curto (menos de 10 dígitos)', () => {
    const result = buildLeadWhatsAppLink('123', 'Olá!')
    expect(result).toBeNull()
  })

  it('retorna null para número com muitos dígitos', () => {
    const result = buildLeadWhatsAppLink('5511987654321987', 'Olá!')
    expect(result).toBeNull()
  })
})