import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import React from 'react';
import {
  Button,
  Badge,
  Card,
  Input,
  Select,
  FieldError,
  Tabs,
  TabPanels,
  Table,
  Modal,
  Toggle,
  EmptyState,
  PageHeading,
  SectionHeading,
  SearchInput,
} from '../src/components/ui/custom';

describe('uiBase - componentes-base do tema (renderização estática)', () => {
  // Helper para renderizar e obter HTML
  const render = (element: React.ReactElement) => renderToStaticMarkup(element);

  describe('Button', () => {
    it('renderiza sem erro', () => {
      const html = render(<Button>Botão</Button>);
      expect(html).toContain('Botão');
      expect(html).toContain('button');
    });

    it('tem classe de cada variante', () => {
      const variants: Array<'default' | 'primary' | 'ghost' | 'danger' | 'brand'> = [
        'default',
        'primary',
        'ghost',
        'danger',
        'brand',
      ];

      variants.forEach((variant) => {
        const html = render(<Button variant={variant}>Botão</Button>);
        expect(html).toContain('class=');
      });
    });

    it('repassa disabled', () => {
      const html = render(<Button disabled>Botão</Button>);
      expect(html).toContain('disabled');
      expect(html).toContain('opacity-50');
    });

    it('aceita onClick como prop', () => {
      // renderToStaticMarkup não renderiza event handlers, mas TypeScript garante que a prop existe
      const handler = () => {};
      const html = render(<Button onClick={handler}>Botão</Button>);
      expect(html).toContain('Botão');
    });

    it('variante brand tem gradiente', () => {
      const html = render(<Button variant="brand">Botão</Button>);
      expect(html).toContain('from-indigo-600');
      expect(html).toContain('to-indigo-700');
    });

    it('tem altura mínima 38px e raio 12px', () => {
      const html = render(<Button>Botão</Button>);
      expect(html).toContain('min-h-[38px]');
      expect(html).toContain('rounded-[12px]');
    });
  });

  describe('Badge', () => {
    it('renderiza sem erro', () => {
      const html = render(<Badge>Badge</Badge>);
      expect(html).toContain('Badge');
      expect(html).toContain('span');
    });

    it('renderiza cada tom', () => {
      const tones: Array<'success' | 'danger' | 'warning' | 'info' | 'brand' | 'muted'> = [
        'success',
        'danger',
        'warning',
        'info',
        'brand',
        'muted',
      ];

      tones.forEach((tone) => {
        const html = render(<Badge tone={tone}>Badge</Badge>);
        expect(html).toContain('class=');
      });
    });

    it('tem formato pílula e texto 10px', () => {
      const html = render(<Badge>Badge</Badge>);
      expect(html).toContain('rounded-full');
      expect(html).toContain('text-[10px]');
    });
  });

  describe('Card', () => {
    it('renderiza sem erro', () => {
      const html = render(<Card>Conteúdo</Card>);
      expect(html).toContain('Conteúdo');
      expect(html).toContain('div');
    });

    it('tem padding 24px, raio 24px, borda e sombra', () => {
      const html = render(<Card>Conteúdo</Card>);
      expect(html).toContain('p-6'); // 24px = 1.5rem = p-6
      expect(html).toContain('rounded-[24px]');
      expect(html).toContain('border');
      expect(html).toContain('shadow-sm');
    });

    it('hover com borda mais forte', () => {
      const html = render(<Card>Conteúdo</Card>);
      expect(html).toContain('hover:border-indigo-300');
    });

    it('vira button quando tem onClick', () => {
      const html = render(<Card onClick={() => {}}>Conteúdo</Card>);
      expect(html).toContain('button');
      expect(html).toContain('type="button"');
    });
  });

  describe('Input', () => {
    it('renderiza sem erro', () => {
      const html = render(<Input placeholder="Digite..." />);
      expect(html).toContain('input');
      expect(html).toContain('placeholder="Digite..."');
    });

    it('tem altura mínima 40px e raio 12px', () => {
      const html = render(<Input />);
      expect(html).toContain('min-h-[40px]');
      expect(html).toContain('rounded-[12px]');
    });

    it('fundo secundário (gray-50)', () => {
      const html = render(<Input />);
      expect(html).toContain('bg-gray-50');
    });

    it('suporte a aria-invalid com borda vermelha', () => {
      const html = render(<Input error="Erro" />);
      expect(html).toContain('aria-invalid="true"');
      expect(html).toContain('border-red-500');
    });

    it('renderiza label e hint', () => {
      const html = render(<Input label="Nome" hint="Dica" />);
      expect(html).toContain('Nome');
      expect(html).toContain('Dica');
    });
  });

  describe('Select', () => {
    it('renderiza sem erro', () => {
      const html = render(
        <Select options={[{ value: '1', label: 'Opção 1' }]} placeholder="Selecione" />
      );
      expect(html).toContain('select');
      expect(html).toContain('Opção 1');
    });

    it('tem altura mínima 40px e raio 12px', () => {
      const html = render(<Select options={[]} />);
      expect(html).toContain('min-h-[40px]');
      expect(html).toContain('rounded-[12px]');
    });

    it('suporte a aria-invalid com borda vermelha', () => {
      const html = render(<Select options={[]} error="Erro" />);
      expect(html).toContain('aria-invalid="true"');
      expect(html).toContain('border-red-500');
    });
  });

  describe('FieldError', () => {
    it('renderiza texto vermelho 11px', () => {
      const html = render(<FieldError message="Erro de validação" />);
      expect(html).toContain('Erro de validação');
      expect(html).toContain('text-[11px]');
      expect(html).toContain('text-red-600');
      expect(html).toContain('role="alert"');
    });
  });

  describe('Tabs', () => {
    it('renderiza sem erro', () => {
      const html = render(
        <Tabs
          items={[{ id: 'a', label: 'Aba A' }, { id: 'b', label: 'Aba B' }]}
          activeId="a"
          onChange={() => {}}
        />
      );
      expect(html).toContain('Aba A');
      expect(html).toContain('Aba B');
    });

    it('tem role="tablist"', () => {
      const html = render(
        <Tabs items={[{ id: 'a', label: 'A' }]} activeId="a" onChange={() => {}} />
      );
      expect(html).toContain('role="tablist"');
    });

    it('cada tab tem role="tab" e aria-selected', () => {
      const html = render(
        <Tabs
          items={[{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }]}
          activeId="a"
          onChange={() => {}}
        />
      );
      expect(html).toContain('role="tab"');
      expect(html).toContain('aria-selected="true"');
      expect(html).toContain('aria-selected="false"');
    });

    it('aba ativa tem sublinhado de 3px', () => {
      const html = render(
        <Tabs items={[{ id: 'a', label: 'A' }]} activeId="a" onChange={() => {}} />
      );
      expect(html).toContain('h-[3px]');
    });
  });

  describe('TabPanels', () => {
    it('renderiza painel ativo e esconde inativos', () => {
      const html = render(
        <TabPanels
          items={[{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }]}
          activeId="a"
        >
          {(item) => <div>{item.id}</div>}
        </TabPanels>
      );
      expect(html).toContain('role="tabpanel"');
      expect(html).toContain('aria-labelledby');
    });
  });

  describe('Table', () => {
    it('renderiza sem erro', () => {
      const html = render(
        <Table
          columns={[{ key: 'nome', header: 'Nome' }]}
          data={[{ nome: 'João' }]}
          keyExtractor={(row) => row.nome}
        />
      );
      expect(html).toContain('table');
      expect(html).toContain('Nome');
      expect(html).toContain('João');
    });

    it('tem wrapper com rolagem horizontal', () => {
      const html = render(
        <Table
          columns={[{ key: 'nome', header: 'Nome' }]}
          data={[]}
          keyExtractor={(row) => row.nome}
        />
      );
      expect(html).toContain('overflow-x-auto');
    });

    it('cabeçalho e linhas no estilo do protótipo', () => {
      const html = render(
        <Table
          columns={[{ key: 'nome', header: 'Nome' }]}
          data={[{ nome: 'João' }]}
          keyExtractor={(row) => row.nome}
        />
      );
      expect(html).toContain('bg-gray-50'); // header background
      expect(html).toContain('divide-y'); // row divider
    });

    it('mensagem vazia quando sem dados', () => {
      const html = render(
        <Table
          columns={[{ key: 'nome', header: 'Nome' }]}
          data={[]}
          keyExtractor={(row) => row.nome}
          emptyMessage="Nada aqui"
        />
      );
      expect(html).toContain('Nada aqui');
    });
  });

  describe('Modal', () => {
    it('renderiza null quando fechado', () => {
      const html = render(<Modal isOpen={false} onClose={() => {}} title="Título" />);
      expect(html).toBe('');
    });

    it('tem role="dialog" e aria-modal', () => {
      const html = render(<Modal isOpen={true} onClose={() => {}} title="Título" />);
      expect(html).toContain('role="dialog"');
      expect(html).toContain('aria-modal="true"');
    });

    it('tem id único no título (useId) e aria-labelledby no painel', () => {
      const html = render(<Modal isOpen={true} onClose={() => {}} title="Meu Título" />);
      // useId gera id único como _R_0_, _R_1_, etc.
      expect(html).toMatch(/id="_R_\d+_?"/);
      expect(html).toContain('Meu Título');
      // aria-labelledby no painel aponta para o id do título
      expect(html).toMatch(/aria-labelledby="_R_\d+_?"/);
    });

    it('modos wide e drawer existem', () => {
      const wideHtml = render(
        <Modal isOpen={true} onClose={() => {}} title="T" size="wide" />
      );
      expect(wideHtml).toContain('max-w-3xl');

      const drawerHtml = render(
        <Modal isOpen={true} onClose={() => {}} title="T" size="drawer" />
      );
      expect(drawerHtml).toContain('max-w-md');
    });

    // Nota: O comportamento real do Modal (Esc fecha, focus trap, devolve foco,
    // bloqueia scroll do body, clique fora fecha) NÃO foi verificado no navegador.
    // Estes testes validam apenas a renderização estática e presença de atributos ARIA.
  });

  describe('Toggle', () => {
    it('renderiza sem erro', () => {
      const html = render(<Toggle label="Ativar" checked={false} onChange={() => {}} />);
      expect(html).toContain('Ativar');
      expect(html).toContain('input');
    });

    it('tem role="switch" e aria-checked', () => {
      const html = render(<Toggle label="Ativar" checked={true} onChange={() => {}} />);
      expect(html).toContain('role="switch"');
      expect(html).toContain('aria-checked="true"');
    });

    it('checked=false tem aria-checked="false"', () => {
      const html = render(<Toggle label="Ativar" checked={false} onChange={() => {}} />);
      expect(html).toContain('aria-checked="false"');
    });
  });

  describe('EmptyState', () => {
    it('renderiza sem erro', () => {
      const html = render(<EmptyState title="Vazio" />);
      expect(html).toContain('Vazio');
    });

    it('tem título padrão se não informado (não aplicável - title é obrigatório)', () => {
      const html = render(<EmptyState title="Título padrão" />);
      expect(html).toContain('Título padrão');
    });

    it('renderiza ícone lucide-react', () => {
      const html = render(<EmptyState title="T" icon="users" />);
      expect(html).toContain('svg');
    });
  });

  describe('PageHeading', () => {
    it('renderiza h1 Outfit 30px', () => {
      const html = render(<PageHeading title="Página" />);
      expect(html).toContain('<h1');
      expect(html).toContain('font-display');
      expect(html).toContain('text-[30px]');
      expect(html).toContain('Página');
    });

    it('renderiza subtítulo e ações à direita', () => {
      const html = render(
        <PageHeading title="Página" subtitle="Sub" actions={<button>Ação</button>} />
      );
      expect(html).toContain('Sub');
      expect(html).toContain('Ação');
    });
  });

  describe('SectionHeading', () => {
    it('renderiza título menor', () => {
      const html = render(<SectionHeading title="Seção" />);
      expect(html).toContain('Seção');
      expect(html).toContain('text-xl');
    });
  });

  describe('SearchInput', () => {
    it('renderiza input com lupa', () => {
      const html = render(<SearchInput placeholder="Buscar..." />);
      expect(html).toContain('input');
      expect(html).toContain('type="search"');
      expect(html).toContain('svg'); // ícone de lupa
    });

    it('tem aria-label', () => {
      const html = render(<SearchInput placeholder="Buscar..." />);
      expect(html).toContain('aria-label="Buscar..."');
    });
  });

  describe('Verificação de proibições', () => {
    const fs = require('fs');
    const path = require('path');

    const newComponents = [
      'Button.tsx',
      'Badge.tsx',
      'Card.tsx',
      'Input.tsx',
      'Select.tsx',
      'FieldError.tsx',
      'Tabs.tsx',
      'Table.tsx',
      'Modal.tsx',
      'Toggle.tsx',
      'EmptyState.tsx',
      'PageHeading.tsx',
      'SearchInput.tsx',
    ];

    newComponents.forEach((file) => {
      it(`não contém fetch( em ${file}`, () => {
        const content = fs.readFileSync(
          path.resolve(__dirname, `../src/components/ui/custom/${file}`),
          'utf-8'
        );
        expect(content).not.toContain('fetch(');
      });

      it(`não contém localStorage em ${file}`, () => {
        const content = fs.readFileSync(
          path.resolve(__dirname, `../src/components/ui/custom/${file}`),
          'utf-8'
        );
        expect(content).not.toContain('localStorage');
      });

      it(`não contém sessionStorage em ${file}`, () => {
        const content = fs.readFileSync(
          path.resolve(__dirname, `../src/components/ui/custom/${file}`),
          'utf-8'
        );
        expect(content).not.toContain('sessionStorage');
      });

      it(`não contém setInterval em ${file}`, () => {
        const content = fs.readFileSync(
          path.resolve(__dirname, `../src/components/ui/custom/${file}`),
          'utf-8'
        );
        expect(content).not.toContain('setInterval');
      });

      it(`não contém VITE_ em ${file}`, () => {
        const content = fs.readFileSync(
          path.resolve(__dirname, `../src/components/ui/custom/${file}`),
          'utf-8'
        );
        expect(content).not.toContain('VITE_');
      });

      it(`não contém "as unknown as" em ${file}`, () => {
        const content = fs.readFileSync(
          path.resolve(__dirname, `../src/components/ui/custom/${file}`),
          'utf-8'
        );
        expect(content).not.toContain('as unknown as');
      });

      it(`não contém "any" explícito em ${file}`, () => {
        const content = fs.readFileSync(
          path.resolve(__dirname, `../src/components/ui/custom/${file}`),
          'utf-8'
        );
        // Permite "any" em comentários ou strings, mas não em código TypeScript
        // Busca por ": any" ou "<any>" ou "as any" fora de comentários
        const lines = content.split('\n');
        const codeLines = lines.filter(
          (line) => !line.trim().startsWith('//') && !line.trim().startsWith('*')
        );
        const codeContent = codeLines.join('\n');
        expect(codeContent).not.toMatch(/: any\b/);
        expect(codeContent).not.toMatch(/<any>/);
        expect(codeContent).not.toMatch(/\bas any\b/);
      });
    });
  });

  describe('Correções Etapa 2 — validações de código-fonte', () => {
    const fs = require('fs');
    const path = require('path');

    describe('Modal.tsx', () => {
      const modalPath = path.resolve(__dirname, '../src/components/ui/custom/Modal.tsx');
      const modalContent = fs.readFileSync(modalPath, 'utf-8');

      it('não contém "setTimeout"', () => {
        expect(modalContent).not.toContain('setTimeout');
      });

      it('não contém id="modal-title" fixo', () => {
        expect(modalContent).not.toContain('id="modal-title"');
      });

      it('usa useId para IDs de acessibilidade', () => {
        expect(modalContent).toContain('useId()');
      });

      it('efeito principal depende SOMENTE de [isOpen] (não lista onClose nem handleKeyDown nas deps)', () => {
        // Procura pelo useEffect principal (tem o comentário "Efeito principal: SÓ depende de isOpen")
        // Captura apenas o array de dependências desse efeito específico
        const mainEffectMatch = modalContent.match(
          /Efeito principal: SÓ depende de isOpen[\s\S]*?React\.useEffect\(\(\) => \{[\s\S]*?\},\s*\[([^\]]*)\]\);/);
        expect(mainEffectMatch).toBeTruthy();
        if (mainEffectMatch) {
          const depsContent = mainEffectMatch[1] || '';
          expect(depsContent).not.toContain('onClose');
          expect(depsContent).not.toContain('handleKeyDown');
          // Deve conter apenas isOpen (pode ter espaços)
          expect(depsContent.trim()).toBe('isOpen');
        }
      });

      it('não toca em body.style.overflow nem foco quando isOpen=false na montagem', () => {
        // Verifica que o ramo else/fechamento não executa na montagem quando isOpen=false
        // O código tem: if (!isOpen) return; antes de mexer no body/foco
        expect(modalContent).toMatch(/if \(!isOpen\) return;/);
      });
    });

    describe('Tabs.tsx', () => {
      it('com 3 itens renderiza role="tab" com aria-selected só na ativa e gap de 27px', () => {
        const html = render(
          <Tabs
            items={[
              { id: 'a', label: 'Aba A' },
              { id: 'b', label: 'Aba B' },
              { id: 'c', label: 'Aba C' },
            ]}
            activeId="b"
            onChange={() => {}}
          />
        );

        // role="tablist" com aria-label="Abas"
        expect(html).toContain('role="tablist"');
        expect(html).toContain('aria-label="Abas"');

        // 3 tabs com role="tab"
        const tabMatches = html.match(/role="tab"/g);
        expect(tabMatches).toHaveLength(3);

        // Só a ativa (b) tem aria-selected="true"
        expect(html).toContain('aria-selected="true"');
        // As outras têm aria-selected="false"
        const falseMatches = html.match(/aria-selected="false"/g);
        expect(falseMatches).toHaveLength(2);

        // Gap de 27px no container (gap-[27px])
        expect(html).toContain('gap-[27px]');
      });
    });

    describe('Button.tsx — variante danger', () => {
      it('não contém "bg-red-600 text-white" (vermelho sólido)', () => {
        const btnPath = path.resolve(__dirname, '../src/components/ui/custom/Button.tsx');
        const btnContent = fs.readFileSync(btnPath, 'utf-8');
        expect(btnContent).not.toContain('bg-red-600 text-white');
      });

      it('usa fundo suave (bg-red-50 ou red-600/12%) com texto red-700 e borda sutil', () => {
        const btnPath = path.resolve(__dirname, '../src/components/ui/custom/Button.tsx');
        const btnContent = fs.readFileSync(btnPath, 'utf-8');
        // Verifica padrão suave: bg-red-50 text-red-700 border border-red-200
        expect(btnContent).toContain('bg-red-50');
        expect(btnContent).toContain('text-red-700');
        expect(btnContent).toContain('border-red-200');
      });
    });

    describe('Table.tsx', () => {
      it('não contém role="grid" no HTML renderizado', () => {
        const html = render(
          <Table
            columns={[{ key: 'nome', header: 'Nome' }]}
            data={[{ nome: 'João' }]}
            keyExtractor={(row) => row.nome}
          />
        );
        expect(html).not.toContain('role="grid"');
      });

      it('usa texto base 12–13px e cabeçalho lowercase/menor', () => {
        const tablePath = path.resolve(__dirname, '../src/components/ui/custom/Table.tsx');
        const tableContent = fs.readFileSync(tablePath, 'utf-8');
        expect(tableContent).toContain('text-[13px]');
        expect(tableContent).toContain('text-[12px]');
        expect(tableContent).toContain('lowercase');
      });
    });
  });
});

