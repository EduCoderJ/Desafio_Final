// Motor do arquipélago: desenha ilhas e objetos em blocos (projeção isométrica) como SVG.
// Cada atividade tem uma cena própria; atividades sem cena usam a ilha padrão.
(() => {
  'use strict';
  const K = 0.866;
  const C = {
    azul: '#2F6FE0',
    coral: '#EF6A4C',
    ouro: '#FFC12E',
    verde: '#58C06A',
    roxo: '#7B55D9',
    mar: '#1F9E86',
    madeira: '#D99A4E',
    madeira2: '#A86A2E',
    pedra: '#8C9AB5',
    branco: '#F4F7FD',
    tinta: '#14213D',
    agua: '#38A6F0',
    vermelho: '#E8564F',
    creme: '#FFF6E3'
  };
  const mix = (a, b, t) =>
    '#' +
    [1, 3, 5]
      .map((i) =>
        Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t)
          .toString(16)
          .padStart(2, '0')
      )
      .join('');

  function Cena(u = 60) {
    const itens = [];
    const pontos = [];
    const p = (x, y, z) => {
      const q = [(x - y) * K * u, (x + y) * 0.5 * u - z * u];
      pontos.push(q);
      return q;
    };
    const poly = (lista, cor, op = 1) => {
      const d = lista
        .map((q) =>
          p(...q)
            .map((n) => n.toFixed(1))
            .join(' ')
        )
        .join('L');
      itens.push(`<path d="M${d}Z" fill="${cor}" stroke="${cor}" stroke-linejoin="round" opacity="${op}"/>`);
    };
    const box = (x, y, z, dx, dy, dz, cor, op = 1) => {
      const X = x + dx,
        Y = y + dy,
        Z = z + dz;
      poly(
        [
          [x, Y, z],
          [X, Y, z],
          [X, Y, Z],
          [x, Y, Z]
        ],
        mix(cor, C.tinta, 0.16),
        op
      );
      poly(
        [
          [X, y, z],
          [X, Y, z],
          [X, Y, Z],
          [X, y, Z]
        ],
        mix(cor, C.tinta, 0.34),
        op
      );
      poly(
        [
          [x, y, Z],
          [X, y, Z],
          [X, Y, Z],
          [x, Y, Z]
        ],
        mix(cor, '#FFFFFF', 0.14),
        op
      );
    };
    // Texto "colado" na face frontal esquerda de um bloco.
    const rotulo = (x, y, z, texto, tam = 0.4, cor = C.tinta) => {
      const [X, Y] = p(x, y, z);
      itens.push(
        `<text transform="matrix(.866 .5 0 1 ${X.toFixed(1)} ${Y.toFixed(1)})" text-anchor="middle" dominant-baseline="central" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="${(u * tam).toFixed(1)}" fill="${cor}">${texto}</text>`
      );
    };
    const placa = (x, y, z, largura, texto, tam = 0.36) => {
      const m = largura / 2;
      poly(
        [
          [x - m, y, z - 0.26],
          [x + m, y, z - 0.26],
          [x + m, y, z + 0.26],
          [x - m, y, z + 0.26]
        ],
        C.creme
      );
      rotulo(x, y, z, texto, tam);
    };
    const ilha = (x, y, dx, dy) => {
      [
        [0.3, 0.3, 0.4, 0.4, 1.9],
        [0.12, 0.5, 0.25, 0.3, 1.35],
        [0.6, 0.18, 0.25, 0.28, 1.45]
      ].forEach(([fx, fy, w, h, d]) => box(x + dx * fx, y + dy * fy, -d, dx * w, dy * h, d - 0.95, '#7A5A63'));
      box(x + 0.18, y + 0.18, -1, dx - 0.36, dy - 0.36, 0.7, '#A9714F');
      box(x, y, -0.32, dx, dy, 0.32, C.verde);
    };
    const svg = (descricao) => {
      const xs = pontos.map((q) => q[0]),
        ys = pontos.map((q) => q[1]);
      const x = Math.min(...xs) - 8,
        y = Math.min(...ys) - 8;
      return `<svg viewBox="${x.toFixed(0)} ${y.toFixed(0)} ${(Math.max(...xs) - x + 8).toFixed(0)} ${(Math.max(...ys) - y + 8).toFixed(0)}" role="img" aria-label="${descricao}" preserveAspectRatio="xMidYMid meet">${itens.join('')}</svg>`;
    };
    return { p, poly, box, rotulo, placa, ilha, svg };
  }

  // Objetos reutilizáveis.
  const arvore = (s, x, y) => {
    s.box(x + 0.18, y + 0.18, 0, 0.2, 0.2, 0.5, C.madeira2);
    s.box(x, y, 0.5, 0.56, 0.56, 0.5, '#2E9E5B');
    s.box(x + 0.12, y + 0.12, 1, 0.32, 0.32, 0.3, '#3BB56B');
  };
  const casa = (s, x, y, parede, telhado, dx = 1.2, dy = 1, h = 0.8) => {
    const X = x + dx,
      Y = y + dy,
      m = y + dy / 2,
      topo = h + 0.6;
    s.box(x, y, 0, dx, dy, h, parede);
    s.poly(
      [
        [x, y, h],
        [X, y, h],
        [X, m, topo],
        [x, m, topo]
      ],
      mix(telhado, C.tinta, 0.35)
    );
    s.poly(
      [
        [X, y, h],
        [X, Y, h],
        [X, m, topo]
      ],
      mix(parede, C.tinta, 0.34)
    );
    s.poly(
      [
        [x, Y, h],
        [X, Y, h],
        [X, m, topo],
        [x, m, topo]
      ],
      telhado
    );
    s.poly(
      [
        [x + dx * 0.38, Y, 0],
        [x + dx * 0.62, Y, 0],
        [x + dx * 0.62, Y, h * 0.62],
        [x + dx * 0.38, Y, h * 0.62]
      ],
      C.madeira2
    );
  };
  const predio = (s, x, y, h, cor) => {
    s.box(x, y, 0, 0.95, 0.95, h, cor);
    for (let z = 0.3; z + 0.25 < h; z += 0.45)
      [0.14, 0.55].forEach((i) =>
        s.poly(
          [
            [x + i, y + 0.95, z],
            [x + i + 0.26, y + 0.95, z],
            [x + i + 0.26, y + 0.95, z + 0.24],
            [x + i, y + 0.95, z + 0.24]
          ],
          '#CDE9FF'
        )
      );
  };
  const pessoa = (s, x, y, cor) => {
    s.box(x, y, 0, 0.26, 0.26, 0.5, cor);
    s.box(x + 0.02, y + 0.02, 0.5, 0.22, 0.22, 0.24, '#C98E6A');
  };
  const veiculo = (s, x, y, cor, comprimento = 1.8) => {
    [0.15, comprimento - 0.5].forEach((i) => s.box(x + i, y + 0.62, 0, 0.34, 0.14, 0.3, C.tinta));
    s.box(x, y, 0.2, comprimento, 0.68, 0.65, cor);
    for (let i = 0.15; i + 0.3 < comprimento; i += 0.42)
      s.poly(
        [
          [x + i, y + 0.68, 0.52],
          [x + i + 0.28, y + 0.68, 0.52],
          [x + i + 0.28, y + 0.68, 0.76],
          [x + i, y + 0.68, 0.76]
        ],
        '#CDE9FF'
      );
  };
  const barra = (s, x, y, cor) => {
    for (let k = 0; k < 10; k += 1) s.box(x, y, k * 0.43, 0.52, 0.52, 0.4, cor);
  };
  const cubinhos = (s, x, y, n, cor, destaque = 0, porLinha = 4) => {
    for (let i = 0; i < n; i += 1)
      s.box(
        x + (i % porLinha) * 0.72,
        y + Math.floor(i / porLinha) * 0.72,
        0,
        0.46,
        0.46,
        0.42,
        i < destaque ? C.ouro : cor
      );
  };
  const caixaLivros = (s, x, y, dividida) => {
    const h = 1.15;
    s.box(x, y, 0, 1.35, 1.35, h, C.madeira);
    [0.06, h - 0.18].forEach((z) => s.box(x - 0.03, y - 0.03, z, 1.41, 1.41, 0.12, C.madeira2));
    const cores = [C.azul, C.vermelho, C.roxo, C.mar, C.azul, C.vermelho];
    cores.forEach((cor, i) =>
      s.box(
        x + 0.12 + i * 0.19,
        y + 0.16,
        h,
        0.15,
        1.02,
        0.3 + (dividida ? 0 : ((i * 7) % 3) * 0.09),
        dividida ? (i === 5 ? C.ouro : C.azul) : cor
      )
    );
    s.placa(x + 0.675, y + 1.39, h / 2, 1.12, dividida ? '20+4' : '24', dividida ? 0.34 : 0.46);
  };
  const camiseta = (s, x, y, cor) => {
    const q = [
      [0.2, 0],
      [0.8, 0],
      [0.8, 0.62],
      [1, 0.52],
      [1.05, 0.85],
      [0.72, 1.05],
      [0.28, 1.05],
      [-0.05, 0.85],
      [0, 0.52],
      [0.2, 0.62]
    ];
    s.poly(
      q.map(([i, z]) => [x + i, y - 0.14, z + 0.2]),
      mix(cor, C.tinta, 0.4)
    );
    s.poly(
      q.map(([i, z]) => [x + i, y, z + 0.2]),
      cor
    );
  };
  const bermuda = (s, x, y, cor) => {
    const q = [
      [0, 0],
      [0.34, 0],
      [0.45, 0.35],
      [0.56, 0],
      [0.9, 0],
      [0.82, 0.75],
      [0.08, 0.75]
    ];
    s.poly(
      q.map(([i, z]) => [x + i, y - 0.14, z + 0.1]),
      mix(cor, C.tinta, 0.4)
    );
    s.poly(
      q.map(([i, z]) => [x + i, y, z + 0.1]),
      cor
    );
  };
  const moedas = (s, x, y, n) => {
    for (let k = 0; k < n; k += 1) {
      s.box(x, y, k * 0.2, 1, 1, 0.15, C.ouro);
    }
  };
  const tanque = (s, x, y, lado, cheio, total, texto) => {
    s.box(x, y, 0, lado, lado, cheio, C.agua);
    s.box(x, y, cheio, lado, lado, total - cheio, '#E6F6FF', 0.5);
    s.box(x - 0.05, y - 0.05, total, lado + 0.1, lado + 0.1, 0.12, C.pedra);
    s.placa(x + lado / 2, y + lado, Math.max(0.35, cheio / 2), lado * 0.9, texto, 0.34);
  };

  // Uma cena por atividade. `ajuda` redesenha a cena como apoio visual, sem mostrar a resposta.
  const CENAS = {
    '2MA01': [
      'Duas placas de cem, quatro barras de dez e cinco cubinhos',
      (s, ajuda) => {
        s.ilha(0, 0, 7, 4.6);
        [0, 1].forEach((i) => {
          s.box(0.4, 0.4 + i * 1.9, 0, 1.7, 1.7, 0.32, C.azul);
          if (ajuda) s.placa(1.25, 2.1 + i * 1.9, 0.16, 1, '100', 0.3);
        });
        for (let i = 0; i < 4; i += 1) s.box(2.6 + i * 0.55, 0.9, 0, 0.34, 2.3, 0.32, C.ouro);
        for (let i = 0; i < 5; i += 1)
          s.box(5.3 + (i % 2) * 0.7, 0.7 + Math.floor(i / 2) * 0.8, 0, 0.36, 0.36, 0.32, C.coral);
        if (ajuda) {
          s.placa(3.6, 3.7, 0.3, 1.3, 'de 10', 0.3);
          s.placa(5.9, 3.7, 0.3, 1.1, 'de 1', 0.3);
        }
      }
    ],
    '2MA02': [
      'Uma ilha com 28 e outra com 17, em barras de dez e cubinhos',
      (s, ajuda) => {
        [
          [0, 0, 2, 8, C.azul, 8, '28'],
          [3.7, -3.3, 1, 7, C.coral, 2, '17']
        ].forEach(([ox, oy, barras, n, cor, ouro, texto]) => {
          s.ilha(ox, oy, 3.5, 3);
          for (let r = 0; r < barras; r += 1) barra(s, ox + 0.35 + r * 0.75, oy + 0.3, cor);
          cubinhos(s, ox + 0.3, oy + 1.45, n, cor, ajuda ? ouro : 0);
          s.rotulo(ox + 1.75, oy + 2.82, -0.66, texto, 0.55, '#FFFFFF');
        });
      }
    ],
    '2MA03': [
      'Degraus numerados 12, 15, 18, 21 e um degrau com interrogação',
      (s, ajuda) => {
        s.ilha(0, 0, 7.4, 2.4);
        ['12', '15', '18', '21', '?'].forEach((n, i) => {
          const h = 0.8 + i * 0.45;
          s.box(0.35 + i * 1.38, 0.6, 0, 1.1, 1.1, h, i === 4 ? C.ouro : C.azul);
          s.placa(0.9 + i * 1.38, 1.7, h - 0.4, 0.8, n, 0.42);
          if (ajuda && i < 4) s.rotulo(1.55 + i * 1.38, 2.4, -0.16, '+3', 0.38);
        });
      }
    ],
    '2MA04': [
      'Maçãs representadas em barras de dez e cubinhos',
      (s, ajuda) => {
        s.ilha(0, 0, 5.6, 3.8);
        const barras = ajuda ? 2 : 3;
        for (let r = 0; r < barras; r += 1) barra(s, 0.4 + r * 0.8, 0.4, C.vermelho);
        cubinhos(s, 2.9, 0.5, ajuda ? 12 : 2, C.vermelho, ajuda ? 10 : 0);
        arvore(s, 4.8, 2.9);
        s.rotulo(2.8, 3.62, -0.66, '32', 0.55, '#FFFFFF');
      }
    ],
    '2MA05': [
      'Um círculo, um triângulo e um quadrado',
      (s) => {
        s.ilha(0, 0, 7, 3);
        const disco = Array.from({ length: 24 }, (_, i) => [
          1.2 + Math.cos((i / 24) * 6.283) * 0.75,
          1.45 + Math.sin((i / 24) * 6.283) * 0.75
        ]);
        for (let n = 0; n <= 10; n += 1)
          s.poly(
            disco.map(([x, y]) => [x, y, n * 0.05]),
            n < 10 ? mix(C.coral, C.tinta, 0.3) : C.coral
          );
        const tri = [
          [2.7, 2.2],
          [4.3, 2.2],
          [3.5, 0.7]
        ];
        for (let n = 0; n <= 10; n += 1)
          s.poly(
            tri.map(([x, y]) => [x, y, n * 0.05]),
            n < 10 ? mix(C.ouro, C.tinta, 0.3) : C.ouro
          );
        s.box(4.9, 0.75, 0, 1.45, 1.45, 0.5, C.azul);
      }
    ],
    '2GE01': [
      'Uma rua com ônibus, bicicleta e pessoas',
      (s) => {
        s.ilha(0, 0, 7, 4);
        s.box(0, 1.5, 0, 7, 1.4, 0.05, '#5C6B87');
        [0, 1, 2, 3].forEach((i) => s.box(0.5 + i * 1.7, 2.15, 0.05, 0.7, 0.1, 0.01, C.branco));
        casa(s, 0.4, 0.2, C.creme, C.coral);
        arvore(s, 2.4, 0.4);
        veiculo(s, 2.8, 1.65, C.ouro, 2.6);
        [0, 1, 2, 3].forEach((i) => pessoa(s, 0.5 + i * 0.42, 3.25, [C.azul, C.roxo, C.mar, C.vermelho][i]));
        [4.3, 5.1].forEach((x) => s.box(x, 3.35, 0, 0.42, 0.08, 0.42, C.tinta));
        s.box(4.5, 3.36, 0.38, 0.85, 0.06, 0.08, C.vermelho);
      }
    ],
    '2GE02': [
      'A mesma paisagem antes, vazia, e hoje, com casas e praça',
      (s) => {
        s.ilha(0, 0, 3.4, 3.4);
        [
          [0.6, 0.7],
          [2.2, 1.2],
          [1.1, 2.4]
        ].forEach(([x, y]) => s.box(x, y, 0, 0.22, 0.22, 0.18, '#2E9E5B'));
        s.rotulo(1.7, 3.22, -0.66, 'Antes', 0.42, '#FFFFFF');
        s.ilha(3.9, -3.2, 3.4, 3.4);
        casa(s, 4.2, -2.9, C.creme, C.coral);
        casa(s, 5.7, -2.9, '#CDE9FF', C.roxo);
        s.box(4.4, -1.5, 0, 2.5, 1.4, 0.05, '#E7D9B8');
        arvore(s, 4.6, -1.2);
        arvore(s, 6.1, -0.9);
        s.rotulo(5.6, 0.02, -0.66, 'Hoje', 0.42, '#FFFFFF');
      }
    ],
    '2GE03': [
      'Escola, praça e biblioteca no mesmo bairro',
      (s) => {
        s.ilha(0, 0, 6.4, 4.4);
        casa(s, 0.3, 0.4, C.ouro, C.vermelho, 1.8, 1.2, 1);
        arvore(s, 3, 0.5);
        arvore(s, 3.7, 1.1);
        casa(s, 4.5, 0.6, '#CDE9FF', C.azul, 1.6, 1.2, 1);
        s.box(1.5, 2.6, 0, 3.4, 1.5, 0.12, C.creme);
        [
          [1.8, 2.9, C.vermelho],
          [2.9, 3.4, C.verde],
          [4.1, 2.9, C.azul]
        ].forEach(([x, y, cor]) => s.box(x, y, 0.12, 0.35, 0.35, 0.18, cor));
      }
    ],
    '2GE04': [
      'Um satélite observando uma casa de cima',
      (s) => {
        s.ilha(0, 0, 4, 4);
        casa(s, 1.3, 1.5, C.creme, C.coral, 1.5, 1.3, 0.9);
        arvore(s, 0.4, 2.9);
        s.box(0.2, 0.75, 3.6, 0.9, 0.5, 0.06, C.azul);
        s.box(1.1, 0.7, 3.45, 0.6, 0.6, 0.5, C.pedra);
        s.box(1.7, 0.75, 3.6, 0.9, 0.5, 0.06, C.azul);
      }
    ],
    '2GE05': [
      'Um caminho entre a escola e a biblioteca',
      (s) => {
        s.ilha(0, 0, 3.4, 3);
        s.ilha(3.8, -3.2, 3.4, 3);
        casa(s, 0.7, 0.5, C.ouro, C.vermelho, 1.8, 1.2, 1);
        casa(s, 4.7, -2.7, '#CDE9FF', C.azul, 1.8, 1.2, 1);
        [0, 1, 2, 3].forEach((i) => s.box(2.5 + i * 0.7, 1.4 - i * 0.75, 0, 0.35, 0.35, 0.08, C.creme));
        s.rotulo(1.7, 2.82, -0.66, 'Escola', 0.38, '#FFFFFF');
        s.rotulo(5.5, -0.38, -0.66, 'Biblioteca', 0.38, '#FFFFFF');
      }
    ],
    '5MA01': [
      'Duas pilhas de moedas: 12 reais e 50 centavos e 7 reais e 50 centavos',
      (s) => {
        s.ilha(0, 0, 5.4, 3);
        moedas(s, 0.6, 0.7, 8);
        moedas(s, 3.5, 0.7, 5);
        s.placa(1.1, 2.4, 0.35, 1.7, 'R$ 12,50', 0.32);
        s.placa(4, 2.4, 0.35, 1.6, 'R$ 7,50', 0.32);
      }
    ],
    '5MA02': [
      'Seis caixas com 24 livros em cada uma',
      (s, ajuda) => {
        s.ilha(-0.5, -0.5, 6.4, 5.05);
        [0, 2.7].forEach((y) => [0, 1.95, 3.9].forEach((x) => caixaLivros(s, x, y, ajuda)));
      }
    ],
    '5MA03': [
      'Três camisetas e duas bermudas diferentes',
      (s) => {
        s.ilha(0, 0, 5.4, 3.8);
        [C.vermelho, C.azul, C.roxo].forEach((cor, i) => camiseta(s, 0.5 + i * 1.6, 1.1, cor));
        [C.mar, C.ouro].forEach((cor, i) => bermuda(s, 1.3 + i * 1.8, 3, cor));
      }
    ],
    '5MA04': [
      'Um reservatório com 2 litros e meio e outro com 1 litro e um quarto',
      (s) => {
        s.ilha(0, 0, 5.2, 3);
        tanque(s, 0.5, 0.6, 1.7, 1.9, 2.5, '2,5 L');
        tanque(s, 3.2, 0.9, 1.35, 0.95, 1.7, '1,25 L');
      }
    ],
    '5MA05': [
      'Gráfico de livros lidos: segunda 12, terça 18, quarta 15 e quinta 10',
      (s) => {
        s.ilha(0, 0, 6.2, 2.6);
        [
          ['Seg', 12, C.azul],
          ['Ter', 18, C.vermelho],
          ['Qua', 15, C.roxo],
          ['Qui', 10, C.mar]
        ].forEach(([dia, v, cor], i) => {
          const h = v * 0.17;
          s.box(0.4 + i * 1.45, 0.6, 0, 1, 1, h, cor);
          s.placa(0.9 + i * 1.45, 1.6, h - 0.35, 0.7, v, 0.36);
          s.rotulo(0.9 + i * 1.45, 2.6, -0.16, dia, 0.32);
        });
      }
    ],
    '5GE01': [
      'Um caminhão de mudança entre duas cidades',
      (s) => {
        s.ilha(0, 0, 3.4, 3.2);
        casa(s, 0.5, 0.4, C.creme, C.mar);
        veiculo(s, 0.9, 2.1, C.coral, 1.7);
        s.ilha(3.8, -3.2, 3.4, 3.2);
        predio(s, 4.2, -2.9, 1.8, C.pedra);
        predio(s, 5.5, -2.9, 2.5, C.azul);
        predio(s, 5.6, -1.5, 1.2, C.roxo);
        [0, 1, 2].forEach((i) => s.box(2.9 + i * 0.75, 1.2 - i * 0.8, 0, 0.35, 0.35, 0.08, C.creme));
      }
    ],
    '5GE02': [
      'Pessoas e casas de estilos diferentes em volta de uma praça',
      (s) => {
        s.ilha(0, 0, 5.6, 4.4);
        casa(s, 0.3, 0.3, C.ouro, C.roxo);
        casa(s, 2.2, 0.3, '#CDE9FF', C.coral);
        casa(s, 4.1, 0.3, C.creme, C.mar);
        arvore(s, 2.5, 2.2);
        [
          [1.1, 2.6, C.vermelho],
          [1.8, 3.4, C.azul],
          [3.1, 3.5, C.roxo],
          [4, 2.7, C.mar]
        ].forEach(([x, y, cor]) => pessoa(s, x, y, cor));
      }
    ],
    '5GE03': [
      'Uma cidade com hospital, escola, lojas e prédios',
      (s) => {
        s.ilha(0, 0, 5.8, 4.2);
        predio(s, 0.4, 0.4, 2.4, C.pedra);
        predio(s, 1.8, 0.4, 1.7, C.branco);
        s.placa(2.28, 1.36, 1.35, 0.5, '+', 0.55);
        predio(s, 3.2, 0.4, 3, C.azul);
        casa(s, 0.6, 2.5, C.ouro, C.vermelho, 1.5, 1.1, 0.8);
        casa(s, 3, 2.5, C.creme, C.roxo, 1.5, 1.1, 0.8);
      }
    ],
    '5GE04': [
      'Um caminhão ligando o campo e a cidade',
      (s) => {
        s.ilha(0, 0, 3.6, 3.4);
        [0, 1, 2, 3].forEach((i) => s.box(0.3, 0.3 + i * 0.42, 0, 1.8, 0.24, 0.2, i % 2 ? C.ouro : '#2E9E5B'));
        casa(s, 2.3, 0.4, C.vermelho, C.madeira2, 1, 0.9, 0.7);
        veiculo(s, 1.2, 2.3, C.ouro, 1.8);
        s.ilha(4, -3.4, 3.6, 3.4);
        predio(s, 4.4, -3, 1.8, C.pedra);
        predio(s, 5.8, -3, 2.4, C.azul);
        predio(s, 5.9, -1.6, 1.3, C.roxo);
        [0, 1, 2].forEach((i) => s.box(3.1 + i * 0.7, 1.4 - i * 0.85, 0, 0.35, 0.35, 0.08, C.creme));
      }
    ],
    '5GE05': [
      'Uma carta, um rádio e um celular',
      (s) => {
        s.ilha(0, 0, 6, 2.8);
        s.box(0.4, 1, 0, 1.4, 0.2, 0.95, C.creme);
        s.poly(
          [
            [0.4, 1.2, 0.95],
            [1.1, 1.2, 0.4],
            [1.8, 1.2, 0.95]
          ],
          '#E7D3A6'
        );
        s.box(2.4, 0.8, 0, 1.5, 0.8, 1, C.madeira);
        s.placa(3.15, 1.6, 0.55, 0.9, '♪', 0.42);
        s.box(4.1, 1.1, 1, 0.08, 0.08, 0.9, C.tinta);
        s.box(4.6, 1.1, 0, 0.85, 0.2, 1.55, C.tinta);
        s.poly(
          [
            [4.69, 1.3, 0.2],
            [5.36, 1.3, 0.2],
            [5.36, 1.3, 1.38],
            [4.69, 1.3, 1.38]
          ],
          C.agua
        );
      }
    ]
  };
  const PADRAO = [
    'Uma ilha esperando um novo desafio',
    (s) => {
      s.ilha(0, 0, 3.6, 3.2);
      arvore(s, 0.5, 0.6);
      s.box(1.8, 1.4, 0, 0.9, 0.9, 0.9, C.ouro);
      s.placa(2.25, 2.3, 0.45, 0.6, '?', 0.5);
    }
  ];
  const MUNDOS = {
    Matemática: [
      'Ilha da Matemática',
      (s) => {
        s.ilha(0, 0, 5, 4.2);
        barra(s, 0.5, 0.5, C.azul);
        barra(s, 1.2, 0.5, C.coral);
        s.box(2.4, 0.7, 0, 1.1, 1.1, 1.1, C.ouro);
        s.placa(2.95, 1.8, 0.55, 0.8, '+', 0.65);
        caixaLivros(s, 0.8, 2.4, false);
        s.box(3.3, 2.6, 0, 1.1, 1.1, 0.8, C.roxo);
        s.placa(3.85, 3.7, 0.4, 0.8, '×', 0.6);
      }
    ],
    Geografia: [
      'Ilha da Geografia',
      (s) => {
        s.ilha(0, 0, 5, 4.2);
        [
          [0, 1.9],
          [0.35, 1.35],
          [0.7, 0.8],
          [1, 0.3]
        ].forEach(([i, l], n) => s.box(0.4 + i, 0.4 + i, n * 0.5, l, l, 0.5, n === 3 ? C.branco : C.pedra));
        casa(s, 3.3, 0.5, C.creme, C.coral);
        s.box(0.4, 2.8, 0, 2.2, 1, 0.05, C.agua);
        arvore(s, 3, 2.4);
        arvore(s, 4, 3.1);
      }
    ]
  };

  function desenhar([descricao, montar], ajuda) {
    const s = Cena(60);
    montar(s, ajuda);
    return s.svg(descricao + (ajuda ? ', com apoio visual' : ''));
  }
  window.MUNDO = {
    cena: (id, ajuda = false) => desenhar((Object.hasOwn(CENAS, id) ? CENAS[id] : PADRAO), ajuda),
    mundo: (materia) => desenhar((Object.hasOwn(MUNDOS, materia) ? MUNDOS[materia] : PADRAO), false),
    estrela: (tamanho = 24, cor = '#FFC12E') =>
      `<svg class="estrela" width="${tamanho}" height="${tamanho}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8l3.1 6.4 7 .9-5.1 4.9 1.3 7L12 17.6 5.7 21 7 14 1.9 9.1l7-.9z" fill="${cor}"/></svg>`
  };
  // Qualquer elemento com data-mundo ou data-cena recebe o desenho automaticamente.
  document.querySelectorAll('[data-mundo]').forEach((el) => (el.innerHTML = window.MUNDO.mundo(el.dataset.mundo)));
  document.querySelectorAll('[data-cena]').forEach((el) => (el.innerHTML = window.MUNDO.cena(el.dataset.cena)));
})();