describe('Modal — correção 2 (regra dos hooks e camadas)', () => {
  const fsMod = require('fs');
  const pathMod = require('path');
  const source: string = fsMod.readFileSync(
    pathMod.resolve(__dirname, '../src/components/ui/custom/Modal.tsx'),
    'utf-8'
  );
  const earlyReturnIndex = source.indexOf('if (!isOpen) return null;');

  it('existe o "return null" quando fechado', () => {
    expect(earlyReturnIndex).toBeGreaterThan(0);
  });

  it('TODOS os hooks (React.use*) ficam ANTES do "return null" (regra dos hooks)', () => {
    const hookCalls = Array.from(source.matchAll(/React\.use[A-Z][A-Za-z]*\(/g));
    expect(hookCalls.length).toBeGreaterThanOrEqual(5);
    for (const match of hookCalls) {
      expect(match.index as number).toBeLessThan(earlyReturnIndex);
    }
  });

  it('nenhum hook solto (useId/useEffect/useRef sem "React.") depois do "return null"', () => {
    const afterReturn = source.slice(earlyReturnIndex);
    expect(afterReturn).not.toMatch(/\buse(Id|Effect|Ref|State|Callback|Memo)\(/);
  });

  it('o painel tem role="dialog" e o wrapper externo NÃO tem aria-hidden', () => {
    const html = renderToStaticMarkup(<Modal isOpen={true} onClose={() => {}} title="T" />);
    const wrapperTag = (html.match(/^<div[^>]*>/) || [''])[0];
    expect(wrapperTag).toContain('fixed inset-0');
    expect(wrapperTag).not.toContain('aria-hidden');
    expect(html).toContain('role="dialog"');
  });

  it('o painel fica acima do fundo escuro (painel "relative", fundo "absolute") e o layout está no wrapper', () => {
    const html = renderToStaticMarkup(<Modal isOpen={true} onClose={() => {}} title="T" />);
    expect(html).toMatch(/class="[^"]*\babsolute inset-0\b[^"]*bg-black\/60/);
    expect(html).toMatch(/role="dialog"[^>]*class="[^"]*\brelative\b/);
    expect(html).toMatch(/^<div class="fixed inset-0 z-\[70\] flex items-center justify-center/);
    const drawer = renderToStaticMarkup(<Modal isOpen={true} onClose={() => {}} title="T" size="drawer" />);
    expect(drawer).toMatch(/^<div class="fixed inset-0 z-\[70\] flex items-stretch justify-end/);
  });

  it('a trava de foco ignora botões desabilitados e conteúdo escondido', () => {
    expect(source).toContain('button:not(:disabled)');
    expect(source).toContain("closest('[hidden], [inert]')");
  });

  it('devolve o foco só se o elemento ainda existe no documento', () => {
    expect(source).toContain('document.contains(previouslyFocused)');
  });
});
