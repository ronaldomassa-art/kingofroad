/* ===== data.js ===== */
/* RACHA NOTURNO — dados do jogo.
   Tudo que a Fase 2 vai ampliar (carros, pistas, itens, save) mora aqui. */
window.RN = window.RN || {};
(function (RN) {
  'use strict';

  /* Barramento de eventos: a simulação só emite; visual, som e HUD escutam. */
  const subs = {};
  RN.on = (type, fn) => { (subs[type] = subs[type] || []).push(fn); };
  RN.emit = (type, data) => { const l = subs[type]; if (l) for (let i = 0; i < l.length; i++) l[i](data); };

  RN.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  RN.lerp = (a, b, t) => a + (b - a) * t;
  RN.wrapAngle = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
  RN.rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  /* Constantes de física e regras. Velocidades em m/s; o painel mostra v * kmh. */
  RN.tuning = {
    gripTurn: .95,   // quanto o carro do jogador vira sem usar o freio
    driftDrag: 9,  // quanto o drift segura o carro
    gravity: 27, airNitro: .12,
    kmh: 4,
    nitroTop: 1.38, nitroTime: 2.2, nitroCost: 0.5, nitroMin: 0.22, nitroPassive: 0.02, nitroDrift: 0.15,
    oilTime: 1.8, spikeTime: 2.5, wreckTime: 1.5, invulnTime: 2.2,
    steerIn: 8      // rapidez com que a direção responde ao botão
  };

  /* Carros. "stats" alimenta a física; "shape" alimenta o modelo 3D.
     A Fase 2 soma upgrades em cima de "stats" (ver RN.resolveStats). */
  RN.carsData = [
    { id: 'kuro', name: 'Kuro 200', cls: 'C', kind: 'coupe',
      stats: { top: 49, accel: 17, grip: 41, brake: 25, nitro: 1, armor: 1, mass: 1 },
      shape: { len: 4.9, wid: 2.3, nose: .56, deck: .66, roof: 1.2, cab0: -1.25, cab1: .95, wing: 1, scoop: 0, stripe: 0 } },
    { id: 'valkyrie', name: 'Valkyrie 72', cls: 'C', kind: 'muscle',
      stats: { top: 49.6, accel: 18, grip: 38, brake: 23, nitro: 1, armor: 1.1, mass: 1.25 },
      shape: { len: 5.25, wid: 2.42, nose: .68, deck: .74, roof: 1.22, cab0: -1.5, cab1: .55, wing: 0, scoop: 1, stripe: 2 } },
    { id: 'rato', name: 'Rato de Bairro', cls: 'D', kind: 'hatch',
      stats: { top: 47, accel: 17, grip: 40, brake: 25, nitro: .95, armor: .95, mass: .85 },
      shape: { len: 4.35, wid: 2.2, nose: .64, deck: .8, roof: 1.32, cab0: -1.85, cab1: .75, wing: 0, scoop: 0, stripe: 0 } },
    { id: 'brasao', name: 'Brasão', cls: 'D', kind: 'sedan',
      stats: { top: 48, accel: 16.5, grip: 40, brake: 25, nitro: 1, armor: 1.05, mass: 1.05 },
      shape: { len: 4.95, wid: 2.28, nose: .66, deck: .76, roof: 1.3, cab0: -1.45, cab1: .9, wing: 0, scoop: 0, stripe: 0 } },
    { id: 'vipera', name: 'Vipera GT', cls: 'B', kind: 'hatch',
      stats: { top: 48.6, accel: 18, grip: 42, brake: 27, nitro: 1, armor: .95, mass: .9 },
      shape: { len: 4.45, wid: 2.3, nose: .6, deck: .76, roof: 1.26, cab0: -1.75, cab1: .85, wing: 2, scoop: 1, stripe: 1 } },
    { id: 'apex', name: 'Apex R9', cls: 'A', kind: 'coupe',
      stats: { top: 49.6, accel: 17.5, grip: 42, brake: 26, nitro: 1, armor: 1, mass: 1 },
      shape: { len: 4.85, wid: 2.38, nose: .5, deck: .68, roof: 1.12, cab0: -1.2, cab1: 1.05, wing: 2, scoop: 0, stripe: 1 } }
  ];
  RN.policeCar = { id: 'viatura', name: 'Viatura', cls: '-', kind: 'sedan', police: true,
    stats: { top: 53, accel: 21, grip: 44, brake: 27, nitro: 1, armor: .8, mass: 1.5 },
    shape: { len: 5.1, wid: 2.4, nose: .68, deck: .78, roof: 1.34, cab0: -1.45, cab1: .9, wing: 0, scoop: 0, stripe: 3, bar: 1 } };
  /* Quando a polícia aparece (segundos de corrida) e por quanto tempo persegue. */
  RN.policeData = { first: [13, 24], again: [20, 34], chase: 18, reward: 200 };
  RN.carById = id => RN.carsData.find(c => c.id === id);

  /* Ponto de extensão da Fase 2: upgrades = { motor, turbo, cambio, pneus, freios, nitro, blindagem } */
  RN.resolveStats = (car /*, upgrades */) => Object.assign({}, car.stats);

  /* skill: ritmo; line: precisão; wits: uso de itens e desvio. */
  RN.rivalsData = [
    { name: 'Navalha',   car: 'apex',     color: 0xe0142f, glow: 0xff2e63, skill: .968, wits: .92 },
    { name: 'Carcará',   car: 'valkyrie', color: 0xff7a10, glow: 0xff8a2a, skill: .985, wits: .85 },
    { name: 'Dona Lu',   car: 'vipera',   color: 0x7a2cf0, glow: 0xa55cff, skill: .955, wits: .7 },
    { name: 'Ferrugem',  car: 'brasao',   color: 0xffc21a, glow: 0xffd45e, skill: .94,  wits: .6 },
    { name: 'Tico',      car: 'rato',     color: 0x7fd21a, glow: 0xa6ff3d, skill: .87,  wits: .35 }
  ];
  RN.playerData = { name: 'Você', car: 'kuro', color: 0x0796d8, glow: 0x00e5ff };

  /* Itens. use: quem dispara a lógica em combat.js */
  RN.itemsData = {
    OIL:        { label: 'Óleo',   color: '#b98cff', weapon: true,  life: 14, radius: 3.3 },
    MG:         { label: 'Tiro',   color: '#ffb13d', weapon: true,  shots: 8, gap: .1, speed: 150, range: 95, dmg: 7 },
    SPIKE:      { label: 'Mina',   color: '#ff2e63', weapon: true,  life: 40, radius: 1.9, dmg: 30 },
    NITRO_CELL: { label: 'Nitro',  color: '#00e5ff', weapon: false, amount: .45 },
    CASH:       { label: 'Grana',  color: '#5dff9b', weapon: false, value: 50 }
  };

  /* Pistas: vértices [x, z, raio]. O traçado é reta + arco, então as retas são retas de verdade.
     f = fração da volta, d = deslocamento lateral (+ direita). */
  RN.tracksData = {
    docas: {
      name: 'Avenida da Orla', theme: 'orla', times: ['noite', 'tarde', 'dia', 'manha'], weathers: ['limpo', 'limpo', 'chuva'], laps: 3, half: 9.5, start: [-190, 195],
      // avenida da orla > curvão do porto > reta do canal > centro > viaduto > vila > retorno
      verts: [
        [270, 195, 87], [270, 20, 87],
        [-230, 20, 34], [-230, -145, 32], [90, -175, 32],
        [90, 120, 27], [-130, 108, 150],
        [-300, 120, 37], [-300, 195, 37]
      ],
      // altura do asfalto: [x, z, altura]
      deck: [[90, -122, 0], [90, -42, 9], [90, 36, 9], [90, 88, 0]],
      // rampas: ponta em (x, z), faixa lateral d0..d1 (+ direita); gap = vão sem pista depois da ponta
      ramps: [
        { x: -25, z: 195, len: 15, h: 2.1, d0: -8.6, d1: -2.2 },
        { x: 92, z: 195, len: 15, h: 2.1, d0: 2.2, d1: 8.6 },
        { x: -47, z: 20, len: 19, h: 3, d0: -9.6, d1: 9.6, gap: 29 },
        { x: -82, z: -159, len: 15, h: 2.2, d0: 1.6, d1: 8.6 },
        { x: -30, z: 113, len: 15, h: 2.1, d0: -3.6, d1: 3.6 }
      ],
      blitz: [[135, 195], [-150, 20], [20, -168], [-200, 113]],
      wet: [[0, 1, .3], [.02, .09, .75], [.23, .33, 1], [.43, .52, .8], [.74, .86, .9]],
      // [tipo, x, z, deslocamento lateral, altura extra]
      pickups: [
        ['MG', -120, 195, -5.4], ['NITRO_CELL', -120, 195, 0], ['OIL', -120, 195, 5.4],
        ['CASH', 0, 195, -5.4, 4], ['CASH', 117, 195, 5.4, 4], ['SPIKE', 60, 195, -4], ['MG', 160, 195, 4],
        ['CASH', 252, 160, 8.2], ['CASH', 270, 107, 8.2], ['CASH', 252, 54, 8.2], ['NITRO_CELL', 268, 90, 0],
        ['OIL', 135, 20, 5], ['MG', 135, 20, -5], ['SPIKE', 40, 20, 0],
        ['CASH', -62, 20, -4.5, 5], ['CASH', -62, 20, 0, 5], ['CASH', -62, 20, 4.5, 5], ['NITRO_CELL', -135, 20, 3.5],
        ['CASH', -220, 8, -8.2], ['OIL', -230, -65, -3], ['MG', -230, -65, 4],
        ['NITRO_CELL', -150, -152, -4.5], ['CASH', -58, -161, 5, 4], ['SPIKE', 10, -167, -4],
        ['CASH', 82, -164, -8.2], ['NITRO_CELL', 90, -20, 0], ['CASH', 90, 8, -7.6], ['CASH', 90, 8, 7.6],
        ['CASH', 82, 112, -8.2], ['MG', 20, 116, -5], ['OIL', 20, 116, 5],
        ['CASH', -55, 112, 0, 4], ['SPIKE', -175, 111, 5], ['NITRO_CELL', -215, 114, -4],
        ['CASH', -300, 157, 8.2], ['NITRO_CELL', -240, 195, 3]
      ]
    }
  };

  RN.prizes = [1500, 900, 600, 350, 200, 100];

  /* Estado global. A Fase 2 pendura "career" aqui (dinheiro, garagem, progresso) e salva. */
  RN.gameState = {
    screen: 'menu',        // menu | countdown | race | finish
    mode: 'pista',         // 'pista' agora; 'arrancada' na Fase 2
    trackId: 'docas',
    paused: false, muted: false, cameraMode: 'fixa', steerMode: 'aponta',
    race: null,
    career: null
  };
  RN.modes = {};           // RN.modes.pista em race.js; RN.modes.arrancada na Fase 2

  /* Dificuldade, escolhida pelo jogador e trocada quando quiser.
     pace = ritmo dos rivais por classe (E a A, e King); gap = quanto cada um é mais lento que o dono da pista;
     turn = quanto o carro do jogador vira; hurt = dano e perda ao bater; bet = parte da aposta perdida; pay = prêmio; duel = frieza do rival na arrancada */
  RN.levels = {
    leve: { name: 'Tranquilo', tip: 'Para pegar a manha. Perdoa erro, mas vence quem chega primeiro.', pace: [.836, .838, .828, .832, .832, .872], gap: .006, turn: 1.18, hurt: .55, bet: .4, pay: 1, duel: -.19, tap: .22, beat: 2.45, lock: 4 },
    rua: { name: 'Na rua', tip: 'Carro arrumado e capricho nas curvas levam a vitória.', pace: [.843, .852, .842, .848, .845, .895], gap: .003, turn: 1.12, hurt: .75, bet: .7, pay: 1, duel: -.09, tap: .175, beat: 2.9, lock: 6 },
    casca: { name: 'Casca-grossa', tip: 'Rivais no limite. Prêmios 30% maiores.', pace: [.888, .888, .882, .884, .886, .92], gap: .003, turn: 1.04, hurt: 1, bet: 1, pay: 1.3, duel: -.05, tap: .14, beat: 3.3, lock: 8 }
  };
  RN.level = RN.levels.rua;
  RN.bossPace = [0, 0, 0, 0, 0, -.02, 0, 0, -.02, 0, -.02, .006, .036, 0, -.022, .042, -.03, .004, 0];   // ajuste fino do ritmo de cada chefe
})(window.RN);
;
/* ===== tracks.js ===== */
/* Outras ruas da cidade e a distribuição automática de cápsulas, blitz e poças. */
(function (RN) {
  'use strict';
  Object.assign(RN.tracksData, {
    centro: {
      name: 'Centrão', theme: 'centro', times: ['noite', 'noite', 'tarde', 'dia'], weathers: ['limpo', 'chuva', 'neblina'], half: 9.5, start: [-190, 170],
      verts: [[250, 170, 45], [250, 45, 38], [92, 45, 30], [92, -150, 40], [-250, -150, 46], [-250, -20, 34], [-85, -20, 32], [-85, 82, 32], [-290, 82, 40], [-290, 170, 40]],
      deck: [[45, -150, 0], [-20, -150, 7.5], [-160, -150, 7.5], [-206, -150, 0]],
      ramps: [{ x: 10, z: 170, len: 15, h: 2.2, d0: 2, d1: 8.6 }, { x: 118, z: 170, len: 15, h: 2.1, d0: -8.6, d1: -2 }, { x: -72, z: -150, len: 14, h: 2.2, d0: -9.6, d1: 9.6, gap: 24 }, { x: 92, z: -40, len: 15, h: 2.1, d0: -3.6, d1: 3.6 }],
      gapMsg: 'CAIU DO VIADUTO!'
    },
    serra: {
      name: 'Serra Gelada', theme: 'serra', times: ['dia', 'manha', 'noite', 'tarde'], weathers: ['neve', 'neve', 'neblina', 'limpo'], half: 9, start: [-150, 185],
      verts: [[190, 190, 75], [305, 85, 70], [205, -10, 60], [275, -130, 62], [120, -205, 75], [-15, -115, 70], [-160, -205, 62], [-310, -110, 75], [-205, 15, 62], [-325, 110, 58], [-250, 185, 48]],
      deck: [[240, 40, 0], [215, -12, 4], [250, -90, 6.5], [120, -188, 6.5], [40, -152, 5], [-15, -132, 0]], skirt: true,
      ramps: [{ x: 70, z: 187, len: 16, h: 2.2, d0: -8.4, d1: -1.6 }, { x: -70, z: -150, len: 15, h: 2.1, d0: 1.6, d1: 8.2 }]
    },
    sertao: {
      name: 'Estrada do Sertão', theme: 'sertao', times: ['dia', 'tarde', 'tarde', 'noite'], weathers: ['limpo', 'limpo', 'limpo', 'chuva'], half: 10, start: [-220, 170],
      verts: [[300, 170, 84], [300, -10, 60], [110, -62, 80], [45, -200, 66], [-290, -190, 74], [-310, -10, 52], [-120, 30, 34], [-345, 95, 34], [-345, 170, 34]],
      ramps: [{ x: 20, z: 170, len: 20, h: 3, d0: -10.1, d1: 10.1, gap: 30 }, { x: -100, z: 170, len: 15, h: 2.1, d0: 2, d1: 8.8 }, { x: -110, z: -195, len: 18, h: 2.6, d0: -6, d1: 6 }, { x: 208, z: -35, len: 15, h: 2.1, d0: -8.8, d1: -2 }],
      ravine: { x0: 21, x1: 49 }, gapMsg: 'CAIU NO CÂNION!'
    },
    porto: {
      name: 'Porto Velho', theme: 'porto', times: ['noite', 'manha', 'dia', 'tarde'], weathers: ['chuva', 'neblina', 'limpo'], half: 9.5, start: [-190, 185],
      verts: [[250, 185, 48], [250, 72, 38], [48, 72, 34], [48, -45, 36], [262, -62, 46], [262, -178, 42], [-60, -178, 46], [-140, -55, 50], [-300, -55, 44], [-300, 185, 46]],
      deck: [[262, -95, 0], [225, -178, 5.5], [120, -178, 5.5], [70, -178, 0]],
      ramps: [{ x: -40, z: 185, len: 15, h: 2.1, d0: -8.6, d1: -2 }, { x: 90, z: 185, len: 15, h: 2.1, d0: 2, d1: 8.6 }, { x: 160, z: 72, len: 19, h: 3, d0: -9.6, d1: 9.6, gap: 27 }, { x: -210, z: -55, len: 15, h: 2.1, d0: -3.6, d1: 3.6 }],
      dock: { x0: 133, x1: 158, z0: 34, z1: 112 }, gapMsg: 'CAIU NA DOCA!'
    }
  });

  /* Traçados extras. kind: circuito (voltas) ou sprint (ponto a ponto, termina antes de fechar o anel). */
  const T0 = RN.tracksData, N = ['noite', 'noite', 'tarde', 'manha', 'dia'], add = (id, base, o) => { const b = T0[base]; T0[id] = Object.assign({ theme: b.theme, times: b.times, weathers: b.weathers, half: b.half, skirt: b.skirt, rampN: 3 }, o); }; void N;
  add('orla2', 'docas', { name: 'Volta do Mirante', start: [-130, 195], rampN: 2, verts: [[180, 195, 40], [180, 50, 36], [30, 50, 34], [30, -80, 38], [-230, -80, 40], [-230, 195, 42]], ramps: [{ x: -47, z: -80, len: 19, h: 3, d0: -9.6, d1: 9.6, gap: 29 }] });
  add('orla3', 'docas', { name: 'Beira-Mar Livre', start: [-240, 195], rampN: 4, half: 10, verts: [[300, 195, 88], [300, -30, 80], [110, -70, 110], [-40, -190, 90], [-320, -175, 78], [-320, 195, 72]] });
  add('orlaS', 'docas', { name: 'Sprint da Costa', kind: 'sprint', start: [-265, 195], verts: [[300, 195, 32], [300, 130, 32], [-200, 130, 45], [-200, 30, 45], [290, 30, 45], [290, -70, 45], [-325, -70, 50], [-325, 195, 50]], end: [-230, -70] });
  add('centro2', 'centro', { name: 'Quadrilátero', start: [-130, 150], rampN: 2, verts: [[170, 150, 34], [170, -20, 32], [40, -20, 30], [40, -130, 32], [-190, -130, 34], [-190, 150, 34]] });
  add('centro3', 'centro', { name: 'Perimetral', start: [-215, 185], half: 10, verts: [[275, 185, 72], [275, 30, 72], [-260, 30, 58], [-260, -150, 58], [60, -172, 58], [60, 120, 32], [-300, 120, 32], [-300, 185, 32]], deck: [[60, -108, 0], [60, -30, 8.4], [60, 44, 8.4], [60, 88, 0]] });
  add('centroS', 'centro', { name: 'Sprint da Madrugada', kind: 'sprint', start: [-265, 190], verts: [[300, 190, 38], [300, 112, 38], [-215, 112, 42], [-215, 24, 42], [300, 24, 44], [300, -76, 44], [-215, -76, 44], [-215, -178, 44], [-325, -178, 46], [-325, 190, 46]], end: [-325, -90] });
  add('serra2', 'serra', { name: 'Cotovelo do Lobo', start: [-90, 170], rampN: 1, deck: null, skirt: false, verts: [[130, 175, 62], [225, 60, 58], [85, -25, 52], [135, -150, 56], [-60, -175, 62], [-125, -40, 56], [-265, 30, 56], [-205, 165, 56]] });
  add('serra3', 'serra', { name: 'Topo do Mundo', start: [-190, 190], rampN: 2, verts: [[70, 196, 95], [245, 150, 80], [322, 0, 82], [232, -172, 82], [45, -125, 72], [-130, -200, 76], [-312, -150, 72], [-235, -10, 64], [-330, 110, 60], [-280, 190, 46]], deck: [[322, 60, 0], [310, -20, 5.5], [240, -150, 7], [130, -145, 3], [70, -132, 0]] });
  add('serraS', 'serra', { name: 'Descida da Neblina', kind: 'sprint', start: [-260, 190], rampN: 2, skirt: false, verts: [[272, 192, 45], [282, 98, 45], [60, 84, 110], [-195, 104, 46], [-208, 8, 46], [40, -12, 110], [284, 14, 46], [290, -88, 46], [60, -100, 110], [-205, -76, 46], [-215, -182, 46], [-328, -182, 46], [-328, 190, 46]], end: [-328, -100] });
  add('sertao2', 'sertao', { name: 'Volta da Caatinga', start: [-110, 150], rampN: 3, verts: [[195, 150, 62], [195, -30, 52], [45, -112, 62], [-170, -104, 62], [-215, 150, 58]] });
  add('sertao3', 'sertao', { name: 'Reta do Fim do Mundo', start: [-250, 185], rampN: 4, verts: [[312, 185, 68], [312, 28, 68], [0, 18, 92], [-72, -182, 72], [-330, -182, 66], [-330, 185, 66]], ramps: [{ x: 20, z: 185, len: 20, h: 3, d0: -10.1, d1: 10.1, gap: 30 }], ravine: { x0: 21, x1: 49, z: 185 }, gapMsg: 'CAIU NO CÂNION!' });
  add('sertaoS', 'sertao', { name: 'Rali do Agreste', kind: 'sprint', start: [-250, 184], verts: [[295, 186, 48], [303, 90, 46], [0, 70, 120], [-212, 92, 46], [-212, -12, 46], [60, -40, 120], [303, -22, 46], [303, -122, 46], [0, -152, 130], [-330, -140, 52], [-330, 184, 52]], end: [-230, -145] });
  add('porto2', 'porto', { name: 'Doca Seca', start: [-120, 160], rampN: 2, verts: [[180, 160, 36], [180, 30, 34], [60, 30, 32], [60, -100, 34], [-200, -100, 36], [-200, 160, 36]] });
  add('porto3', 'porto', { name: 'Corredor de Aço', start: [-230, 190], half: 10, verts: [[300, 190, 48], [300, 90, 45], [-30, 90, 45], [-30, -20, 45], [300, -20, 45], [300, -175, 52], [-310, -175, 60], [-310, 190, 60]], ramps: [{ x: 160, z: 90, len: 19, h: 3, d0: -10.1, d1: 10.1, gap: 27 }], dock: { x0: 133, x1: 158, z0: 54, z1: 126 }, gapMsg: 'CAIU NA DOCA!' });
  add('portoS', 'porto', { name: 'Sprint do Contrabando', kind: 'sprint', start: [-265, 190], verts: [[140, 190, 40], [140, 92, 40], [310, 92, 36], [310, -18, 45], [-10, -18, 40], [-10, 104, 40], [-215, 104, 42], [-215, -90, 45], [310, -90, 38], [310, -182, 42], [-325, -182, 50], [-325, 190, 50]], end: [-60, -182] });
  /* Pistas que se cruzam no mesmo nível: quem vai na frente encontra quem ficou para trás. */
  add('trevo', 'docas', { name: 'Trevo da Praia', start: [-140, 192], rampN: 2, verts: [[165, 192, 42], [165, -60, 42], [262, -60, 42], [262, 45, 42], [-215, 45, 42], [-215, 192, 42]] });
  add('vila8', 'centro', { name: 'Oito da Vila', start: [-130, 170], rampN: 1, verts: [[150, 170, 40], [150, 0, 38], [-200, 0, 38], [-200, -140, 40], [-30, -140, 40], [-30, 92, 36], [-215, 92, 36], [-215, 170, 36]] });
  add('patio', 'porto', { name: 'Pátio de Manobra', start: [-170, 185], rampN: 2, verts: [[175, 185, 42], [175, -80, 42], [275, -80, 42], [275, 20, 42], [-150, 20, 40], [-150, -135, 42], [15, -135, 42], [15, 105, 38], [-250, 105, 38], [-250, 185, 38]] });
  add('sertaoX', 'sertao', { name: 'Encruzilhada do Diabo', start: [-90, 185], rampN: 2, verts: [[285, 185, 46], [-290, -180, 46], [285, -180, 46], [-290, 185, 46]] });
  add('orla8', 'docas', { name: 'Laço do Kenji', start: [-230, 192], rampN: 2, half: 10, verts: [[130, 192, 58], [130, -110, 62], [285, -110, 62], [285, 50, 62], [-175, 50, 55], [-175, -120, 55], [-320, -120, 55], [-320, 192, 58]] });
  add('serraX', 'serra', { name: 'Nó da Serra', start: [-90, 188], rampN: 1, deck: null, skirt: false, verts: [[290, 188, 45], [70, 25, 160], [-295, -185, 45], [290, -185, 45], [-70, 25, 160], [-295, 188, 45]] });
  add('centroX', 'centro', { name: 'Mão Dupla', start: [-200, 185], rampN: 2, verts: [[230, 185, 42], [230, -150, 42], [70, -150, 42], [70, 65, 36], [-110, 65, 36], [-110, -150, 42], [-270, -150, 42], [-270, -45, 38], [150, -45, 36], [150, 125, 29], [-270, 125, 29], [-270, 185, 29]] });
  add('sertaoL', 'sertao', { name: 'Rali da Laçada', kind: 'sprint', start: [-255, 188], rampN: 3, verts: [[205, 188, 50], [205, -65, 48], [312, -65, 48], [312, 45, 48], [-225, 45, 38], [-225, 125, 38], [-125, 125, 38], [-125, -140, 46], [-328, -140, 50], [-328, 188, 48]], end: [-328, 20] });
  add('portoX', 'porto', { name: 'Cais Trançado', start: [-190, 188], half: 10, verts: [[270, 188, 50], [270, 25, 46], [-270, 25, 46], [-270, -172, 50], [100, -172, 50], [100, 108, 38], [-285, 108, 38], [-285, 188, 38]] });
  add('orlaL', 'docas', { name: 'Sprint do Laço', kind: 'sprint', start: [-265, 192], verts: [[185, 192, 46], [185, -45, 46], [292, -45, 46], [292, 65, 46], [-150, 65, 44], [-150, -45, 40], [90, -45, 40], [90, -155, 42], [-325, -155, 52], [-325, 192, 50]], end: [-325, -20] });
  add('serra8', 'serra', { name: 'Oito Gelado', start: [-180, 188], rampN: 1, deck: null, skirt: false, verts: [[290, 188, 55], [290, 62, 55], [-300, -62, 52], [-300, -186, 52], [-90, -186, 60], [75, 118, 45], [-290, 118, 34], [-290, 188, 34]] });
  add('centro8', 'centro', { name: 'Dois Laços', start: [-130, 185], rampN: 2, half: 10, verts: [[190, 185, 45], [190, -75, 46], [298, -75, 46], [298, 35, 46], [-298, 35, 46], [-298, -75, 46], [-190, -75, 46], [-190, 185, 45]] });
  add('sertao8', 'sertao', { name: 'Laçada do Diabo', start: [-230, 188], half: 11, rampN: 3, verts: [[165, 188, 72], [165, -160, 74], [322, -160, 74], [322, 0, 74], [-322, 0, 62], [-322, -175, 62], [-130, -175, 62], [-130, 108, 38], [-322, 108, 38], [-322, 188, 38]] });
  add('portoL', 'porto', { name: 'Rota do Contêiner', kind: 'sprint', start: [-265, 192], verts: [[305, 192, 44], [305, 72, 44], [-205, 72, 45], [-205, -170, 48], [120, -170, 48], [120, 136, 27], [-325, 136, 27], [-325, 192, 27]], end: [-190, 136] });
  add('centroZ', 'centro', { name: 'Cinco Esquinas', start: [-260, 188], half: 10, rampN: 3, verts: [[245, 188, 45], [245, 55, 42], [-255, 55, 42], [-255, -172, 45], [-90, -172, 45], [-90, 122, 34], [85, 122, 34], [85, -172, 45], [312, -172, 48], [312, -62, 45], [-326, -62, 38], [-326, 188, 45]] });
  add('serraL', 'serra', { name: 'Fuga da Geleira', kind: 'sprint', start: [-255, 188], rampN: 2, deck: null, skirt: false, verts: [[165, 190, 55], [165, -75, 55], [298, -75, 55], [298, 58, 55], [-215, 58, 52], [-215, -62, 50], [60, -62, 50], [60, -184, 50], [-326, -184, 58], [-326, 188, 52]], end: [-326, -70] });
  T0.coroa = { name: 'A Coroa', theme: 'centro', times: ['noite'], weathers: ['limpo'], half: 11, final: true, rampN: 4, start: [-230, 190], verts: [[312, 190, 60], [312, 60, 60], [-30, 60, 50], [-30, -62, 45], [232, -82, 50], [232, -192, 50], [-160, -192, 60], [-330, -90, 58], [-330, 190, 60]], ramps: [{ x: 149, z: 60, len: 20, h: 3.2, d0: -11.1, d1: 11.1, gap: 30 }], dock: { x0: 119, x1: 147, z0: 26, z1: 94 }, gapMsg: 'CAIU NO CANAL!' };
  // retas de arrancada
  T0.reta1 = { name: 'Reta do Porto', theme: 'porto', times: ['noite'], weathers: ['limpo'], half: 9, drag: true, rampN: 0, start: [-330, 130], verts: [[390, 130, 60], [390, -40, 60], [-400, -40, 60], [-400, 130, 60]] };
  T0.reta2 = { name: 'Avenida Central', theme: 'centro', times: ['noite'], weathers: ['limpo'], half: 9, drag: true, rampN: 0, start: [-330, 130], verts: [[390, 130, 60], [390, -40, 60], [-400, -40, 60], [-400, 130, 60]] };
  T0.reta3 = { name: 'Reta do Açude', theme: 'sertao', times: ['tarde'], weathers: ['limpo'], half: 9, drag: true, rampN: 0, start: [-330, 130], verts: [[390, 130, 60], [390, -40, 60], [-400, -40, 60], [-400, 130, 60]] };

  /* rampas sorteadas (sempre iguais para a mesma pista) em trechos retos */
  RN.autoRamps = function (T) {
    const D = T.def; if (!D.rampN) return; const L = T.end || T.length, rnd = RN.rng(D.name.length * 131 + D.verts.length), nearX = s => T.cross.some(c => c.s.some(x => { const q = RN.wrapDist(s - x, T.length); return q > -115 && q < 62; })), at = s => Math.floor((((s % T.length) + T.length) % T.length) / T.step) % T.N, h = T.half - .9; const cand = [];
    for (let s = 150; s < L - 90; s += 10) { let ok = true; for (let q = -48; q < 78 && ok; q += 6) if (Math.abs(T.K[at(s + q)]) > .005 || T.Y[at(s + q)] > .05) ok = false; if (ok && !nearX(s) && !T.ramps.some(r => s > r.s0 - 95 && s < r.s1 + 130)) cand.push(s); }
    for (let i = 0; i < D.rampN && cand.length; i++) { const s = cand[rnd() * cand.length | 0], k = i % 3, d = k === 0 ? [-h, -2.2] : k === 1 ? [2.2, h] : [-3.6, 3.6]; T.ramps.push({ s0: s - 15, s1: s, len: 15, h: 2.1 + rnd() * .3, d0: d[0], d1: d[1] }); for (let j = cand.length - 1; j >= 0; j--) if (Math.abs(cand[j] - s) < 150) cand.splice(j, 1); }
  };

  RN.autoFeatures = function (T) {
    const D = T.def, L = T.length, LE = T.end || L, N = T.N, at = s => Math.floor((((s % L) + L) % L) / T.step) % N, cx = (s, a) => T.cross.some(c => c.s.some(x => Math.abs(RN.wrapDist(s - x, L)) < a)), busy = s => cx(s, 26) || T.ramps.some(r => s > r.s0 - 26 && s < r.s1 + (r.gap || 0) + 12), straight = (s, a, b) => { for (let q = -a; q < b; q += 6) if (Math.abs(T.K[at(s + q)]) > .006) return false; return true; };
    T.blitz = []; for (let s = 60; s < LE - 60; s += 14) if (straight(s, 70, 30) && T.Y[at(s)] < .1 && !busy(s) && !busy(s - 40) && !cx(s, 60) && !T.blitz.some(b => Math.abs(b - s) < 150)) T.blitz.push(s);
    if (!D.wet) { D.wet = [[0, 1, .28]]; const r = RN.rng(D.name.length * 77); for (let i = 0; i < 4; i++) { const a = r() * .85; D.wet.push([a, a + .06 + r() * .07, .5 + r() * .45]); } }
    if (D.drag) { D.pickups = []; return; } if (D.pickups) return; const out = [], P = {}; let k = 0; const put = (type, s, d, up) => { RN.trackPoint(T, s, 0, P); out.push([type, P.x, P.z, d, up || 0]); };
    const rows = [['MG', 'NITRO_CELL', 'OIL'], ['SPIKE', null, 'MG'], ['OIL', 'NITRO_CELL', null], [null, 'NITRO_CELL', 'SPIKE'], ['MG', null, 'OIL']]; let last = -200;
    for (let s = 70; s < LE - 30; s += 9) if (s - last > 165 && straight(s, 12, 40) && !busy(s)) { rows[k++ % rows.length].forEach((t, i) => { if (t) put(t, s, (i - 1) * 5); }); last = s; }
    for (const r of T.ramps) { const m = (r.d0 + r.d1) / 2; if (r.gap) for (const d of [-4.5, 0, 4.5]) put('CASH', r.s1 + r.gap / 2, d, (T.Y[at(r.s1 - 2)] || 0) + 5); else put('CASH', r.s1 + 22, m, 4 + T.Y[at(r.s1)]); }
    let run = 0; for (let i = 0; i < N; i++) { if (Math.abs(T.K[i]) > .011) { run++; if (run % 18 === 9 && !cx(i * T.step, 26)) put('CASH', i * T.step, -Math.sign(T.K[i]) * (T.half - 1.4)); } else run = 0; }
    D.pickups = out;
  };
})(window.RN);
;
/* ===== track.js ===== */
/* Geometria da pista: amostras a cada ~2 m, projeção, linha ideal e velocidade-alvo. */
(function (RN) {
  'use strict';
  const STEP = 2;

  RN.buildTrack = function (def) {
    const V = def.verts, n = V.length, raw = [];
    const push = (x, z) => { const l = raw[raw.length - 1]; if (!l || Math.hypot(l[0] - x, l[1] - z) > .05) raw.push([x, z]); };
    push(def.start[0], def.start[1]);
    for (let i = 0; i < n; i++) {
      const p = V[(i + n - 1) % n], c = V[i], q = V[(i + 1) % n];
      let ax = p[0] - c[0], az = p[1] - c[1], bx = q[0] - c[0], bz = q[1] - c[1];
      const la = Math.hypot(ax, az), lb = Math.hypot(bx, bz); ax /= la; az /= la; bx /= lb; bz /= lb;
      const ang = Math.acos(RN.clamp(ax * bx + az * bz, -1, 1)), cut = c[2] / Math.tan(ang / 2);
      const T0 = [c[0] + ax * cut, c[1] + az * cut];
      let mx = ax + bx, mz = az + bz; const ml = Math.hypot(mx, mz); mx /= ml; mz /= ml;
      const h = c[2] / Math.sin(ang / 2), ox = c[0] + mx * h, oz = c[1] + mz * h;
      const a0 = Math.atan2(T0[1] - oz, T0[0] - ox);
      const a1 = Math.atan2(c[1] + bz * cut - oz, c[0] + bx * cut - ox);
      const da = RN.wrapAngle(a1 - a0), k = Math.ceil(Math.abs(da) * c[2] / .5);
      for (let j = 0; j <= k; j++) push(ox + Math.cos(a0 + da * j / k) * c[2], oz + Math.sin(a0 + da * j / k) * c[2]);
    }
    push(def.start[0], def.start[1]);
    // reamostra uniforme
    const cum = [0]; for (let i = 1; i < raw.length; i++) cum.push(cum[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
    const length = cum[cum.length - 1], N = Math.round(length / STEP), step = length / N;
    const X = new Float32Array(N), Z = new Float32Array(N); let j = 0;
    for (let i = 0; i < N; i++) {
      const s = i * step; while (cum[j + 1] < s) j++;
      const t = (s - cum[j]) / (cum[j + 1] - cum[j]);
      X[i] = RN.lerp(raw[j][0], raw[j + 1][0], t); Z[i] = RN.lerp(raw[j][1], raw[j + 1][1], t);
    }
    // suaviza a emenda reta/arco
    for (let it = 0; it < 14; it++) {
      const x = X.slice(), z = Z.slice();
      for (let i = 0; i < N; i++) { const a = (i + N - 1) % N, b = (i + 1) % N; X[i] = (x[a] + 2 * x[i] + x[b]) / 4; Z[i] = (z[a] + 2 * z[i] + z[b]) / 4; }
    }
    const TX = new Float32Array(N), TZ = new Float32Array(N), K = new Float32Array(N), H = new Float32Array(N), WET = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const a = (i + N - 1) % N, b = (i + 1) % N, dx = X[b] - X[a], dz = Z[b] - Z[a], l = Math.hypot(dx, dz);
      TX[i] = dx / l; TZ[i] = dz / l; H[i] = Math.atan2(dx, dz);
    }
    for (let i = 0; i < N; i++) K[i] = -RN.wrapAngle(H[(i + 2) % N] - H[(i + N - 2) % N]) / (4 * step); // + = curva à direita
    for (const [a, b, w] of def.wet || []) for (let i = 0; i < N; i++) {
      const f = i / N; if (f < a || f > b) continue;
      WET[i] = Math.max(WET[i], w * Math.min(1, (f - a) / .02, (b - f) / .02));
    }
    const T = { def, N, step, length, half: def.half, wall: def.half + 1.6, X, Z, TX, TZ, K, H, WET };
    T.Y = new Float32Array(N); T.ramps = []; T.gaps = [];
    const deck = (def.deck || []).map(p => [RN.nearestS(T, p[0], p[1]), p[2]]);
    for (let i = 0; i < N; i++) { const s0 = i * step; for (let k = 0; k < deck.length - 1; k++) if (s0 >= deck[k][0] && s0 <= deck[k + 1][0]) { const t = (s0 - deck[k][0]) / (deck[k + 1][0] - deck[k][0]); T.Y[i] = RN.lerp(deck[k][1], deck[k + 1][1], t * t * (3 - 2 * t)); } }
    for (const r of def.ramps || []) { const s1 = RN.nearestS(T, r.x, r.z); T.ramps.push(Object.assign({}, r, { s0: s1 - r.len, s1 })); if (r.gap) T.gaps.push({ s0: s1, s1: s1 + r.gap }); }
    T.cross = findCross(T);
    if (def.end) T.end = RN.nearestS(T, def.end[0], def.end[1]);
    if (RN.autoRamps) RN.autoRamps(T); T.ramps.sort((a, b) => a.s0 - b.s0);
    if (RN.autoFeatures) { RN.autoFeatures(T); for (const [a, b, w] of def.wet) for (let i = 0; i < N; i++) { const f = i / N; if (f >= a && f <= b) T.WET[i] = Math.max(T.WET[i], w * Math.min(1, (f - a) / .02, (b - f) / .02)); } }
    racingLine(T); speedProfile(T);
    return T;
  };

  /* Cruzamentos no mesmo nível: pares de trechos distantes que se cortam sem viaduto. open = meia abertura do muro ao longo de cada rua. */
  function findCross(T) {
    const { X, Z, TX, TZ, N, step, Y } = T, out = [];
    for (let i = 0; i < N; i++) for (let j = i + 12; j < N; j++) {
      if (N - j + i < 12 || Math.abs(X[i] - X[j]) > 3 || Math.abs(Z[i] - Z[j]) > 3 || Math.abs(Y[i] - Y[j]) > 1) continue; const sn = Math.abs(TX[i] * TZ[j] - TZ[i] * TX[j]); if (sn < .4 || out.some(c => Math.hypot(c.x - X[i], c.z - Z[i]) < 12)) continue;
      const cs = Math.abs(TX[i] * TX[j] + TZ[i] * TZ[j]); let b = 1e9, p = i, q = j; for (let a = i - 4; a <= i + 4; a++) for (let e = j - 4; e <= j + 4; e++) { const k = (a + N) % N, l = (e + N) % N, d = Math.hypot(X[k] - X[l], Z[k] - Z[l]); if (d < b) { b = d; p = k; q = l; } }
      out.push({ s: [p * step, q * step], x: X[p], z: Z[p], sin: sn, cos: cs, open: T.wall * (1 + cs) / sn + .6 });
    }
    return out;
  }
  /* cruzamento em que s está (com folga m), ou null */
  RN.crossAt = function (T, s, m) { for (const c of T.cross) for (const x of c.s) { let d = Math.abs(s - x); if (d > T.length / 2) d = T.length - d; if (d < c.open + (m || 0)) return c; } return null; };

  RN.nearestS = function (T, x, z) { let b = 0, m = 1e9; for (let i = 0; i < T.N; i++) { const d = (T.X[i] - x) ** 2 + (T.Z[i] - z) ** 2; if (d < m) { m = d; b = i; } } return b * T.step; };

  /* Altura do piso em (s, d): tabuleiro do viaduto + rampas. Num vão sem pista devolve -20. */
  RN.groundY = function (T, s, d) {
    s = ((s % T.length) + T.length) % T.length;
    for (const g of T.gaps) if (s > g.s0 && s < g.s1) return -20;
    const f = s / T.step, i = Math.floor(f) % T.N; let y = RN.lerp(T.Y[i], T.Y[(i + 1) % T.N], f - Math.floor(f));
    for (const r of T.ramps) if (s >= r.s0 && s <= r.s1 && d > r.d0 - .4 && d < r.d1 + .4) y += r.h * Math.pow((s - r.s0) / r.len, 1.55);
    return y;
  };

  function racingLine(T) {
    const { N, X, Z, TX, TZ } = T, O = new Float32Array(N), lim = T.half - 2.2;
    for (const k of [24, 14, 8, 4]) for (let it = 0; it < 140; it++) for (let i = 0; i < N; i++) {
      const a = (i + N - k) % N, b = (i + k) % N;
      const mx = (X[a] - TZ[a] * O[a] + X[b] - TZ[b] * O[b]) / 2, mz = (Z[a] + TX[a] * O[a] + Z[b] + TX[b] * O[b]) / 2;
      const d = (mx - X[i]) * -TZ[i] + (mz - Z[i]) * TX[i];
      O[i] = RN.clamp(O[i] + (d - O[i]) * .5, -lim, lim);
    }
    T.LINE = O;
  }

  function speedProfile(T) {
    const { N, X, Z, TX, TZ, LINE, step } = T, R = new Float32Array(N);
    const px = i => { i = (i + N) % N; return X[i] - TZ[i] * LINE[i]; }, pz = i => { i = (i + N) % N; return Z[i] + TX[i] * LINE[i]; };
    for (let i = 0; i < N; i++) {
      const k = 5, a = Math.atan2(px(i) - px(i - k), pz(i) - pz(i - k)), b = Math.atan2(px(i + k) - px(i), pz(i + k) - pz(i));
      R[i] = Math.abs(RN.wrapAngle(b - a)) / Math.hypot(px(i + k) - px(i - k), pz(i + k) - pz(i - k)) * 2;
    }
    T.CURV = R;
    /* perfil para um grip dado: limite na curva + passada reversa de frenagem */
    T.profile = (grip, brake) => {
      const P = new Float32Array(N);
      for (let i = 0; i < N; i++) P[i] = Math.min(90, Math.sqrt(grip / Math.max(R[i], 1e-4)));
      for (let r = 0; r < 2; r++) for (let i = N - 1; i >= 0; i--) P[i] = Math.min(P[i], Math.sqrt(P[(i + 1) % N] ** 2 + 2 * brake * step));
      return P;
    };
  }

  /* Projeta (x,z) perto do índice i0. Escreve em out: i, s, d (lateral, + direita). */
  RN.project = function (T, x, z, i0, out, wide) {
    const { N, X, Z, TX, TZ, step } = T; let best = 1e9, bi = i0 | 0;
    const a = wide ? 0 : -8, b = wide ? N - 1 : 12;
    for (let k = a; k <= b; k++) { const i = ((i0 + k) % N + N) % N, d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < best) { best = d; bi = i; } }
    const dx = x - X[bi], dz = z - Z[bi], ds = dx * TX[bi] + dz * TZ[bi];
    out.i = bi; out.s = bi * step + ds; out.d = dx * -TZ[bi] + dz * TX[bi];
    return out;
  };
  /* Ponto no espaço a partir de (s, d) */
  RN.trackPoint = function (T, s, d, out) {
    s = ((s % T.length) + T.length) % T.length; const f = s / T.step, i = Math.floor(f) % T.N, j = (i + 1) % T.N, t = f - Math.floor(f);
    const tx = RN.lerp(T.TX[i], T.TX[j], t), tz = RN.lerp(T.TZ[i], T.TZ[j], t);
    out.x = RN.lerp(T.X[i], T.X[j], t) - tz * d; out.z = RN.lerp(T.Z[i], T.Z[j], t) + tx * d;
    out.h = Math.atan2(tx, tz); out.i = i; out.s = s; return out;
  };
})(window.RN);
;
/* ===== physics.js ===== */
/* Física arcade dos carros. h = rumo; frente = (sin h, cos h); direita = (-cos h, sin h). */
(function (RN) {
  'use strict';
  const C = RN.clamp;

  RN.createCar = function (id, who, isPlayer) {
    const data = who.carData || RN.carById(who.car);
    return {
      id, who, data, isPlayer, stats: Object.assign({ gears: 5, shift: .18, nitroCap: 1, fail: 0, hp0: 100 }, RN.resolveStats(data)), shiftT: 0, failT: 0, failCd: 12, minHp: 100, wrecks: 0,
      x: 0, z: 0, h: 0, vx: 0, vz: 0, yaw: 0, steer: 0, speed: 0, vf: 0, vl: 0, slip: 0,
      input: { steer: 0, brake: false, nitro: false, item: false },
      proj: { i: 0, s: 0, d: 0 }, progress: 0, lastS: 0, wrong: 0,
      nitro: .5, nitroT: 0, boostT: 0, boostF: 0, driftT: 0, gripBack: 1, drifting: false, braking: false, wallHit: 0, launch: 0,
      hp: 100, lockT: 0, crashT: 0, oilT: 0, oilDir: 1, spikeT: 0, wreckT: 0, invuln: 0, hazardCd: 0,
      y: 0, vy: 0, gy: 0, slope: 0, air: false, airT: 0, airX: 0, airZ: 0,
      item: null, itemCount: 0, burst: 0, burstT: 0, cash: 0,
      lap: 1, lapStart: 0, lapTimes: [], finished: false, finishTime: 0, place: 1, gear: 1, rpm: 0
    };
  };

  RN.stepCar = function (c, T, dt, racing) {
    const S = c.stats, U = RN.tuning, inp = c.input;
    c.invuln = Math.max(0, c.invuln - dt); c.hazardCd = Math.max(0, c.hazardCd - dt); c.wallHit = Math.max(0, c.wallHit - dt);
    c.oilT = Math.max(0, c.oilT - dt); c.spikeT = Math.max(0, c.spikeT - dt);
    if (!racing) { c.speed = 0; return; }
    c.crashT = Math.max(0, c.crashT - dt);
    if (c.lockT > 0) { c.lockT -= dt; c.vx = c.vz = c.yaw = c.speed = c.vf = c.vl = 0; c.nitroT = c.boostT = 0; c.invuln = Math.max(c.invuln, .3); c.rpm += (.4 - c.rpm) * dt * 6; if (c.lockT <= 0) { c.lockT = 0; c.invuln = 1.2; RN.emit('unlock', c); } return; }

    if (c.wreckT > 0) {
      c.wreckT -= dt; const k = Math.exp(-dt * 2.6); c.vx *= k; c.vz *= k; c.yaw *= k;
      if (c.wreckT <= 0) { c.wreckT = 0; c.hp = S.hp0; c.invuln = U.invulnTime; RN.emit('recover', c); }
    }
    const dead = c.wreckT > 0;

    c.steer += (inp.steer - c.steer) * Math.min(1, dt * (inp.steer === 0 ? 14 : c.isPlayer ? U.steerIn : 11));
    let fx = Math.sin(c.h), fz = Math.cos(c.h), rx = -fz, rz = fx;
    let vf = c.vx * fx + c.vz * fz, vl = c.vx * rx + c.vz * rz;
    const sp = Math.hypot(vf, vl), oiled = c.oilT > 0;
    const air = c.air, drift = inp.brake && sp > 9 && !dead && !air, turning = Math.abs(c.steer) > .25;

    // nitro
    if (inp.nitro && c.nitroT <= 0 && c.nitro >= U.nitroMin && !dead && !air) { c.nitroT = U.nitroTime; RN.emit('nitro', c); }
    if (c.nitroT > 0) {
      c.nitroT -= dt; c.nitro -= U.nitroCost / U.nitroTime * dt;
      if (c.nitro <= 0 || dead) { c.nitro = Math.max(0, c.nitro); c.nitroT = 0; }
    } else c.nitro = Math.min(S.nitroCap, c.nitro + dt * (U.nitroPassive + (drift && Math.abs(c.slip) > .2 && c.wallHit <= 0 ? U.nitroDrift : 0)));
    const nit = c.nitroT > 0;

    // direção
    const grip = S.grip * (oiled ? .2 : 1);
    let ymax = Math.min(2.4, S.grip * (c.isPlayer ? RN.level.turn : 1) / Math.max(sp, 6));
    if (drift) ymax = Math.min(2.9, S.grip * 1.45 / Math.max(sp, 6) + .3);
    let want = -c.steer * ymax * C(sp / 7, 0, 1);
    if (oiled) want = want * .25 + c.oilDir * 4.2 * Math.sin(c.oilT / U.oilTime * Math.PI) ;
    if (dead) want = c.yaw;
    if (air) want *= .3;

    // o carro do jogador só vira se ele virar. As IAs têm um alinhamento leve; o resto é volante.
    const off = RN.wrapAngle(T.H[c.proj.i] - c.h);
    if (!dead && !oiled && !c.isPlayer) { const ahead = RN.wrapAngle(T.H[(c.proj.i + 4 + (sp * .12 | 0)) % T.N] - c.h); if (Math.abs(inp.steer) < .1 && Math.abs(ahead) < .42) want += ahead * 1.7; }
    // resgate: só quando o carro fica parado de cara para o muro ou na contramão
    if (!dead && !oiled && Math.abs(off) > 1.5 && (!c.isPlayer || sp < 13)) { c.wrong += dt; if (c.wrong > (c.isPlayer ? 1.1 : .7)) want = Math.sign(off) * 3; } else c.wrong = Math.max(0, c.wrong - dt * 3);
    const slip = sp > 3 ? Math.atan2(vl, Math.max(vf, .01)) : 0; // + = velocidade aponta para a direita do bico
    // limite de ângulo de derrapagem para não rodar
    if (drift && Math.abs(slip) > .62 && Math.sign(slip) === Math.sign(want)) want *= C(1 - (Math.abs(slip) - .62) * 4, 0, 1);
    c.yaw += (want - c.yaw) * Math.min(1, dt * 13); c.h += c.yaw * dt; c.slip = slip;

    fx = Math.sin(c.h); fz = Math.cos(c.h); rx = -fz; rz = fx;
    vf = c.vx * fx + c.vz * fz; vl = c.vx * rx + c.vz * rz;

    // atrito lateral: gruda no grip, desliza no drift
    c.gripBack = drift ? 0 : Math.min(1, c.gripBack + dt * 2.8);
    let kl = drift ? 2.5 : RN.lerp(3.6, 10, c.gripBack); if (oiled) kl = .7; if (dead) kl = 2; if (air) kl = .25;
    const s0 = Math.hypot(vf, vl); let nl = vl * Math.exp(-kl * dt);
    const maxLat = grip * 1.9 * dt; if (Math.abs(vl - nl) > maxLat) nl = vl - Math.sign(vl - nl) * maxLat;
    vl = nl; vf += (s0 - Math.hypot(vf, vl)) * (drift ? .8 : .6) * (vf >= 0 ? 1 : -1);

    // motor gasto falha de vez em quando
    c.shiftT = Math.max(0, c.shiftT - dt); c.failT = Math.max(0, c.failT - dt);
    if (S.fail && !dead && (c.failCd -= dt) <= 0) { c.failCd = 9 + 16 * (1 - S.fail) * Math.random() + 4; c.failT = 1.6 + S.fail; RN.emit('engineFail', c); }
    const pull = (c.shiftT > 0 ? .25 : 1) * (c.failT > 0 ? .1 : 1);
    // motor sempre no máximo
    if (!dead) {
      let top = S.top * (c.topMul || 1); if (nit) top *= U.nitroTop * S.nitro; else if (c.boostT > 0) top *= 1.16; if (c.spikeT > 0) top *= .58; if (c.failT > 0) top *= .62;
      if (drift) vf -= (turning ? U.driftDrag : S.brake) * dt * (vf > 12 ? 1 : vf / 12);
      else if (vf < top) vf += (S.accel * pull * (1 - (Math.max(vf, 0) / top) ** 2) + (nit ? 24 : 0) * C((top - vf) / 6, 0, 1) + (c.boostT > 0 ? c.boostF : 0)) * dt * (oiled ? .15 : air ? .3 : 1);
      else vf -= Math.min(vf - top, (vf - top) * 1.6 * dt + 3 * dt);
      if (oiled) vf -= vf * .28 * dt;
    }
    c.boostT = Math.max(0, c.boostT - dt);

    // carga de drift e impulso de saída
    if (drift && Math.abs(slip) > .17) c.driftT = Math.min(1.5, c.driftT + dt);
    else if (!drift) {
      if (c.drifting && c.driftT > .35 && !oiled && Math.abs(off) < .75) { c.boostT = .55; c.boostF = 9 + 11 * c.driftT; RN.emit('exitBoost', c); }
      c.driftT = 0;
    }
    c.drifting = drift; c.braking = inp.brake;

    c.vx = fx * vf + rx * vl; c.vz = fz * vf + rz * vl; c.vf = vf; c.vl = vl;
    c.x += c.vx * dt; c.z += c.vz * dt;
    collideWall(c, T, dt);
    vertical(c, T, dt);
    c.speed = Math.hypot(c.vx, c.vz);

    // câmbio simulado
    const g = Math.pow(c.speed / S.top, .85) * S.gears, gear = C(Math.floor(g) + 1, 1, S.gears), lo = (gear - 1), r = C((g - lo), 0, 1);
    if (gear > c.gear && c.speed > 4) { if (c.shiftT <= 0) { c.shiftT = S.shift; RN.emit('shift', c); } } c.gear = gear;
    c.rpm += ((.38 + r * .62) - c.rpm) * Math.min(1, dt * 14);
  };

  /* Rampas, viaduto e voo. No chão a altura segue o piso; quando o piso some, vira balística. */
  function vertical(c, T, dt) {
    const p = c.proj, g = RN.groundY(T, p.s, p.d), G = RN.tuning.gravity, vs = c.vx * T.TX[p.i] + c.vz * T.TZ[p.i];
    c.gy = g < -5 ? -1.5 : g;
    if (!c.air) {
      if (c.y + c.vy * dt - g > .22) {
        c.air = true; c.airT = 0; c.airX = c.x; c.airZ = c.z;
        const gap = T.gaps.find(q => Math.abs(p.s - q.s0) < 4);
        if (gap && vs > 17) { const t = (gap.s1 - gap.s0 + 5) / vs; c.vy = Math.max(c.vy, Math.min(17, (G * t * t / 2 - 3) / t)); }
        if (c.vy > 3) RN.emit('jump', c);
      } else {
        const gb = RN.groundY(T, p.s - 1, p.d); c.slope = gb < -5 || Math.abs(g - gb) > .7 ? 0 : g - gb;
        c.vy = c.slope * vs; c.y = g;
      }
    }
    if (c.air) {
      c.airT += dt; c.vy -= G * dt; c.y += c.vy * dt; c.slope = C(c.vy / Math.max(vs, 20), -.3, .3) * .6;
      if (g < -5 && c.y < -1.6) { splash(c, T); return; }
      if (c.y <= g) {
        const hard = -c.vy; c.y = g; c.air = false; c.vy = 0; c.slope = 0;
        if (c.airT > .3) { const dist = Math.hypot(c.x - c.airX, c.z - c.airZ); if (c.airT > .55) c.nitro = Math.min(c.stats.nitroCap, c.nitro + RN.tuning.airNitro); RN.emit('land', { car: c, hard, t: c.airT, dist }); }
      }
    }
  }
  /* Caiu no canal: volta do outro lado, parado, com perda de tempo. */
  function splash(c, T) {
    RN.emit('splash', { car: c, x: c.x, z: c.z, msg: T.def.gapMsg }); const g = T.gaps.find(q => c.proj.s > q.s0 - 3 && c.proj.s < q.s1 + 3) || T.gaps[0], q = {};
    RN.trackPoint(T, g.s1 + 8, C(c.proj.d, -6, 6), q); c.x = q.x; c.z = q.z; c.h = q.h; c.vx = c.vz = c.vy = c.yaw = 0; c.y = 0; c.air = false; c.wreckT = 1.1; c.nitroT = 0;
  }

  function collideWall(c, T) {
    const p = RN.project(T, c.x, c.z, c.proj.i, c.proj);
    const L = T.length; let ds = p.s - c.lastS; if (ds > L / 2) ds -= L; if (ds < -L / 2) ds += L; c.progress += ds; c.lastS = p.s;
    // o bico e a traseira também encostam
    const rel = c.h - T.H[p.i], ext = Math.abs(Math.cos(rel)) * c.data.shape.wid * .5 + Math.abs(Math.sin(rel)) * c.data.shape.len * .42;
    const lim = T.wall - ext, over = Math.abs(p.d) - lim;
    if (over <= 0) { c.out = false; return; }
    // no cruzamento não há muro: dá para errar a rua, mas quem entra na outra paga caro
    const X = T.cross.length && !c.air ? RN.crossAt(T, p.s, c.out ? 8 : 0) : null;
    if (X) {
      c.out = true; const far = Math.abs(p.d) - T.wall - 2; if (far <= 0) return;
      if (c.isPlayer && c.crashT <= 0 && c.wreckT <= 0 && c.oilT <= 0 && !c.finished) { lock(c, T, X); return; }
      const g = Math.sign(p.d), ox = -T.TZ[p.i] * g, oz = T.TX[p.i] * g, v = c.vx * ox + c.vz * oz; c.x -= ox * far; c.z -= oz * far; if (v > 0) { c.vx -= ox * v * 1.3; c.vz -= oz * v * 1.3; } c.h += RN.wrapAngle(T.H[p.i] - c.h) * .08; p.d = g * (T.wall + 2); return;
    }
    const sg = Math.sign(p.d), nx = -T.TZ[p.i] * sg, nz = T.TX[p.i] * sg, tx = T.TX[p.i], tz = T.TZ[p.i];
    c.x -= nx * over; c.z -= nz * over; p.d = sg * lim;
    if (c.air) { const v = c.vx * nx + c.vz * nz; if (v > 0) { c.vx -= nx * v * 1.2; c.vz -= nz * v * 1.2; } return; }
    const vn = c.vx * nx + c.vz * nz; let vt = c.vx * tx + c.vz * tz;
    if (vn <= 0) return;
    const hit = vn > 4 && c.wallHit <= 0, k = C(vn / 22, .35, 1);
    if (hit) { vt *= 1 - (.17 + .13 * k) * (c.isPlayer ? RN.level.hurt : 1); c.wallHit = .45; if (c.invuln <= 0) RN.damage(c, 2 + vn * .35, null); }
    else vt *= .9985;
    const bounce = hit ? vn * .32 + 1.5 : .6;
    c.vx = tx * vt - nx * bounce; c.vz = tz * vt - nz * bounce;
    // vira o bico para fora do muro
    const back = RN.wrapAngle(T.H[p.i] - c.h);
    if (Math.abs(back) < 1.5) { c.h += back * (hit ? .3 : .06); c.yaw *= .5; } else c.h += Math.sign(back) * .02; // na contramão, deixa girar livre
    RN.emit('wall', { car: c, x: c.x + nx * 1.1, z: c.z + nz * 1.1, nx, nz, power: hit ? k : 0, vt });
  }

  /* Cortou caminho: volta para antes do cruzamento e fica travado, vendo todo mundo passar. */
  function lock(c, T, X) {
    const q = {}, near = X.s.map(x => Math.abs(RN.wrapDist(c.proj.s - x, T.length))), s = X.s[near[0] < near[1] ? 0 : 1] - X.open - 9; RN.trackPoint(T, s, Math.sign(c.proj.d) * (T.half - 1.6), q);
    c.x = q.x; c.z = q.z; c.h = q.h; c.vx = c.vz = c.yaw = c.vy = 0; c.out = false; c.nitroT = c.boostT = c.burst = 0; c.y = Math.max(0, RN.groundY(T, q.s, 0)); c.air = false; const old = c.lastS; RN.project(T, c.x, c.z, q.i, c.proj); c.progress += RN.wrapDist(c.proj.s - old, T.length); c.lastS = c.proj.s; c.lockT = RN.level.lock; RN.emit('locked', c);
  }

  RN.collideCars = function (cars) {
    for (let a = 0; a < cars.length; a++) for (let b = a + 1; b < cars.length; b++) {
      const A = cars[a], B = cars[b]; if ((A.x - B.x) ** 2 + (A.z - B.z) ** 2 > 40 || Math.abs(A.y - B.y) > 1.7) continue;
      const ax = Math.sin(A.h) * 1.25, az = Math.cos(A.h) * 1.25, bx = Math.sin(B.h) * 1.25, bz = Math.cos(B.h) * 1.25;
      let best = 0, nx = 0, nz = 0, sa = 0, sb = 0;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const dx = B.x + bx * j - A.x - ax * i, dz = B.z + bz * j - A.z - az * i, d = Math.hypot(dx, dz), pen = 2.3 - d;
        if (pen > best && d > .01) { best = pen; nx = dx / d; nz = dz / d; sa = i; sb = j; }
      }
      if (!best) continue;
      const ma = A.stats.mass * (A.parked || A.lockT > 0 ? 5 : 1), mb = B.stats.mass * (B.parked || B.lockT > 0 ? 5 : 1), ia = mb / (ma + mb), ib = ma / (ma + mb);
      A.x -= nx * best * ia; A.z -= nz * best * ia; B.x += nx * best * ib; B.z += nz * best * ib;
      const rv = (B.vx - A.vx) * nx + (B.vz - A.vz) * nz; if (rv >= 0) continue;
      const J = -rv * 1.45; A.vx -= nx * J * ia; A.vz -= nz * J * ia; B.vx += nx * J * ib; B.vz += nz * J * ib;
      // toque na ponta gira o carro
      A.yaw += (ax * sa * -nz + az * sa * nx) * J * .02 * -1; B.yaw += (bx * sb * nz - bz * sb * nx) * J * .02 * -1;
      if (-rv > 3) {
        A.crashT = B.crashT = 1.6;
        const p = C(-rv / 22, .15, 1);
        if (-rv > 9) { RN.damage(A, -rv * .25, B); RN.damage(B, -rv * .25, A); }
        RN.emit('crash', { a: A, b: B, x: (A.x + B.x) / 2, z: (A.z + B.z) / 2, power: p });
      }
    }
  };

  RN.damage = function (c, amount, by) {
    if (c.invuln > 0 || c.lockT > 0 || c.wreckT > 0 || c.finished || c.off) return false;
    c.hp -= amount * (c.isPlayer ? RN.level.hurt : 1) / c.stats.armor; c.minHp = Math.min(c.minHp, Math.max(0, c.hp));
    if (c.hp <= 0) { c.hp = 0; c.wrecks++; c.wreckT = RN.tuning.wreckTime; c.nitroT = 0; c.burst = 0; RN.emit('wreck', { car: c, by }); }
    return true;
  };
})(window.RN);
;
/* ===== ai.js ===== */
/* IA: usa os mesmos comandos do jogador (direção, freio, nitro, item). Sem rubber-banding. */
(function (RN) {
  'use strict';
  const C = RN.clamp, P = { x: 0, z: 0, h: 0, i: 0 };

  RN.createBrain = function (car, T, skill, wits, rnd) {
    car.topMul = .965 + .035 * (skill - .88) / .1;
    if (skill < .9) car.topMul = .95;
    const q = car.who.traits || {}, pc = q.pace || 1; car.topMul *= pc; return { q: { aim: q.aim === undefined ? 1 : q.aim, dirty: q.dirty === undefined ? 1 : q.dirty, nos: q.nos || 1 }, car, skill, wits, rnd, prof: T.profile(car.stats.grip * 1.02 * skill * skill * pc * pc, (car.stats.brake || 25) * .6 * skill), lane: 0, side: (rnd() - .5) * 2.4, think: rnd() * .3, itemCd: 2.5 + rnd() * 3, nitroCd: rnd() * 1.5, seen: new Map(), wob: rnd() * 9 };
  };

  RN.stepBrain = function (b, race, dt) {
    const c = b.car, T = race.track, inp = c.input, N = T.N, i = c.proj.i, v = c.speed;
    const pre = Math.round((3 + v * .06) / T.step);
    b.think -= dt; b.itemCd -= dt; b.nitroCd -= dt; b.wob += dt;

    if (b.think <= 0) {
      b.think = .12 + (1 - b.wits) * .15;
      const base = T.LINE[(i + Math.round(v * .5 / T.step)) % N]; let lane = b.side * (1 - Math.min(1, T.CURV[(i + 12) % N] * 60)), push = 0;
      // cápsulas à frente
      for (const p of race.pickups) {
        if (p.off > 0) continue; const ds = wrap(p.s - c.proj.s, T.length);
        if (ds > 8 && ds < 55 && Math.abs(p.d - c.proj.d) < 5 * b.wits + 1 && T.CURV[(i + (ds / T.step | 0)) % N] < .012 && !(p.type === 'CASH' && b.wits > .8)) { lane = p.d - base; break; }
      }
      // carro mais lento à frente
      for (const o of race.cars) {
        if (o === c) continue; const ds = wrap(o.proj.s - c.proj.s, T.length);
        if (ds > 0 && ds < 16 && Math.abs(o.proj.d - c.proj.d) < 2.9 && o.vf < c.vf + 2) push = o.proj.d > 0 ? o.proj.d - 3.4 : o.proj.d + 3.4;
      }
      if (push) lane = push - base;
      // óleo e minas
      for (const h of race.hazards) {
        if (h.owner === c && h.age < 1.5) continue; const ds = wrap(h.s - c.proj.s, T.length);
        if (ds < 2 || ds > 48) continue;
        if (!b.seen.has(h.id)) b.seen.set(h.id, b.rnd() < .25 + b.wits * .62);
        if (b.seen.get(h.id) && Math.abs(h.d - (base + lane)) < h.radius + 1.7) lane = (h.d > 0 ? h.d - h.radius - 2.1 : h.d + h.radius + 2.1) - base;
      }
      b.want = lane;
    }
    // viaturas atravessadas na pista
    for (const o of race.cops) if (!o.off && o.parked) { const ds = wrap(o.proj.s - c.proj.s, T.length); if (ds > -4 && ds < 85) { b.want = race.blitzGap - T.LINE[(i + Math.round(v * .4 / T.step)) % N]; break; } }
    b.lane += ((b.want || 0) - b.lane) * Math.min(1, dt * 2.2);

    // mira num ponto adiante na linha ideal
    const look = 7 + v * .34, k = (i + Math.round(look / T.step)) % N;
    const wob = Math.sin(b.wob * 1.3) * (1 - b.skill) * 5;
    RN.trackPoint(T, c.proj.s + look, C(T.LINE[k] + b.lane + wob, -T.half + 1.6, T.half - 1.6), P);
    const err = RN.wrapAngle(Math.atan2(P.x - c.x, P.z - c.z) - Math.atan2(c.vx + Math.sin(c.h) * 4, c.vz + Math.cos(c.h) * 4));
    inp.steer = C(-err * 4.2, -1, 1);
    const lim = b.prof[(i + pre) % N], tight = lim < 36;
    inp.brake = v > lim + (inp.brake ? .3 : 1.6) && (v > 16);
    if (c.nitroT > 0 && v < lim + 4 && !tight) inp.brake = false;

    // nitro nas retas
    inp.nitro = false;
    if (b.nitroCd <= 0 && c.nitro > .34 && c.oilT <= 0 && race.time > .5 + (1 - b.wits) * 2) {
      let ok = true; for (let q = 0; q < 40; q += 3) if (b.prof[(i + q * 2) % N] < c.stats.top * 1.05) { ok = false; break; }
      if (ok) { inp.nitro = true; b.nitroCd = (2.6 + b.rnd() * (2.5 - b.wits * 2)) / b.q.nos; }
    }
    // armas
    inp.item = false;
    if (c.item && b.itemCd <= 0) {
      let go = false;
      for (const o of race.all) {
        if (o === c || o.off || o.parked || o.wreckT > 0 || o.invuln > 0) continue;
        const ds = wrap(o.proj.s - c.proj.s, T.length), dd = Math.abs(o.proj.d - c.proj.d);
        if (c.item === 'MG') go = go || (ds > 6 && ds < 45 && Math.abs(RN.wrapAngle(Math.atan2(o.x - c.x, o.z - c.z) - c.h)) < .07);
        else go = go || (ds < -5 && ds > -34 && dd < 3.5);
      }
      const qk = c.item === 'MG' ? b.q.aim : b.q.dirty; if (go && b.rnd() < b.wits * dt * 9 * qk) { inp.item = true; b.itemCd = (3.2 + b.rnd() * 4) / Math.max(.5, qk); }
    }
  };
  /* Viatura: segue a linha ideal até alcançar a vítima e joga o carro em cima dela. */
  RN.stepCop = function (b, race, dt, prey) {
    const c = b.car, T = race.track, inp = c.input; b.wits = .5; b.itemCd = 9; b.nitroCd = 9;
    RN.stepBrain(b, race, dt); inp.nitro = inp.item = false; if (!prey || c.leaving) { c.topMul = .55; return; }
    const ds = wrap(prey.proj.s - c.proj.s, T.length); c.topMul = ds > 45 ? 1.22 : ds > 6 ? 1.08 : ds < -4 ? .8 : 1;
    if (Math.abs(ds) < 15 && Math.abs(prey.y - c.y) < 2) {
      const t = .22, a = Math.atan2(prey.x + prey.vx * t - c.x - c.vx * t * .6, prey.z + prey.vz * t - c.z - c.vz * t * .6), e = RN.wrapAngle(a - c.h);
      if (Math.abs(e) < 1.3 && Math.abs(c.proj.d) < T.half - .5) inp.steer = C(-e * 3, -1, 1); else if (ds < 0) inp.steer = C((prey.proj.d - c.proj.d) * .35, -.6, .6);
    }
  };
  const wrap = (d, L) => { d %= L; if (d > L / 2) d -= L; if (d < -L / 2) d += L; return d; };
  RN.wrapDist = wrap;
})(window.RN);
;
/* ===== combat.js ===== */
/* Itens: cápsulas na pista, óleo, minas e projéteis (pool fixo). */
(function (RN) {
  'use strict';
  let hid = 0; const Q = { x: 0, z: 0, h: 0, i: 0 }, PR = { i: 0, s: 0, d: 0 };

  RN.initCombat = function (race) {
    const T = race.track; race.hazards = []; race.shots = [];
    for (let i = 0; i < 64; i++) race.shots.push({ on: false, x: 0, z: 0, vx: 0, vz: 0, left: 0, owner: null, i: 0 });
    race.pickups = T.def.pickups.map(([type, x, z, d, up]) => { const s = RN.nearestS(T, x, z); RN.trackPoint(T, s, d, Q); return { type, s, d, x: Q.x, z: Q.z, y: up || Math.max(0, RN.groundY(T, s, d)), up: up || 0, off: 0 }; });
  };

  RN.giveItem = function (c, type) { if (c.item === type) c.itemCount = Math.min(3, c.itemCount + 1); else { c.item = type; c.itemCount = 1; } };

  RN.useItem = function (race, c) {
    if (!c.item || c.burst > 0 || c.wreckT > 0 || c.finished) return;
    const type = c.item, def = RN.itemsData[type];
    if (--c.itemCount <= 0) c.item = null;
    if (type === 'MG') { c.burst = def.shots; c.burstT = 0; }
    else {
      const x = c.x - Math.sin(c.h) * 4.4, z = c.z - Math.cos(c.h) * 4.4; RN.project(race.track, x, z, c.proj.i, PR);
      race.hazards.push({ id: ++hid, type, x, z, y: Math.max(0, RN.groundY(race.track, PR.s, PR.d)), s: PR.s, d: PR.d, radius: def.radius, owner: c, age: 0, life: def.life, rot: c.h });
    }
    RN.emit('use', { car: c, type });
  };

  function fire(race, c) {
    const def = RN.itemsData.MG, s = race.shots.find(q => !q.on); if (!s) return;
    let ang = c.h, best = .2; // leve ajuda de mira
    for (const o of race.all) {
      if (o === c || o.off || o.wreckT > 0 || Math.abs(o.y - c.y) > 3) continue; const dx = o.x - c.x, dz = o.z - c.z, d = Math.hypot(dx, dz); if (d > 70 || d < 3) continue;
      const t = d / def.speed, a = RN.wrapAngle(Math.atan2(dx + (o.vx - c.vx) * t, dz + (o.vz - c.vz) * t) - c.h);
      if (Math.abs(a) < Math.abs(best)) { best = a; ang = c.h + RN.clamp(a, -.12, .12); }
    }
    const side = c.burst % 2 ? .6 : -.6; ang += (race.rnd() - .5) * .025;
    s.on = true; s.owner = c; s.y = c.y; s.left = def.range; s.i = c.proj.i;
    s.x = c.x + Math.sin(c.h) * 2.4 - Math.cos(c.h) * side; s.z = c.z + Math.cos(c.h) * 2.4 + Math.sin(c.h) * side;
    s.vx = Math.sin(ang) * def.speed + c.vx * .6; s.vz = Math.cos(ang) * def.speed + c.vz * .6;
    RN.emit('shot', { car: c, x: s.x, z: s.z });
  }

  RN.stepCombat = function (race, dt) {
    const I = RN.itemsData, T = race.track;
    for (const c of race.all) {
      if (c.off) continue;
      if (c.burst > 0 && c.wreckT <= 0) { c.burstT -= dt; if (c.burstT <= 0) { c.burstT += I.MG.gap; fire(race, c); c.burst--; } }
      if (c.finished) continue;
      if (!c.cop) for (const p of race.pickups) {
        if (p.off > 0 || Math.abs(c.y - p.y) > (p.up ? 3.4 : 1.6) || Math.abs(p.x - c.x) > 4 || Math.abs(p.z - c.z) > 4 || (p.x - c.x) ** 2 + (p.z - c.z) ** 2 > 10.5) continue;
        p.off = p.type === 'CASH' ? 14 : 7;
        if (p.type === 'CASH') c.cash += race.cashValue || I.CASH.value; else if (p.type === 'NITRO_CELL') c.nitro = Math.min(c.stats.nitroCap, c.nitro + I.NITRO_CELL.amount); else RN.giveItem(c, p.type);
        RN.emit('pickup', { car: c, p });
      }
      if (c.wreckT > 0 || c.invuln > 0 || c.hazardCd > 0 || c.parked) continue;
      for (const h of race.hazards) {
        if (h.dead || c.y - h.y > .7 || c.y - h.y < -2 || (h.owner === c && h.age < 1.2) || (h.x - c.x) ** 2 + (h.z - c.z) ** 2 > (h.radius + .9) ** 2) continue;
        c.hazardCd = 1.2;
        if (h.type === 'OIL') { c.oilT = RN.tuning.oilTime; c.oilDir = race.rnd() < .5 ? -1 : 1; c.nitroT = 0; RN.emit('oiled', { car: c, by: h.owner }); }
        else { h.dead = true; c.vx *= .42; c.vz *= .42; c.nitroT = 0; c.spikeT = RN.tuning.spikeTime; c.yaw += (race.rnd() - .5) * 5; RN.damage(c, I.SPIKE.dmg, h.owner); RN.emit('mine', { car: c, by: h.owner, x: h.x, z: h.z }); }
        break;
      }
    }
    for (const p of race.pickups) if (p.off > 0) p.off -= dt;
    for (let k = race.hazards.length - 1; k >= 0; k--) { const h = race.hazards[k]; h.age += dt; if (h.dead || h.age > h.life) race.hazards.splice(k, 1); }
    for (const s of race.shots) {
      if (!s.on) continue;
      const steps = 2; for (let k = 0; k < steps && s.on; k++) {
        s.x += s.vx * dt / steps; s.z += s.vz * dt / steps; s.left -= I.MG.speed * dt / steps;
        if (s.left <= 0) { s.on = false; break; }
        for (const o of race.all) {
          if (o === s.owner || o.off || Math.abs(o.y - s.y) > 2.4 || (o.x - s.x) ** 2 + (o.z - s.z) ** 2 > 3.6) continue;
          s.on = false;
          if (o.invuln <= 0 && o.wreckT <= 0) { o.vx = o.vx * .90 + s.vx * .012; o.vz = o.vz * .90 + s.vz * .012; o.yaw += (race.rnd() - .5) * 2.6; o.shotN = (race.time - (o.shotAt || -9) < 1.6 ? o.shotN || 0 : 0) + 1; o.shotAt = race.time; const dead = o.wreckT > 0; RN.damage(o, I.MG.dmg * (s.owner && s.owner.isPlayer ? 1.35 : 1), s.owner);
            // rajada certeira faz o alvo rodar
            if (!dead && o.wreckT <= 0 && o.shotN >= (o.isPlayer ? 6 : 4) && o.oilT <= 0 && !o.parked) { o.shotN = 0; o.oilT = 1.25; o.oilDir = race.rnd() < .5 ? -1 : 1; o.nitroT = 0; RN.emit('spun', { car: o, by: s.owner }); } }
          RN.emit('hit', { car: o, by: s.owner, x: s.x, z: s.z, vx: s.vx, vz: s.vz }); break;
        }
        if (s.on) { RN.project(T, s.x, s.z, s.i, PR); s.i = PR.i; if (Math.abs(PR.d) > T.wall) { s.on = false; RN.emit('ricochet', { x: s.x, z: s.z }); } }
      }
    }
  };
})(window.RN);
;
/* ===== race.js ===== */
/* Modo "pista": largada, voltas, posições e chegada. Não conhece tela, som nem HUD. */
(function (RN) {
  'use strict';
  const G = { x: 0, z: 0, h: 0, i: 0 };

  /* Polícia: viaturas entram atrás de qualquer um da corrida; de vez em quando montam blitz à frente. */
  function police(race, dt) {
    const T = race.track, me = race.player, b1 = race.cops[2], b2 = race.cops[3], pd = RN.policeData, L = T.length;
    const put = (c, s, d, v, turn) => { RN.trackPoint(T, s, d, G); Object.assign(c, { x: G.x, z: G.z, h: G.h + (turn || 0), vx: Math.sin(G.h) * v, vz: Math.cos(G.h) * v, yaw: 0, y: Math.max(0, RN.groundY(T, G.s, d)), vy: 0, air: false, off: false, hp: 100, wreckT: 0, oilT: 0, spikeT: 0, invuln: 0, leaving: false, speed: v }); c.gy = c.y; RN.project(T, c.x, c.z, G.i, c.proj); c.lastS = c.proj.s; };
    const hunt = race.mode === 'fuga'; for (const k of race.chase) {
      const cop = race.cops[k], brain = race.copBrains[k];
      if (cop.off) {
        if (race.time < cop.next || me.finished) continue;
        // sorteia a vítima: qualquer corredor que ainda esteja na disputa
        const free = hunt ? [me].filter(c => !c.finished && !c.air) : race.cars.filter(c => !c.finished && !c.air && !race.cops.some(o => !o.off && o.prey === c)); if (!free.length) continue;
        const prey = (hunt || race.rnd() < .34) && free.includes(me) ? me : free[race.rnd() * free.length | 0]; let s = prey.proj.s - 60;
        for (let g = 0; g < 6 && RN.groundY(T, s, 0) < -5; g++) s -= 12;
        put(cop, s, prey.proj.d > 0 ? -4 : 4, Math.max(36, prey.speed + 6)); cop.prey = prey; cop.t = hunt ? 999 : pd.chase; RN.emit('police', { car: cop, prey });
      } else {
        cop.t -= dt; if (cop.t <= 0 || me.finished || cop.wreckT > 0) cop.leaving = true;
        if (!hunt && race.rnd() < dt * .35) { let best = cop.prey, bd = 1e9; for (const c of race.cars) { const d = RN.wrapDist(c.proj.s - cop.proj.s, L); if (!c.finished && d > -3 && d < bd && !race.cops.some(o => o !== cop && !o.off && o.prey === c)) { bd = d; best = c; } } cop.prey = best; }
        if (cop.wreckT <= 0 || cop.wreckT > .4) { RN.stepCop(brain, race, dt, cop.prey); RN.stepCar(cop, T, dt, true); }
        if (cop.leaving) { if (cop.wreckT > 0) cop.wreckT = Math.max(cop.wreckT, .5); if (Math.hypot(cop.x - me.x, cop.z - me.z) > (hunt ? 80 : 135)) { const mine = cop.prey === me; cop.off = true; cop.x = cop.z = 9999; cop.next = race.time + (hunt ? 5 + race.rnd() * 5 : pd.again[0] + race.rnd() * (pd.again[1] - pd.again[0])); if (mine && !hunt) RN.emit('policeGone', cop); } }
      }
    }
    if (!race.blitzDone && race.time > race.blitzAt && !me.finished) {
      for (const s of T.blitz) { const d = RN.wrapDist(s - me.proj.s, L); if (d < 230 || d > 560 || race.cars.some(c => { const q = RN.wrapDist(s - c.proj.s, L); return q > -20 && q < 120; })) continue;
        const side = race.rnd() < .5 ? -1 : 1; put(b1, s, side * 7, 0, 1.25 * side); put(b2, s + 7, side * 1.6, 0, 1.75 * side); b1.parked = b2.parked = true; race.blitzGap = -side * 6; race.blitzDone = true; race.blitzS = s; RN.emit('blitz', { s, side }); break; }
    }
    for (const c of [b1, b2]) if (!c.off && c.parked) {
      const k = Math.exp(-dt * 3.5); c.vx *= k; c.vz *= k; c.yaw *= k; c.x += c.vx * dt; c.z += c.vz * dt; c.h += c.yaw * dt; c.speed = Math.hypot(c.vx, c.vz); RN.project(T, c.x, c.z, c.proj.i, c.proj); if (c.wreckT > 0) c.wreckT = 1;
      if (RN.wrapDist(race.blitzS - me.proj.s, L) < -170) { c.off = true; c.x = c.z = 9999; }
    }
  }

  /* Depois da chegada ninguém dá volta de honra: cada um para no meio da galera e faz zerinho ou borrachão. */
  function party(race, c, dt) {
    const T = race.track, k = c.partyK, s1 = race.goal + 34 + k * 21, left = s1 - c.progress;
    if (!c.party) {
      c.input.nitro = c.input.item = false; if (left < c.speed * c.speed / 40 + 3) c.input.brake = true;
      if (left < 4 || (c.speed < 9 && left < 30)) { c.party = 1; c.partyT = 0; RN.trackPoint(T, c.proj.s, RN.clamp(c.proj.d, -4.6, 4.6), G); c.px = c.x; c.pz = c.z; c.qx = G.x; c.qz = G.z; c.pa = c.h; c.pd = k % 2 ? 1 : -1; c.nitroT = 0; RN.emit('party', c); }
      return false;
    }
    c.partyT += dt; const donut = k % 3 !== 2, w = c.pd * Math.min(3, c.partyT * 2.4), R = 3.3 * Math.min(1, c.partyT * .6); c.pa += (donut ? w : 0) * dt; const ox = c.x, oz = c.z;
    c.px += (c.qx - c.px) * Math.min(1, dt * 1.6); c.pz += (c.qz - c.pz) * Math.min(1, dt * 1.6);
    if (donut) { c.x = c.px + Math.cos(c.pa) * R; c.z = c.pz - Math.sin(c.pa) * R; c.h += RN.wrapAngle(c.pa + (c.pd > 0 ? Math.PI : 0) + c.pd * .55 - c.h) * Math.min(1, dt * 7); }
    else { c.h += Math.sin(c.partyT * 5) * dt * .5; }
    c.vx = (c.x - ox) / dt; c.vz = (c.z - oz) / dt; c.speed = donut ? 9 : 4; c.vl = donut ? 10 : 9; c.yaw = donut ? w : 0; c.y = c.gy = Math.max(0, RN.groundY(T, c.proj.s, c.proj.d)); c.air = false; c.steer = -c.pd; c.rpm = .75 + .2 * Math.sin(c.partyT * 7 + k); c.input.brake = false; c.boostT = 0;
    return true;
  }
  /* fuga: parado com viatura em volta, a barra enche; cheia, acabou */
  function arrest(race, dt) {
    const p = race.player; if (p.finished) return; let near = 0; for (const c of race.cops) if (!c.off && c.wreckT <= 0 && Math.hypot(c.x - p.x, c.z - p.z) < 13) near++;
    const stuck = near && p.speed < 12, b = race.bust; race.bust = RN.clamp(b + dt * (stuck ? .30 + near * .08 : -.10) + (p.wreckT > 0 && !race.wasWreck ? (near ? .35 : .2) : 0), 0, 1); race.wasWreck = p.wreckT > 0;
    if (b < .5 && race.bust >= .5) RN.emit('almost', p); if (race.bust >= 1) { race.caught = true; end(race, p); }
  }
  /* raspar em alguém que cruza a sua frente rende nitro; bater de lado é outra história */
  function crossing(race) {
    const T = race.track, p = race.player; if (!T.cross.length || p.finished) return; const X = p.lockT <= 0 && !p.air && RN.crossAt(T, p.proj.s, 0);
    if (!X) { if (race.nearC && p.crashT <= 0 && p.speed > 20 && p.wreckT <= 0) { p.nitro = Math.min(p.stats.nitroCap, p.nitro + .22); RN.emit('closeCall', p); } race.nearC = 0; return; }
    for (const c of race.all) if (c !== p && !c.off && !c.finished && c.speed > 10 && Math.abs(RN.wrapDist(c.proj.s - p.proj.s, T.length)) > 60 && Math.hypot(c.x - p.x, c.z - p.z) < 7.5) race.nearC = 1;
  }
  RN.on('crash', e => { const r = RN.gameState.race; if (r && !r.attract && r.track.cross && r.track.cross.length && e.power > .3 && Math.abs(Math.sin(e.a.h - e.b.h)) > .5 && r.track.cross.some(c => Math.hypot(c.x - e.x, c.z - e.z) < c.open + 5)) RN.emit('crossHit', e); });
  function end(race, p) { p.finished = true; p.partyK = 0; p.finishTime = race.time; race.over = true; race.goal = p.progress + 4; RN.emit('finish', { car: p, race }); }
  /* guerra: conta quem você quebrou; o relógio não perdoa */
  function war(race, dt) {
    const p = race.player; if (p.finished) return; if (!p.item && p.burst <= 0) { race.ammo += dt; if (race.ammo > 4) { race.ammo = 0; RN.giveItem(p, race.rnd() < .7 ? 'MG' : 'SPIKE'); } } else race.ammo = 0;
    /* ninguém foge da briga: quem está longe na frente espera, quem ficou para trás aperta */
    for (const c of race.cars) { if (c.isPlayer || c.cop) continue; if (!c.top0) c.top0 = c.topMul || 1; const d = c.progress - p.progress; c.topMul = c.top0 * (d > 60 ? .6 : d > 25 ? .84 : d < -90 ? 1.35 : d < -25 ? 1.14 : 1); }
    if (race.kills >= race.need) end(race, p); else if (race.time >= race.endAt) { race.failed = true; end(race, p); }
  }
  RN.on('wreck', e => { const r = RN.gameState.race || RN.simRace; if (r && r.mode === 'guerra' && e.by && e.by.isPlayer && !e.car.isPlayer && !e.car.cop && !r.over) { r.kills++; RN.emit('kill', { n: r.kills, need: r.need, car: e.car }); } });
  /* eliminação: a cada corte sai o último */
  function cut(race) {
    if (race.over || race.time < race.nextCut) return; race.nextCut += 16; const c = race.order[race.cars.length - 1]; c.cutAt = race.time; RN.emit('cut', { car: c, race });
    if (c.isPlayer) { end(race, c); return; }
    const k = race.cars.indexOf(c); race.cars.splice(k, 1); race.brains.splice(k, 1); race.outs.unshift(c); RN.emit('cutFx', { car: c, x: c.x, y: c.y, z: c.z }); for (const q of race.cops) if (q.prey === c) q.prey = race.player; c.off = true; c.x = c.z = 9999; c.input.nitro = false; c.nitroT = 0; c.burst = 0;
    race.order = race.cars.slice().sort((a, b) => b.progress - a.progress).concat(race.outs); race.order.forEach((q, i) => { q.place = i + 1; });
    if (race.cars.length === 1) end(race, race.player);
  }
  RN.on('wreck', e => { if (e.car.cop && e.by && !e.by.cop) { e.by.cash += RN.policeData.reward; RN.emit('copDown', { car: e.car, by: e.by }); } });

  RN.modes.pista = {
    create(track, opts) {
      const rnd = RN.rng(opts.seed || (Math.random() * 1e9 | 0));
      const race = { track, rnd, laps: track.end ? 1 : opts.laps || track.def.laps || 3, goal: 0, time: 0, count: 3.6, phase: opts.attract ? 'race' : 'countdown', attract: !!opts.attract, cars: [], brains: [], order: [], player: null, results: null, beep: 4 };
      const list = (opts.rivals || RN.rivalsData).map(r => ({ who: r, skill: r.skill, wits: r.wits }));
      list.push({ who: opts.player || RN.playerData, player: true, skill: .97, wits: .7 }); // jogador larga em último
      list.forEach((e, k) => {
        const c = RN.createCar(k, e.who, !!e.player), s = -7 - k * 7.5, d = k % 2 ? 3.4 : -3.4;
        RN.trackPoint(track, s, d, G); c.nitro = c.stats.nitroCap * .55; c.hp = c.stats.hp0; c.x = G.x; c.z = G.z; c.h = G.h; RN.project(track, c.x, c.z, G.i, c.proj);
        c.lastS = c.proj.s; c.progress = s; race.cars.push(c);
        const b = RN.createBrain(c, track, e.skill, e.wits, rnd); c.topMul = e.player ? 1 : c.topMul; race.brains.push(b);
        if (e.player) { race.player = c; RN.giveItem(c, 'MG'); } else if (e.wits > .5) RN.giveItem(c, k % 2 ? 'OIL' : 'MG');
      });
      // polícia: 1 perseguidora + 2 para a blitz, guardadas fora da pista até a hora
      race.mode = opts.mode || ''; if (race.mode === 'elimina') { race.laps = 99; race.nextCut = 30; race.outs = []; } race.bust = 0; if (race.mode === 'guerra') { race.laps = 99; race.need = opts.need || 3; race.kills = 0; race.endAt = opts.endAt || 100; race.ammo = 0; }
      race.cops = (race.mode === 'fuga' ? [0, 1, 2, 3, 4] : [0, 1, 2, 3]).map(k => { const c = RN.createCar(10 + k, { name: 'Polícia', carData: RN.policeCar, color: 0xf2f4f7, glow: 0x3355ff }, false); c.cop = true; c.off = true; c.x = c.z = 9999; return c; });
      race.all = race.cars.concat(race.cops); race.chase = race.mode === 'fuga' ? [0, 1, 4].slice(0, opts.cops || 2) : [0, 1].slice(0, opts.cops || 2); race.copBrains = race.cops.map(c => RN.createBrain(c, track, 1, .5, rnd)); race.copMax = opts.cops || 2; race.blitzGap = 0; race.blitzDone = false;
      const pd = RN.policeData; race.cops.forEach((c, k) => { c.next = pd.first[0] + rnd() * (pd.first[1] - pd.first[0]) + (k % 2) * 13; }); race.blitzAt = 48 + rnd() * 30; if (race.mode === 'fuga') { race.cops.forEach((c, k) => { c.next = 4 + k * 5; }); race.blitzAt = 16; }
      race.goal = race.mode === 'elimina' || race.mode === 'guerra' ? 1e9 : track.end || race.laps * track.length;
      if (opts.head) for (const c of race.cars) if (!c.isPlayer) { const s = opts.head; RN.trackPoint(track, s, c.proj.d, G); c.x = G.x; c.z = G.z; c.h = G.h; RN.project(track, c.x, c.z, G.i, c.proj); c.lastS = c.proj.s; c.progress = s; }
      race.order = race.cars.slice(); race.order.forEach((c, k) => { c.place = k + 1; });
      RN.initCombat(race);
      if (race.attract) race.cars.forEach((c, k) => { RN.trackPoint(track, 300 - k * 11, c.proj.d, G); c.x = G.x; c.z = G.z; c.h = G.h; RN.project(track, c.x, c.z, G.i, c.proj); c.lastS = c.proj.s; c.progress = 300 - k * 11; c.vx = Math.sin(c.h) * 40; c.vz = Math.cos(c.h) * 40; c.y = Math.max(0, RN.groundY(track, c.proj.s, c.proj.d)); });
      return race;
    },

    step(race, dt, input) {
      if (race.phase === 'countdown') {
        race.count -= dt; const n = Math.ceil(race.count);
        if (n < race.beep && n <= 3) { race.beep = n; if (n > 0) RN.emit('count', n); }
        if (race.count <= 0) { race.phase = 'race'; race.cars.forEach(c => { c.lapStart = 0; }); RN.emit('go', race); }
      }
      const racing = race.phase !== 'countdown';
      if (racing) race.time += dt;
      race.cars.forEach((c, k) => {
        const auto = !c.isPlayer || c.finished || race.attract || race.autopilot;
        if (auto && racing) RN.stepBrain(race.brains[k], race, dt);
        else if (c.isPlayer) { c.input.steer = input.steer; c.input.brake = input.brake; c.input.nitro = racing && input.nitro; c.input.item = racing && input.item; }
        if (c.finished) { c.input.nitro = false; c.input.item = false; }
        if (racing && c.input.item) { RN.useItem(race, c); if (c.isPlayer && !auto) input.item = false; }
        if (c.finished && !race.attract && party(race, c, dt)) return;
        RN.stepCar(c, race.track, dt, racing);
      });
      if (!racing) return;
      if (!race.attract) police(race, dt);
      RN.collideCars(race.all.filter(c => !c.off));
      RN.stepCombat(race, dt);
      const L = race.track.length;
      for (const c of race.cars) {
        if (c.finished) continue; const done = !race.attract && c.progress >= race.goal, lap = Math.max(1, Math.floor(c.progress / L) + 1);
        if (done || lap > c.lap) {
          const t = race.time - c.lapStart; c.lapTimes.push(t); c.lapStart = race.time; c.lap = lap; if (race.attract) continue;
          if (done) { c.finished = true; c.partyK = race.done || 0; race.done = c.partyK + 1; c.finishTime = race.time; c.lap = race.laps; RN.emit('finish', { car: c, race }); }
          else RN.emit('lap', { car: c, lap, time: t, last: lap === race.laps });
        }
      }
      crossing(race); if (race.mode === 'fuga') arrest(race, dt); if (race.mode === 'guerra') war(race, dt);
      if (race.over) { if (race.caught || race.failed) { race.order = race.cars.filter(c => !c.isPlayer).concat(race.player); race.order.forEach((c, k) => { c.place = k + 1; }); } else if (race.mode === 'guerra') { race.order = [race.player].concat(race.cars.filter(c => !c.isPlayer)); race.order.forEach((c, k) => { c.place = k + 1; }); } return; }
      if (race.mode === 'elimina') { race.order = race.cars.slice().sort((a, b) => b.progress - a.progress).concat(race.outs); race.order.forEach((c, k) => { c.place = k + 1; }); cut(race); return; }
      race.order.sort((a, b) => (a.finished && b.finished) ? a.finishTime - b.finishTime : a.finished ? -1 : b.finished ? 1 : b.progress - a.progress);
      race.order.forEach((c, k) => { c.place = k + 1; });
    },

    result(race) {
      const p = race.player, L = race.track.length;
      return {
        place: p.place, time: p.finishTime, best: Math.min(...p.lapTimes), cash: p.cash, prize: RN.prizes[p.place - 1],
        table: race.order.map(c => ({ name: c.who.name, car: c.data.name, color: c.who.color, me: c.isPlayer, gap: c.finished ? c.finishTime - race.order[0].finishTime : null, left: c.finished ? 0 : race.laps * L - c.progress }))
      };
    }
  };
})(window.RN);
;
/* ===== drag.js ===== */
/* Arrancada: 1 contra 1 em linha reta. Só importam a largada e o ponto certo de cada troca de marcha. */
(function (RN) {
  'use strict';
  const C = RN.clamp, G = { x: 0, z: 0, h: 0, i: 0 };
  const gearTop = (S, i) => S.top * 1.10 * Math.pow(i / S.gears, .78);
  const torque = r => (r < .15 ? .62 : r < .84 ? .62 + .55 * (r - .15) / .69 : r < 1 ? 1.17 - .55 * (r - .84) / .16 : 0);
  /* força do motor na marcha g com o giro em r */
  const pull = (S, g, r) => S.accel * 1.18 * torque(r) * (1.42 - .62 * (g - 1) / (S.gears - 1)) * (1 - Math.pow(r * gearTop(S, g) / (S.top * 1.16), 2) * .8);
  /* o verde é medido em tempo de reação, não em tamanho: marcha curta sobe rápido e ganha um verde maior. RN.level.tap = segundos de verde */
  RN.dragZones = (S, g, z) => { g = C(g || 1, 1, Math.max(1, S.gears - 1)); const w = C(pull(S, g, .93) / gearTop(S, g) * (RN.level.tap || .19) * (z ? z.k : 1), .072, .28), hi = z ? z.hi : .965, a = hi - w; return { launch: [.58, .80], near: [.50, .88], shift: [a, hi], good: Math.max(.40, a - .085), top: .985 }; };
  /* ponteiro na linha: motor vivo, com o pé do piloto. O compasso, a hora de entrar no verde e o tremor mudam a cada largada */
  RN.dragNeedle = (d, t) => { const p = d.ph + d.w * (t || 0); return .56 + .34 * Math.sin(p) + .030 * Math.sin(p * 2.7 + d.q); };
  /* tempo que o carro faz nos 400 m se tudo sair certo: serve para achar rival parelho */
  const memo = {};
  RN.dragTime = S => { const k = [S.top, S.accel, S.gears, S.shift].map(v => v.toFixed(3)).join(); if (memo[k]) return memo[k]; let v = 0, x = 0, t = .25, g = 1, cut = 0, kick = .55; const h = 1 / 90; while (x < 400 && t < 40) { const vt = gearTop(S, g), r = v / vt; cut -= h; kick -= h; if (g < S.gears && r > .95 && cut <= 0) { g++; cut = S.shift * .55; kick = .42; } const a = r >= 1 ? 0 : cut > 0 ? 0 : pull(S, g, r) + (kick > 0 ? 9 : 0); v += a * h; x += v * h; t += h; } return (memo[k] = t); };
  /* potência de um carro da rua que faz esse tempo nos 400 m */
  const pm = {}; RN.dragPi = t => { if (pm[t]) return pm[t]; let a = 10, b = 990; for (let i = 0; i < 13; i++) { const m = (a + b) / 2; if (RN.dragTime(RN.statsFromPI(m, 'limpo')) < t) b = m; else a = m; } return (pm[t] = Math.round((a + b) / 2)); };

  RN.modes.arrancada = {
    create(track, o) {
      const rnd = RN.rng(o.seed || 1), race = { drag: true, track, rnd, laps: 1, goal: o.dist || 400, time: 0, count: 3.6, phase: 'countdown', attract: false, cars: [], cops: [], pickups: [], hazards: [], shots: [], brains: [], player: null, light: 0, wait: 2.6 + rnd() * .9, stage: 0, green: false, msg: '' };
      [[o.player, true, 3.3], [o.rival, false, -3.3]].forEach(([who, me, d], k) => {
        const c = RN.createCar(k, who, me); RN.trackPoint(track, 0, d, G); Object.assign(c, { x: G.x, z: G.z, h: G.h, nitro: 0, lane: d, progress: 0 }); RN.project(track, c.x, c.z, G.i, c.proj); c.lastS = c.proj.s;
        c.dr = { rpm: .3, gear: 1, cut: 0, bog: 0, bogK: 1, kick: 0, gone: false, react: 0, perfect: 0, shifts: 0, foul: 0, hold: 0, ph: rnd() * 6 }; if (me) { const d = c.dr; d.w = (RN.level.beat || 2.7) * (.86 + rnd() * .30); d.q = rnd() * 6; d.ph = .06 - d.w * (race.wait + .06 + rnd() * .34); d.z = []; for (let g = 1; g < 8; g++) d.z[g] = { hi: Math.min(.983, Math.max(.905 + rnd() * .078, Math.pow((g - 1) / g, .78) * .97 + .11 + rnd() * .01)), k: .86 + rnd() * .32 }; } c.dr.sp = rnd() * 6; race.cars.push(c); if (me) race.player = c;
      });
      const sk = C((o.skill === undefined ? .8 : o.skill) + (rnd() - .5) * .12, .2, .97), v = race.cars[1].dr; v.rt = .20 + (1 - sk) * .55 + rnd() * .10; v.lq = sk + (rnd() - .5) * .35; v.err = (1 - sk) * .16; race.all = race.cars.slice(); race.order = race.cars.slice(); return race;
    },
    /* botão único: larga e depois troca de marcha */
    press(race) {
      const c = race.player, d = c.dr; if (c.finished) return;
      if (!d.gone) { if (d.foul) return; if (!race.green) { d.foul = 1; d.hold = 1.1; RN.emit('dragMsg', { t: 'QUEIMOU A LARGADA!', k: 0 }); return; } launch(race, c, d.rpm); }
      else if (d.cut <= 0 && d.gear < c.stats.gears) shift(race, c);
    },
    step(race, dt) {
      if (race.phase === 'countdown') {
        race.wait -= dt; const st = race.wait > 1.5 ? 0 : race.wait > 1 ? 1 : race.wait > .5 ? 2 : race.wait > 0 ? 3 : 4; if (st !== race.stage) { race.stage = st; RN.emit(st === 4 ? 'go' : 'count', st === 4 ? race : 4 - st); }
        if (race.wait <= 0) { race.phase = 'race'; race.green = true; race.time = 0; }
      } else race.time += dt;
      for (const c of race.cars) {
        const d = c.dr, S = c.stats; c.air = false;
        if (!d.gone) { // giro subindo e descendo na linha
          d.ph += dt * (c.isPlayer ? d.w : 5); d.rpm = c.isPlayer ? RN.dragNeedle(d) : .56 + .40 * Math.sin(d.ph); c.rpm = d.rpm; c.speed = 0; if (race.green && !c.isPlayer && race.time >= d.rt) launch(race, c, d.lq > .82 ? .70 : d.lq > .55 ? .55 : .90); if (d.hold > 0 && race.green) { d.hold -= dt; if (d.hold <= 0) launch(race, c, .3); } continue;
        }
        d.cut = Math.max(0, d.cut - dt); d.bog = Math.max(0, d.bog - dt); d.kick = Math.max(0, d.kick - dt); const vt = gearTop(S, d.gear), r = c.speed / vt; d.rpm = C(r, 0, 1.03);
        let a = 0; if (c.finished) a = -11; else if (d.cut <= 0) { a = S.accel * 1.18 * torque(r) * (1.42 - .62 * (d.gear - 1) / (S.gears - 1)) * (1 - Math.pow(c.speed / (S.top * 1.16), 2) * .8); if (d.bog > 0) a *= d.bogK; if (d.gear < 3) a *= 1 + (d.gear === 1 ? .20 : .10) * Math.sin(race.time * 8.5 + d.sp); if (d.kick > 0) a += 9; } if (r >= 1) { a = Math.min(a, 0); d.over = (d.over || 0) + dt; }
        c.speed = Math.max(0, c.speed + a * dt); if (c.finished && c.speed < 1) c.speed = 0; c.progress += c.speed * dt; RN.trackPoint(race.track, c.progress, c.lane, G); c.x = G.x; c.z = G.z; c.h = G.h + (d.bog > 0 && !c.finished ? Math.sin(race.time * 22 + c.id) * .018 : 0); c.vx = Math.sin(G.h) * c.speed; c.vz = Math.cos(G.h) * c.speed; c.vf = c.speed; c.vl = d.bog > 0 && d.bogK > .5 && race.time < 2 ? 8 : 0; c.proj.i = G.i; c.proj.s = c.progress; c.proj.d = c.lane; c.rpm = d.rpm; c.gear = d.gear; c.input.brake = c.finished; c.y = c.gy = 0; c.boostT = d.kick;
        if (!c.isPlayer && !c.finished && d.cut <= 0 && d.gear < S.gears) { if (d.tg === undefined) d.tg = .955 - Math.abs(race.rnd() + race.rnd() - 1) * d.err * 2.2 + (race.rnd() < d.err ? .06 : 0); if (r >= Math.min(d.tg, 1)) { if (d.tg <= 1 || (d.over || 0) > .15) { shift(race, c); d.tg = undefined; d.over = 0; } } }
        if (!c.finished && c.progress >= race.goal) { c.finished = true; c.finishTime = race.time; c.lapTimes = [race.time]; if (!race.winner) race.winner = c; RN.emit('dragEnd', { car: c, race }); }
      }
      race.order.sort((a, b) => (a.finished && b.finished ? a.finishTime - b.finishTime : b.progress - a.progress)); race.order.forEach((c, k) => { c.place = k + 1; });
    }
  };
  function launch(race, c, rpm) {
    const d = c.dr, Q = RN.dragZones(c.stats, 1), Z = Q.launch; d.gone = true; d.react = race.time; let t, k;
    if (rpm >= Z[0] && rpm <= Z[1]) { d.kick = .55; t = 'LARGADA PERFEITA!'; k = 2; d.perfect++; } else if (!d.foul && rpm >= Q.near[0] && rpm <= Q.near[1]) { d.kick = .16; t = 'BOA LARGADA'; k = 1; } else if (rpm < Z[0]) { d.bog = .95; d.bogK = .45; t = 'GIRO BAIXO'; k = 0; } else { d.bog = .95; d.bogK = .58; t = 'PATINOU!'; k = 0; }
    if (d.foul) { t = 'SAIU ATRASADO'; k = 0; } d.gear = 1; RN.emit('launch', c); if (c.isPlayer) RN.emit('dragMsg', { t: t + '  ' + d.react.toFixed(2).replace('.', ',') + ' s', k });
  }
  function shift(race, c) {
    const d = c.dr, r = c.speed / gearTop(c.stats, d.gear), Z = RN.dragZones(c.stats, d.gear, d.z && d.z[d.gear]), edge = r > Z.top && (d.over || 0) < .13; let t, k; d.shifts++;
    if (r >= Z.shift[0] && r <= Z.shift[1]) { const m = 1 - Math.abs(r - (Z.shift[0] + Z.shift[1]) / 2) / ((Z.shift[1] - Z.shift[0]) / 2); d.kick = .32 + .15 * m; t = m > .55 ? 'NA VEIA!' : 'NO VERDE'; k = 2; d.perfect++; } else if (edge || (r >= Z.good && r <= Z.top)) { t = edge ? 'NO LIMITE' : 'QUASE'; k = 1; } else if (r < Z.good) { d.bog = .45; d.bogK = .55; t = 'CEDO DEMAIS'; k = 0; } else { d.bog = .30; d.bogK = .6; t = 'PASSOU DO PONTO'; k = 0; }
    d.gear++; d.cut = c.stats.shift * (k === 2 ? .55 : 1); d.over = 0; RN.emit('shift', c); if (k === 2) RN.emit('exitBoost', c); if (c.isPlayer) RN.emit('dragMsg', { t, k });
  }
})(window.RN);
;
/* ===== parts.js ===== */
/* Catálogo: montadoras, carros, peças e regras de compatibilidade. Só dados e contas, sem tela. */
(function (RN) {
  'use strict';
  const C = RN.clamp, lerp = RN.lerp;

  RN.brands = {
    VER: { name: 'Vértice', tag: 'Popular nacional', color: '#3fa7ff' },
    BRA: { name: 'Brasa', tag: 'V8 nacional', color: '#ff6a2b' },
    KUR: { name: 'Kuro', tag: 'Japonesa', color: '#ff3b5c' },
    KRI: { name: 'Krieg', tag: 'Alemã', color: '#c9d2dc' },
    LUP: { name: 'Lupo', tag: 'Italiana', color: '#ffd23d' },
    UNI: { name: 'Universal', tag: 'Serve em todas', color: '#8fe3b0' }
  };

  /* cofre = tamanho do motor que cabe (1 a 3) · aro = [mín, máx] · nos = maior garrafa que cabe */
  RN.garageCars = {
    rato:     { brand: 'VER', name: 'Rato 94', price: 4500, kg: 860, cofre: 1, aro: [13, 15], nos: 2, aero: .985, grip: 36, stock: ['VER1', 'cx-VER-4', 'rua', 13, 'fr1'], about: 'Barato, leve e honesto. Todo mundo começou num desses.',
      shape: { len: 4.35, wid: 2.2, nose: .64, deck: .8, roof: 1.32, cab0: -1.85, cab1: .75, wing: 0, scoop: 0, stripe: 0 } },
    jagunco:  { brand: 'BRA', name: 'Jagunço 76', price: 6200, kg: 1330, cofre: 2, aro: [14, 16], nos: 3, aero: .94, grip: 34.5, stock: ['BRA1', 'cx-BRA-4', 'rua', 14, 'fr1'], about: 'Picape bruta. Pesada na curva, mas aceita V8.',
      shape: { len: 5.3, wid: 2.4, nose: .78, deck: .82, roof: 1.42, cab0: -.55, cab1: 1.0, wing: 0, scoop: 0, stripe: 0, bed: 1 } },
    brasao:   { brand: 'VER', name: 'Brasão 98', price: 9800, kg: 1040, cofre: 2, aro: [14, 16], nos: 2, aero: 1, grip: 37.5, stock: ['VER2', 'cx-VER-5', 'rua', 14, 'fr1'], about: 'Sedã discreto com cofre para motor turbo.',
      shape: { len: 4.95, wid: 2.28, nose: .66, deck: .76, roof: 1.3, cab0: -1.45, cab1: .9, wing: 0, scoop: 0, stripe: 0 } },
    kuro200:  { brand: 'KUR', name: 'Kuro 200', price: 17500, kg: 1130, cofre: 2, aro: [15, 17], nos: 3, aero: 1.015, grip: 40, stock: ['KUR1', 'cx-KUR-5', 'rua', 15, 'fr2'], about: 'Traseira solta, ótimo de drift.',
      shape: { len: 4.9, wid: 2.3, nose: .56, deck: .66, roof: 1.2, cab0: -1.25, cab1: .95, wing: 1, scoop: 0, stripe: 0 } },
    k3:       { brand: 'KRI', name: 'Krieg K3', price: 22000, kg: 1280, cofre: 2, aro: [15, 17], nos: 2, aero: 1.02, grip: 41, stock: ['KRI1', 'cx-KRI-5', 'rua', 15, 'fr2'], about: 'Estável e bom de freio. Peça cara.',
      shape: { len: 4.85, wid: 2.32, nose: .63, deck: .74, roof: 1.25, cab0: -1.4, cab1: .85, wing: 1, scoop: 0, stripe: 0 } },
    valkyrie: { brand: 'BRA', name: 'Valkyrie 72', price: 28000, kg: 1480, cofre: 3, aro: [15, 18], nos: 4, aero: .975, grip: 38, stock: ['BRA2', 'cx-BRA-5', 'rua', 15, 'fr2'], about: 'Muscle com cofre enorme. Arranca o asfalto.',
      shape: { len: 5.25, wid: 2.42, nose: .68, deck: .74, roof: 1.22, cab0: -1.5, cab1: .55, wing: 0, scoop: 1, stripe: 2 } },
    vipera:   { brand: 'LUP', name: 'Vipera GT', price: 46000, kg: 1070, cofre: 2, aro: [16, 18], nos: 3, aero: 1.035, grip: 43, stock: ['LUP1', 'cx-LUP-5', 'esporte', 16, 'fr3'], about: 'Italiana nervosa. Freia tarde e gruda na curva.',
      shape: { len: 4.5, wid: 2.32, nose: .56, deck: .74, roof: 1.18, cab0: -1.6, cab1: .8, wing: 2, scoop: 1, stripe: 1 } },
    apex:     { brand: 'KUR', name: 'Apex R9', price: 74000, kg: 1250, cofre: 3, aro: [17, 19], nos: 4, aero: 1.05, grip: 44, stock: ['KUR3', 'cx-KUR-6', 'esporte', 17, 'fr3'], about: 'Base perfeita para motor biturbo.',
      shape: { len: 4.85, wid: 2.38, nose: .5, deck: .68, roof: 1.12, cab0: -1.2, cab1: 1.05, wing: 2, scoop: 0, stripe: 1 } },
    rs:       { brand: 'KRI', name: 'Krieg RS', price: 118000, kg: 1370, cofre: 3, aro: [17, 19], nos: 3, aero: 1.07, grip: 45.5, stock: ['KRI3', 'cx-KRI-6', 'esporte', 18, 'fr3'], about: 'Reina na chuva e na serra.',
      shape: { len: 4.8, wid: 2.44, nose: .52, deck: .62, roof: 1.14, cab0: -1.55, cab1: .8, wing: 2, scoop: 0, stripe: 0 } },
    eclipse:  { brand: 'LUP', name: 'Eclipse X', price: 210000, kg: 1230, cofre: 3, aro: [18, 20], nos: 4, aero: 1.1, grip: 46.5, stock: ['LUP3', 'cx-LUP-6', 'esporte', 19, 'fr4'], about: 'Hipercarro. Quem tem não conta como conseguiu.',
      shape: { len: 4.9, wid: 2.5, nose: .44, deck: .66, roof: 1.04, cab0: -.9, cab1: 1.15, wing: 2, scoop: 1, stripe: 1 } }
  };
  /* só existe um: o carro do King. Não está à venda. */
  RN.garageCars.soberano = { brand: 'LUP', name: 'Soberano', price: 420000, kg: 1260, cofre: 3, aro: [19, 20], nos: 4, aero: 1.12, grip: 47.5, stock: ['LUP4', 'cx-LUP-7', 'slick', 20, 'fr4'], about: 'Um só no mundo. Era do King.', shape: { len: 5.0, wid: 2.5, nose: .5, deck: .7, roof: 1.12, cab0: -1.3, cab1: .9, wing: 0, scoop: 0, stripe: 0 } };
  RN.carOrder = ['rato', 'jagunco', 'brasao', 'kuro200', 'k3', 'valkyrie', 'vipera', 'apex', 'rs', 'eclipse'];

  RN.slots = { motor: 'Motor', cambio: 'Câmbio', pneu: 'Rodas e pneus', freio: 'Freios', nitro: 'Nitro', chassi: 'Reforço' };
  const P = RN.partsCatalog = {}, add = (id, o) => { o.id = id; P[id] = o; };

  // motores: [cv, tamanho, preço, nome]
  const MOT = {
    VER: [[72, 1, 900, '1.0 8v'], [118, 1, 2400, '1.6 16v'], [178, 2, 6200, '1.8 Turbo'], [255, 2, 14500, '2.0 Turbo forjado'], [330, 2, 29000, '2.0 Turbo de pista']],
    BRA: [[140, 2, 1900, '4.1 seis em linha'], [215, 2, 5400, 'V8 5.0'], [310, 3, 13500, 'V8 5.7'], [430, 3, 30000, 'V8 6.2 Compressor'], [560, 3, 60000, 'V8 7.0 Compressor']],
    KUR: [[155, 2, 3900, '2.0 16v'], [235, 2, 9800, '2.0 Turbo'], [345, 3, 23000, '2.6 Biturbo'], [470, 3, 48000, '3.0 Biturbo'], [600, 3, 88000, '3.0 Biturbo de pista']],
    KRI: [[185, 2, 5600, '2.5 seis em linha'], [270, 2, 14000, '3.0 Turbo'], [400, 3, 34000, 'V8 4.0'], [545, 3, 76000, 'V8 4.4 Biturbo']],
    LUP: [[240, 2, 9500, '1.8 Turbo'], [320, 2, 22000, '2.0 Turbo'], [490, 3, 60000, 'V8 4.5'], [640, 3, 125000, 'V10 5.2']]
  };
  for (const b in MOT) MOT[b].forEach(([cv, size, price, n], i) => add(b + (i + 1), { slot: 'motor', brand: b, name: n, cv, size, price, tier: i + 1 }));
  // câmbios: limite de potência e tempo de troca. Sempre automáticos.
  const FAT = { VER: 1, BRA: 1.05, KUR: 1.25, KRI: 1.45, LUP: 1.7 };
  for (const b in FAT) for (const [g, max, price, shift] of [[4, 150, 750, .30], [5, 290, 2900, .21], [6, 460, 8800, .13], [7, 720, 22000, .07]]) add('cx-' + b + '-' + g, { slot: 'cambio', brand: b, name: 'Automático ' + g + ' marchas', gears: g, max, shift, price: Math.round(price * FAT[b] / 50) * 50, tier: g - 3 });
  // pneus: universais, mas cada um tem aro e composto
  RN.compounds = {
    rua:     { name: 'Rua',     price: 480,  seco: 1,    chuva: .84, neve: .66, wear: 7,  tip: 'Dura bastante, faz de tudo mais ou menos.' },
    esporte: { name: 'Esporte', price: 1500, seco: 1.09, chuva: .80, neve: .60, wear: 9,  tip: 'Gruda no seco.' },
    slick:   { name: 'Slick',   price: 4200, seco: 1.17, chuva: .64, neve: .50, wear: 14, tip: 'Só no seco. Na chuva vira sabão.' },
    chuva:   { name: 'Chuva',   price: 1300, seco: .94,  chuva: .99, neve: .74, wear: 9,  tip: 'Canaletas fundas. Gasta rápido no seco.' },
    neve:    { name: 'Neve',    price: 1400, seco: .87,  chuva: .85, neve: .94, wear: 9,  tip: 'Cravos para gelo e neve.' }
  };
  for (const k in RN.compounds) for (let r = 13; r <= 20; r++) { const c = RN.compounds[k]; add('pn-' + k + '-' + r, { slot: 'pneu', brand: 'UNI', name: c.name + ' aro ' + r, comp: k, aro: r, price: Math.round(c.price * (1 + (r - 13) * .16) / 10) * 10, tier: r - 12 }); }
  [[1, 'Pastilha comum', 13, 21, 320], [2, 'Disco ventilado', 14, 24, 1400], [3, 'Disco esportivo', 16, 27.5, 5600], [4, 'Carbono-cerâmica', 18, 31, 18000]].forEach(([t, n, aro, v, price]) => add('fr' + t, { slot: 'freio', brand: 'UNI', name: n, aroMin: aro, brake: v, price, tier: t }));
  [[1, 'Garrafa 1 L', .5, 850], [2, 'Garrafa 2 L', 1, 2700], [3, 'Kit duplo 3 L', 1.5, 7200], [4, 'Kit duplo 4 L', 2, 16500]].forEach(([t, n, cap, price]) => add('no' + t, { slot: 'nitro', brand: 'UNI', name: n, cap, price, tier: t }));
  [[1, 'Barra de reforço', 1.15, 25, 950], [2, 'Gaiola parcial', 1.35, 50, 3400], [3, 'Blindagem leve', 1.65, 90, 8600]].forEach(([t, n, armor, kg, price]) => add('bl' + t, { slot: 'chassi', brand: 'UNI', name: n, armor, kg, price, tier: t }));

  /* ---- peças e carros com dono: estado (0-100) e teto (até onde o conserto chega) ---- */
  let uid = 1; RN.setUid = n => { uid = Math.max(uid, n); }; RN.getUid = () => uid;
  RN.newPart = (id, est, teto) => ({ u: uid++, id, est: est === undefined ? 100 : est, teto: teto === undefined ? 100 : teto });
  RN.newCar = (id, est, color) => { const c = RN.garageCars[id], s = c.stock, e = est === undefined ? 100 : est, v = () => C(Math.round(e), 12, 100), t = e >= 100 ? 100 : C(Math.round(e + 22), 40, 95);
    return { u: uid++, id, est: Math.round(e), teto: t, color: color === undefined ? 0xc9ccd2 : color, wins: 0, races: 0, parts: { motor: RN.newPart(s[0], v(), t), cambio: RN.newPart(s[1], v(), t), pneu: RN.newPart('pn-' + s[2] + '-' + s[3], v(), 100), freio: RN.newPart(s[4], v(), t), nitro: null, chassi: null } }; };

  /* Devolve null se serve, ou o motivo de não servir. warn = serve, mas com ressalva. */
  RN.fits = function (car, part) {
    const G = RN.garageCars[car.id], p = P[part.id || part], cur = k => car.parts[k] && P[car.parts[k].id];
    if (p.brand !== 'UNI' && p.brand !== G.brand) return 'Peça ' + RN.brands[p.brand].name + '. Seu ' + G.name + ' é ' + RN.brands[G.brand].name + '.';
    if (p.slot === 'motor' && p.size > G.cofre) return 'Motor grande demais para o cofre do ' + G.name + '.';
    if (p.slot === 'pneu') { if (p.aro < G.aro[0] || p.aro > G.aro[1]) return 'Seu ' + G.name + ' aceita aro ' + G.aro[0] + ' a ' + G.aro[1] + '.'; const f = cur('freio'); if (f && p.aro < f.aroMin) return 'O freio atual pede aro ' + f.aroMin + ' ou maior.'; }
    if (p.slot === 'freio') { const r = cur('pneu'); if (p.aroMin > G.aro[1]) return 'Precisa de aro ' + p.aroMin + '. Não cabe no ' + G.name + '.'; if (r && r.aro < p.aroMin) return 'Troque antes a roda: precisa de aro ' + p.aroMin + ' ou maior.'; }
    if (p.slot === 'nitro' && p.tier > G.nos) return 'Não há espaço para essa garrafa no ' + G.name + '.';
    return null;
  };
  RN.warns = function (car, part) {
    const p = P[part.id || part], cur = k => car.parts[k] && P[car.parts[k].id];
    if (p.slot === 'motor') { const x = cur('cambio'); if (x && p.cv > x.max) return 'Seu câmbio aguenta ' + x.max + ' cv. Vai patinar e quebrar.'; }
    if (p.slot === 'cambio') { const m = cur('motor'); if (m && m.cv > p.max) return 'Aguenta só ' + p.max + ' cv e seu motor tem ' + m.cv + '.'; }
    return null;
  };

  /* ---- do carro montado para a física ---- */
  const R = RN.ranges = { top: [40.5, 59.5], accel: [13, 24.5], grip: [34, 54], brake: [20, 31] };
  const CLS = [['E', 0], ['D', 215], ['C', 345], ['B', 495], ['A', 660], ['S', 820]];
  RN.classes = CLS.map(c => c[0]);
  RN.classOf = pi => { let k = 'E'; for (const [n, v] of CLS) if (pi >= v) k = n; return k; };
  RN.piOf = s => { const n = k => (s[k] - R[k][0]) / (R[k][1] - R[k][0]); return Math.round(C(100 + 900 * (.42 * n('top') + .22 * n('accel') + .28 * n('grip') + .08 * n('brake')), 50, 999)); };
  RN.statsFromPI = function (pi, w) { const t = (pi - 100) / 900, o = { nitro: 1, armor: 1 + t * .3, mass: 1, gears: pi > 650 ? 6 : 5, shift: .2 - t * .1, nitroCap: C(.6 + t * 1.1, .5, 1.7) }; for (const k in R) o[k] = lerp(R[k][0], R[k][1], t); o.grip *= w === 'neve' ? .80 : w === 'chuva' ? .92 : 1; return o; };
  RN.carStats = function (car, weather) {
    const G = RN.garageCars[car.id], q = car.parts, g = k => q[k] && P[q[k].id], e = k => (q[k] ? q[k].est / 100 : 1), m = g('motor'), x = g('cambio'), t = g('pneu'), f = g('freio'), no = g('nitro'), b = g('chassi');
    if (!m || !x || !t || !f) return null;
    const cond = Math.pow(e('motor'), .8), kg = G.kg + (b ? b.kg : 0) + (no ? no.tier * 8 : 0), over = Math.max(0, m.cv - x.max) / x.max;
    const cv = m.cv * (.76 + .24 * cond) / (1 + over * 1.6), ratio = cv / kg * 1000, aero = G.aero * (.965 + .035 * car.est / 100);
    const cp = RN.compounds[t.comp], wk = weather === 'chuva' || weather === 'neve' ? weather : 'seco';
    const s = { top: 20.6 * Math.pow(ratio, .154) * aero * (1 + (x.gears - 4) * .008), accel: 3.72 * Math.pow(ratio, .293) * (1 + (x.gears - 4) * .025), grip: (G.grip + (t.aro - G.aro[0]) * .6) * cp[wk] * (.85 + .15 * e('pneu')), brake: f.brake * (.82 + .18 * e('freio')), nitro: 1, armor: (b ? b.armor : 1) * (.8 + .2 * car.est / 100), mass: kg / 1120, gears: x.gears, shift: x.shift * (1 + (1 - e('cambio')) * 1.4 + over * 3), nitroCap: no ? no.cap * (.75 + .25 * e('nitro')) : 0, fail: q.motor.est < 28 ? (28 - q.motor.est) / 28 : 0, hp0: car.est < 45 ? 70 : 100 };
    s.cv = Math.round(cv); s.kg = kg; s.pi = RN.piOf(s); s.cls = RN.classOf(s.pi); s.over = over; return s;
  };

  /* ---- valores ---- */
  const r10 = v => Math.max(10, Math.round(v / 10) * 10);
  RN.partValue = q => r10(P[q.id].price * (.12 + .56 * q.est / 100) * (.8 + .2 * q.teto / 100));
  RN.carValue = c => { let v = RN.garageCars[c.id].price * (.10 + .50 * c.est / 100) * (.8 + .2 * c.teto / 100); const st = RN.garageCars[c.id].stock; for (const k in c.parts) { const q = c.parts[k]; if (!q) continue; const base = k === 'motor' ? P[st[0]].price : k === 'cambio' ? P[st[1]].price : 0; v += Math.max(0, RN.partValue(q) - base * .5) * .7; } return r10(v); };
  const basePrice = o => (P[o.id] ? P[o.id].price : RN.garageCars[o.id].price * .55);
  /* conserto comum: sobe até o teto, mas cada conserto baixa o teto. Reforma: caro, devolve o teto. */
  RN.repairCost = o => (o.est >= o.teto ? 0 : r10(basePrice(o) * (o.teto - o.est) / 100 * .42));
  RN.reformCost = o => r10(basePrice(o) * (.30 + .25 * (1 - o.est / 100)));
  RN.canRepair = o => !(P[o.id] && P[o.id].slot === 'pneu');
  RN.repair = o => { o.est = o.teto; o.teto = Math.max(35, o.teto - 6); };
  RN.reform = o => { o.teto = 96; o.est = 96; };
})(window.RN);
;
/* ===== rivals.js ===== */
/* Gente da rua: rivais fixos com carro, estilo e ponto fraco; mapa das 36 pistas; King, Íris e os marcos. */
(function (RN) {
  'use strict';
  /* trait: como corre de verdade na IA. wet = quanto rende na chuva/neve; aim = uso de tiro; dirty = óleo e mina; nos = nitro */
  const R = (id, name, car, color, look, line, forte, fraco, t) => ({ id, name, car, color, look, line, forte, fraco, t: Object.assign({ skill: .93, wits: .65, wet: 0, aim: 1, dirty: 1, nos: 1, corner: 1, pi: 0 }, t) });
  RN.roster = [
    // classe E
    R('tico', 'Tico', 'rato', 0x7fd21a, [2, 1, 1, 0, 0], 'Entrega pizza de dia e corre de noite.', 'Nunca desiste', 'Erra o ponto da curva', { skill: .87, wits: .35, pi: -12 }),
    R('vovo', 'Vovô', 'jagunco', 0xc9a06a, [1, 5, 0, 3, 1], 'Corre desde 1978. Conhece cada buraco.', 'Fecha a porta como ninguém', 'Fica para trás nas retas', { skill: .945, wits: .75, nos: .4, pi: -8 }),
    R('magrela', 'Magrela', 'rato', 0xf23fa0, [3, 3, 1, 0, 2], 'Leve, abusada, mora na contramão.', 'Muito rápida no miolo', 'Gasta o nitro cedo demais', { skill: .955, wits: .5, nos: 1.6, corner: 1.03 }),
    R('mosca', 'Mosca', 'brasao', 0x9aa4b0, [0, 2, 1, 1, 0], 'Vive no vácuo dos outros.', 'Gruda atrás e espera o erro', 'Não sabe liderar', { skill: .93, wits: .7, aim: 1.5 }),
    R('dedé', 'Dedé Graxa', 'jagunco', 0xff7a10, [1, 0, 3, 2, 1], 'Mecânico. O motor dele nunca é o que diz no papel.', 'Motor forte', 'Pesado na curva', { skill: .92, wits: .6, corner: .95, pi: 14 }),
    // classe D
    R('ferrugem', 'Ferrugem', 'brasao', 0xb5622a, [0, 4, 0, 2, 3], 'O carro parece sucata. Parece.', 'Aguenta pancada', 'Freia cedo', { skill: .925, wits: .6, corner: .97 }),
    R('tonelada', 'Tonelada', 'valkyrie', 0xffc21a, [2, 2, 3, 0, 0], 'Som alto, vidro aberto, pé pesado.', 'Reta', 'Curva fechada', { skill: .93, wits: .7, corner: .95, pi: 10 }),
    R('katia', 'Kátia Nitro', 'brasao', 0xe0142f, [3, 1, 2, 0, 1], 'O sobrenome é apelido. Merecido.', 'Nitro na hora certa', 'Sofre na chuva', { skill: .955, wits: .75, nos: 1.7, wet: -45 }),
    R('risadinha', 'Risadinha', 'kuro200', 0x7a2cf0, [0, 3, 1, 1, 2], 'Ri quando você passa no óleo dele.', 'Joga sujo: óleo e mina', 'Mira ruim', { skill: .93, wits: .8, dirty: 2.4, aim: .3 }),
    R('coruja', 'Coruja', 'kuro200', 0x2a3550, [1, 0, 2, 3, 0], 'Só aparece depois da meia-noite.', 'Enxerga tudo, desvia de tudo', 'Largada lenta', { skill: .96, wits: .95, pi: -6 }),
    // classe C
    R('donalu', 'Dona Lu', 'k3', 0x5b2fb0, [3, 6, 0, 1, 3], 'Professora aposentada. Dá aula de traçado.', 'Linha perfeita', 'Quase não usa arma', { skill: .975, wits: .85, aim: .3, dirty: .3 }),
    R('trovao', 'Trovão', 'valkyrie', 0x20242c, [1, 1, 3, 2, 1], 'Você escuta antes de ver.', 'V8 brutal na saída', 'Pneu acaba na curva', { skill: .94, wits: .6, corner: .95, pi: 22 }),
    R('kenji', 'Kenji', 'kuro200', 0xe9ebee, [0, 2, 0, 1, 2], 'Drift até no estacionamento do mercado.', 'Drift e saída de curva', 'Lataria fina', { skill: .97, wits: .75, corner: 1.03 }),
    R('sombra', 'Sombra', 'k3', 0x15171c, [2, 0, 1, 1, 0], 'Ninguém sabe onde ele mora.', 'Ataca quando você relaxa', 'Se perde sob tiro', { skill: .955, wits: .9, aim: 1.8 }),
    R('bala', 'Bala', 'vipera', 0xff5a14, [0, 5, 2, 0, 3], 'Atira primeiro, pergunta depois.', 'Metralhadora', 'Nervoso: bate muito', { skill: .92, wits: .85, aim: 3 }),
    // classe B
    R('carcara', 'Carcará', 'valkyrie', 0xff7a10, [2, 4, 0, 2, 1], 'Pega, mata e come. Nessa ordem.', 'Agressivo no corpo a corpo', 'Abre demais as curvas', { skill: .965, wits: .85, pi: 12 }),
    R('gringo', 'Gringo', 'rs', 0x1f7a4d, [1, 6, 3, 1, 2], 'Veio correr uma semana e nunca mais foi embora.', 'Freada', 'Não conhece os atalhos', { skill: .975, wits: .8, corner: 1.02 }),
    R('duda', 'Duda Neblina', 'k3', 0x86b9d6, [3, 2, 1, 1, 0], 'Quanto pior o tempo, melhor para ela.', 'Chuva, neve e neblina', 'Tempo seco', { skill: .955, wits: .8, wet: 70, pi: -10 }),
    R('pivete', 'Pivete', 'vipera', 0xf0e020, [0, 3, 1, 0, 1], 'Dezenove anos e zero juízo.', 'Reflexo absurdo', 'Se empolga e bate', { skill: .97, wits: .55, nos: 1.4 }),
    R('madame', 'Madame', 'eclipse', 0xb0123a, [3, 6, 2, 3, 3], 'Chega de motorista. Sai de campeã.', 'Carro mais caro que o seu', 'Evita contato', { skill: .95, wits: .75, aim: .5, pi: 25 }),
    // classe A
    R('navalha', 'Navalha', 'apex', 0xe0142f, [1, 0, 0, 1, 3], 'O homem de confiança do King.', 'Não erra', 'Não perdoa, mas perde a cabeça se levar tiro', { skill: .985, wits: .95 }),
    R('viuva', 'Viúva', 'rs', 0x0c0d10, [3, 4, 0, 1, 2], 'Deixou três rivais no guincho este mês.', 'Minas no lugar exato', 'Reta final', { skill: .98, wits: .95, dirty: 2.4, pi: -8 }),
    R('doutor', 'Doutor', 'eclipse', 0xe9ebee, [2, 6, 3, 3, 0], 'De dia opera gente. De noite, motores.', 'Preciso na chuva', 'Economiza demais o nitro', { skill: .98, wits: .85, wet: 30, nos: .5, pi: 10 }),
    R('fantasma', 'Fantasma', 'apex', 0xcfd6dd, [0, 1, 2, 1, 1], 'Placa? Que placa?', 'Some na sua frente', 'Fraco de lataria', { skill: .985, wits: .9, nos: 1.4 })
  ];
  RN.rivalById = id => RN.roster.find(r => r.id === id);
  RN.king = { name: 'King', car: 'soberano', color: 0x050507 };

  /* Pistas por classe. dono = quem manda ali; prize = o que ele entrega na primeira vitória. */
  const T = (track, cls, dono, gang, laps, prize) => ({ track, cls, dono, gang, laps, prize });
  RN.circuit = [
    T('orla2', 'E', 'vovo', ['tico', 'magrela', 'mosca', 'dedé'], 3, { t: 'part', id: 'fr2' }), T('centro2', 'E', 'mosca', ['tico', 'dedé', 'magrela', 'vovo'], 3, { t: 'cash', v: 700 }), T('sertao2', 'E', 'dedé', ['vovo', 'tico', 'mosca', 'magrela'], 3, { t: 'tire', id: 'esporte' }), T('orlaS', 'E', 'magrela', ['mosca', 'tico', 'vovo', 'dedé'], 1, { t: 'part', id: 'no1' }),
    T('docas', 'D', 'katia', ['ferrugem', 'risadinha', 'mosca', 'tonelada'], 2, { t: 'part', id: 'no2' }), T('porto2', 'D', 'ferrugem', ['katia', 'dedé', 'coruja', 'risadinha'], 3, { t: 'cash', v: 1200 }), T('sertao', 'D', 'tonelada', ['ferrugem', 'katia', 'vovo', 'coruja'], 2, { t: 'cash', v: 2200 }), T('portoS', 'D', 'risadinha', ['coruja', 'tonelada', 'ferrugem', 'katia'], 1, { t: 'tire', id: 'chuva' }),
    T('centro', 'C', 'sombra', ['kenji', 'bala', 'coruja', 'donalu'], 2, { t: 'part', id: 'fr3' }), T('serra2', 'C', 'donalu', ['kenji', 'trovao', 'sombra', 'katia'], 3, { t: 'tire', id: 'neve' }), T('sertao3', 'C', 'trovao', ['bala', 'tonelada', 'sombra', 'kenji'], 2, { t: 'cash', v: 3200 }), T('sertaoS', 'C', 'kenji', ['donalu', 'bala', 'trovao', 'sombra'], 1, { t: 'part', id: 'bl2' }),
    T('porto', 'B', 'carcara', ['pivete', 'bala', 'gringo', 'trovao'], 2, { t: 'part', id: 'no3' }), T('orla3', 'B', 'madame', ['gringo', 'carcara', 'pivete', 'duda'], 2, { t: 'cash', v: 6500 }), T('serra', 'B', 'duda', ['gringo', 'donalu', 'carcara', 'madame'], 3, { t: 'tire', id: 'slick' }), T('centroS', 'B', 'pivete', ['madame', 'sombra', 'gringo', 'carcara'], 1, { t: 'part', id: 'bl3' }),
    T('centro3', 'A', 'fantasma', ['navalha', 'viuva', 'doutor', 'madame'], 2, { t: 'cash', v: 14000 }), T('porto3', 'A', 'viuva', ['fantasma', 'doutor', 'navalha', 'carcara'], 2, { t: 'part', id: 'fr4' }), T('serra3', 'A', 'doutor', ['duda', 'viuva', 'fantasma', 'navalha'], 2, { t: 'cash', v: 18000 }), T('serraS', 'A', 'navalha', ['viuva', 'duda', 'doutor', 'fantasma'], 1, { t: 'part', id: 'no4' })
  ];
  RN.circuit.push(
    T('trevo', 'E', 'magrela', ['tico', 'mosca', 'vovo', 'dedé'], 3, { t: 'cash', v: 500 }), T('vila8', 'E', 'tico', ['vovo', 'magrela', 'dedé', 'mosca'], 3, { t: 'tire', id: 'chuva' }),
    T('patio', 'D', 'ferrugem', ['mosca', 'risadinha', 'coruja', 'tonelada'], 2, { t: 'cash', v: 1400 }), T('sertaoX', 'D', 'coruja', ['tonelada', 'katia', 'ferrugem', 'dedé'], 2, { t: 'tire', id: 'esporte' }),
    T('orla8', 'C', 'kenji', ['donalu', 'coruja', 'sombra', 'katia'], 2, { t: 'cash', v: 3000 }), T('serraX', 'C', 'donalu', ['duda', 'sombra', 'kenji', 'trovao'], 2, { t: 'tire', id: 'neve' }),
    T('centroX', 'C', 'bala', ['sombra', 'kenji', 'trovao', 'donalu'], 1, { t: 'cash', v: 4000 }), T('sertaoL', 'C', 'bala', ['trovao', 'tonelada', 'kenji', 'sombra'], 1, { t: 'tire', id: 'esporte' }),
    T('portoX', 'B', 'gringo', ['carcara', 'bala', 'duda', 'pivete'], 2, { t: 'cash', v: 7000 }), T('orlaL', 'B', 'carcara', ['madame', 'pivete', 'gringo', 'duda'], 1, { t: 'tire', id: 'chuva' }),
    T('serra8', 'B', 'duda', ['donalu', 'gringo', 'madame', 'carcara'], 2, { t: 'cash', v: 9000 }), T('centro8', 'B', 'madame', ['pivete', 'carcara', 'sombra', 'gringo'], 2, { t: 'tire', id: 'slick' }),
    T('sertao8', 'A', 'doutor', ['fantasma', 'carcara', 'viuva', 'navalha'], 2, { t: 'cash', v: 14000 }), T('portoL', 'A', 'viuva', ['doutor', 'navalha', 'madame', 'fantasma'], 1, { t: 'tire', id: 'slick' }),
    T('centroZ', 'A', 'fantasma', ['viuva', 'doutor', 'navalha', 'pivete'], 1, { t: 'cash', v: 18000 }), T('serraL', 'A', 'navalha', ['duda', 'fantasma', 'viuva', 'doutor'], 1, { t: 'cash', v: 20000 }));
  /* ligas de arrancada: três duelos por classe */
  RN.dragLeague = { E: ['tico', 'magrela', 'dedé'], D: ['ferrugem', 'katia', 'tonelada'], C: ['kenji', 'bala', 'trovao'], B: ['pivete', 'madame', 'carcara'], A: ['doutor', 'fantasma', 'navalha'] };
  RN.dragTrack = { E: 'reta1', D: 'reta3', C: 'reta2', B: 'reta1', A: 'reta2' };
  /* tempo do carro de cada adversário na reta: sempre um passo à frente, sempre alcançável com o que já está à venda naquela fase */
  RN.dragGoal = { E: [10.80, 10.70, 10.54], D: [10.00, 9.86, 9.50], C: [9.46, 9.34, 9.28], B: [8.92, 8.78, 8.50], A: [8.38, 8.14, 7.98], katia: 9.92 };
  RN.dragPay = { E: [120, 0], D: [380, 100], C: [1100, 300], B: [3000, 900], A: [8000, 2400] };   // prêmio, aposta

  const isSprint = t => !!RN.tracksData[t].end;
  RN.isSprint = isSprint;

  /* análise honesta do racha: olha os números e aponta o principal problema (ou acerto) */
  RN.kingAdvice = function (o) { // { place, mine, need, comp, weather, over, est, wrecks, gap, cls, weak }
    const n = { top: 'velocidade final', accel: 'arrancada', grip: 'curva', brake: 'freio' }; const L = [];
    if (o.place > 3) {
      if (o.over > .05) return 'Seu motor empurra mais do que o câmbio aguenta. Metade da força virou fumaça. Troca o câmbio.';
      if (o.weather === 'chuva' && o.comp !== 'chuva') return 'Pneu ' + RN.compounds[o.comp].name.toLowerCase() + ' na chuva? Você não perdeu para eles, perdeu para a poça.';
      if (o.weather === 'neve' && o.comp !== 'neve') return 'Neve pede pneu de neve. Você patinou a noite inteira.';
      if (o.est < 35) return 'Esse motor está no osso, ' + o.est + '%. Conserta antes de me envergonhar de novo.';
      if (o.need - o.mine > 90) return 'Eles tinham ' + o.need + ' de potência, você ' + o.mine + '. Coragem não falta. Falta carro.';
      if (o.wrecks > 1) return 'Você quebrou ' + o.wrecks + ' vezes. Lataria não é para-choque. Escolhe as brigas.';
      if (o.walls > 9) return 'Contei ' + o.walls + ' batidas no muro. Freia antes da curva, não dentro dela.';
      return 'O carro dava. ' + (o.gap < 4 ? 'Faltaram ' + o.gap.toFixed(1).replace('.', ',') + ' segundos.' : 'A diferença foi no braço.') + ' Seu ponto fraco é ' + n[o.weak] + '. Começa por aí.';
    }
    if (o.place === 1) L.push(o.mine - o.need > 70 ? 'Ganhou com sobra de motor. Assim é fácil. Sobe de fase.' : 'Ganhou de carro igual. Isso eu respeito.', 'Boa. Agora faz de novo com chuva.'); else L.push('Só vitória abre porta. Ninguém lembra do ' + o.place + 'º. Falta ' + n[o.weak] + '.');
    return L[(o.day || 0) % L.length];
  };
})(window.RN);
;
/* ===== iris.js ===== */
/* Íris: retrato pintado em camadas (sombras desfocadas, mechas geradas uma a uma). */
(function (RN) {
  'use strict';
  let cache = '', n = 0;
  const f1 = v => v.toFixed(1), mix = (a, b, t) => a + (b - a) * t;
  /* curva suave por pontos */
  const curve = (P, join) => { let d = (join ? 'L' : 'M') + f1(P[0][0]) + ' ' + f1(P[0][1]); for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], e = P[Math.min(P.length - 1, i + 2)]; d += 'C' + f1(b[0] + (c[0] - a[0]) / 6) + ' ' + f1(b[1] + (c[1] - a[1]) / 6) + ' ' + f1(c[0] - (e[0] - b[0]) / 6) + ' ' + f1(c[1] - (e[1] - b[1]) / 6) + ' ' + f1(c[0]) + ' ' + f1(c[1]); } return d; };
  const hex = (a, b, t) => { const q = c => [c >> 16, c >> 8 & 255, c & 255], x = q(a), y = q(b); return '#' + x.map((v, i) => Math.round(mix(v, y[i], t)).toString(16).padStart(2, '0')).join(''); };
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  /* mecha: base cheia entre duas guias e fios por cima, com brilho no meio da onda */
  function lock(A, B, fill, cnt, dark, lite, shine) {
    let s = `<path d="${curve(A)}${curve(B.slice().reverse(), true)}Z" fill="${fill}"/>`;
    for (let i = 0; i < cnt; i++) { const t = (i + rnd() * .9) / cnt, w = rnd(), P = A.map((p, k) => [mix(p[0], B[k][0], t) + (rnd() - .5) * 7 * (k > 1 ? 1 : .3), mix(p[1], B[k][1], t) + (rnd() - .5) * 5]), l = Math.pow(Math.max(0, 1 - Math.abs(t - shine) * 2.3), 1.4) * .75 + w * .25; s += `<path d="${curve(P)}" stroke="${hex(dark, lite, l)}" stroke-width="${f1(1.3 + rnd() * 3.6)}" opacity="${f1(.35 + l * .5)}"/>`; }
    return s;
  }
  const strip = (P, w, o, c) => `<path d="${curve(P)}" stroke="${c}" stroke-width="${w}" opacity="${o}"/>`;
  function draw() {
    seed = 7;
    const E = 'M-37 7C-29 -7 -12 -16 7 -14.500C22 -13 32 -5 36 5C26 14 10 18 -6 17C-19 16.500 -30 13 -37 7Z';
    const eye = `<g><path d="${E}" fill="url(#@w)"/><clipPath id="@e"><path d="${E}"/></clipPath><g clip-path="url(#@e)"><circle cx="1" cy="0" r="18.500" fill="url(#@i)"/><circle cx="1" cy="0" r="18" fill="none" stroke="#16241a" stroke-width="3" opacity=".9"/><circle cx="1" cy="0" r="9.200" fill="#060805"/><path d="M-42 -24H42V-3C22 -12 -18 -12 -42 9Z" fill="#1a0d10" opacity=".5" filter="url(#@b2)"/><ellipse cx="2" cy="10" rx="10" ry="4.500" fill="#e2ffa8" opacity=".5" filter="url(#@b1)"/><circle cx="35" cy="6" r="4" fill="#e79a90" opacity=".7"/></g><circle cx="-6" cy="-6" r="4.700" fill="#fff"/><circle cx="8" cy="6" r="2.200" fill="#fff" opacity=".85"/></g>`;
    const lash = `<path d="M-38 8C-30 -10 -12 -20 8 -18C24 -16.500 33 -8 37 5C30 -4 20 -9.500 7 -10.500C-10 -12 -25 -5 -38 8Z" fill="#150a0b"/><path d="M-36 7C-44 3 -52 -4 -59 -15C-50 -9 -41 -6 -31 -4ZM-31 -1C-39 -7 -45 -14 -49 -23C-41 -15 -33 -10 -24 -8ZM-23 -8C-29 -14 -33 -20 -35 -28C-29 -20 -22 -15 -14 -13Z" fill="#150a0b"/><path d="M-34 10C-20 19.500 10 20.500 34 7" fill="none" stroke="#6d342b" stroke-width="2" opacity=".7"/><path d="M-41 -6C-30 -23 -8 -31 13 -28C27 -25.500 36 -16 39 -6" fill="none" stroke="#7a3d2c" stroke-width="2.200" opacity=".55"/>`;
    const brow = `<g filter="url(#@b0)"><path d="M-54 8C-44 -7 -28 -15 -10 -14C6 -13 20 -7 31 -1C33 2 33 7 30 9C18 3 4 -2 -10 -3.500C-26 -4.500 -42 -1 -54 8Z" fill="#4a2519" opacity=".9"/></g>`;
    const lid = `<path d="M-46 0C-36 -22 -8 -31 14 -27C30 -23 38 -12 39 2C24 -10 -14 -16 -46 0Z" fill="#7a2c3c" opacity=".55" filter="url(#@b4)"/><path d="M-20 22C0 26 20 21 34 12" stroke="#a65f44" stroke-width="5" fill="none" opacity=".3" filter="url(#@b4)"/><path d="M-12 -21C0 -25 10 -24 18 -20" stroke="#ffe0bd" stroke-width="5" fill="none" opacity=".6" filter="url(#@b2)"/><path d="M-40 -40C-24 -48 0 -48 20 -42" stroke="#ffe6c6" stroke-width="5" fill="none" opacity=".4" filter="url(#@b4)"/>`;
    const L1 = [[322, 86], [232, 90], [146, 168], [112, 286], [128, 392], [78, 488], [104, 590], [62, 700]], L2 = [[342, 142], [306, 196], [246, 226], [199, 300], [200, 392], [160, 486], [204, 588], [170, 700]], R1 = [[318, 86], [414, 90], [488, 168], [506, 286], [478, 392], [528, 488], [494, 590], [540, 700]], R2 = [[334, 140], [366, 186], [396, 232], [409, 304], [402, 392], [446, 486], [398, 588], [436, 700]];
    return `<svg viewBox="50 60 500 600" aria-hidden="true"><defs><filter id="@b0" x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur stdDeviation=".800"/></filter><filter id="@b1" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.500"/></filter><filter id="@b2" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter><filter id="@b4" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="5"/></filter><filter id="@b9" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="13"/></filter>
      <linearGradient id="@s" x1="0" x2="1" y1=".1" y2=".4"><stop offset="0" stop-color="#f3bf96"/><stop offset=".5" stop-color="#e8a87c"/><stop offset="1" stop-color="#c97e5a"/></linearGradient><linearGradient id="@n" x1="0" x2="1"><stop offset="0" stop-color="#d9976d"/><stop offset=".55" stop-color="#c17d57"/><stop offset="1" stop-color="#8e5038"/></linearGradient><linearGradient id="@w" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#e6d6d2"/><stop offset=".6" stop-color="#fffaf5"/></linearGradient><radialGradient id="@i"><stop offset=".3" stop-color="#c9b04a"/><stop offset=".55" stop-color="#7fae4c"/><stop offset="1" stop-color="#2f6a3c"/></radialGradient>
      <linearGradient id="@h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a1710"/><stop offset="1" stop-color="#6d2f17"/></linearGradient><linearGradient id="@k" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a0a0a"/><stop offset="1" stop-color="#2d120d"/></linearGradient><linearGradient id="@j" x1="0" y1="0" x2="1" y2=".6"><stop offset="0" stop-color="#d42543"/><stop offset=".5" stop-color="#9c1530"/><stop offset="1" stop-color="#4b0818"/></linearGradient><linearGradient id="@u" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#a51f3a"/><stop offset="1" stop-color="#c8324c"/></linearGradient><linearGradient id="@v" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#d23a55"/><stop offset="1" stop-color="#ef6a7c"/></linearGradient>
      <clipPath id="@f"><path d="M190 300C186 226 228 166 300 166C372 166 414 226 410 300C410 350 402 388 383 420C364 450 332 484 300 485C268 484 236 450 217 420C198 388 190 350 190 300Z"/></clipPath></defs>
      <path d="M300 92C190 84 118 170 112 290C108 420 70 520 78 680H522C530 520 492 420 488 290C482 170 410 84 300 92Z" fill="url(#@k)"/>
      <path d="M257 430H343V560C410 582 452 600 470 680H130C148 600 190 582 252 560Z" fill="url(#@n)"/><path d="M257 446C272 482 330 500 343 456V520C326 540 274 536 257 500Z" fill="#7d3c2a" opacity=".62" filter="url(#@b4)"/><path d="M206 592C240 588 268 598 290 618M394 592C360 588 332 598 310 618" stroke="#8d4c36" stroke-width="5" fill="none" opacity=".55" filter="url(#@b2)"/><path d="M210 586C240 582 266 590 286 608" stroke="#ffd7b0" stroke-width="4" fill="none" opacity=".6" filter="url(#@b2)"/>
      <path d="M232 590Q300 672 368 590" fill="none" stroke="#ffd772" stroke-width="2.600"/><circle cx="300" cy="631" r="6" fill="#ffd772"/><circle cx="298" cy="629" r="2" fill="#fff6d8"/>
      <g clip-path="url(#@f)"><rect x="180" y="150" width="240" height="370" fill="url(#@s)"/><path d="M420 160V520H330C372 470 392 420 390 340C388 290 380 240 340 180Z" fill="#8f4030" opacity=".5" filter="url(#@b9)"/><path d="M180 380C210 410 232 440 262 486L190 520Z" fill="#a85a3e" opacity=".5" filter="url(#@b9)"/><path d="M190 160H410V260C370 214 250 218 196 296Z" fill="#6b2c20" opacity=".5" filter="url(#@b9)"/>
        <ellipse cx="226" cy="388" rx="30" ry="17" transform="rotate(-24 226 388)" fill="#ee7a66" opacity=".36" filter="url(#@b9)"/><ellipse cx="374" cy="388" rx="28" ry="16" transform="rotate(24 374 388)" fill="#d85c62" opacity=".36" filter="url(#@b9)"/><ellipse cx="222" cy="364" rx="22" ry="8" transform="rotate(-26 222 364)" fill="#fff0d6" opacity=".5" filter="url(#@b4)"/><ellipse cx="378" cy="364" rx="17" ry="6" transform="rotate(26 378 364)" fill="#ffd9c0" opacity=".45" filter="url(#@b4)"/>
        <ellipse cx="296" cy="246" rx="44" ry="26" fill="#fff0d8" opacity=".34" filter="url(#@b9)"/><path d="M276 300C282 336 281 362 272 384M324 300C318 336 319 362 328 384" stroke="#a65a40" stroke-width="8" fill="none" opacity=".3" filter="url(#@b4)"/><ellipse cx="299" cy="336" rx="4.500" ry="40" fill="#fff1da" opacity=".5" filter="url(#@b2)"/><ellipse cx="299" cy="383" rx="8" ry="6" fill="#fff4e2" opacity=".75" filter="url(#@b2)"/>
        <path d="M270 390C276 402 286 399 300 405C314 399 324 402 330 390C326 409 314 411 300 412C286 411 274 409 270 390Z" fill="#8a3f2e" opacity=".5" filter="url(#@b2)"/><path d="M281 396.500C286 392.500 291 394 293 398C288 400.500 284 400 281 396.500ZM319 396.500C314 392.500 309 394 307 398C312 400.500 316 400 319 396.500Z" fill="#5a241c" opacity=".8"/><path d="M271.500 392C269 385 272 378.500 277 377M328.500 392C331 385 328 378.500 323 377" stroke="#9c5540" stroke-width="2.200" fill="none" opacity=".5" stroke-linecap="round"/>
        <ellipse cx="300" cy="459" rx="22" ry="7" fill="#9c4c38" opacity=".5" filter="url(#@b4)"/><ellipse cx="299" cy="471" rx="16" ry="7" fill="#ffe6c8" opacity=".5" filter="url(#@b4)"/></g>
      <g transform="translate(247 334) rotate(4) scale(1.120)">${lid}${eye}${lash}</g><g transform="translate(245 287)">${brow}</g><g transform="translate(355 287) scale(-1 1)">${brow}</g><g transform="translate(353 334) scale(-1.120 1.120) rotate(4)">${lid}${eye.replace(/@e/g, '@g').replace('cx="-6" cy="-6"', 'cx="7" cy="-6"').replace('cx="8" cy="6"', 'cx="-7" cy="6"')}${lash}</g>
      <g transform="translate(300 434) scale(.84 .98) translate(-300 -434)"><path d="M253 427C268 424 283 415 291.500 415C296 415 298 418.500 300 418.500C302 418.500 304 415 308.500 415C317 415 332 424 347 427C332 434 316 436 300 436C284 436 268 434 253 427Z" fill="url(#@u)"/><path d="M253 427C269 434 286 437 300 437C314 437 331 434 347 427C336 448 318 457 300 457C282 457 264 448 253 427Z" fill="url(#@v)"/><path d="M249 425C266 434 284 437.500 300 437.500C316 437.500 334 434 351 425" stroke="#6b1024" stroke-width="2.200" fill="none" stroke-linecap="round"/><path d="M279 445.500C291 449.500 309 449.500 320 444.500" stroke="#ffe0e2" stroke-width="5" fill="none" opacity=".85" stroke-linecap="round" filter="url(#@b1)"/><path d="M284 421C290 418.500 294 419.500 298 422.500" stroke="#ffa3ae" stroke-width="2" fill="none" opacity=".75"/><path d="M243 420C245 425 247 428 250 430M357 420C355 425 353 428 350 430" stroke="#a65a44" stroke-width="3" fill="none" opacity=".5" filter="url(#@b1)"/></g><circle cx="360" cy="404" r="2.300" fill="#4a1c16"/>
      <path d="M192 300C190 340 194 380 206 410M408 300C410 340 406 380 394 410" stroke="#2a0f0c" stroke-width="14" fill="none" opacity=".45" filter="url(#@b4)"/>
      <path d="M50 700C62 636 110 606 196 574L300 700ZM550 700C538 636 490 606 404 574L300 700Z" fill="#0d0a10"/><path d="M50 700C60 632 118 600 200 570C214 610 236 650 262 700Z" fill="url(#@j)"/><path d="M550 700C540 632 482 600 400 570C386 610 364 650 338 700Z" fill="#6d0e22"/><path d="M200 570C178 584 168 604 172 630L222 640L262 700C236 650 214 610 200 570ZM400 570C422 584 432 604 428 630L378 640L338 700C364 650 386 610 400 570Z" fill="#e23a56"/><path d="M200 570C214 610 236 650 262 700M400 570C386 610 364 650 338 700" stroke="#ffb0ba" stroke-width="2" fill="none" opacity=".6"/><path d="M96 640C116 612 146 600 170 592" stroke="#ff8b9c" stroke-width="7" fill="none" opacity=".6" filter="url(#@b2)"/>
      <g fill="none" stroke-linecap="round">${lock(R1, R2, 'url(#@h)', 46, 0x2a0e0b, 0xa8562a, .55)}${lock(L1, L2, 'url(#@h)', 50, 0x33120d, 0xd98a4a, .5)}</g>
      <g fill="none" stroke-linecap="round" filter="url(#@b1)">${strip([[250, 126], [176, 186], [146, 290], [160, 392], [112, 488]], 7, .35, '#ffbf7a')}${strip([[140, 470], [150, 530], [146, 590], [120, 650]], 8, .3, '#ffbf7a')}${strip([[330, 124], [410, 128], [456, 200], [474, 300]], 5, .3, '#e08a50')}</g>
      <g fill="none" stroke-linecap="round">${strip([[338, 138], [300, 196], [244, 232], [206, 296], [203, 350], [214, 386]], 3, .85, '#5a2413')}${strip([[338, 138], [368, 192], [394, 236], [404, 292], [398, 344]], 2.6, .85, '#4a1c10')}</g>
      <g fill="none" stroke="#ffd772"><ellipse cx="206" cy="428" rx="13" ry="17" stroke-width="4"/><ellipse cx="395" cy="428" rx="12" ry="17" stroke-width="3.600" stroke="#d8a544"/><path d="M196 420C197 412 202 410 207 410" stroke="#fff6d8" stroke-width="3"/></g>
      <g fill="none" stroke="#ff3b7a" stroke-linecap="round"><path d="${curve([[380, 98], [452, 122], [500, 190], [514, 286], [488, 392], [534, 484], [504, 590], [546, 690]])}" stroke-width="13" opacity=".38" filter="url(#@b4)"/><path d="${curve([[400, 102], [458, 128], [500, 190], [512, 286], [486, 392], [533, 486], [502, 590], [545, 690]])}" stroke-width="4.500"/></g></svg>`;
  }
  RN.irisPortrait = small => { if (!cache) cache = draw(); const s = cache.replace(/@/g, 'ir' + (++n) + '_'); return small ? s.replace('50 60 500 600', '130 120 340 400') : s; };
})(window.RN);
;
/* ===== portrait.js ===== */
/* Retratos em vetor: luz de um lado, sombra do outro, contorno de neon. look = [pele, cabelo, acessório, barba/expressão, roupa]; mulheres pelo id. */
(function (RN) {
  'use strict';
  const SK = [['#e8b48c', '#b9764f'], ['#c98a5e', '#8e5637'], ['#8a5637', '#573220'], ['#f0c6a4', '#c48a68']], CL = ['#22283a', '#7a1f2b', '#1f4a4a', '#4a3a1c'], F = { magrela: 1, katia: 1, donalu: 1, duda: 1, madame: 1, viuva: 1, iris: 1 };
  const HC = { vovo: '#d9dade', donalu: '#b9bcc6', gringo: '#c9973f', doutor: '#8f939b', magrela: '#f23fa0', duda: '#7fb7d6', katia: '#c2261f', fantasma: '#e9edf2', kenji: '#1a1c22', pivete: '#e6c21a', dedé: '#3a2618', tonelada: '#1a1310' };
  let uid = 0;
  function face(f, sk) { return f ? 'M64 96C62 62 78 46 100 46S138 62 136 96C135 122 122 150 100 152C78 150 65 122 64 96Z' : 'M60 94C58 60 74 44 100 44S142 60 140 94C140 114 137 128 128 140C120 150 111 156 100 156S80 150 72 140C63 128 60 114 60 94Z'; }
  RN.portrait = function (id, neon) {
    const q = RN.roster.find(r => r.id === id), k = 'p' + (++uid), look = q ? q.look : [0, 0, 0, 0, 0], f = !!F[id], [sk, sd] = SK[look[0] % 4], n = neon || (q ? '#' + q.color.toString(16).padStart(6, '0') : '#ff3b5c'), hc = HC[id] || ['#15120f', '#2a1c12', '#3b2413', '#0f1014'][look[1] % 4], cl = CL[look[4] % 4], old = id === 'vovo' || id === 'donalu', glow = ['#15171c', '#0c0d10', '#20242c', '#2a3550'].includes(n) ? '#5d7cff' : n;
    const eye = (x, s) => `<g transform="translate(${x} 98)"><path d="M-10 0Q0 ${f ? -9 : -7} 10 0Q0 6-10 0Z" fill="#f4f1ea"/><circle r="4.200" cx="${s}" cy="-.8" fill="${id === 'duda' || id === 'gringo' ? '#3d7fa6' : '#2b1a10'}"/><circle r="1.300" cx="${s + 1.500}" cy="-2.300" fill="#fff"/><path d="M-11 0Q0 ${f ? -11 : -8.500} 11 ${f ? -1.500 : 0}" fill="none" stroke="#15100c" stroke-width="${f ? 2.800 : 2}" stroke-linecap="round"/>${f ? `<path d="M${s < 0 ? -11 : 11} -1l${s < 0 ? -5 : 5} -4" stroke="#15100c" stroke-width="2" stroke-linecap="round"/>` : ''}</g>`;
    const brow = (x, d) => `<path d="M${x - 12} ${84 + d}Q${x} ${f ? 76 : 78} ${x + 12} ${84 - d}" fill="none" stroke="${old ? '#9a9da6' : hc === '#e9edf2' ? '#aab' : '#1c130c'}" stroke-width="${f ? 2.600 : 4.600}" stroke-linecap="round"/>`;
    const HB = [ // cabelo por trás e pela frente
      ['', `<path d="M56 92C50 52 70 32 101 32S150 52 144 92C140 78 137 70 130 64C112 70 84 68 70 63C63 70 59 80 56 92Z" fill="${hc}"/>`],
      ['', `<path d="M57 88C54 54 74 38 100 38S146 54 143 88C140 76 136 68 128 60Q100 52 72 60C64 68 60 76 57 88Z" fill="${hc}"/>`],
      [`<circle cx="100" cy="66" r="50" fill="${hc}"/>`, `<path d="M58 84C54 48 76 34 100 34S146 48 142 84C132 62 118 58 100 58S68 62 58 84Z" fill="${hc}"/>`],
      ['', `<path d="M60 84C56 40 86 22 112 26C96 32 134 24 144 52Q148 70 141 88C138 70 128 60 112 58C92 62 70 62 60 84Z" fill="${hc}"/>`],
      ['', `<path d="M58 90C54 58 66 44 74 42C64 58 62 72 58 90ZM142 90C146 58 134 44 126 42C136 58 138 72 142 90Z" fill="${hc}"/>`],
      ['', `<path d="M88 46Q100 4 114 46Q101 56 88 46Z" fill="${hc}"/><path d="M58 88C56 66 62 54 72 48L70 62ZM142 88C144 66 138 54 128 48L130 62Z" fill="${hc}" opacity=".55"/>`],
      ['', `<path d="M57 90C50 50 74 32 102 32C138 32 148 56 143 90C140 72 134 62 124 58C104 66 84 56 74 60C64 66 60 76 57 90Z" fill="${hc}"/>`]];
    const LONG = [[`<path d="M48 100C38 40 72 22 100 22S162 40 152 100C156 140 158 176 148 206H52C42 176 44 140 48 100Z" fill="${hc}"/>`, `<path d="M58 104C52 56 74 34 102 34S148 56 142 104C140 82 130 64 112 54C96 70 68 74 58 104Z" fill="${hc}"/>`],
      [`<path d="M54 92C46 44 74 26 100 26S154 44 146 92C150 112 148 128 142 138H58C52 128 50 112 54 92Z" fill="${hc}"/>`, `<path d="M60 96C54 56 74 36 100 36S146 56 140 96C138 76 126 66 118 62H82C74 66 62 76 60 96Z" fill="${hc}"/>`],
      [`<path d="M128 40Q176 56 160 128Q152 164 138 178Q152 120 126 70Z" fill="${hc}"/>`, `<path d="M60 92C54 50 76 34 100 34S146 50 140 92C136 70 124 58 100 54S64 70 60 92Z" fill="${hc}"/>`]];
    const h = f ? LONG[look[1] % 3] : HB[look[1] % 7], shades = !f && look[2] === 3 || id === 'sombra' || id === 'viuva' || id === 'fantasma';
    const acc = [shades ? `<path d="M64 90H96L94 104Q80 112 68 104ZM104 90H136L132 104Q120 112 106 104ZM96 93H104" fill="#0a0c12" stroke="#0a0c12" stroke-width="3" stroke-linejoin="round"/><path d="M70 93l12 0-9 9z" fill="${glow}" opacity=".55"/><path d="M110 93l12 0-9 9z" fill="${glow}" opacity=".35"/>` : '',
      look[2] === 1 && !f && !shades ? `<path d="M56 72C56 40 76 28 100 28S144 40 144 72Q100 58 56 72Z" fill="${cl}"/><path d="M54 74Q100 54 148 72Q158 78 160 84Q104 66 54 80Z" fill="${cl}" stroke="#0004"/><circle cx="100" cy="46" r="8" fill="${glow}"/>` : '',
      look[2] === 2 && !f ? `<path d="M57 74Q100 58 143 74L142 60Q100 44 58 60Z" fill="${glow}"/>` : '', f && look[2] >= 1 ? `<circle cx="62" cy="124" r="5" fill="none" stroke="#e9c46a" stroke-width="2.500"/><circle cx="138" cy="124" r="5" fill="none" stroke="#e9c46a" stroke-width="2.500"/>` : '', id === 'donalu' || id === 'doutor' ? `<g fill="none" stroke="#1a1a20" stroke-width="2.600"><circle cx="80" cy="98" r="15"/><circle cx="120" cy="98" r="15"/><path d="M95 96Q100 92 105 96"/></g>` : ''].join('');
    const beard = f ? '' : look[3] === 1 ? `<path d="M62 112Q64 150 100 160T138 112Q134 128 122 128Q100 118 78 128Q66 128 62 112Z" fill="${hc}" opacity=".92"/>` : look[3] === 2 ? `<path d="M80 126Q100 116 120 126L118 131Q100 124 82 131Z" fill="${hc}"/>` : look[3] === 3 ? `<path d="M88 146Q100 140 112 146Q110 162 100 164Q90 162 88 146Z" fill="${hc}"/><path d="M80 126Q100 118 120 126L118 130Q100 124 82 130Z" fill="${hc}"/>` : `<path d="M66 118Q72 146 100 154T134 118Q130 150 100 157T66 118Z" fill="#000" opacity=".12"/>`;
    const mouth = f ? `<path d="M86 130Q94 125 100 128Q106 125 114 130Q100 134 86 130Z" fill="#a32638"/><path d="M86 130Q100 143 114 130Q100 134 86 130Z" fill="#c93a4c"/>` : id === 'risadinha' || id === 'tico' || id === 'bala' ? `<path d="M82 128Q100 134 120 126Q114 144 100 144T82 128Z" fill="#fff"/><path d="M82 128Q100 134 120 126" fill="none" stroke="#5a2a20" stroke-width="2.500"/>` : `<path d="M86 134Q101 ${look[3] === 0 ? 139 : 131} 116 132" fill="none" stroke="#6b3428" stroke-width="3.200" stroke-linecap="round"/>`;
    const bust = f ? `<path d="M30 220C32 182 62 172 84 166L100 178L116 166C138 172 168 182 170 220Z" fill="${cl}"/><path d="M84 166L100 196L116 166L122 169L102 212L78 169Z" fill="#0b0d14"/>` : `<path d="M14 220C18 180 52 172 80 164L100 178L120 164C148 172 182 180 186 220Z" fill="${cl}"/><path d="M80 164L100 192L120 164L128 168L104 214H96L72 168Z" fill="#0b0d14"/>`;
    return `<svg viewBox="0 0 200 220" aria-hidden="true"><defs><linearGradient id="${k}b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${glow}"/><stop offset=".55" stop-color="#2a1a3e"/><stop offset="1" stop-color="#0c0e18"/></linearGradient><clipPath id="${k}f"><path d="${face(f)}"/></clipPath><filter id="${k}g" x="-.2" y="-.2" width="1.4" height="1.4"><feGaussianBlur stdDeviation="3"/></filter></defs><rect width="200" height="220" fill="url(#${k}b)"/><path d="M0 220L70 0H110L20 220Z" fill="#fff" opacity=".05"/>${h[0]}<path d="M82 138H118V170Q100 186 82 170Z" fill="${sd}"/>${bust}<path d="M64 98q-10-4-8 10t12 14zM136 98q10-4 8 10t-12 14z" fill="${sd}"/><path d="${face(f)}" fill="${sk}"/><g clip-path="url(#${k}f)"><path d="M100 30H160V170H100Q112 150 106 128Q112 118 104 106Q110 80 100 30Z" fill="${sd}" opacity=".62"/><ellipse cx="80" cy="118" rx="12" ry="7" fill="#e0604a" opacity="${f ? .28 : .10}"/></g><path d="M99 94Q96 110 93 115Q99 121 108 116" fill="none" stroke="${sd}" stroke-width="3" stroke-linecap="round"/>${eye(80, 1)}${eye(120, -1)}${brow(80, f ? 2 : -1)}${brow(120, f ? -2 : 1)}${mouth}${beard}${h[1]}${acc}${old ? `<path d="M70 110q6 4 12 2M130 110q-6 4-12 2M84 66q16-4 32 0" fill="none" stroke="${sd}" stroke-width="1.800"/>` : ''}<path d="M142 74Q144 104 134 128M146 60Q136 40 112 33" fill="none" stroke="${glow}" stroke-width="4" stroke-linecap="round" opacity=".9"/><path d="${f ? 'M170 218C167 188 142 176 120 168' : 'M186 218C181 184 150 176 124 167'}" fill="none" stroke="${glow}" stroke-width="4" opacity=".9"/></svg>`;
  };

  /* King e Íris: figuras maiores, para as cenas */
  RN.bigPortrait = function (who, small) {
    const k = 'g' + (++uid);
    if (who === 'King') return `<svg viewBox="0 0 300 360" aria-hidden="true"><defs><linearGradient id="${k}s" x1="0" x2="1"><stop offset="0" stop-color="#a8683f"/><stop offset=".48" stop-color="#8a5230"/><stop offset=".56" stop-color="#4e2c1b"/><stop offset="1" stop-color="#2e1810"/></linearGradient><linearGradient id="${k}j" x1="0" x2="1"><stop offset="0" stop-color="#2b2d36"/><stop offset=".5" stop-color="#14151b"/><stop offset="1" stop-color="#08090d"/></linearGradient><linearGradient id="${k}l" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffc861"/><stop offset=".45" stop-color="#4a2a10"/><stop offset="1" stop-color="#07080c"/></linearGradient></defs>
      <path d="M0 360C6 286 54 266 112 250L150 276L190 250C248 266 296 286 300 360Z" fill="url(#${k}j)"/><path d="M112 250L150 326L190 250L206 256L158 360H140L94 256Z" fill="#0a0a0e"/><path d="M94 256L112 250L146 330L128 360H112ZM206 256L190 250L156 330L172 360H188Z" fill="#1d1f27"/><path d="M118 262Q150 330 184 262" fill="none" stroke="#e8b23c" stroke-width="6" stroke-dasharray="8 3.500"/><path d="M151 300l9 11-9 13-9-13z" fill="#ffd772"/>
      <path d="M122 206H180V256Q150 282 122 256Z" fill="#3c2114"/><path d="M88 140C84 84 108 58 151 58S216 84 213 140C213 172 208 196 194 214C182 230 168 238 151 238S118 230 107 214C93 196 88 172 88 140Z" fill="url(#${k}s)"/><path d="M88 142q-14-6-11 15t16 22zM213 142q14-6 11 15t-16 22z" fill="#5a3320"/>
      <path d="M84 136C76 78 104 42 156 42C206 42 226 82 216 138C212 112 206 98 194 88C160 96 122 90 108 86C94 98 88 114 84 136Z" fill="#0c0a0b"/><path d="M108 60Q150 40 196 62M100 74Q150 52 204 78" fill="none" stroke="#2c2628" stroke-width="3"/>
      <path d="M92 130H146L142 152Q120 166 100 152ZM156 130H210L202 152Q182 166 160 152ZM144 134H158" fill="#07080c" stroke="#07080c" stroke-width="4" stroke-linejoin="round"/><path d="M100 134H142L139 148Q120 158 104 148Z" fill="url(#${k}l)"/><path d="M162 134H204L198 148Q182 158 164 148Z" fill="url(#${k}l)" opacity=".7"/>
      <path d="M149 150Q145 172 139 180Q149 190 164 181" fill="none" stroke="#3a1f13" stroke-width="4" stroke-linecap="round"/><path d="M126 204Q152 198 178 201" fill="none" stroke="#32170f" stroke-width="4.500" stroke-linecap="round"/><path d="M100 176Q104 226 151 242T206 172Q200 200 184 192Q152 180 122 193Q106 200 100 176Z" fill="#120d0c" opacity=".93"/><path d="M130 206Q152 201 174 204" fill="none" stroke="#7b3b2c" stroke-width="4" stroke-linecap="round"/>
      <circle cx="80" cy="186" r="5" fill="#ffd772"/><path d="M216 96Q222 150 206 196M222 88Q212 52 170 44M300 352C292 292 252 272 206 257" fill="none" stroke="#ffb13d" stroke-width="5" stroke-linecap="round"/></svg>`;
    return RN.irisPortrait(small);
  };
})(window.RN);
;
/* ===== story.js ===== */
/* As 18 fases: ruas, chefe, desafio, prêmio e história. Só dados e regras de avanço. */
(function (RN) {
  'use strict';
  const F = (name, cls, pi, tracks, duels, blurb, boss) => ({ name, cls, pi, tracks, duels, blurb, boss });
  /* mode do chefe: duelo (um contra um), elimina (o último sai a cada corte), fuga (polícia atrás só de você), reta (melhor de 3 na arrancada), dupla (contra dois) */
  RN.fases = [null,
    F('Primeira noite', 'E', 86, ['orla2', 'centro2'], 1, 'Ninguém sabe o seu nome. Hoje isso muda.',
      { id: 'vovo', mode: 'duelo', track: 'orla2', laps: 2, time: 'tarde', weather: 'limpo', pi: 96, pay: 1500, item: { t: 'part', id: 'no2' }, name: 'A bênção do Vovô' }),
    F('Trevo maldito', 'E', 106, ['trevo', 'vila8'], 2, 'Aqui as ruas se cruzam. Quem vem do outro lado não freia.',
      { id: 'magrela', mode: 'duelo', track: 'trevo', laps: 3, time: 'tarde', weather: 'limpo', pi: 116, pay: 2400, item: { t: 'part', id: 'bl1' }, name: 'Na contramão' }),
    F('Poeira e asfalto', 'E', 140, ['sertao2', 'orlaS'], 3, 'A turma da oficina corre onde o asfalto acaba.',
      { id: 'dedé', gang: ['tico', 'magrela', 'mosca', 'vovo'], mode: 'elimina', track: 'sertao2', time: 'noite', weather: 'limpo', pi: 150, pay: 4200, item: { t: 'part', id: 'fr2' }, name: 'O último sai' }),
    F('Zona portuária', 'D', 212, ['docas', 'porto2'], 1, 'Contêiner, óleo e gente que não sorri.',
      { id: 'katia', mode: 'reta', track: 'reta1', time: 'noite', weather: 'limpo', pi: 222, pay: 4200, item: { t: 'part', id: 'no3' }, name: 'Melhor de três' }),
    F('Ferro-velho', 'D', 252, ['patio', 'sertaoX'], 2, 'O que entra inteiro sai em pedaços. Vale tudo.',
      { id: 'ferrugem', gang: ['risadinha', 'mosca', 'coruja', 'tonelada'], mode: 'guerra', need: 3, endAt: 100, track: 'patio', time: 'noite', weather: 'limpo', pi: 262, pay: 5800, item: { t: 'part', id: 'bl2' }, name: 'Desmanche ao vivo' }),
    F('Carga proibida', 'D', 292, ['sertao', 'portoS'], 3, 'Risadinha tem um serviço para você. Desconfie.',
      { id: 'risadinha', solo: true, mode: 'fuga', track: 'portoS', time: 'noite', weather: 'chuva', pi: 302, cops: 2, pay: 7500, item: { t: 'car', id: 'kuro200' }, name: 'Armação no porto' }),
    F('Lobo da serra', 'C', 338, ['centro', 'serra2'], 1, 'Frio de rachar. Aqui motor não resolve nada sozinho.',
      { id: 'donalu', mode: 'duelo', track: 'serra2', laps: 3, time: 'noite', weather: 'neve', pi: 348, pay: 10000, item: { t: 'tire', id: 'esporte' }, name: 'Aula na neve' }),
    F('Drift de aluguel', 'C', 378, ['orla8', 'serraX'], 2, 'Curva longa, pneu cantando e alguém com muita pressa.',
      { id: 'kenji', mode: 'caca', head: 32, track: 'orla8', laps: 2, time: 'noite', weather: 'limpo', pi: 382, pay: 12000, item: { t: 'part', id: 'fr3' }, name: 'Pega o Kenji' }),
    F('Fim do mundo', 'C', 408, ['sertao3', 'sertaoS'], 3, 'Reta sem fim, V8 aberto e bala voando.',
      { id: 'trovao', gang: ['bala', 'kenji', 'sombra', 'tonelada'], mode: 'elimina', track: 'sertao3', time: 'tarde', weather: 'limpo', pi: 416, pay: 15000, item: { t: 'car', id: 'valkyrie' }, name: 'Tempestade no asfalto' }),
    F('Chuva de bala', 'C', 448, ['centroX', 'sertaoL'], 0, 'O Bala voltou, com munição nova e memória boa.',
      { id: 'bala', gang: ['sombra', 'trovao', 'kenji', 'donalu'], mode: 'guerra', need: 4, endAt: 140, track: 'centroX', time: 'noite', weather: 'neblina', pi: 458, pay: 18000, item: { t: 'part', id: 'no3' }, name: 'Acerto de contas' }),
    F('Alta sociedade', 'B', 512, ['porto', 'orla3'], 1, 'Carro de meio milhão e champanhe na calçada.',
      { id: 'madame', mode: 'duelo', track: 'orla3', laps: 2, time: 'noite', weather: 'chuva', pi: 522, pay: 24000, item: { t: 'part', id: 'fr4' }, name: 'Baile da Madame' }),
    F('Dupla de ataque', 'B', 550, ['portoX', 'orlaL'], 2, 'Um fecha, o outro bate. Depois eles trocam.',
      { id: 'carcara', gang: ['gringo'], mode: 'dupla', track: 'portoX', laps: 2, time: 'manha', weather: 'limpo', pi: 560, pay: 28000, item: { t: 'part', id: 'bl3' }, name: 'Caça em bando' }),
    F('Cidade sitiada', 'B', 590, ['serra', 'centroS'], 3, 'A prefeitura cansou. Tem viatura em cada esquina.',
      { id: 'pivete', mode: 'fuga', track: 'centroS', time: 'noite', weather: 'neblina', pi: 600, cops: 3, pay: 32000, item: { t: 'car', id: 'vipera' }, name: 'Cerco na madrugada' }),
    F('Tempo fechado', 'B', 630, ['serra8', 'centro8'], 0, 'Não dá para ver a frente. A Duda também não vê, e não liga.',
      { id: 'duda', gang: ['gringo', 'sombra', 'donalu', 'madame'], mode: 'elimina', track: 'serra8', time: 'noite', weather: 'neve', pi: 640, pay: 36000, item: { t: 'cash', v: 12000 }, name: 'Nevasca' }),
    F('A guarda do King', 'A', 690, ['centro3', 'porto3'], 1, 'Navalha e Viúva. Ninguém passa pelos dois.',
      { id: 'navalha', gang: ['viuva'], mode: 'dupla', track: 'porto3', laps: 2, time: 'noite', weather: 'limpo', pi: 700, pay: 50000, item: { t: 'car', id: 'apex' }, name: 'Dois contra um' }),
    F('Plantão da madrugada', 'A', 725, ['sertao8', 'portoL'], 2, 'O Doutor opera de dia. De noite ele não perde paciente.',
      { id: 'doutor', mode: 'caca', head: 70, track: 'sertao8', laps: 2, time: 'noite', weather: 'chuva', pi: 735, pay: 56000, item: { t: 'part', id: 'no4' }, name: 'Emergência' }),
    F('Placa nenhuma', 'A', 760, ['centroZ', 'serraL'], 3, 'Cinco esquinas e um carro que ninguém viu chegar.',
      { id: 'fantasma', mode: 'duelo', track: 'centroZ', laps: 1, time: 'noite', weather: 'neblina', pi: 764, pay: 64000, item: { t: 'cash', v: 30000 }, name: 'O Fantasma' }),
    F('A Coroa', 'A', 795, ['serra3', 'serraS'], 0, 'Falta uma corrida. A única que importa.',
      { id: 'king', mode: 'duelo', track: 'coroa', laps: 3, time: 'noite', weather: 'limpo', pi: 905, pay: 150000, item: null, name: 'King of the Street' })
  ];
  RN.LAST = RN.fases.length - 1;
  RN.modeInfo = {
    duelo: ['Duelo', 'Um contra um. Quem chegar na frente leva.'], elimina: ['Eliminação', 'A cada corte, o último sai da corrida. Fique até sobrar só você.'], fuga: ['Fuga', 'Chegue ao outro lado sem ser preso. Se parar cercado, a barra enche e acabou.'],
    caca: ['Perseguição', 'O chefe larga na frente. Alcance e passe antes da chegada.'], guerra: ['Guerra', 'Destrua os rivais com tiro, óleo, mina ou pancada antes do tempo acabar. Freie e deixe passar: quem está na sua frente é alvo.'],
    reta: ['Melhor de três', 'Arrancada de 400 metros. Ganha quem vencer duas.'], dupla: ['Dois contra um', 'Os dois correm juntos contra você. Precisa bater os dois.']
  };
  const idx = t => RN.fases.findIndex(f => f && f.tracks.includes(t));
  RN.faseOf = idx; RN.circuit.forEach(c => { c.fase = idx(c.track); });
  const nm = id => (id === 'king' ? 'King' : RN.rivalById(id).name); RN.bossName = n => nm(RN.fases[n].boss.id);

  RN.progress = {
    fresh: () => ({ win: {}, pod: {}, drag: { E: 0, D: 0, C: 0, B: 0, A: 0 }, scenes: {}, streak: 0, final: 0, fase: 1, boss: {}, k: 18 }),
    /* o que falta para o chefe aceitar: lista de [texto, feito]. Só vitória conta. */
    need(p, n) { const f = RN.fases[n], d = Math.min(f.duels, p.drag[f.cls]), L = f.tracks.map(t => ['Vencer em ' + RN.tracksData[t].name, !!p.win[t]]); if (f.duels) L.push([(f.duels > 1 ? 'Ganhar ' + f.duels + ' arrancadas' : 'Ganhar 1 arrancada') + ' da classe ' + f.cls + ' (' + d + '/' + f.duels + ')', d >= f.duels]); return L; },
    /* andamento da carreira, de 0 a 100 */
    percent(p) { if (p.final) return 100; let v = 0; const each = 100 / RN.LAST; for (let n = 1; n <= RN.LAST; n++) { if (p.boss[n]) v += each; else if (n === p.fase) { const L = this.need(p, n); v += each * L.filter(x => x[1]).length / (L.length + 1); } } return Math.min(99, Math.round(v)); },
    open: (p, n) => n <= p.fase, clsOpen: (p, c) => RN.fases.findIndex(f => f && f.cls === c) <= p.fase,
    bossOpen(p, n) { return !!p.boss[n] || (this.open(p, n) && this.need(p, n).every(x => x[1])); },
    /* carreira antiga: traduz classes já abertas para fases */
    migrate(p) {
      const C = ['E', 'D', 'C', 'B', 'A'], of = k => ['E', 'D', 'C', 'B', 'A'].indexOf(k), old = [['orla2', 'centro2', 'sertao2', 'orlaS'], ['docas', 'porto2', 'sertao', 'portoS'], ['centro', 'serra2', 'sertao3', 'sertaoS'], ['porto', 'orla3', 'serra', 'centroS'], ['centro3', 'porto3', 'serra3', 'serraS']], done = k => old[of(k)].some(t => p.win[t]) && old[of(k)].filter(t => p.pod[t]).length >= 2 && p.drag[k] >= 2;
      let f = 1; for (const k of C) { if (!done(k)) break; f += 2; } f = Math.min(10, f); if (p.final) f = 11; p.fase = f; p.boss = {}; for (let i = 1; i < f; i++) p.boss[i] = 1; return p;
    },
    /* de 10 para 18 fases: cada chefe vencido continua vencido; as fases novas abertas no caminho ficam para jogar quando quiser */
    widen(p) {
      const M = { 1: 1, 2: 3, 3: 4, 4: 6, 5: 7, 6: 9, 7: 11, 8: 13, 9: 15, 10: 18 }, b = {}; for (const k in p.boss) if (M[k]) b[M[k]] = 1; p.boss = b; p.fase = p.fase > 10 ? RN.LAST + 1 : M[p.fase] || 1; p.scenes = { first: p.scenes.first || p.fase > 1 ? 1 : 0 }; for (let i = 1; i <= p.fase; i++) p.scenes['f' + i] = 1; p.k = 18; return p;
    }
  };

  /* ---------- história: [quem fala, texto]. '@' abre com o título da fase ---------- */
  const S = RN.kingScenes = {
    lose: [['King', 'Bonito. Mas bonito não atravessa a linha primeiro.'], ['Íris', 'Você chegou perto. Volta. Eu quero ver essa de novo.']],
    first: [['King', 'Então é você o novato que anda fazendo barulho na minha cidade.'], ['King', 'São dezoito degraus até mim. Em cada um tem alguém melhor que você. Por enquanto.'], ['Íris', 'Não liga. Ele fala isso para todo mundo. Quase ninguém passa do terceiro.']],
    f1: [['@', 1], ['Tonho', 'Funciona assim: vence nas duas ruas da fase e ganha na arrancada. Pódio paga a gasolina, mas não abre porta.'], ['Tonho', 'Aí o chefe aceita correr. Ganhou dele, abre a próxima. O primeiro é o Vovô. Não ri, não.']],
    b1: [['Vovô', 'Eu já corria aqui quando essa avenida era de terra. Duas voltas, garoto. Sem choro.']],
    w1: [['Vovô', 'Hm. Freou no lugar certo. Faz anos que ninguém freia no lugar certo.'], ['Vovô', 'Leva esse nitro. Eu só uso para esquentar o café.']],
    f2: [['@', 2], ['Tonho', 'Presta atenção: nesse trevo as ruas se cruzam, sem viaduto. Quem está atrasado passa na frente de quem está adiantado.'], ['Tonho', 'E não tenta cortar caminho pela outra rua. O carro fica travado um tempão e todo mundo passa por você.']],
    b2: [['Magrela', 'Cruzamento é igual fila de banco: quem hesita fica. Três voltas. Eu não hesito.']],
    w2: [['Magrela', 'Você passou a um palmo do meu para-choque. De propósito?'], ['Magrela', 'Gostei. Fica com esse reforço, você vai bater muito ainda.']],
    f5: [['@', 5], ['Ferrugem', 'Meu negócio é peça usada. Você entra com o carro, eu saio com as peças.'], ['Tonho', 'Aqui não ganha quem chega. Ganha quem quebra. Junta tiro, óleo e mina.']],
    b5: [['Ferrugem', 'Três carros no chão antes do relógio zerar. Se não conseguir, o quarto é o seu.']],
    w5: [['Ferrugem', 'Três! E sobrou lataria em você. Quase fiquei com pena de cobrar.'], ['Ferrugem', 'Leva essa gaiola. Está torta, mas segura.']],
    f8: [['@', 8], ['Kenji', 'Sabe por que eu ando de lado? Para ver a cara de quem ficou para trás.'], ['Íris', 'Ele sempre larga antes. Diz que é azar no relógio. Não é.']],
    b8: [['Kenji', 'Vou na frente, só para mostrar o caminho. Se me alcançar, a gente conversa.']],
    w8: [['Kenji', 'Você me passou por fora. POR FORA. Vou ter que rever a minha vida.'], ['Kenji', 'Freio esportivo, quase sem uso. Eu não freio mesmo.']],
    f10: [['@', 10], ['Bala', 'Lembra de mim? Eu lembro de você. Lembro bem.'], ['King', 'Deixei o Bala solto esta noite. Vamos ver se você só sabe correr.']],
    b10: [['Bala', 'Neblina, esquina e munição. Quatro carros no chão e eu paro de atirar. Talvez.']],
    w10: [['Bala', 'Acabou a munição. Acabou a neblina. Acabou o Bala.'], ['Bala', 'Pega o nitro. Daqui para cima eles não erram tiro como eu.']],
    f12: [['@', 12], ['Carcará', 'Eu pego. O Gringo segura. Funciona há três anos.'], ['Gringo', 'Nada pessoal, amigo. É só física.']],
    b12: [['Carcará', 'Dois carros, uma presa. Corre, passarinho.']],
    w12: [['Carcará', 'A presa comeu o bicho. Essa eu vou ter que contar.'], ['Gringo', 'Eu avisei que era física. A sua estava melhor.']],
    f14: [['@', 14], ['Duda Neblina', 'O jornal disse para ninguém sair de casa. Eu adoro quando a rua fica só para mim.'], ['Íris', 'Pneu de neve. Não discute, só coloca.']],
    b14: [['Duda Neblina', 'Seis faróis entram na nevasca. Um sai. Eu conheço o caminho de olho fechado, que é como a gente vai estar.']],
    w14: [['Duda Neblina', 'Abri o olho e era você na minha frente.'], ['Duda Neblina', 'O King não corre com tempo ruim. Guarda essa informação.']],
    f16: [['@', 16], ['Doutor', 'Diagnóstico: excesso de confiança. Tratamento: um susto.'], ['King', 'O Doutor nunca perdeu uma corrida que ele começou na frente.']],
    b16: [['Doutor', 'Largo primeiro. Você tem duas voltas para me alcançar. Pressão, pulso, pneu: confira tudo.']],
    w16: [['Doutor', 'Hora do óbito da minha invencibilidade: três e dezessete.'], ['Doutor', 'Leve o kit. Receita médica: usar só em reta.']],
    f17: [['@', 17], ['Fantasma', '...'], ['Íris', 'Ele não fala. Dizem que correu com o King há vinte anos. Dizem que ganhou.']],
    b17: [['Fantasma', 'Cinco esquinas. Uma volta.']],
    w17: [['Fantasma', 'Ele freia cedo na última curva da Coroa. Sempre freou.'], ['Íris', 'Ele falou com você. Ele nunca falou com ninguém.']],
    f3: [['@', 3], ['Dedé Graxa', 'Ouvi que você ganhou do velho. Aqui na oficina a gente corre diferente: o último da fila vai embora.'], ['Tonho', 'Nessa corrida não precisa chegar em primeiro o tempo todo. Só não pode ser o último quando o relógio zerar.']],
    b3: [['Dedé Graxa', 'Seis entram. A cada corte, um sai. Mexi no meu motor hoje cedo, só para avisar.']],
    w3: [['Dedé Graxa', 'Sobrou só você. Nem o meu motor mentindo no papel deu jeito.'], ['Dedé Graxa', 'Com essa grana já dá para pensar em um carro de verdade. Olha o Desapego antes de encarar o porto.']],
    f4: [['@', 4], ['King', 'Classe D. Já sabe trocar marcha sem quebrar o câmbio. Parabéns, eu acho.'], ['Íris', 'Daqui em diante tem aposta e tem óleo na pista. Olha o chão, não só o carro da frente.']],
    b4: [['Kátia Nitro', 'Curva é para quem tem medo de reta. Melhor de três, quatrocentos metros. Topa?']],
    w4: [['Kátia Nitro', 'Você trocou a última marcha no milésimo. Eu ouvi.'], ['Kátia Nitro', 'O kit de nitro é seu. E cuidado com o Risadinha. Ele ri demais.']],
    f6: [['@', 6], ['Risadinha', 'Meu novo melhor amigo! Tenho uma entrega fácil no porto. Coisinha rápida.'], ['Íris', 'Nada que ele fala é rápido. E nada é fácil.']],
    b6: [['Risadinha', 'É só levar o carro até o outro lado. Ah, talvez eu tenha avisado a polícia. Hehehe.'], ['Tonho', 'É armação! Não para por nada. Se encostarem em você parado, acabou.']],
    w6: [['Risadinha', 'Você... chegou? Ninguém chega!'], ['Risadinha', 'Tá, tá. Fica com o meu Kuro. Era a multa ou a chave.']],
    f7: [['@', 7], ['King', 'Estão falando de você no posto. Não gostei.'], ['Íris', 'Eu gostei. Mas lá em cima neva, e o pneu certo decide mais que o motor.']],
    b7: [['Dona Lu', 'Sente-se direito, meu bem. Hoje a aula é prática. Três voltas na neve, e eu não repito explicação.']],
    w7: [['Dona Lu', 'Nota dez. Em trinta e dois anos de sala eu dei quatro.'], ['Dona Lu', 'Agora você sabe a diferença entre correr e pilotar. O resto da turma ainda não sabe.']],
    f9: [['@', 9], ['King', 'Metade da escada. É onde a maioria vende o carro e arruma um emprego.'], ['Trovão', 'E é onde eu fico. Dá para me ouvir daí?']],
    b9: [['Trovão', 'O Bala trouxe munição para a noite toda. Fica por último e você vira sucata.']],
    w9: [['Trovão', 'Silêncio. Faz tempo que eu não escutava silêncio.'], ['Trovão', 'A Valkyrie é sua. Trata bem. Ela gosta de gritar.']],
    f11: [['@', 11], ['Madame', 'Então é essa a novidade da estação. Achei que fosse mais alto.'], ['Íris', 'Classe B. O dinheiro aqui tem outro tamanho, e o tombo também.']],
    b11: [['Madame', 'Chove, a pista brilha e eu estreio pintura nova. Não ouse me sujar.']],
    w11: [['Madame', 'Você me molhou inteira e ainda chegou antes. Que falta de educação maravilhosa.'], ['Madame', 'Fique com os freios. São de cerâmica, combinam com qualquer coisa.']],
    f13: [['@', 13], ['King', 'Fechei a cidade por sua causa. Uma viatura em cada esquina. De nada.'], ['Pivete', 'Aí, bora furar o cerco? Eu e você. Quem chegar primeiro do outro lado fica com o carro do outro.']],
    b13: [['Pivete', 'Regra: não ser preso. Outra regra: não ficar atrás de mim. Fui!']],
    w13: [['Pivete', 'Mano. MANO. Você passou por dentro da blitz!'], ['Pivete', 'Toma a chave da Vipera. Minha mãe vai me matar, mas valeu.']],
    f15: [['@', 15], ['King', 'Você chegou no meu quintal. Navalha. Viúva. Mostrem a saída.'], ['Íris', 'Ele nunca tinha mandado os dois juntos. Isso é medo.']],
    b15: [['Navalha', 'Ela fecha a porta, eu corto. Sempre foi assim.'], ['Navalha', 'Você só precisa ganhar dos dois. Ninguém nunca precisou só disso.']],
    w15: [['Navalha', 'O King vai perguntar quem errou. Vou falar a verdade: ninguém errou.'], ['Navalha', 'Fica com o meu Apex. Lá em cima você vai precisar.']],
    f18: [['@', 18], ['King', 'Ganhou das minhas ruas. Ganhou da minha gente. Falta ganhar de mim.'], ['King', 'Fecha a serra. Depois me procura na Coroa.'], ['Íris', 'Eu não sou prêmio de ninguém. Mas, se você ganhar, eu troco de carona. Quero ver quem é melhor.']],
    b18: [['King', 'Uma pista só. O Soberano na mesa, a chave na mão de quem chegar primeiro.'], ['Íris', 'Três voltas. Respira na primeira, ataca na segunda. A terceira ninguém ensina.']],
    win: [['King', '...'], ['King', 'Vinte anos. Ninguém nunca me fez olhar para a traseira de outro carro por três voltas.'], ['King', 'A chave é sua. Cuida do Soberano. E da cidade.'], ['Íris', 'Eu disse que ia do lado de quem fosse melhor. Destrava a porta.'], ['Íris', 'Vai pela orla. O sol está quase nascendo.']],
    lenda: [['Íris', 'Agora todo mundo quer correr com você. Acostuma.'], ['Tonho', 'As dezoito fases continuam abertas e os chefes querem revanche. Paga menos, mas mantém o motor quente.']]
  }; void S;
  /* depois do nascer do sol: o que foi de cada um */
  RN.epilogue = [
    ['vovo', 'Vovô', 'abriu uma escola de direção. Reprova todo mundo na primeira aula.'], ['dedé', 'Dedé Graxa', 'finalmente colocou no papel a potência certa do motor. Ninguém acreditou.'], ['katia', 'Kátia Nitro', 'quebrou o recorde da reta. O recorde era dela.'],
    ['risadinha', 'Risadinha', 'foi parado em uma blitz comum, por farol queimado. Não riu.'], ['donalu', 'Dona Lu', 'voltou a dar aula. A turma tem fila de espera.'], ['trovao', 'Trovão', 'colocou silenciador. Durou uma semana.'],
    ['magrela', 'Magrela', 'virou instrutora de trânsito. Ensina todo mundo a hesitar menos.'], ['kenji', 'Kenji', 'perdeu a vaga no mercado. O estacionamento nunca mais foi o mesmo.'],
    ['madame', 'Madame', 'comprou a avenida. Depois devolveu, por tédio.'], ['pivete', 'Pivete', 'contou para a mãe. Está a pé até março.'], ['duda', 'Duda Neblina', 'apresenta a previsão do tempo. Torce por chuva ao vivo.'], ['fantasma', 'Fantasma', 'ninguém sabe. O carro dele também não.'],
    ['navalha', 'Navalha', 'tirou férias pela primeira vez em nove anos.'], ['King', 'King', 'foi visto de madrugada em uma oficina de bairro, montando um carro do zero.']
  ];
})(window.RN);
;
/* ===== career.js ===== */
/* Carreira: dinheiro, garagem, mercado de usados, rachas do dia e recados. Só regras; a tela fica em phone.js. */
(function (RN) {
  'use strict';
  const C = RN.clamp, pickR = (r, a) => a[r() * a.length | 0], r10 = v => Math.round(v / 10) * 10;
  const SELL = ['Seu Nivaldo', 'Bia_auto', 'Kleber do Opalão', 'Desmanche JR', 'Tuca', 'Dona Neide', 'Marcão peças', 'Leo 16v', 'Jéssica M.', 'Zé Biela'];
  const COLS = [0xe0142f, 0xff7a10, 0x7a2cf0, 0xffc21a, 0x7fd21a, 0xf23fa0, 0x12b886, 0xc9ccd2, 0x2a2f38, 0x2f6bff];
  RN.paints = [0x0796d8, 0xe0142f, 0xff7a10, 0xffc21a, 0x2fae5a, 0x7a2cf0, 0xf23fa0, 0xe9ebee, 0x22262e, 0x0f4a3c];

  RN.classData = {
    E: { stake: 0,     win: [750, 380, 200],        cash: 20,  rep: 1,  pi: 92 },
    D: { stake: 250,   win: [2000, 950, 450],       cash: 30,  rep: 2,  pi: 215 },
    C: { stake: 700,   win: [4600, 2100, 950],      cash: 60,  rep: 4,  pi: 375 },
    B: { stake: 1800,  win: [10500, 4800, 2100],    cash: 130, rep: 8,  pi: 560 },
    A: { stake: 4500,  win: [21000, 9500, 4200],    cash: 280, rep: 15, pi: 725 },
    S: { stake: 18000, win: [75000, 38000, 18000],  cash: 1200, rep: 30, pi: 880 }
  };
  /* a partir de que fase alguém aceita vender cada carro para você */
  RN.carFase = { rato: 1, jagunco: 1, brasao: 4, kuro200: 7, valkyrie: 7, k3: 8, vipera: 12, apex: 14, rs: 16, eclipse: 18 };
  /* e de que fase em diante cada peça aparece nas lojas (prêmio de chefe vem antes) */
  const MF = { VER1: 1, VER2: 4, VER3: 6, VER4: 11, VER5: 13, BRA1: 1, BRA2: 7, BRA3: 10, BRA4: 13, BRA5: 15, KUR1: 6, KUR2: 10, KUR3: 14, KUR4: 16, KUR5: 18, KRI1: 8, KRI2: 11, KRI3: 16, KRI4: 17, LUP1: 12, LUP2: 13, LUP3: 17, LUP4: 18 };
  const SF = { cambio: [1, 1, 3, 8, 14], freio: [1, 1, 3, 7, 13], nitro: [1, 1, 3, 6, 11], chassi: [1, 1, 4, 8] };
  RN.partFase = id => { const p = RN.partsCatalog[id]; return p.slot === 'motor' ? MF[id] || 1 : p.slot === 'pneu' ? (p.comp === 'slick' ? 11 : p.comp === 'esporte' ? 5 : 1) : SF[p.slot][p.tier]; };
  RN.weathers = { limpo: 'Tempo seco', chuva: 'Chuva', neve: 'Neve', neblina: 'Neblina' };
  RN.times = { dia: 'De dia', tarde: 'Fim de tarde', noite: 'De noite', manha: 'Amanhecer' };
  RN.ranks = [[0, 'Novato'], [8, 'Conhecido no bairro'], [25, 'Respeitado'], [60, 'Terror da avenida'], [130, 'Lenda da cidade'], [260, 'Dono da rua']];
  RN.rankOf = rep => { let r = RN.ranks[0]; for (const k of RN.ranks) if (rep >= k[0]) r = k; return r[1]; };

  const V = 2; let S = null;
  RN.career = {
    get s() { return S; },
    /* jeitos de começar: cada um muda a estratégia dos primeiros dias */
    starts: {
      grana: { name: 'Pé-de-meia', cash: 8000, tip: 'Sem carro, com a carteira cheia. Dá para escolher um usado melhor ou guardar para as peças.' },
      oficina: { name: 'Mão na graxa', cash: 6000, tip: 'Você trabalhou com o Tonho: consertos e reformas pela metade do preço, para sempre. Carro acabado vira bom negócio.' },
      heranca: { name: 'Herança', cash: 4000, car: 'rato', tip: 'Um Rato 94 já mexido e inteiro, pronto para correr hoje. Sobra pouco dinheiro.' }
    },
    setLevel(id) { if (RN.levels[id]) { S.set.level = id; RN.level = RN.levels[id]; } },
    begin(id, level) {
      const o = this.starts[id]; if (!o || S.start) return false; S.start = id; S.cash = o.cash; this.setLevel(level); S.msgs = []; this.scene('f1');
      if (o.car) { const c = RN.newCar(o.car, 88, RN.paints[1]); c.parts.motor = RN.newPart('VER1', 88, 95); S.gift = 1; c.parts.nitro = RN.newPart('no1', 90, 95); this.addCar(c); this.msg('Tonho', 'Esse Rato era do seu tio e tá inteiro. Vai na fase 1, não cobra entrada. Pega a manha primeiro.'); }
      else { this.msg('Tonho', 'E aí! Soube que você juntou ' + RN.brl(o.cash) + ' pra entrar no racha. Primeiro passo: arranja um carro no Desapego. Usado, né, que novo não dá.'); this.msg('Tonho', id === 'oficina' ? 'Aqui na oficina você paga metade. Então olha os carros acabados: compra barato, reforma e corre.' : 'Dica: gasta uns R$ 5.000 no carro e guarda o resto. Desconfia de anúncio bonito demais; meu mecânico dá uma olhada antes, cobra baratinho.'); }
      return true;
    },
    repairCost: o => Math.round(RN.repairCost(o) * (S.start === 'oficina' ? .5 : 1) / 10) * 10,
    reformCost: o => Math.round(RN.reformCost(o) * (S.start === 'oficina' ? .5 : 1) / 10) * 10,
    fresh() {
      const rnd = RN.rng(Date.now() | 0); S = { v: V, n: 0, uid: 1, day: 1, cash: 6000, rep: 0, active: null, cars: [], stash: [], ads: [], used: [], events: [], msgs: [], prog: RN.progress.fresh(), queue: [], stats: { races: 0, wins: 0 }, best: {}, set: { camera: 'segue', muted: false, level: 'rua' }, seed: rnd() * 1e9 | 0 };
      this.setLevel('rua'); this.market(true); this.newEvents(); return S;
    },
    /* aceita carreiras da versão anterior: mantém dinheiro, carros e peças e abre as classes já dominadas */
    load(o) {
      if (!o || !Array.isArray(o.cars) || (o.v !== 1 && o.v !== V)) return false; S = o; S.set = Object.assign({ camera: 'segue', muted: false }, S.set); S.queue = S.queue || []; S.msgs = S.msgs || []; S.stash = S.stash || []; S.ads = S.ads || []; S.used = S.used || []; S.best = S.best || {}; S.stats = Object.assign({ races: 0, wins: 0 }, S.stats);
      if (o.v === 1) { S.v = V; S.prog = RN.progress.fresh(); this.msg('Tonho', 'A cidade mudou: agora são 20 ruas, cada uma com seu dono, e tem arrancada. Seu dinheiro, carros e peças continuam todos aqui.'); S.events = []; }
      const old = S.prog && !S.prog.fase, wide = S.prog && S.prog.k !== 18; S.prog = Object.assign(RN.progress.fresh(), S.prog); if (old) { RN.progress.migrate(S.prog); S.queue = S.queue.filter(q => RN.kingScenes[q]); S.events = []; } if (wide && o.v !== 1) { RN.progress.widen(S.prog); const n = Math.min(RN.LAST, S.prog.fase); S.queue = n > 1 ? ['f' + n] : []; S.events = []; this.msg('Tonho', 'A cidade cresceu: agora são 18 fases até o King, com ruas que se cruzam. Você está na fase ' + n + '. Dinheiro, carros e peças continuam seus. E agora só vitória abre porta.'); } if (!S.set.level) { S.start = S.start || 'antigo'; this.msg('Tonho', 'Conversei com a rapaziada: tava difícil demais. Os rivais aliviaram, o carro vira melhor e bater custa menos. No app Dificuldade você escolhe o tanto.'); } this.setLevel(S.set.level || 'rua'); RN.setUid(S.uid || 1); if (!S.events.length || !S.events[0].fase) this.newEvents(); return true;
    },
    dump() { S.uid = RN.getUid(); S.n++; return JSON.parse(JSON.stringify(S)); },
    rnd() { S.seed = (S.seed * 16807 + 11) % 2147483647; return S.seed / 2147483647; },
    msg(from, text) { S.msgs.unshift({ from, text, day: S.day, isNew: true }); S.msgs.length = Math.min(S.msgs.length, 30); },
    car() { return S.cars.find(c => c.u === S.active) || null; },

    /* ---------- mercado de usados ---------- */
    listing(kind, id, good) {
      const r = () => this.rnd(), honest = r() < .62, real = C(Math.round(good === undefined ? 22 + r() * 66 : good), 10, 92), said = honest ? C(real + Math.round((r() - .5) * 10), 8, 95) : C(real + 18 + Math.round(r() * 24), 30, 95);
      const item = kind === 'car' ? RN.newCar(id, real, pickR(r, COLS)) : RN.newPart(id, real, C(real + 10 + Math.round(r() * 20), 45, 96));
      if (kind === 'car' && r() < .3) { const b = RN.garageCars[id], ms = Object.values(RN.partsCatalog).filter(p => p.slot === 'motor' && p.brand === b.brand && p.size <= b.cofre); const up = ms[Math.min(ms.length - 1, 1 + (r() * 2 | 0))]; if (up && RN.partFase(up.id) <= (S.prog ? S.prog.fase : 1) + 1) item.parts.motor = RN.newPart(up.id, C(real - 8 + Math.round(r() * 20), 15, 90), 85); }
      const fake = JSON.parse(JSON.stringify(item)); fake.est = said; if (kind === 'car') for (const k in fake.parts) if (fake.parts[k]) fake.parts[k].est = C(fake.parts[k].est + said - real, 5, 95);
      const val = kind === 'car' ? RN.carValue(fake) : RN.partValue(fake);
      return { u: RN.newPart('fr1').u, kind, item, said, honest, price: r10(val * (.86 + r() * .42)), seller: pickR(r, SELL), seen: false, hag: 0, note: this.note(kind, said, real, honest, r) };
    },
    note(kind, said, real, honest, r) {
      const good = ['Só venda, não troco. Tudo funcionando.', 'Uso no dia a dia, sem barulho.', 'Vendo porque vou mudar de cidade.', 'Tem os sinais do tempo, mas vai longe.'], bad = ['Motivo: preciso do dinheiro HOJE.', 'Impecável!!! Não aceito mecânico.', 'Nunca correu, juro. Foto antiga.', 'Tá show, só trocar uma coisinha.'], low = ['Pra quem sabe mexer.', 'Precisa de carinho. Preço já é de quem quer resolver.', 'Vai no guincho. Aproveita as peças.'];
      return honest ? (real < 42 ? pickR(r, low) : pickR(r, good)) : pickR(r, bad);
    },
    market(first) {
      const r = () => this.rnd(), G = RN.garageCars; let L = S.used.filter(l => !first && r() < .45); const worth = S.cash + S.cars.reduce((a, c) => a + RN.carValue(c), 0);
      if (first) { L = [this.listing('car', 'rato', 64), this.listing('car', 'rato', 40), this.listing('car', 'jagunco', 52), this.listing('car', 'brasao', 26)]; L[0].honest = true; L[0].item.parts.motor = RN.newPart('VER1', 65, 88); L[0].said = 63; L[0].price = 2950; L[0].note = 'Era do meu avô. Anda direitinho.'; L[2].price = Math.min(L[2].price, 3900); L[3].item.parts.motor = RN.newPart('VER1', 58, 80); L[3].item.parts.cambio = RN.newPart('cx-VER-4', 55, 80); L[3].item.est = 44; L[3].said = 46; L[3].honest = true; L[3].price = 4300; L[3].note = 'Tiraram o motor bom e puseram um mil. O carro é ótimo.'; }
      const cars = RN.carOrder.filter(id => RN.carFase[id] <= Math.max(2, S.prog.fase) && G[id].price * .3 < worth * 1.7 + 3500), my = this.car();
      while (L.filter(l => l.kind === 'car').length < 4) L.push(this.listing('car', cars[Math.max(0, cars.length - 1 - ((cars.length < 4 ? r() : r() * r()) * Math.min(5, cars.length) | 0))]));
      const all = Object.values(RN.partsCatalog).filter(p => p.price < worth * .8 + 1500 && p.price > 250 && RN.partFase(p.id) <= S.prog.fase);
      while (L.filter(l => l.kind === 'part').length < 8) { let pool = all; if (my && r() < .62) pool = all.filter(p => !RN.fits(my, p.id)); const slot = pickR(r, ['motor', 'motor', 'cambio', 'pneu', 'freio', 'nitro', 'chassi']); const q = pool.filter(p => p.slot === slot); if (q.length) L.push(this.listing('part', pickR(r, q).id)); else if (!pool.length) break; }
      S.used = L;
    },
    inspectCost: l => (l.kind === 'car' ? 80 : 30),
    inspect(l) { const c = this.inspectCost(l); if (S.cash < c || l.seen) return false; S.cash -= c; l.seen = true; return true; },
    haggle(l) { if (l.hag) return null; l.hag = 1; const q = this.rnd(), k = l.said < 45 ? .12 : 0; if (q < .48 + k) { l.price = r10(l.price * (.80 + this.rnd() * .1)); return 'ok'; } if (q > .9) { S.used = S.used.filter(x => x !== l); return 'gone'; } return 'no'; },
    buyUsed(l) { if (S.cash < l.price) return false; S.cash -= l.price; S.used = S.used.filter(x => x !== l); if (l.kind === 'car') this.addCar(l.item); else S.stash.push(l.item); return true; },
    addCar(c) { S.cars.push(c); if (!S.active) { S.active = c.u; if (S.cars.length === 1 && !S.gift) { S.gift = 1; c.parts.nitro = RN.newPart('no1', 70, 85); this.msg('Tonho', 'Boa compra! Deixei uma garrafinha de nitro de presente no carro. Vai na fase 1, não cobra entrada. Pega a manha primeiro.'); } } },
    buyNew(kind, id, color) { const price = kind === 'car' ? RN.garageCars[id].price : RN.partsCatalog[id].price; if (S.cash < price || (kind === 'car' ? RN.carFase[id] : RN.partFase(id)) > S.prog.fase) return null; S.cash -= price; if (kind === 'car') { const c = RN.newCar(id, 100, color); this.addCar(c); return c; } const p = RN.newPart(id); S.stash.push(p); return p; },

    /* ---------- oficina ---------- */
    install(car, part) { if (RN.fits(car, part)) return false; const k = RN.partsCatalog[part.id].slot, old = car.parts[k]; car.parts[k] = part; S.stash = S.stash.filter(p => p !== part); if (old) S.stash.push(old); return true; },
    /* quanto a peça muda o carro: potência no seco para motor, câmbio, roda e freio; carga para nitro; proteção para reforço */
    worth(car, part) {
      const P = RN.partsCatalog, k = P[part.id].slot, o = car.parts[k], v = q => (q ? (k === 'nitro' ? P[q.id].cap * (.75 + .25 * q.est / 100) : P[q.id].armor) : 0); if (k === 'nitro' || k === 'chassi') return Math.round((v(part) - v(o)) * 100);
      const a = RN.carStats(car); car.parts[k] = part; const b = RN.carStats(car); car.parts[k] = o; return b ? b.pi - (a ? a.pi : 0) : -999;
    },
    /* peça nova: monta na hora se for melhor que a do carro; senão guarda na prateleira. Devolve o ganho, 0 (guardada) ou null (não serve) */
    mount(part) { const c = this.car(); if (!c || RN.fits(c, part)) return null; const d = this.worth(c, part); return d > 0 && this.install(c, part) ? d : 0; },
    /* a melhor peça da prateleira para cada lugar */
    bestOwned(car, slot) { let b = null, d = 0; for (const p of S.stash) { if (RN.partsCatalog[p.id].slot !== slot || RN.fits(car, p)) continue; const w = this.worth(car, p); if (w > d) { d = w; b = p; } } return b && { part: b, gain: d }; },
    /* monta tudo de melhor que já é seu; repete porque uma peça libera a outra (roda e freio, câmbio e motor) */
    bestFit(car) { let n = 0; for (let k = 0; k < 4; k++) { let any = 0; for (const sl of Object.keys(RN.slots)) { const b = this.bestOwned(car, sl); if (b && this.install(car, b.part)) { n++; any = 1; } } if (!any) break; } return n; },
    remove(car, slot) { if (slot !== 'nitro' && slot !== 'chassi') return false; const p = car.parts[slot]; if (!p) return false; car.parts[slot] = null; S.stash.push(p); return true; },
    fix(o, full) { const c = full ? this.reformCost(o) : this.repairCost(o); if (!c || S.cash < c) return false; S.cash -= c; if (full) RN.reform(o); else RN.repair(o); return true; },
    paint(car, color) { if (S.cash < 250) return false; S.cash -= 250; car.color = color; return true; },

    /* ---------- vender: desmanche paga pouco na hora; anúncio paga mais, mas demora ---------- */
    scrap(kind, o) { return r10((kind === 'car' ? RN.carValue(o) : RN.partValue(o)) * .55); },
    drop(kind, o) { if (kind === 'car') { S.cars = S.cars.filter(c => c !== o); if (S.active === o.u) S.active = S.cars[0] ? S.cars[0].u : null; } else S.stash = S.stash.filter(p => p !== o); S.ads = S.ads.filter(a => a.item !== o.u); },
    sellNow(kind, o) { S.cash += this.scrap(kind, o); this.drop(kind, o); },
    advertise(kind, o) { if (!S.ads.some(a => a.item === o.u)) S.ads.push({ item: o.u, kind, offer: 0, who: '' }); },
    findOwned(a) { return a.kind === 'car' ? S.cars.find(c => c.u === a.item) : S.stash.find(p => p.u === a.item); },
    accept(a) { const o = this.findOwned(a); if (!o || !a.offer) return false; S.cash += a.offer; this.drop(a.kind, o); return true; },

    /* ---------- rachas do dia ---------- */
    newEvents() {
      const r = () => this.rnd(), pr = S.prog;
      S.events = RN.circuit.map((c, i) => { const D = RN.tracksData[c.track], cd = RN.classData[c.cls], sp = RN.isSprint(c.track), k = (.88 + .08 * (i % 4)) * (pr.win[c.track] ? .65 : 1); return { id: c.track, fase: c.fase, cls: c.cls, track: c.track, sprint: sp, time: pickR(r, D.times), weather: pickR(r, D.weathers), laps: c.laps, pi: RN.fases[c.fase].pi + RN.fases[c.fase].tracks.indexOf(c.track) * 10, stake: cd.stake, win: cd.win.map(v => r10(v * k)), cops: r() < .1 + c.fase * .035 ? 2 : 1, seed: r() * 1e9 | 0, dono: c.dono, gang: c.gang, prize: pr.win[c.track] ? null : c.prize }; });
      if (S.stats.races === 0) Object.assign(S.events[0], { time: 'tarde', weather: 'limpo', pi: 78, cops: 1 });
    },
    locked(ev) { const p = S.prog; if (ev.boss) return RN.progress.bossOpen(p, ev.boss) ? null : 'Complete as metas da fase'; return RN.progress.open(p, ev.fase) ? null : 'Fase ' + ev.fase + ' fechada'; },
    /* corrida contra o chefe da fase n */
    bossEvent(n) { const f = RN.fases[n], b = f.boss, dm = b.mode === 'reta' ? this.duel(RN.dragGoal[b.id]) : null, re = !!S.prog.boss[n], T = RN.tracksData[b.track]; return { id: 'boss' + n, boss: n, fase: n, final: n === RN.LAST, need: b.need, head: b.head, endAt: b.endAt, rematch: re, mode: b.mode, drag: b.mode === 'reta', solo: !!b.solo, cls: n === RN.LAST ? 'S' : f.cls, track: b.track, sprint: !!T.end, laps: b.laps || (b.mode === 'elimina' || b.mode === 'guerra' ? 3 : 1), time: b.time, weather: b.weather, pi: dm ? dm.pi : b.pi, mt: dm && dm.mt, stake: 0, win: [r10(b.pay * (re ? .3 : 1)), 0, 0], cops: b.cops || 1, seed: (S.day * 77 + n * 13 + (S.stats.drags || 0) * 977) | 0, dono: b.id, gang: b.gang || [], rival: b.id, skill: Math.min(.93, .90 + RN.level.duel), prize: re ? null : b.item }; },
    /* arrancada: o carro do rival é fixo. mt = [seu tempo, tempo a bater] */
    duel(goal) { const c = this.car(), st = c && RN.carStats(c, 'limpo'); return { pi: RN.dragPi(goal), mt: st ? [RN.dragTime(st), goal] : null }; },
    /* o caminho mais barato até o tempo do rival, só com o que está à venda hoje: primeiro no seu carro, depois em outro */
    dragPlan(goal) {
      const me = this.car(), P = RN.partsCatalog, f = S.prog.fase, own = S.stash.map(p => p.id); let best = null;
      const look = (c, base, mine) => { const L = s => [c.parts[s]].concat(Object.values(P).filter(p => p.slot === s && RN.partFase(p.id) <= f && !RN.fits(c, p.id)).map(p => ({ id: p.id, est: 100, teto: 100 }))), M = L('motor'), X = L('cambio'), o = { m: c.parts.motor, x: c.parts.cambio }, pr = (p, was) => p === was || !p || own.includes(p.id) ? 0 : P[p.id].price;
        for (const m of M) for (const x of X) { const cost = base + pr(m, o.m) + pr(x, o.x); if (best && cost >= best.cost) continue; c.parts.motor = m; c.parts.cambio = x; const st = m && x && RN.carStats(c, 'limpo'); if (st && RN.dragTime(st) <= goal + .02) best = { cost, car: mine ? '' : RN.garageCars[c.id].name, parts: [m !== o.m && 'motor ' + P[m.id].name, x !== o.x && P[x.id].name].filter(Boolean) }; } c.parts.motor = o.m; c.parts.cambio = o.x; };
      if (me) look(me, 0, 1); if (!best) for (const id of RN.carOrder) if (RN.carFase[id] <= f) look(RN.newCar(id, 100, 0), RN.garageCars[id].price, 0); return best;
    },
    dragEvent(cls) { const p = S.prog, n = Math.min(2, p.drag[cls]), id = RN.dragLeague[cls][n], q = RN.rivalById(id), D = RN.tracksData[RN.dragTrack[cls]], dm = this.duel(RN.dragGoal[cls][n]); return { id: 'drag' + cls, drag: true, cls, n, rival: id, track: RN.dragTrack[cls], time: D.times[0], weather: 'limpo', pi: dm.pi, mt: dm.mt, skill: Math.min(.93, .85 + n * .055 + RN.classes.indexOf(cls) * .008 + RN.level.duel), pay: r10(RN.dragPay[cls][0] * (p.drag[cls] > 2 ? .6 : 1 + n * .25)), stake: RN.dragPay[cls][1], seed: (S.day * 131 + cls.charCodeAt(0) + (S.stats.drags || 0) * 977) | 0 }; },
    /* ficha de cada adversário para este racha, já com o clima do dia */
    lineup(ev) {
      if (ev.solo) return []; if (ev.final) { const st = RN.statsFromPI(905, ev.weather); st.nitroCap = 1.8; return [this.entry(RN.king.name, RN.king.car, RN.king.color, st, .992, .98, { nos: 1.4, corner: 1.02, pace: RN.level.pace[5] }, 0xffc861)]; }
      const wetDay = ev.weather === 'chuva' || ev.weather === 'neve', me = this.car(), far = c => { if (!me) return true; const b = me.color; return Math.abs((c >> 16) - (b >> 16)) + Math.abs((c >> 8 & 255) - (b >> 8 & 255)) + Math.abs((c & 255) - (b & 255)) > 110; };
      return [ev.dono].concat(ev.gang).map((id, i) => { const q = RN.rivalById(id), t = q.t, pi = ev.pi + t.pi + (i ? [0, 2, -6, -16, -26][i] : 20) + (wetDay ? t.wet : t.wet > 40 ? -12 : 0), st = RN.statsFromPI(Math.max(55, pi), ev.weather); st.grip *= t.corner; const col = far(q.color) ? q.color : COLS.find(far); const e = this.entry(q.name, q.car, col, st, Math.min(.99, t.skill + (i ? 0 : .012)), t.wits, t, col); e.traits = Object.assign({}, t, { pace: RN.level.pace[RN.classes.indexOf(ev.cls)] + (ev.boss ? RN.bossPace[ev.boss] || 0 : 0) - RN.level.gap * i - (S.stats.races < 2 ? .02 : 0) }); e.rid = id; e.pi = Math.round(pi); e.dono = !i; return e; });
    },
    entry(name, carId, color, st, skill, wits, traits, glow) { const G = RN.garageCars[carId]; st.mass = G.kg / 1120; return { name, carData: { id: carId, name: G.name, stats: st, shape: G.shape }, color, glow, skill, wits, traits }; },
    playerEntry(ev) { const c = this.car(), st = RN.carStats(c, ev.weather), G = RN.garageCars[c.id]; return { name: 'Você', carData: { id: c.id, name: G.name, stats: st, shape: G.shape }, color: c.color, glow: 0x00e5ff }; },
    canRace(ev) { const c = this.car(), l = ev.drag && !ev.boss ? (RN.progress.clsOpen(S.prog, ev.cls) ? null : 'Classe ' + ev.cls + ' fechada') : this.locked(ev); if (l) return l; if (!c) return 'Você ainda não tem carro.'; if (!RN.carStats(c)) return 'Falta peça no carro.'; if (S.cash < ev.stake) return 'Faltam ' + RN.brl(ev.stake - S.cash) + ' para a aposta.'; return null; },

    /* ---------- depois do racha ---------- */
    settle(ev, res) { // res: { place, cash, minHp, wrecks, busted, best }
      const cd = RN.classData[ev.cls], car = this.car(), q = car.parts, out = { place: res.place, cash: res.cash, prize: 0, loss: 0, fine: 0, wear: [], rep: 0 };
      const pr = S.prog;
      if (ev.boss) { if (res.place === 1) this.beat(ev, out); }
      else if (res.place <= 3) { out.prize = r10(ev.win[res.place - 1] * RN.level.pay); out.rep = Math.round(cd.rep * [1, .5, .25][res.place - 1] + .4); pr.pod[ev.track] = 1; } else out.loss = r10(ev.stake * [.5, .75, 1][res.place - 4] * RN.level.bet);
      if (res.place === 1) { if (!ev.boss && !pr.win[ev.track]) { pr.win[ev.track] = 1; out.bonus = this.givePrize(ev); } pr.streak = 0; } else if (res.place > 3 || ev.boss) { pr.streak++; if (pr.streak >= 3) { pr.streak = 0; const v = r10(cd.win[2] * .8); S.cash += v; out.help = v; this.msg('Tonho', 'Três derrotas seguidas acontece. A galera da oficina fez uma vaquinha: ' + RN.brl(v) + '. Arruma o carro, volta em uma fase anterior para juntar dinheiro ou alivia no app Dificuldade.'); } } else pr.streak = 0;
      if (res.busted) out.fine = Math.min(r10(ev.stake * .3 + 100), Math.max(0, S.cash)); S.cash = Math.max(0, S.cash + out.prize + out.cash - out.loss - out.fine); S.rep += out.rep;
      const P = RN.partsCatalog, k = ev.laps / 3 * .62, r = () => .8 + this.rnd() * .4, hurt = (o, v, name) => { if (!o) return; const a = o.est; o.est = Math.max(0, Math.round(o.est - v * r())); if (a !== o.est) out.wear.push([name, a, o.est]); };
      const m = P[q.motor.id], x = P[q.cambio.id], cp = RN.compounds[P[q.pneu.id].comp], over = Math.max(0, m.cv / x.max - 1), wet = ev.weather === 'chuva' || ev.weather === 'neve', wrong = (cp === RN.compounds.chuva || cp === RN.compounds.neve) && !wet ? 1.7 : 1;
      hurt(q.motor, 5 * k, 'Motor'); hurt(q.cambio, (3 + over * 55) * k, 'Câmbio'); hurt(q.pneu, cp.wear * k * wrong, 'Pneus'); hurt(q.freio, 4 * k, 'Freios'); hurt(q.nitro, 2 * k, 'Nitro'); hurt(car, (100 - res.minHp) * .10 + res.wrecks * 7, 'Lataria');
      car.races++; S.stats.races++; if (res.place === 1) { S.stats.wins++; car.wins++; } const bk = ev.track, b = S.best[bk]; if (res.best && (!b || res.best < b)) { S.best[bk] = res.best; out.record = true; }
      // o King olha os números e comenta
      const st = RN.carStats(car, ev.weather), need = RN.piOf(RN.statsFromPI(ev.pi, ev.weather)), R = RN.ranges, ns = RN.statsFromPI(ev.pi, ev.weather); let weak = 'top', wd = 1e9; for (const z in R) { const d = (st[z] - ns[z]) / (R[z][1] - R[z][0]); if (d < wd) { wd = d; weak = z; } }
      if (!ev.final && (S.stats.races <= 2 || res.place > 3 || res.place === 1) && this.rnd() < (res.place > 3 ? .8 : .5)) this.msg('King', RN.kingAdvice({ place: res.place, mine: st.pi, need, comp: P[q.pneu.id].comp, weather: ev.weather, over: st.over, est: q.motor.est, wrecks: res.wrecks, walls: res.walls || 0, gap: res.gap || 0, weak, day: S.day }));
      if (S.stats.races === 1) this.scene('first'); if (ev.final && res.place !== 1) this.scene('lose', true); this.ready(out);
      this.nextDay(out, ev); return out;
    },
    scene(id, again) { if (!again && S.prog.scenes[id]) return; S.prog.scenes[id] = 1; if (!S.queue.includes(id)) S.queue.push(id); },
    /* chefe derrotado: paga, entrega o prêmio e abre a próxima fase */
    beat(ev, out) {
      const p = S.prog, n = ev.boss, first = !p.boss[n]; out.prize = r10(ev.win[0] * RN.level.pay); out.rep = first ? 4 + n * 3 : 2; out.boss = n; p.boss[n] = 1; if (!first) return;
      out.first = true; if (ev.final) { p.final = 1; p.fase = RN.LAST + 1; const c = RN.newCar('soberano', 100, RN.king.color); c.parts.nitro = RN.newPart('no4'); c.parts.chassi = RN.newPart('bl2'); S.cars.push(c); out.bonus = 'O Soberano é seu'; out.ending = true; S.endDay = S.day; this.scene('lenda'); return; }
      out.bonus = this.givePrize(ev); p.fase = Math.max(p.fase, n + 1); this.scene('w' + n); this.scene('f' + (n + 1));
    },
    /* avisa uma vez quando o chefe passa a aceitar o desafio */
    ready(out) { const p = S.prog, n = p.fase; if (n > RN.LAST || p.boss[n] || p.scenes['r' + n] || !RN.progress.bossOpen(p, n)) return; p.scenes['r' + n] = 1; out.ready = n; this.msg(RN.bossName(n), n === RN.LAST ? 'A Coroa. Hoje. Vem quando tiver coragem.' : 'Tá bom, eu aceito. Aparece aí para o desafio da fase ' + n + '.'); },
    givePrize(ev) {
      const p = ev.prize, c = this.car(), who = RN.rivalById(ev.dono).name; if (!p) return ''; let t = '';
      if (p.t === 'cash') { S.cash += p.v; t = RN.brl(p.v) + ' do ' + who; } else if (p.t === 'car') { const k = RN.newCar(p.id, 62, RN.rivalById(ev.dono).color); S.cars.push(k); t = RN.garageCars[p.id].name + ' do ' + who; }
      else { let id = p.id; if (p.t === 'tire') { const G = c && RN.garageCars[c.id]; id = 'pn-' + p.id + '-' + (c ? RN.partsCatalog[c.parts.pneu.id].aro : G ? G.aro[0] : 15); } S.stash.push(RN.newPart(id, 100, 100)); t = RN.partsCatalog[id].name; }
      this.msg(who, ev.boss ? 'Aposta é aposta: ' + t + '. Já está na sua garagem.' : 'Você ganhou na minha rua. Palavra é palavra: ' + t + '. Mas eu quero revanche.'); return t;
    },
    prizeText(p) { return !p ? 'Já derrotado: prêmio menor' : p.t === 'cash' ? '+ ' + RN.brl(p.v) : p.t === 'car' ? '+ o carro: ' + RN.garageCars[p.id].name : p.t === 'tire' ? '+ jogo de pneus ' + RN.compounds[p.id].name.toLowerCase() : '+ ' + RN.partsCatalog[p.id].name; },
    /* arrancada: rápida, paga pouco, mas abre portas */
    settleDrag(ev, res) {
      const p = S.prog, c = this.car(), q = c.parts, out = { drag: true, win: res.win, prize: res.win ? r10(ev.pay * RN.level.pay) : 0, loss: res.win ? 0 : r10(ev.stake * RN.level.bet), cash: 0, fine: 0, wear: [], news: [] };
      if (ev.boss) { out.prize = out.loss = 0; if (res.win) this.beat(ev, out); } S.cash = Math.max(0, S.cash + out.prize - out.loss); S.stats.drags = (S.stats.drags || 0) + 1; if (res.win && !ev.boss) { S.rep += 1; if (p.drag[ev.cls] < 3) { p.drag[ev.cls]++; if (p.drag[ev.cls] === 3) { const b = r10(ev.pay * 1.5); S.cash += b; out.prize += b; out.news.push('Liga ' + ev.cls + ' fechada'); } } }
      const m = q.motor.est, x = q.cambio.est; q.motor.est = Math.max(0, m - 1); q.cambio.est = Math.max(0, x - (res.bad || 0) - 1); q.pneu.est = Math.max(0, q.pneu.est - 1); if (!S.best.reta || res.time < S.best.reta) { S.best.reta = res.time; out.record = true; }
      S.rep += out.rep || 0; this.ready(out);
      if (S.stats.drags === 1) this.msg('King', res.win ? 'Na reta não tem desculpa. Você ganhou no tempo certo. Continua.' : 'Arrancada é relógio. Larga com o ponteiro no verde e troca quando ele chegar no verde de novo.'); S.day += S.stats.drags % 3 === 0 ? 1 : 0; return out;
    },
    nextDay(out, ev) {
      const r = () => this.rnd(); S.day++; this.market(); this.newEvents();
      for (const a of S.ads) { const o = this.findOwned(a); if (!o) continue; if (r() < .72) { const v = a.kind === 'car' ? RN.carValue(o) : RN.partValue(o), nw = r10(v * (.72 + r() * .42)); if (nw > a.offer || r() < .4) { a.offer = nw; a.who = pickR(r, SELL); } } }
      S.ads = S.ads.filter(a => this.findOwned(a)); if (S.ads.some(a => a.offer)) this.msg('Desapego', 'Chegou proposta nos seus anúncios.');
      const c = this.car(), n = S.stats.races, st = c && RN.carStats(c);
      if (n === 2) this.msg('Tonho', 'Arrancada é rápida e barata. Paga pouco, mas sem ganhar arrancada o chefe da fase não aceita o seu desafio.');
      if (n === 1) this.msg('Tonho', out.place <= 3 ? 'Olha ele! Já botou grana no bolso. Mas lembra: para abrir a próxima fase tem que vencer, pódio não basta.' : 'Relaxa, primeira vez é assim. Nas fases 1 a 3 não se paga nada, vai de novo.');
      if (n === 3) this.msg('Tonho', 'Dica: motor maior sem câmbio que aguente só patina. Olha sempre o limite de cv do câmbio.');
      if (n === 5) this.msg('Tonho', 'Peça de motor e câmbio só serve na mesma montadora. Trocar de marca é começar de novo, então pensa antes.');
      if (n === 7) this.msg('Tonho', 'Cada conserto deixa a peça um pouco mais cansada. Uma hora vale mais trocar ou mandar reformar.');
      if (c && c.parts.motor.est < 30) this.msg('Tonho', 'Esse motor do ' + RN.garageCars[c.id].name + ' tá pedindo socorro. Abaixo de 28% ele começa a falhar no meio do racha.');
      if (c && c.parts.pneu.est < 30) this.msg('Tonho', 'Seu pneu tá careca. Troca antes de encostar na parede.');
      if (st && !S.maxTip && c.id === 'rato' && st.cv > 105) { S.maxTip = 1; this.msg('Tonho', 'O Rato já deu o que tinha que dar: no cofre dele não cabe motor maior. Hora de juntar pra outro carro.'); }
      if (S.cash < 300 && S.cars.length) this.msg('Tonho', 'Ficou liso? As fases 1 a 3 são de graça e a arrancada E também. Bora recuperar.');
      if (ev.final && out.place === 1) this.msg('Íris', 'Deixei meu capacete no banco do carona. Amanhã eu escolho a rua.');
    }
  };
  RN.brl = v => 'R$ ' + Math.round(v).toLocaleString('pt-BR');
})(window.RN);
;
/* ===== env.js ===== */
/* Horário e clima: cor do céu, sol, postes, névoa, chuva e neve. Tudo vira uniforme de shader. */
(function (RN) {
  'use strict';
  const T = {
    noite: { amb: [52, 64, 94],    sky: [.050, .066, .120], sun: [.095, .125, .228], lamp: 1,   em: 1,   win: 1,   head: 1,   sh: .62, sa: .55, lo: [.90, .97, 1.16], hi: [1.05, 1, .93], expo: 1.32, haze: [.0035, .0045, .010], moon: 1 },
    dia:   { amb: [176, 172, 164], sky: [.30, .38, .50],    sun: [1.15, 1.05, .86],  lamp: 0,   em: .30, win: .05, head: .07, sh: .50, sa: .60, lo: [.93, .99, 1.10], hi: [1.03, 1.01, .95], expo: .98, haze: [.004, .005, .006], moon: 0 },
    tarde: { amb: [148, 104, 88],  sky: [.20, .15, .25],    sun: [1.25, .56, .22],   lamp: .55, em: .8,  win: .7,  head: .55, sh: 1.15, sa: .58, lo: [.94, .88, 1.20], hi: [1.12, .98, .80], expo: 1.12, haze: [.022, .010, .008], moon: 0 },
    manha: { amb: [118, 122, 150], sky: [.22, .25, .38],    sun: [.85, .55, .48],    lamp: .3,  em: .6,  win: .35, head: .5,  sh: .95, sa: .50, lo: [.92, .96, 1.14], hi: [1.07, .99, .92], expo: 1.10, haze: [.018, .016, .022], moon: 0 }
  };
  T.aurora = { amb: [184, 136, 124], sky: [.33, .23, .29], sun: [1.55, .82, .44], lamp: .12, em: .5, win: .28, head: .3, sh: 1.1, sa: .46, lo: [.98, .91, 1.14], hi: [1.15, 1, .82], expo: 1.14, haze: [.032, .014, .009], moon: 0 };
  const mul = (a, k) => a.map(v => v * k);
  RN.makeEnv = function (time, weather) {
    const b = T[time] || T.noite, e = Object.assign({}, b, { time, weather, wet: 0, snow: 0, rain: 0, flakes: 0, fog: 0 });
    if (weather === 'chuva') { const n = time === 'noite'; e.wet = 1; e.rain = 1; e.amb = mul(b.amb, n ? .92 : .74); e.sun = mul(b.sun, .3); e.sky = mul(b.sky, n ? 1 : .8); e.sa = b.sa * .5; e.head = Math.max(b.head, .5); e.lamp = Math.max(b.lamp, .35); e.em = Math.max(b.em, .6); e.haze = mul(b.haze, 2.6); }
    if (weather === 'neve') { e.snow = 1; e.flakes = 1; e.amb = mul(b.amb, .98); e.sun = mul(b.sun, .55); e.sa = b.sa * .7; e.head = Math.max(b.head, .4); e.lamp = Math.max(b.lamp, .3); e.haze = mul(b.haze, 2.2); e.expo = b.expo * (time === 'noite' ? 1 : .74); }
    if (weather === 'neblina') { e.fog = 1; e.sun = mul(b.sun, .4); e.sa = b.sa * .45; e.head = Math.max(b.head, .7); e.lamp = Math.max(b.lamp, .6); e.em = Math.max(b.em, .7); e.wet = .35; }
    return e;
  };
  RN.applyEnv = function (e) {
    const U = RN.U; U.uSky.value.fromArray(e.sky); U.uSun.value.fromArray(e.sun); U.uHaze.value.fromArray(e.haze); U.uEm.value = e.em; U.uWin.value = e.win; U.uWet.value = e.wet; U.uSnow.value = e.snow; U.uFog.value = e.fog; U.uHeadK.value = e.head; U.uMoon.value = e.moon; U.uRefl.value = e.refl0 === undefined ? 1 : e.refl0;
    if (e.light) { U.uLM.value = e.light; U.uRF.value = e.refl; U.uRect.value.set(e.rect.x, e.rect.z, 1 / e.rect.w, 1 / e.rect.h); }
  };
})(window.RN);
;
/* ===== textures.js ===== */
/* Texturas geradas em tempo de execução: asfalto, atlas de efeitos, letreiros e mapas de luz da cidade. */
(function (RN) {
  'use strict';
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const tau = Math.PI * 2;

  function tex(c, o) {
    const t = new THREE.CanvasTexture(c); t.flipY = false; t.premultiplyAlpha = false;
    t.generateMipmaps = !(o && o.noMip); t.minFilter = o && o.noMip ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
    if (o && o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 2; return t;
  }

  /* R = granulação e rachaduras, G = variação média, B = manchas grandes (poças). Repete sem emenda. */
  RN.makeAsphalt = function () {
    const S = 512, rnd = RN.rng(77), c = cv(S, S), g = c.getContext('2d'), img = g.createImageData(S, S), D = img.data;
    const lat = n => { const a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = rnd(); return (x, y) => {
      const u = x / S * n, v = y / S * n, i = u | 0, j = v | 0, f = u - i, h = v - j, sf = f * f * (3 - 2 * f), sh = h * h * (3 - 2 * h), I = (i + 1) % n, J = (j + 1) % n;
      return (a[j * n + i] * (1 - sf) + a[j * n + I] * sf) * (1 - sh) + (a[J * n + i] * (1 - sf) + a[J * n + I] * sf) * sh; }; };
    const l4 = lat(4), l9 = lat(9), l18 = lat(18), l40 = lat(40), l90 = lat(90);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const k = (y * S + x) * 4, m = l9(x, y) * .5 + l18(x, y) * .3 + l40(x, y) * .2, b = l4(x, y) * .55 + l9(x, y) * .3 + l18(x, y) * .15;
      D[k] = 90 + l90(x, y) * 60 + rnd() * 70 + (rnd() > .985 ? 70 : 0); D[k + 1] = m * 255; D[k + 2] = RN.clamp((b - .5) * 1.7 + .5, 0, 1) * 255; D[k + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    // rachaduras e remendos só no canal R
    g.globalCompositeOperation = 'multiply'; g.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      let x = rnd() * S, y = rnd() * S, a = rnd() * tau; g.beginPath(); g.moveTo(x, y);
      for (let j = 0; j < 26; j++) { a += (rnd() - .5) * 1.1; x += Math.cos(a) * 9; y += Math.sin(a) * 9; g.lineTo(x, y); }
      g.strokeStyle = 'rgb(60,255,255)'; g.lineWidth = 1.6; g.stroke();
    }
    return tex(c, { repeat: true });
  };

  /* Atlas 4x5 de máscaras (só o alfa interessa). */
  RN.TILE = { glow: 0, smoke: 1, streak: 2, ring: 3, shadow: 4, flame: 5, oil: 6, star: 7, OIL: 8, MG: 9, SPIKE: 10, NITRO_CELL: 11, CASH: 12, halo: 13, mark: 14, mine: 15, disc: 16, square: 17 };
  RN.makeAtlas = function () {
    const Z = 160, c = cv(Z * 4, Z * 5), g = c.getContext('2d'), rnd = RN.rng(5);
    const at = (i, f) => { g.save(); g.beginPath(); g.rect((i % 4) * Z, (i >> 2) * Z, Z, Z); g.clip(); g.translate((i % 4) * Z + Z / 2, (i >> 2) * Z + Z / 2); g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round'; f(); g.restore(); };
    const rad = (r, st, x, y) => { const q = g.createRadialGradient(x || 0, y || 0, 0, x || 0, y || 0, r); st.forEach(([o, a]) => q.addColorStop(o, `rgba(255,255,255,${a})`)); g.fillStyle = q; g.beginPath(); g.arc(x || 0, y || 0, r, 0, tau); g.fill(); };
    at(0, () => rad(74, [[0, 1], [.12, .72], [.3, .3], [.6, .07], [1, 0]]));
    at(1, () => { for (let i = 0; i < 26; i++) { const a = rnd() * tau, d = rnd() * 38; rad(18 + rnd() * 20, [[0, .2], [.6, .1], [1, 0]], Math.cos(a) * d, Math.sin(a) * d); } });
    at(2, () => { g.save(); g.scale(.16, 1); rad(72, [[0, 1], [.35, .8], [1, 0]]); g.restore(); });
    at(3, () => { g.lineWidth = 9; g.globalAlpha = .35; g.beginPath(); g.arc(0, 0, 60, 0, tau); g.stroke(); g.globalAlpha = 1; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 60, 0, tau); g.stroke(); });
    at(4, () => { g.shadowColor = '#fff'; g.shadowBlur = 22; for (let i = 0; i < 2; i++) { g.beginPath(); g.rect(-26, -48, 52, 96); g.fill(); } });
    at(5, () => { const q = g.createLinearGradient(0, -70, 0, 70); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(.75, 'rgba(255,255,255,.8)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(0, -70); g.bezierCurveTo(10, -10, 30, 20, 20, 50); g.quadraticCurveTo(0, 72, -20, 50); g.bezierCurveTo(-30, 20, -10, -10, 0, -70); g.fill(); });
    at(6, () => { g.shadowColor = '#fff'; g.shadowBlur = 5; g.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * tau, r = 50 + Math.sin(a * 3 + 1) * 8 + Math.sin(a * 5) * 6 + Math.sin(a * 7 + 2) * 3; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); for (let i = 0; i < 7; i++) { const a = rnd() * tau; g.beginPath(); g.arc(Math.cos(a) * 66, Math.sin(a) * 66, 2 + rnd() * 4, 0, tau); g.fill(); } });
    at(7, () => { rad(30, [[0, 1], [.4, .4], [1, 0]]); for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * tau / 8); g.scale(.07, 1); rad(i % 2 ? 48 : 74, [[0, .9], [1, 0]]); g.restore(); } });
    at(8, () => { g.beginPath(); g.moveTo(0, -46); g.bezierCurveTo(12, -18, 34, 0, 34, 20); g.arc(0, 20, 34, 0, Math.PI); g.bezierCurveTo(-34, 0, -12, -18, 0, -46); g.fill(); g.globalCompositeOperation = 'destination-out'; g.lineWidth = 7; g.beginPath(); g.arc(0, 20, 20, .3, 1.7); g.stroke(); });
    at(9, () => { for (const x of [-26, 0, 26]) { g.beginPath(); g.moveTo(x - 9, 40); g.lineTo(x - 9, -14); g.quadraticCurveTo(x - 8, -36, x, -46); g.quadraticCurveTo(x + 8, -36, x + 9, -14); g.lineTo(x + 9, 40); g.fill(); } g.globalCompositeOperation = 'destination-out'; g.fillRect(-60, 20, 120, 5); });
    at(10, () => { g.beginPath(); for (let i = 0; i < 16; i++) { const r = i % 2 ? 28 : 50, a = i / 16 * tau; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(0, 0, 15, 0, tau); g.fill(); g.globalCompositeOperation = 'source-over'; g.beginPath(); g.arc(0, 0, 7, 0, tau); g.fill(); });
    at(11, () => { g.beginPath(); g.moveTo(14, -52); g.lineTo(-30, 8); g.lineTo(-4, 8); g.lineTo(-14, 52); g.lineTo(30, -10); g.lineTo(4, -10); g.closePath(); g.fill(); });
    at(12, () => { g.font = '900 92px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', 0, 5); });
    at(13, () => { g.lineWidth = 5; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(0, 0, 66, i * tau / 6, i * tau / 6 + .72); g.stroke(); } g.lineWidth = 2; g.globalAlpha = .6; g.beginPath(); g.arc(0, 0, 56, 0, tau); g.stroke(); g.globalAlpha = .08; g.beginPath(); g.arc(0, 0, 56, 0, tau); g.fill(); });
    at(14, () => { g.lineWidth = 5; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(0, 0, 62, i * tau / 4 + .45, i * tau / 4 + 1.12); g.stroke(); } });
    at(17, () => { g.fillRect(-52, -30, 104, 60); });
    at(16, () => { g.beginPath(); g.arc(0, 0, 70, 0, tau); g.fill(); });
    at(15, () => { g.beginPath(); for (let i = 0; i < 20; i++) { const r = i % 2 ? 34 : 60, a = i / 20 * tau; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); });
    return tex(c);
  };

  /* Letreiros: linhas de neon, cada uma com sua cor. */
  RN.SIGNS = [['BAR DO CAIS', '#ff2e63'], ['OFICINA 24H', '#22d3ee'], ['PADARIA', '#ffb14a'], ['HOTEL ORLA', '#ff4f8b'], ['CINE MARÉ', '#8b7bff'], ['PASTEL', '#ffd166'], ['SAMBA', '#ff7a3d'], ['AÇAÍ', '#c07bff'], ['BOTECO', '#4be3a0'], ['SEM PLACA', '#ff3b5c']];
  RN.makeSigns = function () {
    const W = 1024, R = 153, c = cv(W, 1536), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, W, 1536);
    RN.SIGNS.forEach(([t, col], i) => {
      const y = i * R + R / 2; g.save(); g.beginPath(); g.rect(0, i * R, W, R); g.clip();
      g.strokeStyle = col; g.globalAlpha = .55; g.lineWidth = 4; g.strokeRect(14, i * R + 9, W - 28, R - 18); g.globalAlpha = 1;
      g.font = 'italic 900 112px "Big Shoulders Display", "Arial Narrow", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const w = g.measureText(t).width; g.translate(W / 2, y + 6); g.scale(Math.min(1.35, 930 / w), 1);
      g.shadowColor = col; g.shadowBlur = 22; g.lineWidth = 11; g.strokeStyle = col; g.strokeText(t, 0, 0); g.strokeText(t, 0, 0); g.shadowBlur = 0; g.fillStyle = '#fff'; g.fillText(t, 0, 0);
      g.restore();
    });
    const t = tex(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };

  /* Mapas do mundo (vista de cima): luar com sombras projetadas, poças de luz dos postes e reflexo no molhado.
     Valores guardados em raiz quadrada. */
  RN.RECT = { x: -430, z: -310, w: 850, h: 650 };
  RN.makeLightMaps = function (lights, blocks, env, rect, q0) {
    const RC = rect || RN.RECT, Q = q0 || 1.8, W = Math.round(RC.w * Q), H = Math.round(RC.h * Q), L = cv(W, H), F = cv(W, H), S = cv(W, H), g = L.getContext('2d'), f = F.getContext('2d'), sh = S.getContext('2d');
    const X = x => (x - RC.x) * Q, Y = z => (z - RC.z) * Q;
    const blob = (k, x, y, r, col, a, sx, sy) => { k.save(); k.translate(x, y); k.scale(sx || 1, sy || 1); const q = k.createRadialGradient(0, 0, 0, 0, 0, r); for (const [o, m] of [[0, 1], [.18, .86], [.4, .5], [.65, .19], [.85, .05], [1, 0]]) q.addColorStop(o, rgba(col, a * m)); k.fillStyle = q; k.fillRect(-r, -r, r * 2, r * 2); k.restore(); };
    g.fillStyle = 'rgb(' + env.amb.map(v => v | 0).join(',') + ')'; g.fillRect(0, 0, W, H); f.fillStyle = '#000'; f.fillRect(0, 0, W, H);
    // sombras do luar: cada volume varre o chão na direção oposta à lua
    sh.fillStyle = env.moon ? '#000' : '#0c1030'; const shape = (k, b, gx, gz, grow) => { k.save(); k.translate(X(b.x + gx), Y(b.z + gz)); k.rotate(-b.r); if (b.round) { k.beginPath(); k.arc(0, 0, b.w * Q / 2, 0, tau); k.fill(); } else k.fillRect(-(b.w / 2 + grow) * Q, -(b.d / 2 + grow) * Q, (b.w + grow * 2) * Q, (b.d + grow * 2) * Q); k.restore(); };
    for (const b of blocks) { const n = Math.max(1, Math.ceil(b.h * .75)); for (let i = b.lift ? n : 0; i <= n; i++) shape(sh, b, env.sh * b.h * i / n, env.sh * .8 * b.h * i / n, 0); }
    g.globalAlpha = env.sa; g.drawImage(S, 0, 0); g.globalAlpha = env.sa * .2; for (const [i, j] of [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]) g.drawImage(S, i, j); g.globalAlpha = 1;
    // luzes por cima
    g.globalCompositeOperation = f.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      const pw = l.lamp ? env.lamp : env.em; if (pw <= .02) continue; blob(g, X(l.x), Y(l.z), l.r * Q, l.c, l.a * pw);
      if (l.w) { for (let i = -2; i <= 2; i++) blob(f, X(l.x + i * l.w / 5), Y(l.z + 2), 4.5 * Q, l.c, .32 * pw, 1, 2.1); }
      else if (!l.soft) { blob(f, X(l.x), Y(l.z + 1), 3.4 * Q, l.c, .26 * pw, .5, 2.4); blob(f, X(l.x), Y(l.z), 12 * Q, l.c, .1 * pw); }
    }
    // contato com o chão
    g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(4,6,16,.34)'; for (const b of blocks) if (!b.lift) { shape(g, b, .3, .3, 1.1); shape(g, b, .2, .2, .5); }
    return { light: tex(L, { noMip: true }), refl: tex(F, { noMip: true }) };
  };
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
})(window.RN);
;
/* ===== shaders.js ===== */
/* Shaders. A cidade inteira é iluminada por um mapa de luz assado; faróis e explosões entram ao vivo. */
(function (RN) {
  'use strict';
  const v4 = n => Array.from({ length: n }, () => new THREE.Vector4());
  RN.U = {
    uTime: { value: 0 }, uAsp: { value: null }, uLM: { value: null }, uRF: { value: null }, uSigns: { value: null },
    uRect: { value: new THREE.Vector4() }, uCam: { value: new THREE.Vector3() },
    uSky: { value: new THREE.Vector3(.05, .066, .12) }, uSun: { value: new THREE.Vector3(.1, .12, .22) }, uHaze: { value: new THREE.Vector3() }, uEm: { value: 1 }, uWin: { value: 1 }, uWet: { value: 0 }, uSnow: { value: 0 }, uFog: { value: 0 }, uHeadK: { value: 1 }, uMoon: { value: 1 }, uRefl: { value: 1 },
    uHead: { value: v4(7) }, uHeadI: { value: new Float32Array(7) }, uDyn: { value: v4(8) }, uDynC: { value: v4(8) }
  };
  const COMMON = `
precision highp float;
uniform float uTime; uniform sampler2D uAsp,uLM,uRF; uniform vec4 uRect; uniform vec3 uCam;
uniform vec3 uSky,uSun,uHaze;uniform float uEm,uWin,uWet,uSnow,uFog,uHeadK,uMoon,uRefl; uniform vec4 uHead[7]; uniform float uHeadI[7]; uniform vec4 uDyn[8]; uniform vec4 uDynC[8];
vec2 wuv(vec2 p){return (p-uRect.xy)*uRect.zw;}
vec3 lmap(vec2 p){vec3 c=texture2D(uLM,wuv(p)).rgb;c*=c*2.5;return c/(1.+max(c.r,max(c.g,c.b))*.32);}
vec3 refl(vec2 p){p-=(uCam.xz-p)*.05;vec3 c=texture2D(uRF,wuv(p)).rgb;return c*c*1.9;}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec3 beams(vec2 p){float s=0.;for(int i=0;i<7;i++){vec2 d=p-uHead[i].xy;float f=dot(d,uHead[i].zw);if(f>0.&&f<44.){float l=d.x*uHead[i].w-d.y*uHead[i].z;
 float a=abs(l)-.75;float w=.55+f*.2;float b=exp(-a*a/(w*w));s+=b*smoothstep(0.,3.5,f)*smoothstep(44.,10.,f)/(1.+f*.07)*uHeadI[i]*.8;}}return vec3(1.,.93,.8)*s*uHeadK;}
vec3 dyn(vec2 p){vec3 s=vec3(0.);for(int i=0;i<8;i++){vec2 d=p-uDyn[i].xz;float r=uDyn[i].w;float q=dot(d,d)/(r*r+.001);if(q<1.)s+=uDynC[i].rgb*(1.-q)*(1.-q);}return s;}
float line(float d,float w,float px){return clamp((w-abs(d))/px+.5,0.,1.)*min(1.,2.*w/px);}
`;

  RN.GLSL_COMMON = COMMON;
  /* Chão: KIND 0 pista, 1 quarteirão, 2 calçada, 3 mar/canal, 4 calçadão de ondas, 5 areia */
  RN.groundMaterial = kind => new THREE.ShaderMaterial({
    uniforms: RN.U, defines: { KIND: kind },
    vertexShader: `attribute vec4 aT;attribute float aL;varying vec4 vT;varying float vL;varying vec3 vW;void main(){vT=aT;vL=aL;vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    fragmentShader: COMMON + `
varying vec4 vT;varying float vL;varying vec3 vW;
float shore(float x){return 236.5+sin(x*.045)*1.8+sin(x*.13+1.)*.7+sin(uTime*.55+x*.03)*1.3+sin(uTime*.9-x*.08)*.5;}
float rings(vec2 p){vec2 c=floor(p),f=fract(p)-.5;float r=hash(c),t=fract(uTime*(.5+r*.4)+r*7.);vec2 o=vec2(hash(c+3.),hash(c+9.))*.5-.25;float d=length(f-o);return sin((d-t*.45)*46.)*smoothstep(.07,0.,abs(d-t*.45))*(1.-t)*step(.6,r);}
void main(){
 vec2 p=vW.xz;vec3 a=texture2D(uAsp,p*.085).rgb;vec3 b=texture2D(uAsp,p*.0135+.37).rgb;
 float grain=a.r;float px=fwidth(p.x)+fwidth(p.y);
 vec3 L=lmap(p);vec3 H=beams(p);vec3 D=dyn(p);
#if KIND==3
 float sea=vL;float sd=1e3;if(sea>.5&&sea<1.5){sd=p.y-shore(p.x);if(sd<0.)discard;}
 vec2 w1=texture2D(uAsp,p*vec2(.022,.034)+vec2(uTime*.006,uTime*.009)).gb-.5,w2=texture2D(uAsp,p*vec2(.05,.071)-vec2(uTime*.011,-uTime*.007)).gb-.5;
 vec2 n=w1*1.1+w2*.9;vec2 q=p+n*vec2(5.,11.);
 vec3 deep=mix(vec3(.006,.020,.040),vec3(.010,.052,.066),smoothstep(24.,0.,sd)*.8+.25*(w1.x+.5));deep+=uSky*vec3(.10,.34,.42)*(.7+.6*(w1.x+.5))+uSun*vec3(.02,.05,.05);
 vec3 c=deep+refl(q)*1.5+lmap(q)*vec3(.06,.10,.13);
 float cr=n.x*1.3+n.y*1.6;float rp=sin(p.x*.55+n.x*16.+uTime*.9)*sin(p.y*1.9+n.y*22.-uTime*1.3);float fine=texture2D(uAsp,p*vec2(.12,.26)+vec2(uTime*.02,uTime*.013)).r;float gl=smoothstep(.80,1.,rp)*smoothstep(.50,.72,fine);c+=(vec3(.42,.52,.66)*uMoon+uSun*.7+uSky*.4)*gl*.55*smoothstep(-.35,.35,cr);c*=.86+.28*smoothstep(-.4,.4,rp*.5+cr);
 c+=(H+D)*.12*(.6+cr);
 if(sea>.5&&sea<1.5){float f=smoothstep(1.4,0.,sd)+.55*smoothstep(.5,0.,abs(sd-3.4-sin(uTime*.5+p.x*.05)*1.2-w2.x*3.))+.35*smoothstep(.4,0.,abs(sd-7.5-w1.y*5.));f*=smoothstep(.36,.62,a.g*.6+a.r*.5);c=mix(c,vec3(.62,.70,.76)*(L*.9+.16),clamp(f,0.,.85));}
 else{float e=vT.w>.5?vT.z:(sea>1.5?99.:min(abs(p.x-vT.x),abs(p.x-vT.y)));c*=smoothstep(-.5,2.5,e)*.75+.25;}
 if(uSnow>.5&&vT.w>.5){float ck=smoothstep(.035,.0,abs(b.g-.5))*.5;c=mix(c,mix(vec3(.42,.56,.66),vec3(.75,.82,.88),smoothstep(.4,.6,b.b))*(L*.8+uSky*.3)*(1.-ck),.9);}
 gl_FragColor=vec4(c,1.);
#else
 vec3 alb=vec3(.058,.060,.076)*(.62+grain*.76)*(.70+b.g*.62);
 float wet=.16;float pud=0.;float paint=0.;
#if KIND==0
 float s=vT.x,d=vT.y,ad=abs(d),hw=vT.z,k=vT.w;wet=vL*mix(.3,1.,max(uMoon,uWet));
 float pd=fwidth(d)+1e-4,ps=min(fwidth(s)+1e-4,2.);
 float worn=smoothstep(.22,.62,a.g*.6+b.r*.5+grain*.15);
 // trilhas de pneu gastas e emendas do asfalto
 alb*=1.-.20*exp(-pow((ad-3.0)/1.1,2.))-.10*exp(-pow((ad-6.6)/.9,2.));
 alb*=1.-.35*line(mod(s,37.)-18.,.09,ps);
 float edge=line(ad-(hw-.5),.12,pd);
 float cen=max(line(ad-.17,.075,pd),0.);
 float lane=line(ad-4.7,.075,pd)*step(mod(s,11.),4.4);
 alb=mix(alb,vec3(.56,.55,.52),max(edge*.9,lane*.62)*worn);
 alb=mix(alb,vec3(.62,.38,.06),cen*.82*worn);paint=max(max(edge,lane),cen);
 {float ed=s-1.2-sin(d*1.7)*.16-(a.g-.5)*.9;if(ad<hw+.4&&ed>-.9&&ed<.9)alb=mix(alb,vec3(.66,.63,.58),smoothstep(.9,.6,abs(ed))*smoothstep(.18,.5,grain*.5+a.g*.55)*.95);}
 if(ad>hw){float cv=smoothstep(.004,.009,abs(k));float st=step(.5,fract(s/3.));vec3 z=mix(vec3(.50,.33,.035),vec3(.035,.035,.04),st);z=mix(z,vec3(.14,.14,.15),smoothstep(.55,.3,a.g*.6+b.r*.5));alb=mix(vec3(.17,.17,.185)*(.7+grain*.6),z*(.75+grain*.4),cv);wet=.1;paint=1.;}
 alb*=1.-.4*smoothstep(hw+1.,hw+1.7,ad);
#endif
#if KIND==1
 vec2 g=abs(fract(p/vec2(9.,9.))-.5)*9.;float joint=max(line(g.x-4.5,.05,px),line(g.y-4.5,.05,px));
 vec3 grass=mix(vec3(.030,.062,.030),vec3(.055,.085,.032),a.g)*(.55+grain*.9);
 alb=vec3(.080,.080,.092)*(.6+grain*.7)*(.62+b.g*.7)*(1.-.35*joint)*(.86+.28*hash(floor(p/9.+.5)));
 float gm=smoothstep(.50,.56,b.b+.12*(a.g-.5));if(vL>1.5){vec3 er=mix(vec3(.30,.115,.045),vec3(.40,.20,.085),b.g)*(.62+grain*.6)*(.8+.4*a.g);er*=1.-.25*smoothstep(.03,.0,abs(b.r-.55));alb=er;grass=mix(vec3(.16,.13,.045),vec3(.10,.115,.03),a.g)*(.6+grain*.8);gm=smoothstep(.62,.70,b.b+.2*(a.g-.5))*.8;}else if(vL>.5){alb=mix(grass*1.25,vec3(.085,.06,.035)*(.6+grain),smoothstep(.60,.72,b.g+.1*(a.r-.5))*.7);gm=1.-smoothstep(.60,.72,b.g+.1*(a.r-.5))*.7;grass*=1.25;}alb=mix(alb,grass,gm);wet=vL>.5?.05:.30*(1.-gm);
#endif
#if KIND==2
 vec2 g=abs(fract(p/1.6)-.5)*1.6;float joint=max(line(g.x-.8,.05,px),line(g.y-.8,.05,px));
 alb=mix(vec3(.17,.165,.17),vec3(.12,.12,.135),step(.5,hash(floor(p/1.6+.5))))*(.65+grain*.6)*(1.-.35*joint);wet=.12;
#endif
#if KIND==4
 float ph=p.y*1.15+sin(p.x*.62)*1.75;float bw=smoothstep(-.10,.10,sin(ph)*1.);float av=clamp(px*.9-.25,0.,1.);bw=mix(bw,.5,av);
 alb=mix(vec3(.030,.030,.036),vec3(.50,.485,.45),bw)*(.68+grain*.5)*(.85+.3*hash(floor(p*2.2)));wet=.10;paint=1.;
#endif
#if KIND==6
 alb=vec3(.20,.195,.19)*(.62+grain*.42)*(.72+b.g*.55);alb*=1.-.55*smoothstep(.60,.70,texture2D(uAsp,p*.05+.2).b);{vec2 g=abs(fract(p/6.)-.5)*6.;alb*=1.-.5*max(line(g.x-3.,.04,px),line(g.y-3.,.04,px));float ln=max(line(abs(p.x)-2.6,.07,px)*step(abs(p.y),4.4),line(p.y+4.4,.07,px)*step(abs(p.x),2.6));alb=mix(alb,vec3(.55,.36,.04),ln*.8);}wet=.5;
#endif
#if KIND==5
 float wetS=smoothstep(4.5,0.,shore(p.x)-p.y);
 alb=mix(vec3(.40,.31,.20),vec3(.13,.10,.075),wetS)*(.72+grain*.34)*(.82+.36*a.g);alb*=1.-.18*smoothstep(.55,.62,texture2D(uAsp,p*.21).g);wet=.0;paint=1.-wetS*.7;
#endif
 wet=mix(wet,min(1.,wet*.55+.62),uWet*(1.-.5*paint));
 if(uSnow>.01){float cov=smoothstep(.30,.52,b.g*.5+a.g*.35+.18);
#if KIND==0
 float tr=exp(-pow((ad-3.)/1.5,2.))+exp(-pow((ad-6.6)/1.2,2.));cov*=clamp(.30+.75*smoothstep(hw-1.6,hw+.6,ad)-.42*tr+.45*(b.r-.45),0.,1.);
#else
 cov=.55+.45*cov;
#endif
 alb=mix(alb,vec3(.66,.71,.80)*(.86+grain*.2),cov*uSnow);wet*=1.-cov;}
 float n=b.b+(a.g-.5)*.10;pud=smoothstep(.0,.06,n-mix(1.02,.55,wet))*(1.-paint*.55);
 vec2 dis=(b.gb-.5)*vec2(1.6,3.)+(a.gr-.5)*vec2(.9,1.6);
 if(pud>.01||uWet>.6)dis=mix(dis,(a.gb-.5)*.8,pud)+(rings(p*.42)+uWet*rings(p*.9+7.))*.4;
 vec3 R=refl(p+dis);
 vec3 lit=L+D*1.4+H*1.9;
 vec3 c=alb*lit*1.35;
 float sheen=(.03+.16*wet+.10*uWet)*smoothstep(.42,.75,grain*.6+a.g*.5);
 c+=R*alb*1.5*(1.-pud)+R*sheen*.4+(H+D)*sheen*.08*grain;
 // poça: espelho do céu violeta com nuvens e das luzes
 vec3 sky=mix(uSky*vec3(.20,.22,.28),uSky*vec3(.75,.48,.52),texture2D(uAsp,(p-uCam.xz*.6)*.006).b);
 vec3 pc2=sky+R*1.0+L*.05+D*.18+H*.05;
 c=mix(c,pc2,pud*.84);
 
#if KIND==6
 gl_FragColor=vec4(c,.80);
#else
 gl_FragColor=vec4(c,1.);
#endif
#endif
}` });

  /* Névoa baixa: apanha a cor das luzes em volta e dá volume ao ar. */
  RN.hazeMaterial = () => new THREE.ShaderMaterial({
    uniforms: RN.U, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation,
    vertexShader: `varying vec2 vP;void main(){vP=position.xz;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    fragmentShader: COMMON + `varying vec2 vP;void main(){float n=texture2D(uAsp,vP*.0042+vec2(uTime*.0016,-uTime*.001)).b*texture2D(uAsp,vP*.0105-vec2(uTime*.003,uTime*.0014)).g;n=smoothstep(.16,.52,n);vec3 l=lmap(vP);float f=uFog*(.35+.65*n);gl_FragColor=vec4(l*.05*n*uEm+uHaze*n+(l*.11+uSky*.28)*f,0.);}` });

  /* Objetos estáticos. aM: x tipo, y emissivo. tipos: 0 liso 1 contêiner 2 telhado 3 fachada 4 luz 5 letreiro 6 mobiliário da rua 7 mural geométrico 8 telha 9 copa de árvore */
  RN.staticMaterial = () => new THREE.ShaderMaterial({
    uniforms: RN.U, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 aC;attribute vec2 aM;attribute vec2 aUV;varying vec3 vC,vN,vP;varying vec2 vM,vUV;void main(){vC=aC;vN=normal;vP=position;vM=aM;vUV=aUV;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    fragmentShader: COMMON + `
uniform sampler2D uSigns;varying vec3 vC,vN,vP;varying vec2 vM,vUV;
void main(){
 vec3 N=normalize(vN);vec3 col=vC;float t=vM.x;vec3 em=vec3(0.);
 if(t>4.5&&t<5.5){vec3 s=texture2D(uSigns,vUV).rgb;float fl=.86+.14*step(.08,fract(sin(floor(uTime*9.)+vM.y*17.)*43.7));gl_FragColor=vec4(s*1.45*fl*(.35+.65*uEm)+vec3(.004)+uSky*.05,1.);return;}
 if(t>3.5&&t<4.5){gl_FragColor=vec4(col*vM.y*uEm+col*uSky*.8,1.);return;}
 float pu=fwidth(vUV.x)+1e-4;
 if(t>.5&&t<1.5){float r=abs(fract(vUV.x/.42)-.5)*2.;float f=clamp(1.-pu/.42*1.2,0.,1.);col*=mix(.8,.55+.6*smoothstep(.25,.6,r),f);col*=.8+.4*texture2D(uAsp,vP.xz*.11+vP.y*.07).g;}
 else if(t>1.5&&t<2.5){float r=abs(fract(vUV.x/1.1)-.5)*2.;float f=clamp(1.-pu/1.1*1.2,0.,1.);col*=mix(.9,.72+.4*smoothstep(.1,.4,r),f);col*=.55+.8*texture2D(uAsp,vP.xz*.035).g;}
 else if(t>8.5)col*=.55+.9*texture2D(uAsp,vP.xz*.16+vP.y*.05).g;
 else if(t>7.5){float r=fract(vUV.x/.62);float f=clamp(1.2-pu/.62,0.,1.);float v=fract(vUV.y/.8);col*=mix(.85,(.60+.62*sin(r*3.1416))*(.80+.2*smoothstep(0.,.35,v)),f);col*=.72+.55*hash(floor(vec2(vUV.x/.62,vUV.y/.8)))*f+.25*(1.-f);}
 else if(t>6.5){float z=floor(vM.y+.5);float cs=3.6+floor(hash(vec2(z,1.))*3.)*1.2;vec2 c=floor(vUV/cs),q=fract(vUV/cs);float h=hash(c+z*3.1),h2=hash(c+z*7.7+5.);if(h2<.25)q=vec2(q.y,1.-q.x);else if(h2<.5)q=1.-q;else if(h2<.75)q=vec2(1.-q.y,q.x);
  vec3 A=vec3(.80,.72,.55),B1=vec3(.72,.10,.12),C1=vec3(.03,.20,.36),D1=vec3(.86,.42,.05),E1=vec3(.03,.36,.30);vec3 bg=h<.4?A:(h<.7?C1:E1),fg=h2*1.7-floor(h2*1.7)<.5?B1:D1;if(h>.85)fg=A;float dd=h<.55?length(q)-.92:(h<.8?q.x+q.y-1.:length(q-.5)-.36);float e=smoothstep(.02,-.02,dd);if(h<.55)e*=1.-smoothstep(.02,-.02,length(q)-.46);col=mix(bg,fg,e)*.62*(.7+.5*texture2D(uAsp,vP.xz*.06).g);}
 else if(t>5.5)col*=.72+.5*texture2D(uAsp,vP.xz*.06).g;
 else if(t>2.5){vec2 c=floor(vUV/vec2(2.6,3.));vec2 q=fract(vUV/vec2(2.6,3.));float on=step(.62,hash(c+floor(vM.y+.5)));float w=step(.18,q.x)*step(q.x,.82)*step(.25,q.y)*step(q.y,.8);em=mix(vec3(1.,.62,.28),vec3(.5,.8,1.),step(.8,hash(c+5.)))*on*w*.5*uWin*clamp(1.3-fwidth(vUV.y)*.5,.15,1.);col*=1.-w*.6;}
 else col*=.72+.5*texture2D(uAsp,vP.xz*.06).g;
 vec2 lp=vP.xz+N.xz*2.4;float hi=t>5.5&&t<6.5?0.:smoothstep(5.,14.,vP.y);
 vec3 L=lmap(lp)*mix(1.2,.34,hi);
 float moon=max(0.,dot(N,normalize(vec3(-.45,.8,-.35))));
  if(uSnow>.01&&(t<4.5||t>5.5))col=mix(col,vec3(.62,.68,.78),uSnow*smoothstep(.35,.75,N.y+.35*(texture2D(uAsp,vP.xz*.05).g-.5))*.92);
 vec3 lit=L*(.42+.58*max(N.y,.3))*mix(.62,1.,uMoon)+(uSky*.42+uSun*moon)*mix(.55,1.,max(hi,1.-uMoon));
 vec3 H=beams(vP.xz)*(t>5.5&&t<6.5?.5:step(vP.y,3.2));lit+=H*(.25+1.6*length(N.xz))+dyn(vP.xz)*(1.-hi)*1.3;
 float ao=t>5.5&&t<6.5?1.:mix(.5,1.,smoothstep(0.,2.6,vP.y+N.y*2.2));
 gl_FragColor=vec4(col*lit*ao*1.25+em+(t<.5?col*vM.y:vec3(0.)),1.);
}` });

  /* Carros. aM: 0 pintura 1 vidro 2 preto 3 farol 4 lanterna 5 metal 6 segunda cor */
  RN.carMaterial = (paint, stripe, W) => {
    const own = { uPaint: { value: new THREE.Color(paint) }, uStripe: { value: stripe }, uW: { value: W }, uBrake: { value: 0 }, uFlash: { value: 0 }, uSoot: { value: 0 }, uLen: { value: 4.8 }, uCab: { value: new THREE.Vector2() } };
    const m = new THREE.ShaderMaterial({
      uniforms: Object.assign({}, RN.U, own), side: THREE.DoubleSide,
      vertexShader: `attribute float aM;varying float vM;varying vec3 vN,vP,vO;void main(){vM=aM;vO=position;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: COMMON + `
varying float vM;varying vec3 vN,vP,vO;uniform vec3 uPaint;uniform float uStripe,uW,uBrake,uFlash,uSoot,uLen;uniform vec2 uCab;
void main(){
 vec3 N=normalize(vN),V=normalize(uCam-vP);if(dot(N,V)<0.)N=-N;vec3 R=reflect(-V,N);float nv=max(dot(N,V),0.);
 float t=floor(vM+.5);
 if(t==3.){gl_FragColor=vec4(vec3(1.,.95,.82)*mix(4.2,.75,1.-uRefl),1.);return;}
 if(t==7.||t==8.){float ph=step(.5,fract(uTime*2.6+(t==8.?.5:0.)));gl_FragColor=vec4((t==7.?vec3(1.,.02,.04):vec3(.04,.16,1.))*(.35+ph*6.),1.);return;}
 if(t==4.){gl_FragColor=vec4(vec3(1.,.035,.03)*(.9+uBrake*5.),1.);return;}
 vec3 L=lmap(vP.xz);vec3 E=uSky*(.6+.5*R.y)*(1.-uMoon)*1.5+lmap(vP.xz+R.xz*13.)*mix(.35,.85,uMoon)+refl(vP.xz+R.xz*16.)*.8;
 E*=mix(.22,1.,uRefl);
 float band=smoothstep(.35,.0,abs(R.x*.8+R.z*.35-.28));
 // no estúdio: faixas de luz do teto correndo pela lataria
 if(uRefl<.9){float st=smoothstep(.06,.0,abs(fract(R.x*1.1+R.z*.25+.1)-.5)-.10)*smoothstep(.15,.6,R.y);E+=vec3(1.,.95,.86)*st*.75+vec3(.05,.06,.09)*smoothstep(-.2,.6,R.y);band=0.;}E+=mix(uSun*.55+uSky*.3,vec3(.10,.13,.2),uMoon)*(.35+band*1.5);
 float F=.05+.95*pow(1.-nv,4.);
 vec3 D=dyn(vP.xz);vec3 lit=L*1.25*(.4+.6*max(N.y,0.))+mix(uSky*.35+uSun*max(0.,dot(N,vec3(-.45,.8,-.35)))*.35,vec3(.075,.09,.13),uMoon)+D*1.4+beams(vP.xz)*length(N.xz)*.8;
 vec3 c;
 if(t==1.){c=vec3(.004,.006,.01)+E*(.12+F)*.75;}
 else if(t==2.){c=vec3(.012)*lit*2.+E*.02;}
 else if(t==5.){c=vec3(.5,.52,.56)*(E*.7+lit*.35);}
 else{vec3 p=uPaint;float ax=abs(vO.x),px=fwidth(vO.x)+fwidth(vO.z);
  vec3 s2=dot(p,vec3(.33))>.45?vec3(.012):vec3(.78);
  if(uStripe>2.5){float bk=step(uCab.y-.25,vO.z)+step(vO.z,uCab.x+.1);p=mix(p,vec3(.012,.014,.02),clamp(bk,0.,1.));}
  else if(uStripe>1.5)p=mix(p,s2,line(ax-uW*.2,uW*.085,px)*step(.5,N.y));else if(uStripe>.5)p=mix(p,s2,line(vO.x-uW*.34,uW*.10,px)*step(.5,N.y));
  if(t==6.)p=vec3(.02);
  // caixas de roda, saia escura, portas e maçaneta
  float side=smoothstep(.45,.75,abs(N.x));float wd=length(vec2(vO.y-.385,abs(vO.z)-uLen*.305));float arch=smoothstep(.475,.45,wd)*step(.55,ax/uW)*smoothstep(.70,.45,N.y);float skirt=smoothstep(.36,.32,vO.y);
  c=p*lit*1.05+(p*.8+.05)*E*(.42+F)+E*F*.5;
  float sp=pow(max(0.,dot(R,normalize(vec3(-.32,.9,-.28)))),60.);c+=mix(uSun*1.6,vec3(.8,.88,1.),uMoon)*sp*.7;
  float gap=0.;gap=max(gap,line(vO.z-uCab.y-.03,.02,px));gap=max(gap,line(vO.z-uCab.x+.03,.02,px));gap=max(gap,line(ax-uW*.80,.018,px)*step(uCab.y,vO.z));gap=max(gap,line(ax-uW*.78,.018,px)*step(vO.z,uCab.x));{float zm=(uCab.x+uCab.y)*.5-.05;float dl=max(line(vO.z-uCab.y+.42,.012,px),line(vO.z-zm,.012,px))*step(.40,vO.y)*step(vO.y,.90);gap=max(gap,dl*side);float hd=step(abs(vO.z-zm-.16),.09)*step(abs(vO.y-.70),.018)*side;c=mix(c,vec3(.02),hd*.8);}c*=1.-.6*gap*step(vO.y,1.02);c=mix(c,vec3(.010,.011,.013)*(lit+.3),max(arch,skirt));if(arch>.5&&ax/uW>.6)c=vec3(.006);}
 c=mix(c,vec3(.01)*lit*3.,uSoot*(.35+.5*texture2D(uAsp,vO.xz*.2).g));
 c+=vec3(1.,.55,.25)*uFlash*.9;
 gl_FragColor=vec4(c,1.);
}` });
    m.own = own; return m;
  };

  RN.spriteMaterial = atlas => new THREE.ShaderMaterial({
    uniforms: { uAtlas: { value: atlas } }, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
    vertexShader: `attribute vec4 iP;attribute vec3 iS;attribute vec2 iG;attribute vec4 iC;varying vec2 vU;varying vec4 vC;void main(){float c=cos(iP.w),s=sin(iP.w);vec2 q=position.xy*iS.xy;vec3 p=iP.xyz+vec3(q.x*c+q.y*s,0.,-q.x*s+q.y*c);p.y+=(p.x-iP.x)*iG.x+(p.z-iP.z)*iG.y;vec2 t=vec2(mod(iS.z,4.),floor(iS.z/4.+.001));vU=(t+vec2(-position.x,-position.y)*.985+.5)/vec2(4.,5.);vC=iC;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `precision highp float;uniform sampler2D uAtlas;varying vec2 vU;varying vec4 vC;void main(){float m=texture2D(uAtlas,vU).a;gl_FragColor=vC*m;}`
  });

  RN.skidMaterial = () => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: `attribute float aA;varying float vA;void main(){vA=aA;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    fragmentShader: `precision highp float;varying float vA;void main(){gl_FragColor=vec4(.003,.003,.004,vA);}`
  });

  /* Pós: brilho seletivo, riscos de velocidade, tonemap. */
  const FS = `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`;
  RN.postMaterials = () => ({
    bright: new THREE.ShaderMaterial({ depthTest: false, uniforms: { t: { value: null }, px: { value: new THREE.Vector2() } }, vertexShader: FS, fragmentShader: `precision highp float;varying vec2 v;uniform sampler2D t;uniform vec2 px;vec3 s(vec2 o){return min(texture2D(t,v+o*px).rgb,vec3(6.));}void main(){vec3 c=(s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)))*.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.6,1.6,l),1.);}` }),
    blur: new THREE.ShaderMaterial({ depthTest: false, uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } }, vertexShader: FS, fragmentShader: `precision highp float;varying vec2 v;uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,v).rgb*.227;c+=(texture2D(t,v+d*1.385).rgb+texture2D(t,v-d*1.385).rgb)*.316;c+=(texture2D(t,v+d*3.231).rgb+texture2D(t,v-d*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}` }),
    final: new THREE.ShaderMaterial({ depthTest: false, uniforms: { t: { value: null }, b1: { value: null }, b2: { value: null }, uB: { value: 1 }, uN: { value: 0 }, uTime: RN.U.uTime, uAsp: { value: 1.8 }, uHurt: { value: 0 }, uDim: { value: 1 }, uLo: { value: new THREE.Vector3(1, 1, 1) }, uHi: { value: new THREE.Vector3(1, 1, 1) }, uExpo: { value: 1.32 }, uRain: { value: 0 }, uFlake: { value: 0 }, uScr: { value: new THREE.Vector2() }, uMist: { value: new THREE.Vector4() } }, vertexShader: FS, fragmentShader: `precision highp float;varying vec2 v;uniform sampler2D t,b1,b2;uniform float uB,uN,uTime,uAsp,uHurt,uDim,uExpo,uRain,uFlake;uniform vec3 uLo,uHi;uniform vec2 uScr;uniform vec4 uMist;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 q=v-.5;float r=length(q*vec2(1.,.9));vec3 c;
 if(uN>.01){vec2 o=q*r*r*.018*uN;c=vec3(texture2D(t,v-o).r,texture2D(t,v).g,texture2D(t,v+o).b);}else c=texture2D(t,v).rgb;
 c+=(texture2D(b1,v).rgb*.55+texture2D(b2,v).rgb*.75)*uB;
 if(uN>.01){float a=atan(q.y,q.x*uAsp)*46.;float f=floor(a);float k=h(vec2(f,floor(uTime*22.)));float l=smoothstep(.72,1.,k)*smoothstep(.5,.0,abs(fract(a)-.5)-.12)*smoothstep(.40,.78,r+.12*h(vec2(f,3.)));c+=vec3(.45,.8,1.)*l*.2*uN;}
 // névoa: some com o que está longe do centro
 c=mix(c,uMist.rgb,uMist.a*smoothstep(.16,.72,r));
 // chuva: riscos caindo em direção ao centro da tela
 if(uRain>.01){vec2 w=vec2(q.x*uAsp,q.y+.12);float rr=length(w);float a=atan(w.y,w.x);for(int i=0;i<2;i++){float k=float(i);float n=floor((a+3.1416)*(34.+k*21.));float u=rr*(2.3-k*.6)+uTime*(2.6+k*.9)+h(vec2(n,k))*9.;float cell=floor(u);float on=step(.80,h(vec2(n+k*31.,cell)));float fr=fract(u);float ax=abs(fract((a+3.1416)*(34.+k*21.))-.5);c+=vec3(.55,.66,.80)*on*smoothstep(.0,.10,fr)*smoothstep(.34,.12,fr)*smoothstep(.10/(rr*1.5+.12),.0,ax)*smoothstep(.05,.5,rr)*.20*uRain*(.35+uMist.w+dot(uHi,vec3(.33))*.4);}}
 // neve: flocos em três camadas
 if(uFlake>.01){for(int i=0;i<3;i++){float k=float(i);vec2 g=(vec2(q.x*uAsp,q.y)+uScr*(.55+k*.25))*(9.+k*6.)+vec2(sin(uTime*.6+k)*.5,uTime*(.25+k*.12));vec2 id=floor(g);vec2 f=fract(g)-.5;vec2 o=vec2(h(id+k),h(id+k+7.))-.5;o+=.12*vec2(sin(uTime*1.3+o.y*20.),cos(uTime+o.x*20.));float d=length(f-o*.6);c=mix(c,vec3(.92,.95,1.),smoothstep(.13-.02*k,.03,d)*step(.42,h(id+3.*k+1.))*.85*uFlake);}}
 c*=1.12;c*=mix(1.,mix(.42,.72,step(uExpo,1.2)),smoothstep(.32,.82,r));c=mix(c,vec3(.7,.02,.03)*(.2+r),uHurt*smoothstep(.3,.75,r)*.7);
 c=aces(c*uExpo*uDim);float g=dot(c,vec3(.3,.59,.11));c=mix(vec3(g),c,1.16);c=mix(c*uLo,c*uHi,smoothstep(.02,.45,g));c=pow(c,vec3(1./2.2));c+=(h(gl_FragCoord.xy+fract(uTime))-.5)/110.;gl_FragColor=vec4(c,1.);}` })
  });
})(window.RN);
;
/* ===== carbody.js ===== */
/* Carrocerias: superfície contínua gerada por curvas de projeto (perfil, linha de cintura, planta).
   Vidros, faróis, grade, portas e vincos são recortados por pixel, então ficam nítidos em qualquer zoom. */
(function (RN) {
  'use strict';
  const C = RN.clamp, ss = (a, b, x) => { x = C((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  /* curva suave por pontos, sem ondular além deles */
  function curve(P) {
    const n = P.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0]));
    m.push(d[0]); for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])); m.push(d[n - 2]);
    return x => { if (x <= P[0][0]) return P[0][1]; if (x >= P[n - 1][0]) return P[n - 1][1]; let i = 0; while (x > P[i + 1][0]) i++; const h = P[i + 1][0] - P[i][0], t = (x - P[i][0]) / h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * P[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * P[i + 1][1] + (t3 - t2) * h * m[i + 1]; };
  }

  /* Medidas em metros. z = 0 na traseira. W = meia largura. top = perfil no eixo; belt = linha de cintura; plan = planta.
     glass: [base vigia, topo vigia, topo para-brisa, base para-brisa]; dlo: janela lateral [traseira embaixo, traseira em cima, frente em cima, frente embaixo]
     hl / tl: farol e lanterna [tipo, x, y, meia largura, meia altura, inclinação]; gr / lo: grade e entrada de ar [y, meia larg., meia alt.] */
  const D = RN.designs = {
    rato: { L: 3.86, W: .83, ax: [.60, 3.05], wr: .285, top: [[0, .74], [.10, .92], [.20, .98], [.66, 1.31], [1.0, 1.375], [1.7, 1.395], [2.12, 1.355], [2.82, .955], [3.35, .87], [3.74, .77], [3.86, .70]], belt: [[0, .84], [1, .885], [2.8, .885], [3.5, .80], [3.86, .68]], plan: [[0, .93], [.35, .985], [1.6, 1], [3, .985], [3.55, .95], [3.86, .89]], rw: .69, glass: [.17, .72, 2.06, 2.80], dlo: [.50, .84, 2.02, 2.62], pil: [1.42], doors: [1.36, 2.70], hl: [2, .60, .645, .155, .068, .03], tl: [2, .66, .76, .085, .15, 0], gr: [.645, .30, .045], lo: [.36, .52, .055], crease: .03, box: .5, spoiler: 1 },
    jagunco: { L: 4.75, W: .90, ax: [.98, 3.80], wr: .335, top: [[0, .90], [.08, .93], [1.80, .93], [1.98, .96], [2.16, 1.50], [2.35, 1.555], [2.9, 1.555], [3.12, 1.50], [3.52, 1.05], [4.2, .99], [4.62, .92], [4.75, .84]], belt: [[0, .92], [2, .95], [3.5, .96], [4.4, .92], [4.75, .80]], plan: [[0, .955], [.5, .99], [2.4, 1], [4, .99], [4.5, .97], [4.75, .93]], rw: .74, glass: [2.0, 2.14, 3.06, 3.48], dlo: [2.12, 2.24, 3.02, 3.36], pil: [], doors: [2.10, 3.36], hl: [1, .70, .73, .098, .098, 0], tl: [2, .80, .70, .055, .13, 0], gr: [.735, .56, .085], lo: [.40, .40, .035], crease: .045, box: .75, bed: [.12, 1.86], chrome: 1 },
    brasao: { L: 4.42, W: .86, ax: [.92, 3.46], wr: .30, top: [[0, .84], [.10, .955], [.72, .985], [1.32, 1.345], [1.65, 1.395], [2.2, 1.40], [2.55, 1.36], [3.20, .955], [3.8, .87], [4.28, .76], [4.42, .69]], belt: [[0, .90], [1, .915], [3.1, .90], [4, .80], [4.42, .67]], plan: [[0, .92], [.45, .985], [2, 1], [3.4, .985], [4.05, .95], [4.42, .87]], rw: .69, glass: [.74, 1.34, 2.50, 3.17], dlo: [.98, 1.42, 2.46, 2.98], pil: [1.86], doors: [1.02, 1.90, 3.04], hl: [3, .60, .635, .175, .070, .10], tl: [3, .64, .76, .16, .075, .05], gr: [.64, .28, .048], lo: [.36, .56, .06], crease: .03, box: .45 },
    kuro200: { L: 4.45, W: .87, ax: [.94, 3.50], wr: .315, top: [[0, .82], [.08, .93], [.62, .945], [1.40, 1.225], [1.75, 1.27], [2.15, 1.265], [2.45, 1.225], [3.18, .885], [3.85, .79], [4.32, .67], [4.45, .60]], belt: [[0, .86], [1, .875], [3.1, .845], [4, .73], [4.45, .59]], plan: [[0, .92], [.6, 1], [1.8, .975], [2.8, .97], [3.5, .995], [4.1, .94], [4.45, .84]], rw: .66, glass: [.64, 1.42, 2.40, 3.15], dlo: [.98, 1.52, 2.36, 2.94], pil: [1.62], doors: [1.58, 2.98], hl: [3, .60, .575, .185, .058, .16], tl: [2, .62, .765, .20, .050, 0], gr: [.50, .30, .030], lo: [.33, .60, .070], crease: .04, box: .3, wing: 1, skirt: 1 },
    k3: { L: 4.45, W: .875, ax: [.92, 3.62], wr: .32, top: [[0, .86], [.08, .965], [.70, .99], [1.36, 1.345], [1.72, 1.395], [2.25, 1.395], [2.62, 1.345], [3.25, .955], [3.95, .87], [4.36, .76], [4.45, .69]], belt: [[0, .91], [1, .93], [3.1, .91], [4, .83], [4.45, .68]], plan: [[0, .93], [.5, .99], [2, 1], [3.5, .99], [4.1, .955], [4.45, .89]], rw: .69, glass: [.72, 1.38, 2.56, 3.22], dlo: [1.0, 1.46, 2.52, 3.04], pil: [1.90], doors: [1.04, 1.93, 3.10], hl: [6, .58, .665, .19, .066, .02], tl: [3, .64, .795, .16, .070, .04], gr: [.590, .22, .056], lo: [.36, .60, .070], crease: .035, box: .42, skirt: 1, kidney: 1 },
    valkyrie: { L: 4.80, W: .955, ax: [1.0, 3.78], wr: .345, top: [[0, .80], [.06, .915], [.40, .955], [1.70, 1.255], [2.05, 1.30], [2.35, 1.295], [2.62, 1.24], [3.10, .975], [3.8, .945], [4.62, .87], [4.80, .78]], belt: [[0, .87], [.9, .93], [1.6, .90], [3.0, .91], [4.4, .86], [4.80, .75]], plan: [[0, .93], [.7, 1], [1.9, .965], [3, .97], [3.8, .995], [4.5, .965], [4.80, .91]], rw: .67, glass: [.72, 1.60, 2.58, 3.08], dlo: [1.46, 1.86, 2.54, 2.94], pil: [], doors: [1.72, 3.0], hl: [1, .72, .665, .095, .095, 0], tl: [5, .48, .70, .34, .060, 0], gr: [.665, .60, .095], lo: [.39, .50, .035], crease: .05, box: .35, scoop: 1, stripe: 2, chrome: 1, duck: 1 },
    vipera: { L: 4.10, W: .90, ax: [.78, 3.24], wr: .325, top: [[0, .82], [.08, .93], [.50, .965], [1.30, 1.10], [1.62, 1.145], [1.95, 1.135], [2.30, 1.06], [2.95, .76], [3.5, .665], [3.95, .555], [4.10, .50]], belt: [[0, .86], [.8, .90], [1.6, .83], [2.9, .74], [3.6, .65], [4.10, .49]], plan: [[0, .93], [.6, 1], [1.6, .96], [2.4, .95], [3.2, .995], [3.8, .93], [4.10, .82]], rw: .60, glass: [.62, 1.22, 2.24, 2.92], dlo: [1.32, 1.52, 2.20, 2.70], pil: [], doors: [1.42, 2.74], hl: [3, .62, .56, .155, .055, .34], tl: [4, .55, .745, .088, .088, 0], gr: [.40, .01, .01], lo: [.33, .60, .095], crease: .055, box: .2, intake: 1, skirt: 1, wing: 1, stripe: 0 },
    apex: { L: 4.65, W: .935, ax: [.96, 3.72], wr: .35, top: [[0, .86], [.06, .985], [.62, 1.0], [1.45, 1.29], [1.85, 1.345], [2.3, 1.335], [2.66, 1.27], [3.30, .925], [3.95, .845], [4.48, .72], [4.65, .64]], belt: [[0, .92], [1, .945], [3.2, .895], [4.1, .79], [4.65, .63]], plan: [[0, .95], [.6, 1], [1.8, .97], [2.8, .965], [3.7, 1], [4.25, .955], [4.65, .87]], rw: .67, glass: [.66, 1.48, 2.60, 3.27], dlo: [1.02, 1.60, 2.56, 3.06], pil: [1.72], doors: [1.66, 3.10], hl: [3, .66, .625, .175, .058, .22], tl: [4, .56, .795, .092, .092, 0], gr: [.50, .34, .075], lo: [.33, .64, .070], crease: .06, box: .35, wing: 2, skirt: 1, vents: 1 },
    rs: { L: 4.50, W: .925, ax: [.90, 3.36], wr: .35, top: [[0, .66], [.10, .82], [.45, .925], [1.30, 1.205], [1.78, 1.30], [2.15, 1.29], [2.50, 1.215], [3.12, .885], [3.7, .765], [4.30, .625], [4.50, .54]], belt: [[0, .78], [.8, .895], [1.7, .885], [3.0, .845], [3.8, .77], [4.50, .56]], plan: [[0, .90], [.7, 1.01], [1.7, .955], [2.6, .93], [3.35, .965], [4.0, .92], [4.50, .80]], rw: .62, glass: [.62, 1.36, 2.44, 3.09], dlo: [1.14, 1.58, 2.40, 2.88], pil: [1.60], doors: [1.56, 2.92], hl: [3, .60, .545, .135, .062, .20], tl: [5, .02, .615, .74, .022, 0], gr: [.40, .01, .01], lo: [.31, .62, .075], crease: .02, box: .15, wing: 2, skirt: 1, fend: .10 },
    eclipse: { L: 4.55, W: .985, ax: [.84, 3.50], wr: .355, top: [[0, .74], [.06, .86], [.60, .925], [1.45, 1.10], [1.95, 1.14], [2.35, 1.115], [2.70, 1.04], [3.40, .795], [3.95, .705], [4.40, .56], [4.55, .48]], belt: [[0, .80], [.8, .90], [1.8, .80], [3.2, .765], [4.0, .68], [4.55, .47]], plan: [[0, .95], [.7, 1], [1.7, .93], [2.6, .92], [3.5, 1], [4.1, .95], [4.55, .82]], rw: .56, glass: [.80, 1.42, 2.66, 3.38], dlo: [1.62, 1.82, 2.62, 3.10], pil: [], doors: [1.62, 3.14], hl: [8, .62, .575, .19, .030, .26], tl: [5, .02, .690, .80, .018, 0], gr: [.40, .01, .01], lo: [.31, .56, .080], crease: .08, box: .12, intake: 1, wing: 2, skirt: 1, vents: 1, fend: .05 },
    /* carro único do King */
    soberano: { L: 4.72, W: .99, ax: [.94, 3.68], wr: .365, top: [[0, .78], [.05, .90], [.50, .955], [1.45, 1.175], [1.95, 1.225], [2.28, 1.205], [2.60, 1.13], [3.22, .87], [3.95, .79], [4.55, .665], [4.72, .59]], belt: [[0, .84], [.9, .945], [1.8, .845], [3.1, .845], [4.1, .755], [4.72, .57]], plan: [[0, .95], [.75, 1.01], [1.85, .94], [2.8, .945], [3.7, 1], [4.3, .95], [4.72, .85]], rw: .60, glass: [.70, 1.46, 2.55, 3.19], dlo: [1.42, 1.72, 2.51, 2.98], pil: [], doors: [1.64, 3.02], hl: [8, .66, .625, .22, .028, .16], tl: [5, .02, .775, .80, .018, 0], gr: [.47, .46, .095], lo: [.29, .62, .045], crease: .075, box: .2, intake: 1, skirt: 1, vents: 1, duck: 1, fend: .045, gold: 1 },
    viatura: { L: 4.55, W: .885, ax: [.92, 3.60], wr: .32, top: [[0, .88], [.10, .985], [.74, 1.01], [1.36, 1.395], [1.70, 1.445], [2.3, 1.45], [2.66, 1.405], [3.30, .985], [3.95, .90], [4.42, .79], [4.55, .72]], belt: [[0, .93], [1, .945], [3.2, .93], [4.1, .83], [4.55, .70]], plan: [[0, .93], [.45, .985], [2, 1], [3.5, .985], [4.15, .95], [4.55, .88]], rw: .71, glass: [.76, 1.38, 2.60, 3.27], dlo: [1.0, 1.46, 2.56, 3.08], pil: [1.90], doors: [1.04, 1.93, 3.14], hl: [3, .62, .66, .175, .070, .10], tl: [3, .66, .79, .16, .075, .05], gr: [.66, .30, .055], lo: [.36, .58, .06], crease: .03, box: .45, police: 1 }
  };

  /* ---------- superfície ---------- */
  function skin(d, NZ, NV) {
    const top = curve(d.top), belt = curve(d.belt), plan = curve(d.plan), L = d.L, W = d.W, sill = .185, g = d.glass, bx = d.box || .3;
    const rz = .13 - bx * .06, P = [], A = [], B = [], IX = [];
    const arch = (z, y) => { let f = 0; for (const a of d.ax) { const q = Math.hypot(z - a, y - d.wr) / (d.wr + .055); f = Math.max(f, Math.exp(-(((q - 1.06) / .20) ** 2)) * ss(.55, .95, q)); } return f; };
    const need = z => { let y = 0; for (const a of d.ax) { const q = (d.wr + .085) ** 2 - (z - a) ** 2; if (q > 0) y = Math.max(y, d.wr + Math.sqrt(q)); } return y; }, smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * .25; };
    /* um ponto da seção. v: 0 soleira ... 1 cintura ... 2 borda do teto ... 3 eixo */
    const point = (z, v, sx, k) => {
      const w = W * plan(z), tp = top(z), b0 = Math.min(belt(z), tp - .012), nd = need(z), bl = nd ? smax(b0, nd + .012, .10) : b0, cab = ss(.05, .30, tp - b0), inCab = z > g[0] && z < g[3] ? cab : 0; let x, y;
      if (v <= 1) { // lateral: barriga suave, vinco e ombro
        const t = v; y = sill + (bl - sill) * t; const tuck = ss(0, .22, t), sh = ss(.80, 1, t); x = w * (.915 + .085 * tuck) - w * (.050 + .035 * (1 - bx)) * sh * sh - w * .018 * Math.sin(Math.PI * C((t - .22) / .6, 0, 1));
        x += (d.crease || 0) * Math.exp(-(((t - .74) / .075) ** 2)) * .55; if (d.intake) x -= .075 * Math.exp(-(((z - (d.ax[0] + d.wr + .26)) / .16) ** 2)) * Math.exp(-(((t - .62) / .26) ** 2));
        const f = arch(z, y); x += ((d.fend || .03) + .012) * f; y += .0 * f;
      } else {
        const bw = w * (.915 - .035 * (1 - bx)) + (d.crease || 0) * .02, rw = RN.lerp(w * .80, Math.min(W * d.rw * 1.09, bw - .05), inCab), ry = tp - RN.lerp(.018, .055, inCab), lift = Math.max(0, bl - b0);
        if (v <= 2) { const t = v - 1, e = t + .12 * Math.sin(Math.PI * t) * inCab; x = RN.lerp(bw, rw, inCab > .02 ? Math.pow(t, 1.12) : t); y = RN.lerp(bl, ry, inCab > .02 ? e : lift > .001 ? ss(0, 1, t) : Math.sin(t * Math.PI / 2)); }
        else { const t = v - 2, r = 1 - t; x = rw * r; y = ry + (tp - ry) * (1 - Math.pow(r, 2.6 + bx)); }
        // para-lamas salientes sobre o capô e a traseira
        const fl = d.fend ? d.fend * 1.1 : .028; for (const a of d.ax) y += fl * Math.exp(-(((z - a) / .42) ** 2)) * Math.exp(-(((x / w - .80) / .17) ** 2)) * (1 - inCab);
        if (d.scoop && v > 2) y += .075 * ss(.30, .20, x) * ss(3.22, 3.42, z) * ss(4.20, 4.10, z);
        if (d.vents && z > g[3]) y += .012 * Math.exp(-(((x - .30) / .05) ** 2)) * ss(L - .2, L - .8, z);
        if (d.duck) y += .060 * Math.exp(-(((z - .10) / .13) ** 2)); if (d.bed && z > d.bed[0] && z < d.bed[1] && v > 1.55) y -= .38 * ss(d.bed[0], d.bed[0] + .03, z) * ss(d.bed[1], d.bed[1] - .03, z) * ss(1.55, 1.62, v);
      }
      return [x * sx, y];
    };
    // estações: mais densas nas pontas e nas quebras; as pontas fecham com cantos arredondados
    const zs = [], add = (z, inset, dz) => zs.push([z, inset, dz]); const R = 6;
    const Q = [0, .12, .24, .36, .48, .60, .72, .84, .93]; for (const q of Q) add(0, 1 - q, 0); for (let i = 0; i <= R; i++) { const a = i / R * Math.PI / 2; add(0, null, a); }
    for (let i = 1; i < NZ; i++) add(rz + (L - 2 * rz) * i / NZ, undefined, 0); for (let i = R; i >= 0; i--) { const a = i / R * Math.PI / 2; add(L, null, a); } for (const q of Q.slice().reverse()) add(L, 1 - q, 0);
    const vs = []; for (let i = 0; i <= NV; i++) vs.push(i / NV * 1); for (let i = 1; i <= Math.round(NV * .55); i++) vs.push(1 + i / Math.round(NV * .55)); for (let i = 1; i <= Math.round(NV * .8); i++) vs.push(2 + i / Math.round(NV * .8));
    const full = [...vs.map(v => [v, 1]), ...vs.slice(0, -1).reverse().map(v => [v, -1])], M = full.length;
    for (const [z0, k, a] of zs) {
      const end = z0 === 0 ? -1 : z0 === L ? 1 : 0, rear = end < 0; let z = z0, ins = 0, cl = 1; if (k === null) { z = rear ? rz * (1 - Math.sin(a)) : L - rz * (1 - Math.sin(a)); ins = rz * (1 - Math.cos(a)) * 0; ins = rz * (1 - Math.sin(Math.PI / 2 - (Math.PI / 2 - a))) * .75; }
      if (k !== null && k !== undefined) { cl = 1 - k; ins = rz * .75; }
      const zz = C(z, 0, L), tp = top(zz), yb = sill + .012, prox = end ? ss(0, 1, 1 - Math.abs(z - (rear ? 0 : L)) / rz) : 0;
      for (const [v, sx] of full) {
        let [x, y] = point(zz, v, sx); let bulge = 0, lean = 0;
        if (end) {
          x -= Math.sign(x) * Math.min(Math.abs(x), ins); const lim = ins * .5; y = Math.min(y, tp - lim * ss(.25, 1, (y - yb) / (tp - yb))); if (k !== null && k !== undefined) y = yb + (y - yb) * cl;
          const hy = (y - yb) / Math.max(.01, tp - yb); bulge = (1 - Math.pow(C(Math.abs(x) / (W * 1.02), 0, 1), 2.4)) * (rear ? -.075 : .115) * prox;
          // queixo para dentro, para-choque saliente, topo recuado
          const pf = rear ? .035 * Math.exp(-(((hy - .42) / .22) ** 2)) - .055 * ss(.70, 1, hy) - .045 * ss(.20, 0, hy) : .040 * Math.exp(-(((hy - .40) / .20) ** 2)) - .070 * ss(.62, 1, hy) - .050 * ss(.18, 0, hy); lean = pf * prox * (rear ? -1 : 1);
        }
        P.push(x, y, z + bulge + lean); const e = v >= 2 ? (v - 2) * W * d.rw : v >= 1 ? (v - 2) * .42 : -9; A.push(e, v < 1 ? -1 : v <= 2 ? v - 1 : 1);
      }
    }
    for (let i = 0; i < zs.length - 1; i++) for (let j = 0; j < M - 1; j++) { const a = i * M + j, b = a + M; IX.push(a, b, b + 1, a, b + 1, a + 1); }
    // normais por diferença, emendando os degraus duros
    const N = new Float32Array(P.length); for (let i = 0; i < IX.length; i += 3) { const [a, b, c] = [IX[i] * 3, IX[i + 1] * 3, IX[i + 2] * 3], u = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], v = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const q of [a, b, c]) { N[q] += n[0]; N[q + 1] += n[1]; N[q + 2] += n[2]; } }
    let cx = 0; for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; cx += N[i] * P[i]; } if (cx < 0) for (let i = 0; i < N.length; i++) N[i] = -N[i];
    for (let i = 0; i < P.length; i += 3) P[i + 2] -= L / 2;
    return { P, N, A, IX, top, belt, plan };
  }

  /* ---------- peças avulsas: aerofólio, retrovisor, escapamento, fundo ---------- */
  function Parts() { this.P = []; this.N = []; this.A = []; this.IX = []; }
  Parts.prototype.quad = function (a, b, c, d, m) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1, k = this.P.length / 3; for (const p of [a, b, c, d]) { this.P.push(...p); this.N.push(n[0] / l, n[1] / l, n[2] / l); this.A.push(m, 0); } this.IX.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  Parts.prototype.box = function (x, y, z, w, h, d, m, tw) { w /= 2; h /= 2; d /= 2; const v = (i, j, k) => [x + i * w * (j > 0 && tw ? tw : 1), y + j * h, z + k * d], q = (a, b, c, e) => this.quad(v(...a), v(...b), v(...c), v(...e), m); q([-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]); q([-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]); q([1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]); q([1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]); q([-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]); q([-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]); };
  /* sólido de revolução em torno do eixo x: perfil [x, raio] */
  Parts.prototype.lathe = function (cx, cy, cz, prof, n, m, axis) { const k = this.P.length / 3, R = prof.length; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); for (let j = 0; j < R; j++) { const [x, r] = prof[j], p = prof[Math.max(0, j - 1)], q = prof[Math.min(R - 1, j + 1)], tx = q[0] - p[0], tr = q[1] - p[1], l = Math.hypot(tx, tr) || 1, nx = -tr / l, nr = tx / l; if (axis === 'z') { this.P.push(cx + c * r, cy + s * r, cz + x); this.N.push(c * nr, s * nr, nx); } else { this.P.push(cx + x, cy + s * r, cz + c * r); this.N.push(nx, s * nr, c * nr); } this.A.push(m, 0); } } for (let i = 0; i < n; i++) for (let j = 0; j < R - 1; j++) { const a = k + i * R + j, b = a + R; this.IX.push(a, b, b + 1, a, b + 1, a + 1); } };
  Parts.prototype.ell = function (x, y, z, rx, ry, rz, m, n) { const k = this.P.length / 3; n = n || 10; for (let i = 0; i <= n; i++) for (let j = 0; j <= n * 2; j++) { const a = i / n * Math.PI, b = j / n * Math.PI, nx = Math.sin(a) * Math.cos(b), ny = Math.cos(a), nz = Math.sin(a) * Math.sin(b), l = Math.hypot(nx / rx, ny / ry, nz / rz); this.P.push(x + nx * rx, y + ny * ry, z + nz * rz); this.N.push(nx / rx / l, ny / ry / l, nz / rz / l); this.A.push(m, 0); } const w = n * 2 + 1; for (let i = 0; i < n; i++) for (let j = 0; j < n * 2; j++) { const a = k + i * w + j; this.IX.push(a, a + w, a + w + 1, a, a + w + 1, a + 1); } };
  const M = { paint: 20, black: 21, chrome: 22, tire: 23, rim: 24, disc: 25, caliper: 26, carbon: 27, red: 28, blue: 29, gold: 30, seat: 31, lens: 32 };

  function extras(d, sk, hi) {
    const g = new Parts(), h = d.L / 2, X = z => z - h, W = d.W, zf = d.L;
    // fundo e caixas de roda escuras
    { const z1 = d.ax[1] + .10, hh = Math.min(.42, sk.top(z1) - .24), z0 = d.L * .05, z2 = d.L * .95, h2 = Math.min(hh, Math.max(.12, sk.top(z2) - .36)); g.box(0, .20 + hh / 2, X((z0 + z1) / 2), W * 1.36, hh, z1 - z0, M.black); g.box(0, .20 + h2 / 2, X((z1 + z2) / 2), W * 1.30, h2, z2 - z1, M.black); } g.box(0, .20, 0, W * 1.70, .05, d.L * .86, M.black);
    for (const a of d.ax) for (const q of [-1, 1]) { const z = a + q * (d.wr + .075), w = W * sk.plan(z) * .90, t = Math.min(d.wr * 1.75, sk.belt(z) - .10); if (z > .06 && z < zf - .06) for (const s of [-1, 1]) g.box(s * (w + W * .5) / 2, (.20 + t) / 2, X(z), w - W * .5, t - .20, .03, M.black); }
    // retrovisores
    const mz = d.dlo[3] - .10, my = sk.belt(mz) + .075, mx = W * sk.plan(mz) * .955; for (const s of [-1, 1]) { g.ell(s * (mx + .085), my, X(mz), .085, .058, .062, M.paint, hi ? 8 : 4); g.box(s * (mx + .015), my - .045, X(mz), .09, .022, .05, M.black); }
    if (d.bug) for (const s of [-1, 1]) g.ell(s * .665, .640, X(zf - .37), .128, .118, .215, M.lens, hi ? 14 : 6);
    // aerofólios
    const ty = sk.top(.22); if (d.wing === 1) { g.box(0, ty + .135, X(.20), W * 1.52, .026, .20, M.paint); for (const s of [-1, 1]) g.box(s * W * .66, ty + .065, X(.22), .035, .13, .12, M.paint); }
    if (d.wing === 2) { g.box(0, ty + .27, X(.16), W * 1.74, .024, .27, M.carbon); g.box(0, ty + .292, X(.045), W * 1.74, .03, .02, M.carbon); for (const s of [-1, 1]) { g.box(s * W * .48, ty + .13, X(.24), .022, .27, .10, M.black); g.box(s * W * .885, ty + .262, X(.16), .016, .13, .32, M.carbon); } }
    if (d.spoiler) g.box(0, sk.top(.70) + .012, X(.64), W * 1.16, .03, .15, M.paint);
    // saias, lábio dianteiro, difusor e escapamento
    if (d.skirt) { for (const s of [-1, 1]) g.box(s * W * .945, .165, X((d.ax[0] + d.ax[1]) / 2), .085, .035, d.ax[1] - d.ax[0] - d.wr * 2.3, M.carbon); g.box(0, .150, X(zf - .13), W * 1.62, .024, .30, M.carbon); for (let i = -3; i <= 3; i++) g.box(i * .15, .205, X(.05), .014, .11, .24, M.carbon); }
    const ex = d.wing === 2 || d.gold ? [-.50, -.38, .38, .50] : d.chrome ? [-.46, .46] : d.skirt ? [-.44, .44] : [-.46]; for (const x of ex) { const r = d.skirt || d.gold ? .048 : .034; g.lathe(x, .262, X(-.125), [[0, r * .72], [0, r], [.24, r]], hi ? 18 : 8, M.chrome, 'z'); g.lathe(x, .262, X(-.11), [[0, 0], [0, r * .72]], hi ? 14 : 6, M.black, 'z'); }
    if (d.chrome) { for (const [z, y] of [[-.135, .50], [zf + .165, .46]]) { g.box(0, y, X(z), W * 1.84, .085, .07, M.chrome); for (const s of [-1, 1]) g.box(s * W * .955, y, X(z + (z < 0 ? .19 : -.19)), .05, .085, .42, M.chrome); } }
    if (d.scoop) { g.box(0, sk.top(3.75) + .098, X(3.84), .36, .030, .46, M.paint); g.box(0, sk.top(4.0) + .088, X(4.075), .32, .040, .014, M.black); }
    if (d.bed) { const [a, b] = d.bed; g.box(0, .60, X((a + b) / 2), W * 1.52, .03, b - a - .04, M.black); for (let i = -5; i <= 5; i++) g.box(i * .115, .622, X((a + b) / 2), .03, .012, b - a - .06, M.black); g.lathe(0, 0, 0, [[-W * .80, 0]], 2, M.black); for (const s of [-1, 1]) g.box(s * W * .80, 1.18, X(b - .02), .05, .52, .05, M.chrome); g.box(0, 1.43, X(b - .02), W * 1.62, .05, .05, M.chrome); }
    if (d.police) { const z = 1.98, y = sk.top(z); g.box(0, y + .025, X(z), 1.0, .03, .26, M.black); g.box(-.27, y + .085, X(z), .46, .085, .22, M.red); g.box(.27, y + .085, X(z), .46, .085, .22, M.blue); g.box(0, .50, X(zf + .10), .92, .30, .05, M.black); for (const s of [-1, 1]) g.box(s * .30, .56, X(zf + .12), .05, .48, .06, M.black); }
    return g;
  }

  /* roda completa: pneu, aro, raios, disco e pinça */
  function wheel(r, rimR, style, hi) {
    const g = new Parts(), w = .115, n = hi ? 44 : 14, R = rimR; g.lathe(0, 0, 0, [[w * .55, R + .004], [w * .92, R + .022], [w, r * .90], [w * .90, r * .985], [w * .6, r], [-w * .6, r], [-w, r * .93], [-w, R]], n, M.tire);
    g.lathe(0, 0, 0, [[w * .30, R - .055], [w * .52, R - .040], [w * .80, R - .012], [w * .84, R + .004], [w * .66, R + .008]], n, M.rim); g.lathe(0, 0, 0, [[-w * .9, R - .02], [w * .30, R - .05]], n, M.black);
    if (hi) g.lathe(0, 0, 0, [[w * .02, .03], [w * .02, R * .80], [-w * .10, R * .80]], n, M.disc); g.lathe(0, 0, 0, [[w * -.15, 0], [w * -.15, R - .03]], n, M.black);
    const S = [[5, .30, .16], [5, .13, .10], [10, .10, .06], [6, .17, .11], [14, .07, .045], [7, .15, .09]][style % 6], N = S[0];
    for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = (rad, t, x) => [x, s * rad + c * t, c * rad - s * t], r0 = .035, r1 = R - .030, a0 = S[1] * R * .95 * .5 + .012, a1 = S[2] * R + .012, x0 = w * .74, x1 = w * .60, th = .030; g.quad(q(r0, -a0, x0), q(r0, a0, x0), q(r1, a1, x1), q(r1, -a1, x1), M.rim); g.quad(q(r0, a0, x0), q(r0, a0, x0 - th), q(r1, a1, x1 - th), q(r1, a1, x1), M.rim); g.quad(q(r0, -a0, x0 - th), q(r0, -a0, x0), q(r1, -a1, x1), q(r1, -a1, x1 - th), M.rim); }
    g.lathe(0, 0, 0, [[w * .84, 0], [w * .82, .030], [w * .66, .046]], hi ? 18 : 8, M.rim); return g;
  }
  function caliper(R) { const g = new Parts(); g.box(.030, R * .52, R * .42, .05, R * .42, R * .26, M.caliper); return g; }

  const buf = g => { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(g.P, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(g.N, 3)); b.setAttribute('aE', new THREE.Float32BufferAttribute(g.A, 2)); b.setIndex(g.IX); return b; };
  function join(a, b) { const o = { P: a.P.concat(b.P), N: Array.from(a.N).concat(Array.from(b.N)), A: a.A.concat(b.A), IX: a.IX.slice() }, k = a.P.length / 3; for (const i of b.IX) o.IX.push(i + k); return o; }

  /* ---------- shader ---------- */
  const SURF = `
uniform vec3 uPaint;uniform vec4 uGlass,uDlo,uDoor,uHl,uTl;uniform vec3 uHs,uGr,uLo,uDim;uniform vec4 uAx;uniform vec4 uOpt;uniform vec2 uPil;uniform float uBrake,uLamp,uSoot,uTime2;
varying vec3 vN,vP,vO,vM;varying vec2 vE;
float bx(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float aa(float d,float px){return clamp(.5-d/px,0.,1.);}
float ln(float d,float w,float px){return clamp((w-abs(d))/px+.5,0.,1.)*min(1.,2.*w/px);}
/* mat: x tipo (0 pintura 1 vidro 2 preto fosco 3 cromado 4 pneu 5 aro 6 luz 7 carbono) y rugosidade */
struct Surf{vec3 c;vec3 em;float kind;float rough;float ao;float bump;};
Surf surf(){
 Surf s;s.c=uPaint;s.em=vec3(0.);s.kind=0.;s.rough=.06;s.ao=1.;s.bump=0.;float L=uDim.x,W=uDim.y,z=vO.z+L*.5,x=vO.x,ax=abs(x),y=vO.y;float px=length(fwidth(vO))*.9+1e-4;float id=vE.x;
 if(id>19.5){float m=floor(id+.5);
  if(m>31.5){vec3 n0=normalize(vN);vec3 o=vO;float r=length(vec2(ax-.665,y-.635))/.118;s.kind=6.;s.rough=.03;s.c=mix(vec3(.55,.58,.62),vec3(.05,.055,.06),smoothstep(.42,.52,r))*step(r,.93)+vec3(.30,.32,.34)*step(.80,r);s.em=vec3(1.,.95,.84)*uLamp*smoothstep(.55,.0,r)*step(0.,vO.z);if(z<L-.42){s.kind=0.;s.c=uPaint;s.em=vec3(0.);s.rough=.06;}return s;}
  if(m<20.5)return s; if(m<21.5){s.kind=2.;s.c=vec3(.012);s.rough=.7;}else if(m<22.5){s.kind=3.;s.c=vec3(.80,.82,.85);}else if(m<23.5){s.kind=4.;s.c=vec3(.016,.016,.018);s.rough=.8;}else if(m<24.5){s.kind=5.;s.c=uOpt.w>.5?vec3(.55,.36,.10):(uOpt.w<-.5?vec3(.030):vec3(.46,.48,.52));s.rough=.12;}else if(m<25.5){s.kind=5.;s.c=vec3(.30,.31,.33);s.rough=.35;}else if(m<26.5){s.kind=0.;s.c=uOpt.w>.5?vec3(.55,.36,.10):vec3(.62,.02,.03);}else if(m<27.5){s.kind=7.;s.c=vec3(.016,.017,.020);}else if(m<28.5){s.kind=6.;s.c=vec3(.3,0.,0.);s.em=vec3(1.,.02,.03)*(.3+5.*step(.5,fract(uTime2*2.6)));}else if(m<29.5){s.kind=6.;s.c=vec3(0.,.02,.3);s.em=vec3(.04,.16,1.)*(.3+6.*step(.5,fract(uTime2*2.6+.5)));}else{s.kind=3.;s.c=vec3(.75,.50,.14);}
  return s;}
 vec3 N=normalize(vM);float fr=smoothstep(L-.62,L-.40,z)*step(.12,N.z+.35*step(L-.16,z)),re=smoothstep(.55,.36,z)*step(.10,-N.z+.35*step(z,.14));
 // caixas de roda
 for(int i=0;i<2;i++){float az=i==0?uAx.x:uAx.y;float d=length(vec2(z-az,y-uAx.z))-(uAx.z+.050);if(d<0.&&ax>W*.60&&y<uAx.z*2.+.10&&N.x*sign(x)>.10)discard;s.ao*=mix(.35,1.,smoothstep(0.,.035,d)*step(W*.5,ax)+step(ax,W*.5));}
 // vidros
 float e=vE.x,h=vE.y;float gl=0.;float edge=0.;
 if(h>0.){
  float wz=(z-uGlass.z)/(uGlass.w-uGlass.z),rzv=(z-uGlass.x)/(uGlass.y-uGlass.x);
  float dw=max(max(uGlass.z+.02-z,z-uGlass.w+.035),.060-e);float dr=max(max(uGlass.x+.050-z,z-uGlass.y+.03),.075-e);
  float zt=clamp((h-.10)/.80,0.,1.);float zr=mix(uDlo.x,uDlo.y,zt),zf=mix(uDlo.w,uDlo.z,zt);float ds=max(max(zr-z,z-zf)*.90,max(.13-h,h-.90)*.42);ds=max(ds,e+.040);
  float dso=ds;float cr=.035;vec2 qq=vec2(max(zr-z,z-zf)*.9+cr,max(.13-h,h-.90)*.42+cr);if(qq.x>0.&&qq.y>0.)ds=max(length(qq)-cr,e+.040);
  dso=ds;for(int i=0;i<2;i++){float pz=i==0?uPil.x:uPil.y;if(pz>0.)ds=max(ds,.028-abs(z-pz-(h-.5)*.02));}
  gl=max(aa(dw,px),max(aa(dr,px),aa(ds,px)));edge=max(aa(dw-.022,px),max(aa(dr-.022,px),aa(ds-.018,px)));
  s.c=mix(s.c,uOpt.x>.5?vec3(.80,.82,.85):vec3(.010),edge*(1.-gl));if(edge>.5){s.kind=uOpt.x>.5?3.:2.;s.rough=.25;}
  if(gl>.5){s.kind=1.;s.c=vec3(.010,.013,.016);s.rough=.02;return s;}
  if(edge>.5)return s;
  if(dso<0.){s.kind=2.;s.c=vec3(.008);s.rough=.3;return s;}
 }
 // riscas e pintura
 if(uOpt.y>1.5&&uOpt.y<2.5){float st=ln(ax-.20,.105,px)*step(.35,max(N.y,abs(N.z)));s.c=mix(s.c,dot(uPaint,vec3(.33))>.35?vec3(.012):vec3(.80),st);}
 if(uOpt.y>2.5){float bk=step(uDlo.w-.02,z)+step(z,uDlo.x-.05);s.c=mix(s.c,vec3(.010,.012,.018),clamp(bk,0.,1.));float bd=ln(y-.62,.035,px)*step(abs(N.y),.6);s.c=mix(s.c,vec3(.03,.12,.55),bd*(1.-clamp(bk,0.,1.)));}
 // frente
 if(fr>.5){
  float g1=uGr.y>.05?bx(vec2(x,y-uGr.x),uGr.yz,min(uGr.z*.6,.03)):1.;if(uOpt.z>.5&&uOpt.z<1.5)g1=min(bx(vec2(ax-uGr.y*.52,y-uGr.x),vec2(uGr.y*.46,uGr.z),.03),1.);float g2=bx(vec2(x,y-uLo.x),uLo.yz,min(uLo.z*.8,.045));
  float rim=max(aa(abs(g1+.004)-.009,px),0.);if(uGr.y>.05&&(uOpt.x>.5||uOpt.z>.5)&&rim>.5&&g1>-.02){s.kind=3.;s.c=uOpt.w>.5?vec3(.75,.50,.14):vec3(.80,.82,.85);}
  if(aa(max(min(g1+.006,g2),-1.),px)>.5){s.kind=2.;s.rough=.5;float mesh=uOpt.x>.5?ln(fract(y*26.)-.5,.18,px*26.):max(ln(fract((x+y)*22.)-.5,.12,px*22.),ln(fract((x-y)*22.)-.5,.12,px*22.));s.c=mix(vec3(.004),vec3(.055),mesh*.8);s.ao=.7;}
  // faróis
  vec2 p=vec2(ax-uHl.y,y-uHl.z);p.y-=p.x*uHs.x;float ty=uHl.x;float d=ty<1.5||(ty>6.5&&ty<7.5)?length(p/vec2(1.,ty>6.5?.86:1.))-uHl.w:bx(p,vec2(uHs.y,uHl.w),min(uHl.w*.8,.035));
  if(ty>5.5&&ty<6.5)d=bx(p,vec2(uHs.y,uHl.w),.02);
  float a=aa(d,px);if(a>.5){s.kind=6.;s.rough=.03;vec3 hs=vec3(.030,.034,.040);float on=0.;
   if(ty<1.5){float r=length(p)/uHl.w;hs=mix(vec3(.62,.66,.70),vec3(.20,.22,.25),smoothstep(.2,.9,r))*(.75+.25*sin(p.x*170.));on=smoothstep(1.,.0,r);if(r>.84){s.kind=3.;s.c=vec3(.80,.82,.85);return s;}}
   else if(ty>7.5){on=smoothstep(uHl.w,.0,abs(p.y+uHl.w*.1));hs=vec3(.02);}
   else if(ty>6.5){float r=length(p)/uHl.w;vec2 q=abs(p)-uHl.w*.40;float dt=min(length(q),1.)/uHl.w;on=smoothstep(.20,.05,dt)+.5*smoothstep(.32,.0,r);hs=mix(vec3(.05,.055,.06),vec3(.30,.32,.35),smoothstep(.75,.95,r));}
   else if(ty>5.5){float r=min(length(p-vec2(uHs.y*.48,0.)),length(p+vec2(uHs.y*.48,0.)))/uHl.w;hs=mix(vec3(.40,.43,.46),vec3(.05),smoothstep(.70,.86,r));on=smoothstep(.75,.0,r);float ring=smoothstep(.10,.0,abs(r-.84));on+=ring*.9;}
   else if(ty>2.5){float r=min(length(p-vec2(uHs.y*.42,.002)),length(p+vec2(uHs.y*.30,.0)))/(uHl.w*.80);hs=mix(vec3(.55,.60,.66),vec3(.045,.05,.055),smoothstep(.55,.78,r));on=smoothstep(.62,.0,r)+.7*smoothstep(.012,.0,abs(p.y+uHl.w*.74));}
   else{float rib=.5+.5*sin(p.x*210.);hs=vec3(.42,.45,.48)*(.6+.4*rib);on=smoothstep(uHs.y,.0,length(p));if(p.x>uHs.y*.62)hs=vec3(.65,.26,.03);}
   s.c=hs;s.em=vec3(1.,.95,.84)*on*uLamp;s.ao=mix(.6,1.,smoothstep(.0,-.02,d));return s;}
  if(aa(d-.010,px)>.5){s.kind=2.;s.c=vec3(.008);s.rough=.4;return s;}
 }
 // traseira
 if(re>.5){
  vec2 p=vec2(ax-uTl.y,y-uTl.z);float ty=uTl.x;p.y-=p.x*uHs.z;float d=ty>3.5&&ty<4.5?min(length(p-vec2(uTl.w*1.12,0.)),length(p+vec2(uTl.w*1.12,0.)))-uTl.w:bx(p,vec2(uDim.z,uTl.w),min(uTl.w*.8,.03));
  if(aa(d,px)>.5){s.kind=6.;s.rough=.05;float in1=ty>3.5&&ty<4.5?smoothstep(.0,-uTl.w,d):.6+.4*sin(p.x*120.)*sin(y*150.);s.c=vec3(.42,.012,.014)*(.4+.6*in1);s.em=vec3(1.,.025,.03)*(ty>4.5?1.2:.55)*(.35+.65*in1)*(uLamp*.55+uBrake*3.2);if(ty>1.5&&ty<3.5&&p.x<-uDim.z*.45){s.c=vec3(.60);s.em*=.1;}return s;}
  if(aa(d-.010,px)>.5){s.kind=2.;s.c=vec3(.008);s.rough=.4;return s;}
  float pl=bx(vec2(x,y-.47),vec2(.235,.062),.012);if(aa(pl,px)>.5){s.kind=2.;s.c=vec3(.005);s.rough=.5;return s;}
  float df=bx(vec2(x,y-.245),vec2(W*.62,.060),.03);if(aa(df,px)>.5){s.kind=2.;s.c=vec3(.010);s.rough=.6;return s;}
  float tk=ln(bx(vec2(x,y-(uTl.z+.0)),vec2(W*.72,.155),.03),.0035,px)*step(.02,N.y+.6);s.bump+=tk;
 }
 // vincos de painéis: capô, portas, tampa, soleira
 float side=smoothstep(.45,.70,abs(N.x));float gp=0.;
 for(int i=0;i<4;i++){float dz=i==0?uDoor.x:i==1?uDoor.y:i==2?uDoor.z:uDoor.w;if(dz>0.)gp=max(gp,ln(z-dz+(y-.55)*(i==0?.10:-.03),.0045,px)*side*step(.30,y)*step(h,.02));}
 gp=max(gp,ln(y-.300,.0045,px)*side*step(uDoor.x,z)*step(z,max(uDoor.y,uDoor.z)));
 float hood=step(uGlass.w+.02,z);gp=max(gp,ln(ax-W*(.735-.05*(z-uGlass.w)),.0045,px)*hood*step(.5,N.y)*step(z,L-.20));gp=max(gp,ln(z-L+.19+x*x*.10,.0045,px)*step(ax,W*.72)*step(.4,N.y));gp=max(gp,ln(z-uGlass.w-.030,.010,px)*step(ax,W*.80)*step(.4,N.y));
 gp=max(gp,ln(z-uGlass.x+.02,.0045,px)*step(ax,W*.72)*step(.5,N.y)*step(.35,uGlass.x));gp=max(gp,ln(ax-W*.72,.0045,px)*step(z,uGlass.x)*step(.10,z)*step(.6,N.y)*step(.35,uGlass.x));
 for(int i=0;i<2;i++){float dz=i==0?uDoor.x:(uDoor.z>0.?uDoor.y:-9.);if(dz>0.){float hd=bx(vec2(z-dz-.135,y-(uDim.z*0.+.70)),vec2(.075,.013),.012);if(aa(hd,px)>.5&&side>.5){if(uOpt.x>.5){s.kind=3.;s.c=vec3(.8);}else s.bump+=.4;}}}
 s.bump+=gp;
 // saia preta e sujeira
 if(y<.215&&side>.3){s.kind=2.;s.c=vec3(.012);s.rough=.6;}
 s.ao*=.55+.45*smoothstep(.18,.62,y);
 return s;}
`;
  const VS = `attribute vec2 aE;varying vec3 vN,vP,vO,vM;varying vec2 vE;void main(){vE=aE;vO=position;vM=normal;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}`;

  /* versão de estúdio: reflexos calculados de luminárias reais (retângulos no teto) e das paredes */
  const STUDIO = `precision highp float;uniform vec3 uCam;uniform vec4 uTube[6];uniform float uTubeN,uMirror,uTone;uniform vec3 uWall,uWallB,uFloorC,uAmb;
` + SURF + `
float rect(vec2 p,vec4 t,float soft){vec2 q=abs(p-t.xy)-t.zw;float d=length(max(q,0.))+min(max(q.x,q.y),0.);return smoothstep(soft,-soft,d);}
vec3 env(vec3 p,vec3 R,float rough){vec3 c;if(R.y>.02){vec2 h=p.xz+R.xz*((6.6-p.y)/R.y);float l=0.;for(int i=0;i<6;i++)if(float(i)<uTubeN)l+=rect(h,uTube[i],.10+rough*5.);float far=smoothstep(26.,4.,length(h));c=mix(mix(uWall,uWallB,smoothstep(-.6,.6,R.x)),vec3(.045,.045,.055)+uAmb*.5,smoothstep(.0,.55,R.y))+vec3(1.,.965,.90)*l*(3.4-rough*2.2);c*=.35+.65*far+step(.5,l)*.3;}
 else{float t=clamp(-R.y*2.6,0.,1.);c=mix(mix(uWall,uWallB,smoothstep(-.6,.6,R.x))*.9,uFloorC,t);}return c;}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){if(uMirror>.5&&vP.y>0.)discard;vec3 P=vP;vec3 N=normalize(vN);Surf s=surf();vec3 V=normalize(uCam-P);if(vE.x<19.5&&dot(N,V)<-.10&&abs(vO.z)<uDim.x*.5-.30){s.kind=2.;s.c=vec3(.004);s.em=vec3(0.);s.rough=1.;}if(dot(N,V)<0.)N=-N;
 if(s.bump>.01){s.c*=1.-.86*min(s.bump,1.);s.ao*=1.-.35*min(s.bump,1.);}
 vec3 R=reflect(-V,N);float nv=clamp(dot(N,V),0.,1.);float fr=pow(1.-nv,5.);
 vec3 E=env(P,R,s.rough),dif=vec3(0.);float up=N.y*.5+.5;dif=mix(uFloorC*.75,uAmb*1.6+vec3(.30,.29,.28),up)+vec3(.55,.53,.49)*pow(max(N.y,0.),1.5);dif+=mix(uWall,uWallB,N.x*.5+.5)*.55*(1.-abs(N.y));
 vec3 c;
 if(s.kind<.5){vec3 b=s.c;float fl=fract(sin(dot(floor(vO.xz*520.)+floor(vO.y*520.),vec2(12.9898,78.233)))*43758.5453);vec3 met=env(P,normalize(mix(R,N,.45)),.45);c=b*dif*.62*s.ao+(b*1.15+.012)*met*.55*s.ao*(.9+.35*step(.93,fl)*nv);c+=E*(.045+.90*fr)*mix(.55,1.,s.ao);}
 else if(s.kind<1.5){c=vec3(.003,.004,.006)+E*(.050+.85*fr);}
 else if(s.kind<2.5){c=s.c*dif*s.ao+env(P,R,.7)*.03*(1.-s.rough*.7+fr);}
 else if(s.kind<3.5){c=s.c*E*.95+s.c*dif*.10;}
 else if(s.kind<4.5){float tr=.75+.25*smoothstep(.3,.7,abs(fract(atan(vO.y,vO.z)*22.)-.5)*2.);c=s.c*dif*(1.1*tr)+env(P,R,.8)*.018;}
 else if(s.kind<5.5){c=s.c*dif*.20*(.5+.5*smoothstep(.0,.2,length(vO.yz)))+s.c*env(P,R,s.rough)*1.15;}
 else if(s.kind<6.5){c=s.c*dif*.55+E*(.10+.8*fr)+s.em;}
 else{float w=step(.5,fract(vO.x*42.+vO.z*42.))*.5+step(.5,fract(vO.x*42.-vO.z*42.))*.5;c=vec3(.010+.022*w)*dif+E*(.05+.7*fr);}
 c=mix(c,vec3(.05,.042,.034)*dif,uSoot*(.35+.4*smoothstep(.9,.2,vO.y)));
 if(uMirror>.5)c*=.55*smoothstep(-1.5,0.,P.y);
 if(uTone>.5){c=pow(aces(c*1.25),vec3(1./2.2));}
 gl_FragColor=vec4(c,1.);}`;

  /* versão da rua: iluminada pelo mapa de luz da cidade */
  RN.streetCarFS = COMMON => COMMON + 'uniform float uFlash;\n' + SURF + `
void main(){vec3 N=normalize(vN),V=normalize(uCam-vP);Surf s=surf();if(vE.x<19.5&&dot(N,V)<-.10&&abs(vO.z)<uDim.x*.5-.30){s.kind=2.;s.c=vec3(.004);s.em=vec3(0.);s.rough=1.;}if(dot(N,V)<0.)N=-N;vec3 R=reflect(-V,N);float nv=max(dot(N,V),0.);s.c*=1.-.75*min(s.bump,1.);
 vec3 L=lmap(vP.xz);vec3 E=uSky*(.6+.5*R.y)*(1.-uMoon)*1.5+lmap(vP.xz+R.xz*13.)*mix(.35,.85,uMoon)+refl(vP.xz+R.xz*16.)*.8;float band=smoothstep(.35,.0,abs(R.x*.8+R.z*.35-.28));E+=mix(uSun*.55+uSky*.3,vec3(.10,.13,.2),uMoon)*(.35+band*1.5);
 float F=.05+.95*pow(1.-nv,4.);vec3 D=dyn(vP.xz);vec3 lit=(L*1.25*(.4+.6*max(N.y,0.))+mix(uSky*.35+uSun*max(0.,dot(N,vec3(-.45,.8,-.35)))*.35,vec3(.075,.09,.13),uMoon)+D*1.4+beams(vP.xz)*length(N.xz)*.8)*mix(.6,1.,s.ao);float sp=pow(max(0.,dot(R,normalize(vec3(-.32,.9,-.28)))),70.);vec3 sc=mix(uSun*1.6,vec3(.8,.88,1.),uMoon)*sp;vec3 c;
 if(s.kind<.5)c=s.c*lit*1.05+(s.c*.85+.05)*E*(.42+F)+E*F*.5+sc*.8;else if(s.kind<1.5)c=vec3(.006,.008,.012)+E*(.16+F)*.8+sc;else if(s.kind<2.5)c=s.c*lit*1.4+E*.02;else if(s.kind<3.5)c=s.c*(E*.8+lit*.35)+sc;else if(s.kind<4.5)c=s.c*lit*1.5;else if(s.kind<5.5)c=s.c*(E*.7+lit*.5);else if(s.kind<6.5)c=s.c*lit+E*.1+s.em*mix(3.2,1.,step(.5,s.em.r-s.em.g));else c=vec3(.02)*lit+E*.08;
 c=mix(c,vec3(.01)*lit*3.,uSoot*(.35+.5*texture2D(uAsp,vO.xz*.2).g));c+=vec3(1.,.55,.25)*uFlash*.9;gl_FragColor=vec4(c,1.);}`;

  const V4 = a => new THREE.Vector4(a[0] || 0, a[1] || 0, a[2] || 0, a[3] || 0);
  RN.surfUniforms = function (d, color) {
    const h = d.hl, t = d.tl;
    return { uPaint: { value: new THREE.Color(color) }, uGlass: { value: V4(d.glass) }, uDlo: { value: V4(d.dlo) }, uDoor: { value: V4(d.doors) }, uHl: { value: V4([h[0], h[1], h[2], h[4]]) }, uHs: { value: new THREE.Vector3(h[5], h[3], t[5]) }, uTl: { value: V4([t[0], t[1], t[2], t[4]]) }, uGr: { value: new THREE.Vector3(...d.gr) }, uLo: { value: new THREE.Vector3(...d.lo) }, uDim: { value: new THREE.Vector3(d.L, d.W, t[3]) }, uAx: { value: V4([d.ax[0], d.ax[1], d.wr, 0]) }, uPil: { value: new THREE.Vector2(d.pil[0] || 0, d.pil[1] || 0) },
      uOpt: { value: V4([d.chrome || 0, d.police ? 3 : d.stripe || 0, d.kidney || (d.gold ? 2 : 0), d.gold || 0]) }, uBrake: { value: 0 }, uLamp: { value: .15 }, uSoot: { value: 0 }, uTime2: { value: 0 } };
  };
  const cache = {};
  RN.carGeos = function (id, hi, style, aro) {
    const d = D[id], key = id + (hi ? 'h' : 'l'), rimR = d.wr * C(.60 + ((aro || 15) - 13) * .030, .60, .80), wk = id + '|' + style + '|' + aro + (hi ? 'h' : 'l');
    if (!cache[key]) { const sk = skin(d, hi ? 128 : 34, hi ? 26 : 9); cache[key] = buf(join(sk, extras(d, sk, hi))); } if (!cache[wk]) cache[wk] = [buf(wheel(d.wr, rimR, style, hi)), hi ? buf(caliper(rimR)) : null]; return { body: cache[key], wheel: cache[wk][0], cal: cache[wk][1], d };
  };
  /* monta o carro. matFn(uniforms) cria o material */
  RN.assembleCar = function (id, color, o, matFn) {
    const G = RN.carGeos(id, o.hi, o.style || 0, o.aro || 15), d = G.d, u = RN.surfUniforms(d, color), mat = matFn(u), root = new THREE.Group(), body = new THREE.Mesh(G.body, mat), wheels = []; root.add(body); if (d.gold || o.dark) u.uOpt.value.w = d.gold ? 1 : -1;
    for (const [s, k] of [[-1, 1], [1, 1], [-1, 0], [1, 0]]) { const p = new THREE.Group(), w = new THREE.Mesh(G.wheel, mat); p.position.set(s * (d.W - .125), d.wr, d.ax[k] - d.L / 2); if (s < 0) p.rotation.y = Math.PI; const st = new THREE.Group(); st.position.copy(p.position); p.position.set(0, 0, 0); st.add(p); p.add(w); if (G.cal) { const c = new THREE.Mesh(G.cal, mat); p.add(c); } root.add(st); wheels.push({ pivot: st, w, front: k === 1, dir: s < 0 ? -1 : 1 }); }
    root.traverse(q => { q.frustumCulled = false; }); return { root, body, wheels, mat, own: u, d };
  };

  const V4s = n => Array.from({ length: n }, () => new THREE.Vector4());
  RN.studioUniforms = () => ({ uCam: { value: new THREE.Vector3() }, uTube: { value: V4s(6) }, uTubeN: { value: 0 }, uMirror: { value: 0 }, uTone: { value: 0 }, uWall: { value: new THREE.Vector3(.10, .05, .04) }, uWallB: { value: new THREE.Vector3(.05, .06, .09) }, uFloorC: { value: new THREE.Vector3(.13, .125, .12) }, uAmb: { value: new THREE.Vector3(.10, .10, .12) } });
  RN.studioMaterial = (shared, mirror) => u => new THREE.ShaderMaterial({ uniforms: Object.assign({}, shared, u, mirror ? { uMirror: { value: 1 } } : {}), vertexShader: VS, fragmentShader: STUDIO, side: THREE.DoubleSide, extensions: { derivatives: true } });
  RN.carVS = VS;
})(window.RN);
;
/* ===== carmodel.js ===== */
/* Carroceria 3D gerada por seções transversais: capô, cabine, aerofólio, faróis, lanternas e rodas. */
(function (RN) {
  'use strict';
  const M = { paint: 0, glass: 1, black: 2, head: 3, tail: 4, metal: 5, second: 6, red: 7, blue: 8 };

  function Geo() { this.p = []; this.n = []; this.m = []; this.ix = []; }
  Geo.prototype.tri = function (a, b, c, m) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; const k = this.p.length / 3;
    for (const v of [a, b, c]) { this.p.push(v[0], v[1], v[2]); this.n.push(nx / l, ny / l, nz / l); this.m.push(m); } this.ix.push(k, k + 1, k + 2);
  };
  Geo.prototype.quad = function (a, b, c, d, m) { this.tri(a, b, c, m); this.tri(a, c, d, m); };
  Geo.prototype.box = function (x, y, z, w, h, d, m) {
    w /= 2; h /= 2; d /= 2; const v = (i, j, k) => [x + i * w, y + j * h, z + k * d];
    this.quad(v(-1, 1, -1), v(-1, 1, 1), v(1, 1, 1), v(1, 1, -1), m); this.quad(v(-1, -1, 1), v(-1, 1, 1), v(-1, 1, -1), v(-1, -1, -1), m); this.quad(v(1, -1, -1), v(1, 1, -1), v(1, 1, 1), v(1, -1, 1), m);
    this.quad(v(-1, -1, 1), v(1, -1, 1), v(1, 1, 1), v(-1, 1, 1), m); this.quad(v(1, -1, -1), v(-1, -1, -1), v(-1, 1, -1), v(1, 1, -1), m);
  };
  Geo.prototype.loft = function (rows, m) { // malha com normais suaves
    const base = this.p.length / 3, R = rows.length, C = rows[0].length, N = Array.from({ length: R * C }, () => [0, 0, 0]);
    const at = (i, j) => rows[i][j], add = (a, b, c) => { const A = at(...a), B = at(...b), D = at(...c), u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [D[0] - A[0], D[1] - A[1], D[2] - A[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const q of [a, b, c]) { const t = N[q[0] * C + q[1]]; t[0] += n[0]; t[1] += n[1]; t[2] += n[2]; } this.ix.push(base + a[0] * C + a[1], base + b[0] * C + b[1], base + c[0] * C + c[1]); };
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < C - 1; j++) { add([i, j], [i + 1, j], [i + 1, j + 1]); add([i, j], [i + 1, j + 1], [i, j + 1]); }
    rows.forEach((r, i) => r.forEach((v, j) => { let n = N[i * C + j]; const l = Math.hypot(...n) || 1; n = n.map(q => q / l); if (n[1] < -.2) n = n.map(q => -q); this.p.push(...v); this.n.push(...n); this.m.push(m); }));
  };

  RN.buildCarGeo = function (S) {
    const g = new Geo(), L = S.len / 2, W = S.wid / 2, ss = (a, b, x) => { x = RN.clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
    const belt = .82, rows = [], us = [-1, -.985, -.94, -.84, -.7, -.58, -.44, -.28, -.1, .1, .28, .44, .58, .7, .82, .91, .965, 1];
    for (const u of us) {
      const z = u * L, a = Math.abs(u);
      let w = W * (1 - .10 * ss(.72, 1, a) - .16 * ss(.93, 1.02, a)); w += .055 * Math.exp(-(((a - .62) / .13) ** 2)) - .05 * Math.exp(-((u / .3) ** 2));
      const front = z > S.cab1 - .2 ? ss(S.cab1 - .2, L, z) : 0, back = z < S.cab0 + .2 ? ss(S.cab0 + .2, -L, z) : 0;
      let y = belt + .02 - front * (belt - S.nose) - back * (belt - S.deck - .04); y -= .16 * ss(.92, 1.01, a);
      const lo = .2 + .06 * ss(.9, 1, a), fd = (u > 0 ? .17 : .10) * Math.exp(-(((a - .61) / .15) ** 2)) * RN.clamp((.86 - y) / .28, .25, 1);
      const half = [[w * .95, lo], [w, lo + (y - lo) * .42], [w * .985, lo + (y - lo) * .74 + fd * .7], [w * .915, y - .015 + fd], [w * .70, y + .02 + fd * .8], [w * .36, y + .045], [0, y + .055]];
      rows.push([...half.map(q => [-q[0], q[1], z]), ...half.slice(0, -1).reverse().map(q => [q[0], q[1], z])]);
    }
    g.loft(rows, M.paint);
    for (const e of [0, rows.length - 1]) { const r = rows[e]; for (let j = 1; j < r.length - 1; j++) g.tri(r[0], r[j], r[j + 1], M.black); }
    // cabine
    const z0 = S.cab0, z1 = S.cab1, rz0 = z0 + (S.roof > 1.28 ? .42 : .72), rz1 = z1 - .82, b = W * .84, t = W * .63, by = belt + .035, ry = S.roof;
    const q = (x, y, z) => [x, y, z], bw = W * .72;
    g.quad(q(-bw, by - .02, z1), q(bw, by - .02, z1), q(t, ry - .04, rz1), q(-t, ry - .04, rz1), M.glass);
    g.quad(q(bw, by - .02, z0), q(-bw, by - .02, z0), q(-t, ry - .05, rz0), q(t, ry - .05, rz0), M.glass);
    for (const s of [-1, 1]) {
      const zm = (rz0 + rz1) / 2 - .05; g.quad(q(s * b, by, rz1 + .3), q(s * b, by, zm + .05), q(s * t, ry - .04, zm + .05), q(s * t, ry - .04, rz1), M.glass);
      g.quad(q(s * b, by, zm - .05), q(s * b, by, rz0 - .2), q(s * t, ry - .05, rz0), q(s * t, ry - .04, zm - .05), M.glass);
      g.tri(q(s * bw, by - .02, z1), q(s * b, by, rz1 + .3), q(s * t, ry - .04, rz1), M.paint); g.tri(q(s * bw, by - .02, z0), q(s * b, by, rz0 - .2), q(s * t, ry - .05, rz0), M.paint);
      g.quad(q(s * b, by, zm + .05), q(s * b, by, zm - .05), q(s * t, ry - .04, zm - .05), q(s * t, ry - .04, zm + .05), M.black);
      g.box(s * (W * .97), by + .04, z1 - .28, .24, .12, .16, M.paint);                                  // retrovisor
      g.box(s * W * .64, S.nose + .015, L - .22, W * .42, .09, .2, M.head); g.box(s * W * .6, S.deck - .06, -L + .07, W * .5, .13, .12, M.tail);
      g.box(s * W * .5, .27, -L - .04, .16, .1, .14, M.metal);                                           // escapamento
      g.box(s * W * .4, S.nose + .15, (z1 + L) / 2 + .12, .26, .02, .42, M.black);                       // saídas de ar
    }
    const rr = []; for (const [z, k, h] of [[rz0 - .04, .98, -.045], [rz0 + .12, 1.02, -.005], [(rz0 + rz1) / 2, 1.05, .02], [rz1 - .1, 1.02, -.002], [rz1 + .04, .98, -.04]]) rr.push([-1, -.8, -.3, .3, .8, 1].map(x => [x * t * k, ry + h - (Math.abs(x) === 1 ? .045 : 0), z]));
    g.loft(rr, M.paint);
    g.box(0, .24, L - .04, S.wid * .86, .07, .26, M.black); g.box(0, (S.nose + .24) / 2, L - .02, S.wid * .44, .16, .08, M.black); for (const s of [-1, 1]) g.box(s * W * .66, .36, L - .05, W * .30, .12, .1, M.black); g.box(0, .30, -L + .02, S.wid * .7, .14, .1, M.black); g.box(0, .52, -L - .005, .52, .13, .03, M.black);
    if (S.scoop) { g.box(0, S.nose + .22, z1 + .62, .52, .13, .62, M.paint); g.box(0, S.nose + .22, z1 + .95, .42, .09, .05, M.black); }
    if (S.wing === 1) g.box(0, S.deck + .17, -L + .22, S.wid * .8, .06, .26, M.paint);
    if (S.wing === 2) { g.box(0, S.deck + .42, -L + .22, S.wid * .92, .05, .4, M.second); for (const s of [-1, 1]) { g.box(s * W * .55, S.deck + .22, -L + .26, .06, .36, .2, M.black); g.box(s * W * .92, S.deck + .42, -L + .22, .04, .2, .46, M.paint); } }
    if (S.bed) { g.box(0, S.deck + .10, (S.cab0 - L) / 2 + .02, S.wid * .74, .03, L + S.cab0 - .5, M.black); for (const s of [-1, 1]) g.box(s * W * .82, S.deck + .16, (S.cab0 - L) / 2, .12, .16, L + S.cab0 - .2, M.paint); g.box(0, S.deck + .16, -L + .1, S.wid * .84, .16, .12, M.paint); }
    if (S.bar) { g.box(0, ry + .07, (rz0 + rz1) / 2, S.wid * .62, .06, .34, M.black); for (const s of [-1, 1]) g.box(s * S.wid * .165, ry + .15, (rz0 + rz1) / 2, S.wid * .27, .13, .3, s < 0 ? M.red : M.blue); g.box(0, .42, L + .1, S.wid * .7, .3, .12, M.black); }
    return g;
  };

  RN.toBuffer = function (g) {
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(g.n, 3)); b.setAttribute('aM', new THREE.Float32BufferAttribute(g.m, 1)); b.setIndex(g.ix); return b;
  };

  function wheelGeo() {
    const g = new Geo(), n = 20, r = .385, w = .28, P = (a, x, k) => [x, Math.sin(a) * r * k, Math.cos(a) * r * k];
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2; g.quad(P(a, -w / 2, 1), P(b, -w / 2, 1), P(b, w / 2, 1), P(a, w / 2, 1), M.black); for (const s of [-1, 1]) { g.tri([s * w / 2, 0, 0], P(a, s * w / 2, 1), P(b, s * w / 2, 1), M.black); if (i % 4 < 2) g.tri([s * (w / 2 + .012), 0, 0], P(a, s * (w / 2 + .012), .70), P(b, s * (w / 2 + .012), .70), M.metal); g.quad(P(a, s * (w / 2 + .012), .70), P(b, s * (w / 2 + .012), .70), P(b, s * (w / 2 + .012), .78), P(a, s * (w / 2 + .012), .78), M.metal); } }
    return RN.toBuffer(g);
  }
  let WG = null;

  /* carro da corrida: mesma carroceria da garagem em versão leve, iluminada pela cidade */
  const ALIAS = { kuro: 'kuro200' }; let fs = null;
  RN.buildCarMesh = function (car) {
    const S = car.data.shape, id = car.data.police ? 'viatura' : ALIAS[car.data.id] || car.data.id; fs = fs || RN.streetCarFS(RN.GLSL_COMMON);
    const m = RN.assembleCar(id, car.who.color, { hi: false, style: (car.id || 0) % 6, aro: 17 }, u => new THREE.ShaderMaterial({ uniforms: Object.assign({}, RN.U, u, { uFlash: { value: 0 }, uTime2: RN.U.uTime }), vertexShader: RN.carVS, fragmentShader: fs, side: THREE.DoubleSide, extensions: { derivatives: true } }));
    const k = S.len / m.d.L, root = new THREE.Group(); m.root.scale.set(k * 1.13, k * 1.04, k); root.add(m.root); m.mat.own = m.mat.uniforms; m.own.uLamp.value = 1; root.traverse(o => { o.frustumCulled = false; });
    return { root, body: m.body, wheels: m.wheels, mat: m.mat, roll: 0, pitch: 0, flash: 0, wr: m.d.wr * k };
  };
})(window.RN);
;
/* ===== world.js ===== */
/* Cenário: orla com calçadão, praia, canal, porto, vila de telhas, centro com murais, viaduto, árvores e torcida. */
(function (RN) {
  'use strict';
  const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }, mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
  const COL = {
    conc: lin(0x6a707c), wall: lin(0xb4b2ae), wall2: lin(0x94949a), dark: lin(0x23272f), pole: lin(0x3c414b), white: lin(0xe2dccd), red: lin(0xb51a2c),
    roof: [0x4a5162, 0x5a4f4c, 0x3f4e58, 0x5e5650, 0x383f4c].map(lin), tile: [0xb8683f, 0xa0553a, 0xc98050, 0x8e5140, 0xb07858].map(lin), house: [0xd9b38c, 0xc96f5a, 0x6fa3a0, 0xe0c878, 0xb98aa8, 0x8fae7a, 0xd98a5c].map(lin),
    cont: [0x9c2f26, 0x1f5a8c, 0x2e7d4f, 0xc4681c, 0xb9bcc0, 0xc79a1e, 0x6a2c6e, 0x1c7c86].map(lin), leaf: [0x2f6b3a, 0x3d7a34, 0x24583a, 0x4c8238].map(lin), ipe: [0xe0b21c, 0xd86aa8, 0x9a5cc8].map(lin),
    warm: [1, .62, .28], pink: lin(0xff2e63), cyan: lin(0x22d3ee), gold: lin(0xffc861), wood: lin(0x7a5236)
  };

  /* Acumula triângulos e, no fim, separa em blocos do mapa para o que está fora da tela não ser desenhado. */
  function Builder() { this.p = []; this.n = []; this.c = []; this.m = []; this.u = []; this.ix = []; }
  const BP = Builder.prototype;
  BP.quad = function (a, b, c, d, col, type, em, uv) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1, k = this.p.length / 3, lu = Math.hypot(ux, uy, uz), lv = Math.hypot(vx, vy, vz), f = ny < -.01 * l ? -1 : 1;
    this.p.push(...a, ...b, ...c, ...d); uv = uv || [0, 0, lu, 0, lu, lv, 0, lv];
    for (let i = 0; i < 4; i++) { this.n.push(nx / l * f, ny / l * f, nz / l * f); this.c.push(...col); this.m.push(type || 0, em || 0); } this.u.push(...uv); this.ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  BP.box = function (x, y, z, w, h, d, r, col, type, em, top, topType, topEm) {
    const c = Math.cos(r || 0), s = Math.sin(r || 0); w /= 2; d /= 2; const v = (i, j, k) => [x + i * w * c + k * d * s, y + j * h, z - i * w * s + k * d * c];
    this.quad(v(-1, 0, 1), v(1, 0, 1), v(1, 1, 1), v(-1, 1, 1), col, type, em); this.quad(v(1, 0, -1), v(-1, 0, -1), v(-1, 1, -1), v(1, 1, -1), col, type, em);
    this.quad(v(1, 0, 1), v(1, 0, -1), v(1, 1, -1), v(1, 1, 1), col, type, em); this.quad(v(-1, 0, -1), v(-1, 0, 1), v(-1, 1, 1), v(-1, 1, -1), col, type, em);
    this.quad(v(-1, 1, 1), v(1, 1, 1), v(1, 1, -1), v(-1, 1, -1), top || col, topType === undefined ? type : topType, topEm === undefined ? em : topEm);
  };
  BP.cyl = function (x, y, z, r, h, col, top, n) { n = n || 18; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, A = [x + Math.cos(a) * r, z + Math.sin(a) * r], C = [x + Math.cos(b) * r, z + Math.sin(b) * r]; this.quad([C[0], y, C[1]], [A[0], y, A[1]], [A[0], y + h, A[1]], [C[0], y + h, C[1]], col); this.quad([A[0], y + h, A[1]], [x, y + h + r * .12, z], [x, y + h + r * .12, z], [C[0], y + h, C[1]], top || col); } };
  /* cúpula macia (copas, guarda-sóis) */
  BP.dome = function (x, y, z, r, h, col, type, rnd, seg) {
    const S = seg || 9, R = 3, k = this.p.length / 3; for (let j = 0; j <= R; j++) for (let i = 0; i < S; i++) { const e = j / R * 1.5708, a = i / S * 6.2832 + j * .35, w = rnd ? .86 + rnd() * .28 : 1, cr = Math.cos(e) * r * w, ny = Math.sin(e) * .9 + .25, nr = Math.cos(e), q = Math.hypot(ny, nr); this.p.push(x + Math.cos(a) * cr, y + Math.sin(e) * h, z + Math.sin(a) * cr); this.n.push(Math.cos(a) * nr / q, ny / q, Math.sin(a) * nr / q); const t = .5 + .62 * j / R; this.c.push(col[0] * t, col[1] * t, col[2] * t); this.m.push(type || 0, 0); this.u.push(0, 0); }
    for (let j = 0; j < R; j++) for (let i = 0; i < S; i++) { const a = k + j * S + i, b = k + j * S + (i + 1) % S; this.ix.push(a, a + S, b, b, a + S, b + S); }
  };
  BP.carGeo = function (geo, x, z, h, paint) {
    const k = this.p.length / 3, c = Math.cos(h), s = Math.sin(h), cols = [paint, [.01, .012, .02], [.012, .012, .014], [.5, .5, .5], [.25, .01, .01], [.4, .4, .4], [.02, .02, .02]];
    for (let i = 0; i < geo.p.length; i += 3) { const a = geo.p[i], b = geo.p[i + 2], na = geo.n[i], nb = geo.n[i + 2], m = geo.m[i / 3]; this.p.push(x + a * c + b * s, geo.p[i + 1], z - a * s + b * c); this.n.push(na * c + nb * s, geo.n[i + 1], -na * s + nb * c); this.c.push(...cols[m]); this.m.push(0, m === 4 ? 1 : 0); this.u.push(0, 0); } for (const i of geo.ix) this.ix.push(k + i);
  };
  BP.chunks = function (size) {
    const M = new Map(); for (let t = 0; t < this.ix.length; t += 3) { const a = this.ix[t] * 3, key = Math.floor(this.p[a] / size) + '_' + Math.floor(this.p[a + 2] / size); let l = M.get(key); if (!l) M.set(key, l = []); l.push(this.ix[t], this.ix[t + 1], this.ix[t + 2]); }
    const out = []; for (const l of M.values()) { const map = new Map(), P = [], N = [], C = [], A = [], U = [], I = []; for (const i of l) { let j = map.get(i); if (j === undefined) { j = map.size; map.set(i, j); P.push(this.p[i * 3], this.p[i * 3 + 1], this.p[i * 3 + 2]); N.push(this.n[i * 3], this.n[i * 3 + 1], this.n[i * 3 + 2]); C.push(this.c[i * 3], this.c[i * 3 + 1], this.c[i * 3 + 2]); A.push(this.m[i * 2], this.m[i * 2 + 1]); U.push(this.u[i * 2], this.u[i * 2 + 1]); } I.push(j); }
      const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', f(P, 3)); g.setAttribute('normal', f(N, 3)); g.setAttribute('aC', f(C, 3)); g.setAttribute('aM', f(A, 2)); g.setAttribute('aUV', f(U, 2)); g.setIndex(I); g.computeBoundingSphere(); out.push(g); }
    return out;
  };

  RN.Builder = Builder; RN.COL = COL; RN.lin = lin;

  RN.buildWorld = function (scene, T, env) {
    const TH = T.def.theme, orla = TH === 'orla', SNOW = env.snow > 0, fires = [];
    const B = new Builder(), rnd = RN.rng(4242), lights = [], blocks = [], glows = [], P = { x: 0, z: 0, h: 0, i: 0 }, W = T.wall, L = T.length;
    const pick = a => a[rnd() * a.length | 0], rr = (a, b) => a + rnd() * (b - a);
    const dist = (x, z) => { let m = 1e9; for (let i = 0; i < T.N; i += 2) { const d = (T.X[i] - x) ** 2 + (T.Z[i] - z) ** 2; if (d < m) m = d; } return Math.sqrt(m); };
    const dist2 = (x, z, i0) => { let m = 1e9; for (let i = 0; i < T.N; i += 2) { if (Math.min((i - i0 + T.N) % T.N, (i0 - i + T.N) % T.N) < 30) continue; const d = Math.hypot(T.X[i] - x, T.Z[i] - z); if (d < m) m = d; } return m; };
    const light = (x, z, r, c, a, o) => lights.push(Object.assign({ x, z, r, c, a }, o)), block = (x, z, w, d, h, r, o) => blocks.push(Object.assign({ x, z, w, d, h, r: r || 0 }, o));
    const SOD = [255, 166, 92], WARM = [255, 190, 130], PINK = [255, 70, 120], CYAN = [60, 200, 235], GOLD = [255, 205, 120], COLD = [165, 195, 255], VIO = [170, 110, 255], MINT = [90, 230, 170];
    const CX0 = orla ? -75 : 9998, CX1 = orla ? -49 : 9999, SEA = 219;                      // canal e começo da praia
    /* cruzamento: a outra rua que passa ali e a distância de um ponto até ela */
    const crossing = (s, m) => { for (const c of T.cross) for (let k = 0; k < 2; k++) { let d = Math.abs(s - c.s[k]); d = Math.min(d, L - d); if (d < c.open + m) { const j = Math.round(c.s[1 - k] / T.step) % T.N; return { c, k, d, tx: T.TX[j], tz: T.TZ[j], off: (x, z) => Math.abs((x - c.x) * T.TZ[j] - (z - c.z) * T.TX[j]) }; } } return null; };
    const inGap = s => T.gaps.some(g => s > g.s0 - .5 && s < g.s1 + .5), Y = i => T.Y[i % T.N];

    /* ---------- chão ---------- */
    const ribbon = (d0, d1, dy, kind, cols, skip) => {
      const p = [], t = [], l = [], ix = []; for (let i = 0; i <= T.N; i++) { const k = i % T.N; const xc = kind === 0 && crossing(k * T.step, 26), lift = xc && xc.k ? .03 * Math.min(1, (xc.c.open + 26 - xc.d) / 14) : 0; for (let j = 0; j < cols; j++) { const d = RN.lerp(d0, d1, j / (cols - 1)); p.push(T.X[k] - T.TZ[k] * d, T.Y[k] + dy + lift, T.Z[k] + T.TX[k] * d); t.push(i * T.step, d, T.half, T.K[k]); l.push(T.WET[k]); } }
      for (let i = 0; i < T.N; i++) { if (inGap(i * T.step) || inGap((i + 1) * T.step) || (skip && skip(i))) continue; for (let j = 0; j < cols - 1; j++) { const a = i * cols + j, b = a + cols; ix.push(a, b, a + 1, b, b + 1, a + 1); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(t, 4)); g.setAttribute('aL', new THREE.Float32BufferAttribute(l, 1)); g.setIndex(ix); const m = new THREE.Mesh(g, RN.groundMaterial(kind)); m.material.side = THREE.DoubleSide; m.frustumCulled = false; scene.add(m);
    };
    ribbon(-W - .3, W + .3, .04, 0, 9);
    const high = i => T.Y[i] > .3 || TH === 'serra' || TH === 'sertao'; ribbon(-W - 4.2, -W - .2, .025, 2, 2, high); ribbon(W + .2, W + 4.2, .025, 2, 2, high);
    const plane = (x0, z0, x1, z1, y, kind, wet, ex) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1], 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(ex ? [...ex, ...ex, ...ex, ...ex] : new Array(16).fill(0), 4)); g.setAttribute('aL', new THREE.Float32BufferAttribute([wet, wet, wet, wet], 1)); g.setIndex([0, 2, 1, 0, 3, 2]); const m = new THREE.Mesh(g, RN.groundMaterial(kind)); m.material.side = THREE.DoubleSide; m.frustumCulled = false; scene.add(m); };
    // manchas de água com contorno livre (lago) e retângulos (canal, doca)
    const lake = (x, z, R, y) => { const n = 40, p = [x, y, z], t = [0, 0, 20, 1], l = [0], ix = []; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, q = R * (.82 + .13 * Math.sin(a * 2 + 1) + .07 * Math.sin(a * 5)); p.push(x + Math.cos(a) * q, y, z + Math.sin(a) * q * .8); t.push(0, 0, 0, 1); l.push(0); ix.push(0, i + 1, (i + 1) % n + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(t, 4)); g.setAttribute('aL', new THREE.Float32BufferAttribute(l, 1)); g.setIndex(ix); const m = new THREE.Mesh(g, RN.groundMaterial(3)); m.material.side = THREE.DoubleSide; m.frustumCulled = false; scene.add(m); };
    const pool = (x0, z0, x1, z1, y, open) => { plane(x0, z0, x1, z1, y, 3, open ? 2 : 0, [x0, x1, 0, 0]); };
    if (orla) {
    plane(-900, -700, CX0, SEA, 0, 1, 0); plane(CX1, -700, 900, SEA, 0, 1, 0);
    pool(CX0, -700, CX1, 900, -1.2);
    plane(-900, 206, CX0, SEA, .015, 4, 0); plane(CX1, 206, 900, SEA, .015, 4, 0);
    plane(-900, SEA, 900, 246, -.02, 5, 0); plane(-900, 230, 900, 800, .0, 3, 1);
    // muretas do canal
    for (const [x, s] of [[CX0, -1], [CX1, 1]]) { for (let z = -320; z < SEA; z += 8) { if (dist(x, z + 4) < W + 4.5) continue; B.box(x + s * .5, 0, z + 4, 1, .7, 8, 0, COL.wall2); if ((z / 8 | 0) % 4 === 0) { B.box(x + s * 2.6, 0, z + 4, .16, 4.4, .16, 0, COL.pole); B.box(x + s * 2.6, 4.3, z + 4, .5, .5, .5, 0, COL.warm, 4, 1.1); light(x + s * 1.5, z + 4, 11, WARM, .34); } } B.quad([x, -1.2, -320], [x, -1.2, SEA], [x, .7, SEA], [x, .7, -320], mul(COL.conc, .5)); }

    } else plane(-900, -700, 900, 700, 0, 1, TH === 'serra' ? 1 : TH === 'sertao' ? 2 : 0);

    /* ---------- muros, LED das curvas e setas ---------- */
    for (const sd of [-1, 1]) for (let i = 0; i < T.N; i++) {
      const j = (i + 1) % T.N, s = i * T.step; if (inGap(s) || inGap(s + T.step)) continue; { const xc = T.cross.length && crossing(s, 6); if (xc && [i, j].some(k => xc.off(T.X[k] - T.TZ[k] * W * sd, T.Z[k] + T.TX[k] * W * sd) < W + .5)) continue; }
      const at = (k, d, y) => [T.X[k] - T.TZ[k] * d * sd, T.Y[k] + y, T.Z[k] + T.TX[k] * d * sd], cv = Math.abs(T.K[i]) > .006, outer = T.K[i] * sd < 0, up = T.Y[i] > .3;
      const tag = !cv && !up && (i * 7919 >> 4) % 11 === 0, a = W + .02; let col;
      if (TH === 'serra') col = cv ? (i % 2 ? COL.gold : COL.dark) : mul(COL.wall, i % 4 ? .8 : .45); else if (TH === 'sertao') col = i % 3 ? mul(COL.wood, 1.1) : mul(COL.wood, .55);
      else col = cv ? (i % 3 ? [.022, .022, .026] : pick([COL.white, COL.gold, COL.red, COL.cyan])) : tag ? pick([COL.pink, COL.cyan, COL.gold, lin(0x8b7bff), lin(0x3fae5a)]) : ((i >> 2) % 2 ? COL.wall : COL.wall2);
      B.quad(at(i, a, 0), at(j, a, 0), at(j, a + .14, .95), at(i, a + .14, .95), col, 6); B.quad(at(i, a + .14, .95), at(j, a + .14, .95), at(j, a + .54, .95), at(i, a + .54, .95), col, 6);
      B.quad(at(i, a + .54, .95), at(j, a + .54, .95), at(j, a + .72, up ? -1.3 : 0), at(i, a + .72, up ? -1.3 : 0), col, 6);
      if (cv && outer) { if (i % 5 === 0) B.quad(at(i, W + .16, 1.02), at(j, W + .16, 1.02), at(j, W + .5, 1.02), at(i, W + .5, 1.02), [1, .45, .05], 4, 1.6); }
      else if (!cv && i % 8 === 0) B.quad(at(i, W + .24, 1), at(j, W + .24, 1), at(j, W + .42, 1), at(i, W + .42, 1), up ? COL.cyan : COL.warm, 4, .9);
      if (up && i % 2 === 0) B.quad(at(i, W + .24, 1), at((i + 2) % T.N, W + .24, 1), at((i + 2) % T.N, W + .4, 1), at(i, W + .4, 1), sd < 0 ? COL.cyan : lin(0x8b7bff), 4, 1.5);
      if (up && T.def.skirt) { const y = T.Y[i], y2 = T.Y[j], c = SNOW ? [.5, .55, .6] : mul([.10, .10, .085], .8 + rnd() * .5), rk = 1.6; B.quad([at(i, W + .72, -.2)[0], y - .2, at(i, W + .72, 0)[2]], [at(j, W + .72, 0)[0], y2 - .2, at(j, W + .72, 0)[2]], [at(j, W + 1 + y2 * rk, 0)[0], -.1, at(j, W + 1 + y2 * rk, 0)[2]], [at(i, W + 1 + y * rk, 0)[0], -.1, at(i, W + 1 + y * rk, 0)[2]], c, 6); }
      if (!T.def.skirt && T.Y[i] > 2.5 && i % 7 === 0 && sd > 0) for (const d of [-6, 6]) { const x = T.X[i] - T.TZ[i] * d, z = T.Z[i] + T.TX[i] * d; if (dist2(x, z, i) > W + 3) B.cyl(x, 0, z, 1.1, T.Y[i] - .3, COL.conc, null, 10); }
    }
    const chev = (s, sd, col) => { RN.trackPoint(T, s, sd * (W + 1.9), P); const h = P.h, y0 = RN.lerp(T.Y[P.i], T.Y[P.i], 0), fx = Math.sin(h), fz = Math.cos(h), rx = -fz * sd, rz = fx * sd, q = (a, o, l) => [P.x + fx * a + rx * o, y0 + 1.1 + o * .8 + (l || 0), P.z + fz * a + rz * o]; B.quad(q(-2, -.2), q(2, -.2), q(2, 2.1), q(-2, 2.1), [.01, .01, .012], 6); for (const s1 of [-1.05, .45]) { B.quad(q(s1, 0, .06), q(s1 + .6, 0, .06), q(s1 + 1.15, .95, .06), q(s1 + .55, .95, .06), col, 4, 1.3); B.quad(q(s1 + .55, .95, .06), q(s1 + 1.15, .95, .06), q(s1 + .6, 1.9, .06), q(s1, 1.9, .06), col, 4, 1.3); } };
    for (let i = 0; i < T.N; i += 6) if (Math.abs(T.K[i]) > .017) chev(i * T.step, -Math.sign(T.K[i]), COL.gold);

    /* ---------- cruzamentos: caixa amarela, faixa de pedestre, X de aviso no chão e pisca-alerta nas esquinas ---------- */
    for (const c of T.cross) {
      const F = c.s.map(s => { const i = Math.round(s / T.step) % T.N; return [T.TX[i], T.TZ[i]]; }), [a, b] = F, hb = (T.half - .4) / c.sin, Q = (u, v) => [c.x + a[0] * u + b[0] * v, .105, c.z + a[1] * u + b[1] * v], YL = mul(COL.gold, .75), WH = [.66, .63, .56];
      const strip = (p, q, w) => { const dx = q[0] - p[0], dz = q[2] - p[2], l = Math.hypot(dx, dz) || 1, nx = -dz / l * w, nz = dx / l * w; B.quad([p[0] + nx, p[1], p[2] + nz], [q[0] + nx, q[1], q[2] + nz], [q[0] - nx, q[1], q[2] - nz], [p[0] - nx, p[1], p[2] - nz], YL, 6); };
      for (const e of [-1, 1]) { strip(Q(-hb, e * hb), Q(hb, e * hb), .16); strip(Q(e * hb, -hb), Q(e * hb, hb), .16); } for (let k = -3; k <= 3; k++) { const t = k / 4 * 2 * hb, p = v => RN.clamp(v, -hb, hb); strip(Q(p(-hb + t), p(-hb - t)), Q(p(hb + t), p(hb - t)), .11); strip(Q(p(-hb + t), p(hb + t)), Q(p(hb + t), p(-hb + t)), .11); }
      c.s.forEach((s, k) => { for (const e of [-1, 1]) {
        const at = (u, d, y) => { RN.trackPoint(T, s + e * (c.open + u), d, P); return [P.x, T.Y[P.i] + (y || .10), P.z]; };
        for (let d = -T.half + .8; d < T.half - .6; d += 1.5) B.quad(at(2, d), at(5.2, d), at(5.2, d + .8), at(2, d + .8), WH, 6); // faixa
        if (e < 0) { B.quad(at(6.6, -T.half + .4), at(7.3, -T.half + .4), at(7.3, T.half - .4), at(6.6, T.half - .4), WH, 6); for (const q of [-26, -54]) for (const g of [-1, 1]) { const f = (u, d) => { RN.trackPoint(T, s - c.open + q + u, d, P); return [P.x, T.Y[P.i] + .10, P.z]; }; B.quad(f(-4.5, -g * 3 - .5), f(-4.5, -g * 3 + .5), f(4.5, g * 3 + .5), f(4.5, g * 3 - .5), YL, 6); } }
      } });
      for (const u of [-1, 1]) for (const v of [-1, 1]) { const k = (W + 2.4) / c.sin, x = c.x + (a[0] * u + b[0] * v) * k, z = c.z + (a[1] * u + b[1] * v) * k; if (dist(x, z) < W + 1) continue; B.cyl(x, 0, z, .9, .35, COL.conc, null, 10); B.box(x, 0, z, .24, 5.2, .24, 0, COL.pole, 6); B.box(x, 4.3, z, .95, 1.7, .95, 0, [.012, .012, .014], 6); B.box(x, 5.5, z, .6, .42, .6, 0, [1, .55, .06], 4, 2.2); block(x, z, 1, 1, 5); light(x, z, 17, [255, 165, 60], .42, { soft: 1 }); glows.push([x, 5.9, z, 5, 1, .55, .1, .16]); }
      light(c.x, c.z, 24, [255, 214, 150], .5, { lamp: 1 });
    }

    /* ---------- rampas ---------- */
    for (const r of T.ramps) {
      const n = 12, at = (u, d, k) => { RN.trackPoint(T, r.s0 + u * r.len, d, P); return [P.x, T.Y[P.i] + r.h * Math.pow(u, 1.55) * (k === undefined ? 1 : k) + .06, P.z]; }, base = r.gap ? lin(0x3a3f4c) : lin(0x2c313c);
      for (let k = 0; k < n; k++) { const a = k / n, b = (k + 1) / n; B.quad(at(a, r.d0), at(b, r.d0), at(b, r.d1), at(a, r.d1), base, 6); for (const d of [r.d0, r.d1]) { B.quad(at(a, d, 0), at(b, d, 0), at(b, d), at(a, d), k % 2 ? COL.gold : COL.dark, 6); const o = d === r.d0 ? .3 : -.3; const l = v => [v[0], v[1] + .05, v[2]]; B.quad(l(at(a, d)), l(at(b, d)), l(at(b, d + o)), l(at(a, d + o)), COL.cyan, 4, 1.5); } }
      B.quad(at(1, r.d0, 0), at(1, r.d1, 0), at(1, r.d1), at(1, r.d0), mul(base, .4), 6);
      const mid = (r.d0 + r.d1) / 2, hw = r.gap ? 2.6 : 2, cols = r.gap ? [-6, 0, 6] : [mid], l = v => [v[0], v[1] + .07, v[2]];
      for (const m of cols) for (const u of [.12, .4, .68]) for (const s of [-1, 1]) B.quad(l(at(u, m + s * hw)), l(at(u + .1, m + s * hw)), l(at(u + .28, m)), l(at(u + .18, m)), COL.gold, 4, 1.1);
      for (let q = 26; q < 62; q += 12) for (const s of [-1, 1]) { const f = (a, d) => { RN.trackPoint(T, r.s0 - q + a, d, P); return [P.x, T.Y[P.i] + .06, P.z]; }; B.quad(f(0, mid + s * 1.7), f(1.3, mid + s * 1.7), f(4.6, mid), f(3.3, mid), mul(COL.gold, .5), 6); }
      RN.trackPoint(T, r.s1 - 4, mid, P); light(P.x, P.z, 15, CYAN, .22, { soft: 1 });
      if (r.gap) for (const s of [r.s1 - 1, r.s1 + r.gap + 1]) for (const sd of [-1, 1]) { RN.trackPoint(T, s, sd * (W + 1.4), P); const y = T.Y[P.i]; B.box(P.x, 0, P.z, 1.1, 5 + y, 1.1, P.h, COL.white); B.box(P.x, 5 + y, P.z, 1.5, .5, 1.5, P.h, COL.pink, 4, 1.4); light(P.x, P.z, 15, PINK, .2, { soft: 1 }); }
    }

    /* ---------- postes: luz quente e contida, de cor diferente em cada trecho ---------- */
    for (let s = 14, k = 0; s < L - 8; s += TH === 'sertao' ? 78 : TH === 'serra' ? 52 : 31, k++) {
      const sd = k % 2 ? 1 : -1; if (inGap(s)) continue; RN.trackPoint(T, s, sd * (W + 1.5), P); const y = T.Y[P.i], up = y > .3; if (!up && dist(P.x, P.z) < W + .8) continue; if (up && y < 6) continue;
      const nx = Math.cos(P.h) * sd, nz = -Math.sin(P.h) * sd, hx = P.x + nx * 3.4, hz = P.z + nz * 3.4, c = up ? COLD : P.z < -100 ? WARM : SOD, e = up ? [.72, .82, 1] : COL.warm;
      B.box(P.x, y, P.z, .2, 7.6, .2, P.h, COL.pole, 6); B.box(P.x + nx * 1.7, y + 7.5, P.z + nz * 1.7, 3.5, .13, .13, P.h, COL.pole, 6); B.box(hx, y + 7.4, hz, 1.1, .16, .4, P.h, COL.pole, 6); B.box(hx, y + 7.32, hz, .8, .2, .26, P.h, e, 4, .9);
      light(hx + nx * 1.5, hz + nz * 1.5, 26, c, .50, { lamp: 1 }); glows.push([hx, y + 7.8, hz, 4.6, c[0] / 255, c[1] / 255 * .8, c[2] / 255 * .6, .07 * env.lamp]); if (!up) block(P.x, P.z, .3, .3, 6);
    }

    /* ---------- vegetação ---------- */
    const tree = (x, z, r, c) => { c = c || pick(COL.leaf); const h = r * rr(1.1, 1.5); B.box(x, 0, z, .4, h, .4, 0, COL.wood); for (let i = 0; i < 4; i++) { const a = i * 1.7 + rnd(), d = i ? r * .5 : 0; B.dome(x + Math.cos(a) * d, h * .75 + (i ? 0 : r * .35), z + Math.sin(a) * d, r * (i ? .66 : .8), r * .75, mul(c, rr(.8, 1.2)), 9, rnd, 8); } block(x, z, r * 1.9, r * 1.9, h, 0, { round: 1, lift: 0 }); };
    const palm = (x, z, h) => { const lx = rr(-1, 1), lz = rr(-1, 1); for (let i = 0; i < 4; i++) B.box(x + lx * i / 4, h * i / 4, z + lz * i / 4, .42 - i * .05, h / 4 + .1, .42 - i * .05, 0, COL.wood); const n = 9, t = [x + lx, h, z + lz], a0 = rnd() * 6; for (let i = 0; i < n; i++) { const a = a0 + i / n * 6.283 + rr(-.15, .15), l = rr(3, 3.9), c = Math.cos(a), s = Math.sin(a), q = (d, w, y) => [t[0] + c * d - s * w, t[1] + y, t[2] + s * d + c * w], g = mul(pick(COL.leaf), 1.15); B.quad(q(0, -.1, .1), q(0, .1, .1), q(l * .5, .62, .55), q(l * .5, -.62, .55), g, 9); B.quad(q(l * .5, -.62, .55), q(l * .5, .62, .55), q(l, .08, -.7), q(l, -.08, -.7), mul(g, .8), 9); } block(x + lx, z + lz, 5, 5, h, 0, { round: 1, lift: 1 }); };

    if (orla) {
    /* ---------- orla: palmeiras, quiosques, guarda-sóis, barcos ---------- */
    for (let x = -410; x < 400; x += 15) { if (x > CX0 - 6 && x < CX1 + 6) continue; palm(x + rr(-2, 2), 216.6 + rr(-.6, .6), rr(6, 8.5)); if (rnd() < .5) B.box(x + 6, 0, 209.4, 2.4, .5, .6, 0, COL.wood); }
    [[-250, 0], [-120, 8], [20, 5], [150, 7], [245, 2]].forEach(([x, i]) => { const c = pick(COL.house); B.box(x, 0, 225, 9, 3, 6, 0, c); const r = [COL.red, COL.white]; for (let k = 0; k < 11; k++) B.quad([x - 5.5 + k, 3.1, 229], [x - 4.5 + k, 3.1, 229], [x - 4.5 + k, 4, 221], [x - 5.5 + k, 4, 221], r[k % 2]); neonAt(x, 229.2, 2.7, 9, i); light(x, 226, 20, WARM, .5); block(x, 225, 11, 8, 3.6); for (let k = 0; k < 5; k++) { const a = x + rr(-14, 14), z = rr(222, 232); if (Math.abs(a - x) > 7) { B.dome(a, 2, z, 1.6, .7, pick([COL.red, COL.gold, COL.cyan, COL.white]), 0, null, 8); B.box(a, 0, z, .1, 2, .1, 0, COL.white); block(a, z, 3, 3, 2, 0, { round: 1, lift: 1 }); } } });
    for (let i = 0; i < 26; i++) { const x = rr(-380, 380), z = rr(223, 233); if (x > CX0 - 4 && x < CX1 + 4) continue; B.dome(x, 2, z, 1.5, .7, pick([COL.red, COL.gold, COL.cyan, COL.white, COL.pink]), 0, null, 8); block(x, z, 3, 3, 2, 0, { round: 1, lift: 1 }); }
    }
    const boat = (x, z, r, l, c) => { const f = [Math.sin(r), Math.cos(r)], n = [f[1], -f[0]], q = (a, b, y) => [x + f[0] * a + n[0] * b, y, z + f[1] * a + n[1] * b], w = l * .19, w2 = w * .8; for (const s of [-1, 1]) { B.quad(q(-l / 2, s * w, 0), q(l * .15, s * w, 0), q(l * .15, s * w, 1.1), q(-l / 2, s * w, 1.1), c); B.quad(q(l * .15, s * w, 0), q(l / 2, 0, .2), q(l / 2, 0, 1.4), q(l * .15, s * w, 1.1), c); B.quad(q(l * .15, 0, 1.15), q(l * .15, s * w2, 1.1), q(l * .46, 0, 1.35), q(l * .46, 0, 1.35), COL.wood); } B.quad(q(-l / 2, -w, .9), q(-l / 2, w, .9), q(l * .15, w, .9), q(l * .15, -w, .9), COL.wood); B.box(x - f[0] * l * .12, 1, z - f[1] * l * .12, w * 1.2, 1.5, l * .24, r, COL.white); B.box(x - f[0] * l * .12, 2.5, z - f[1] * l * .12, .4, .4, .4, 0, COL.warm, 4, 1.5); light(x, z, 9, WARM, .36); };
    if (orla) for (let i = 0; i < 17; i++) boat(rr(-390, 390), rr(252, 292), rr(0, 6.28), rr(7, 13), pick(COL.cont)); if (orla) for (const z of [-250, -120, -60, 62, 90, 150]) boat((CX0 + CX1) / 2 + rr(-7, 7), z, rr(-.2, .2), rr(6, 9), pick(COL.house));

    /* ---------- letreiros e murais ---------- */
    function neonAt(x, z, y, w, i) { const h = w * .165, t = .75, v0 = (i * 153 + 3) / 1536, v1 = (i * 153 + 150) / 1536; B.quad([x - w / 2, y + .4, z], [x + w / 2, y + .4, z], [x + w / 2, y + .4 + h * .7, z - h * t], [x - w / 2, y + .4 + h * .7, z - h * t], [1, 1, 1], 5, i, [0, v1, 1, v1, 1, v0, 0, v0]); const c = new THREE.Color(RN.SIGNS[i][1]).convertLinearToSRGB(), k = [c.r * 255 | 0, c.g * 255 | 0, c.b * 255 | 0]; light(x, z + 6, w * 1.1, k, .38, { w }); }
    let sign = 0, mural = 1;

    /* ---------- edificações ---------- */
    const roofBits = (x, z, w, d, h) => { for (let k = 0; k < 2 + w * d / 130; k++) { const a = x + (rnd() - .5) * (w - 5), b = z + (rnd() - .5) * (d - 5), q = rnd(); if (q < .45) { B.box(a, h, b, 2.2, 1.2, 1.7, 0, COL.conc); B.box(a, h + 1.2, b, 1.2, .08, 1.2, 0, COL.dark); } else if (q < .75) B.cyl(a, h, b, 1.25, 1.7, lin(0x2f6da8), lin(0x4c8cc4), 12); else B.box(a, h, b, 1.1, .4, 1.1, 0, COL.warm, 4, .55); } };
    const tower = (x, z, w, d, dm, maxH) => {
      const h = Math.min(rr(7, maxH), Math.max(4.5, (dm - W) * .8)), wall = pick([lin(0x6a5a4e), lin(0x4e586a), lin(0x7a5244), lin(0x46505e), lin(0x6a6470)]), art = w > 14 && d > 12 && rnd() < .30; block(x, z, w, d, h);
      B.box(x, 0, z, w, h, d, 0, wall, 3, 1 + rnd() * 9, art ? [1, 1, 1] : pick(COL.roof), art ? 7 : 2, art ? mural++ : 0); const e = mul(wall, 1.7); for (const s of [-1, 1]) { B.box(x + s * (w / 2 - .25), h, z, .5, .8, d, 0, e); B.box(x, h, z + s * (d / 2 - .25), w, .8, .5, 0, e); }
      if (!art) { roofBits(x, z, w, d, h); if (h > 12 && rnd() < .5) { B.box(x + w * .2, h, z - d * .2, 5, 3, 5, 0, mul(wall, 1.2)); B.box(x + w * .2, h + 3, z - d * .2, .2, 5, .2, 0, COL.pole); B.box(x + w * .2, h + 8, z - d * .2, .4, .4, .4, 0, COL.red, 4, 3); } if (h < 12 && rnd() < .25) { B.box(x - w * .15, h, z + d * .1, Math.min(9, w * .5), .5, 5, 0, COL.white); B.quad([x - w * .15 - 3.6, h + .56, z + d * .1 + 2], [x - w * .15 + 3.6, h + .56, z + d * .1 + 2], [x - w * .15 + 3.6, h + .56, z + d * .1 - 2], [x - w * .15 - 3.6, h + .56, z + d * .1 - 2], [.04, .42, .52], 4, .3); } }
      if (w > 13 && dm < 46 && rnd() < .6) neonAt(x, z + d / 2 + .1, h, Math.min(w * .9, 20), sign++ % 9);
    };
    const house = (x, z, w, d) => { const h = rr(3, 5.2), c = pick(COL.house), t = mul(pick(COL.tile), rr(.85, 1.2)), rh = rr(1.4, 2.2), ew = w / 2 + .5, ed = d / 2 + .5; block(x, z, w + .8, d + .8, h + 1); B.box(x, 0, z, w, h, d, 0, c); if (rnd() < .5) B.box(x + rr(-1, 1), 1, z + d / 2 + .03, 1.2, 1.3, .08, 0, COL.warm, 4, .9);
      if (rnd() < .5) { B.quad([x - ew, h - .1, z + ed], [x + ew, h - .1, z + ed], [x + ew, h + rh, z], [x - ew, h + rh, z], t, 8); B.quad([x + ew, h - .1, z - ed], [x - ew, h - .1, z - ed], [x - ew, h + rh, z], [x + ew, h + rh, z], mul(t, .82), 8); } else { B.quad([x + ew, h - .1, z + ed], [x + ew, h - .1, z - ed], [x, h + rh, z - ed], [x, h + rh, z + ed], mul(t, .8), 8); B.quad([x - ew, h - .1, z - ed], [x - ew, h - .1, z + ed], [x, h + rh, z + ed], [x, h + rh, z - ed], t, 8); }
      if (rnd() < .3) B.cyl(x + w * .2, h + rh * .5, z + d * .1, .8, 1.3, lin(0x2f6da8), lin(0x4c8cc4), 10); };
    const container = (x, z, r, lvl) => { const col = mul(pick(COL.cont), rr(.8, 1.25)), y = lvl * 2.72; B.box(x, y, z, 2.6, 2.66, 12.1, r, col, 1, 0, mul(col, .95), 1); if (!lvl) block(x, z, 2.6, 12.1, 2.7, r); const f = [Math.sin(r), Math.cos(r)]; for (const e of [-1, 1]) B.box(x + f[0] * e * 5.98, y, z + f[1] * e * 5.98, 2.66, 2.7, .16, r, mul(col, .5)); };
    const pgeo = RN.carsData.map(c => RN.buildCarGeo(c.shape)), paints = [0xb01020, 0x2a2f38, 0xc9ccd2, 0x123f8a, 0xd9a010, 0x1c6b48, 0xd8581a].map(lin); let parked = 0;
    const parkCar = (x, z, h, neon) => { if (parked++ > 60) return; B.carGeo(pick(pgeo), x, z, h, pick(paints)); block(x, z, 2.1, 4.6, 1.1, h); if (neon) light(x, z, 6.5, pick([PINK, CYAN, GOLD, VIO, MINT]), .6, { soft: 1 }); };
    const free = (x, z, w, d, m) => { let q = 1e9; for (const [a, b] of [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1], [0, 1], [0, -1], [1, 0], [-1, 0]]) q = Math.min(q, dist(x + a * w / 2, z + b * d / 2)); if (x + w / 2 > CX0 - 3.5 && x - w / 2 < CX1 + 3.5) return 0; if (orla && z + d / 2 > 200) return 0; return q >= W + m ? q : 0; };
    const taken = []; const reserve = (x, z, w, d) => taken.push([x, z, w, d]), clear = (x, z, w, d) => !taken.some(t => Math.abs(t[0] - x) < (t[2] + w) / 2 && Math.abs(t[1] - z) < (t[3] + d) / 2);

    const spot = (x, z, w, d) => { const ok = (a, b) => Math.abs(a) + w / 2 < 400 && b - d / 2 > -205 && free(a, b, w, d, 5) && clear(a, b, w, d) && !blocks.some(q => Math.abs(q.x - a) < (q.w + w) / 2 && Math.abs(q.z - b) < (q.d + d) / 2); if (ok(x, z)) return [x, z]; for (let i = 0; i < 160; i++) { const a = rr(-320, 300), b = rr(-195, 185); if (ok(a, b)) return [a, b]; } return null; };
    // quadra iluminada e praça, entre as duas avenidas
    const court = (x, z, w, d, c1, c2) => { const sq = spot(x, z, w + 6, d + 6); if (!sq) return; [x, z] = sq; reserve(x, z, w + 6, d + 6); const y = .05, Q = (a, b, c, e, col, dy, t, em) => B.quad([x + a, y + dy, z + e], [x + c, y + dy, z + e], [x + c, y + dy, z + b], [x + a, y + dy, z + b], col, t, em); Q(-w / 2 - 2, -d / 2 - 2, w / 2 + 2, d / 2 + 2, c2, 0); Q(-w / 2, -d / 2, w / 2, d / 2, c1, .02); const l = .22, wh = [.75, .74, .7]; Q(-w / 2, -d / 2, w / 2, -d / 2 + l, wh, .04); Q(-w / 2, d / 2 - l, w / 2, d / 2, wh, .04); Q(-w / 2, -d / 2, -w / 2 + l, d / 2, wh, .04); Q(w / 2 - l, -d / 2, w / 2, d / 2, wh, .04); Q(-l / 2, -d / 2, l / 2, d / 2, wh, .04);
      for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283, b = (i + 1) / 24 * 6.283, r = d * .16; B.quad([x + Math.cos(a) * r, y + .04, z + Math.sin(a) * r], [x + Math.cos(b) * r, y + .04, z + Math.sin(b) * r], [x + Math.cos(b) * (r + l), y + .04, z + Math.sin(b) * (r + l)], [x + Math.cos(a) * (r + l), y + .04, z + Math.sin(a) * (r + l)], wh); }
      for (const s of [-1, 1]) { B.box(x + s * (w / 2 + .4), 0, z, .16, 2.4, .16, 0, COL.white); for (const q of [-1.8, 1.8]) B.box(x + s * (w / 2 + .3), 0, z + q, .16, 2.4, .16, 0, COL.white); B.box(x + s * (w / 2 + .3), 2.4, z, .16, .16, 3.8, 0, COL.white); for (const q of [-1, 1]) { B.box(x + s * w * .42, 0, z + q * (d / 2 + 2.4), .25, 9, .25, 0, COL.pole); B.box(x + s * w * .42, 9, z + q * (d / 2 + 2.4), 2, .3, .8, 0, [.8, .9, 1], 4, 1.2); } }
      light(x - w * .25, z, d * .95, COLD, .55, { soft: 1 }); light(x + w * .25, z, d * .95, COLD, .55, { soft: 1 }); for (let i = 0; i < 10; i++) person(x + rr(-w * .45, w * .45), z + rr(-d * .42, d * .42)); };
    const shirts = [0xd83a3a, 0xf0c030, 0x2f9e58, 0x2f6fd0, 0xe8e8e8, 0xe06a20, 0x8a3ad0, 0x30343c].map(lin), skin = [0x7a4a30, 0xc08a62, 0x4a2c1c, 0xd8a47c].map(lin); const crowd = [];
    function person(x, z) { B.box(x, 0, z, .52, .7, .34, rnd() * 3, mul(pick(shirts), .35)); B.box(x, .7, z, .56, .7, .36, rnd() * 3, pick(shirts)); B.dome(x, 1.4, z, .2, .32, pick(skin), 0, null, 6); }
    if (orla) { court(-205, 157, 34, 18, lin(0x1f6b86), lin(0x8c3f2c)); court(40, 158, 34, 18, lin(0x3f7d46), lin(0x2b4f6e)); court(-150, -62, 46, 28, lin(0x3a7f3c), lin(0x2c5c30)); }
    // praça com piso de mural, coreto e árvores
    const plaza = (x, z, w, d) => { const sq = spot(x, z, w, d); if (!sq) return; [x, z] = sq; reserve(x, z, w, d); B.quad([x - w / 2, .05, z + d / 2], [x + w / 2, .05, z + d / 2], [x + w / 2, .05, z - d / 2], [x - w / 2, .05, z - d / 2], [1, 1, 1], 7, mural++); B.cyl(x, 0, z, 4.2, .5, COL.wall); for (let i = 0; i < 6; i++) B.box(x + Math.cos(i * 1.047) * 3.6, .5, z + Math.sin(i * 1.047) * 3.6, .2, 3, .2, 0, COL.white); B.dome(x, 3.5, z, 4.6, 2, COL.tile[0], 0, null, 6); block(x, z, 8, 8, 4, 0, { round: 1 }); light(x, z, w * .55, GOLD, .5); for (const a of [-1, 1]) for (const b of [-1, 1]) tree(x + a * (w / 2 - 3), z + b * (d / 2 - 3), rr(2.6, 3.4), rnd() < .5 ? pick(COL.ipe) : null); for (let i = 0; i < 14; i++) person(x + rr(-w * .4, w * .4), z + rr(-d * .4, d * .4)); };
    if (orla) { plaza(-125, 157, 34, 24); plaza(-10, -88, 30, 30); }

    if (orla && free(198, 108, 70, 66, 4)) {
    // porto dentro do curvão
    reserve(205, 108, 110, 100);
    for (let x = 158; x < 238; x += 13.2) for (let z = 72; z < 146; z += 3.1) { if (dist(x, z) < W + 9 || (x > 190 && x < 206) || (z > 100 && z < 111) || rnd() < .1) continue; const n = 1 + (rnd() * 2.9 | 0); for (let l = 0; l < n; l++) container(x, z, Math.PI / 2, l); }
    { const x = 198, z = 107, c = lin(0xc85a1c); for (const a of [-7, 7]) for (const b of [-26, 26]) B.box(x + a, 0, z + b, 1.2, 17, 1.2, 0, c); for (const b of [-26, 26]) B.box(x, 16.6, z + b, 15, 1.2, 1.2, 0, c); for (const a of [-7, 7]) B.box(x + a, 16.6, z, 1.2, 1.4, 53, 0, c); for (let b = -24; b <= 24; b += 6) B.box(x, 17.1, z + b, 13, .4, .4, 0, c); B.box(x, 17.8, z + 8, 5, 3, 5, 0, COL.dark); for (const b of [-26, 26]) { B.box(x, 18, z + b, .6, .4, .6, 0, COL.red, 4, 3); glows.push([x, 18.6, z + b, 4, 1, .12, .1, .3]); } light(x, z - 14, 30, COLD, .45); light(x, z + 18, 28, WARM, .42); light(158, 95, 26, SOD, .35); light(228, 120, 22, CYAN, .3); block(x, z, 14, 2, 16, 0, { lift: 1 }); }

    }
    // vila de telhas (entre a reta do canal e a avenida do retorno)
    const vila = (x0, z0, x1, z1, cw, cd) => { for (let x = x0; x < x1; x += cw) for (let z = z0; z < z1; z += cd) { const a = x + rr(-.8, .8), b = z + rr(-.8, .8), w = cw * rr(.66, .84), d = cd * rr(.66, .84); if (!clear(a, b, w, d) || blocks.some(q => Math.abs(q.x - a) < (q.w + w) / 2 + .4 && Math.abs(q.z - b) < (q.d + d) / 2 + .4)) continue; const m = free(a, b, w, d, 5.2); if (!m) { if (free(a, b, 4, 4, 4.8) && rnd() < .7) tree(a, b, rr(1.9, 2.7), rnd() < .3 ? pick(COL.ipe) : null); continue; } const q = rnd(); if (q < .8) house(a, b, w, d); else if (q < .93) tree(a, b, rr(2.6, 3.4), rnd() < .4 ? pick(COL.ipe) : null); else parkCar(a, b, rnd() * 6, rnd() < .4); if (rnd() < .26) { light(a + cw / 2, b + cd / 2, 13, pick([WARM, SOD, GOLD, WARM, CYAN]), .5, { soft: 1 }); B.box(a + cw / 2, 0, b + cd / 2, .12, 3.4, .12, 0, COL.pole); B.box(a + cw / 2, 3.4, b + cd / 2, .4, .3, .4, 0, COL.warm, 4, 1.1); } } };
    if (orla) { vila(-290, 38, 74, 104, 10.5, 10); vila(108, 40, 150, 180, 10.5, 10); vila(-420, 40, -330, 200, 11, 10.5);
    vila(-280, 142, 260, 176, 10.5, 9.5); }
    // centro: torres, neon, murais
    const centro = (x0, z0, x1, z1, cw, cd, mh) => { for (let x = x0; x < x1; x += cw) for (let z = z0; z < z1; z += cd) { const w = cw - 5, d = cd - 5; if (!clear(x, z, w, d)) continue; const m = free(x, z, w, d, 5); if (m) { if (rnd() < .9) tower(x, z, w - rnd() * 3, d - rnd() * 3, m, mh); else { tree(x - 4, z, 3.6); tree(x + 5, z + 3, 3); } continue; } for (const a of [-1, 1]) for (const b of [-1, 1]) { const sx = x + a * cw / 4, sz = z + b * cd / 4, sw = cw / 2 - 3, sd = cd / 2 - 3; if (!clear(sx, sz, sw, sd)) continue; const k = free(sx, sz, sw, sd, 5); if (k) { if (rnd() < .72) tower(sx, sz, sw, sd, k, 9); else tree(sx, sz, rr(2.6, 3.4), rnd() < .3 ? pick(COL.ipe) : null); } else if (free(sx, sz, 3, 3, 4.8)) tree(sx, sz, rr(2, 2.6)); } } };
    if (orla) { centro(-212, -128, 72, 6, 30, 27, 20); centro(108, -300, 420, 4, 34, 30, 30); centro(-420, -300, 100, -178, 34, 30, 28); centro(-420, -165, -250, 30, 32, 29, 24); centro(292, 0, 420, 200, 32, 29, 22); }
    /* ---------- outros cenários ---------- */
    const nob = (x, z, w, d) => !blocks.some(q => Math.abs(q.x - x) < (q.w + w) / 2 + .6 && Math.abs(q.z - z) < (q.d + d) / 2 + .6);
    const pine = (x, z, h) => { const c = pick([0x1f4a35, 0x27573a, 0x1a4032].map(lin)); B.box(x, 0, z, .5, h * .3, .5, 0, COL.wood); for (let i = 0; i < 4; i++) { const r0 = h * .30 * (1 - i * .2), y0 = h * (.16 + i * .20), n = 7, tp = [x, y0 + h * .34, z]; for (let k = 0; k < n; k++) { const a = k / n * 6.283 + i * .5, b = a + 6.283 / n; B.quad([x + Math.cos(a) * r0, y0, z + Math.sin(a) * r0], [x + Math.cos(b) * r0, y0, z + Math.sin(b) * r0], tp, tp, SNOW && k % 3 ? [.55, .62, .70] : mul(c, .75 + i * .16 + rnd() * .2), 9); } } block(x, z, h * .56, h * .56, h * .8, 0, { round: 1 }); };
    const rock = (x, z, r, c) => { B.dome(x, -.2, z, r, r * rr(.5, .9), mul(c, rr(.8, 1.2)), 0, () => rnd() * 1.6 - .2, 6); block(x, z, r * 1.7, r * 1.7, r * .7, 0, { round: 1 }); };
    if (T.def.dock) {
      const d = T.def.dock, zm = T.def.gapZ || (d.z0 + d.z1) / 2; pool(d.x0, d.z0, d.x1, d.z1, .03); for (const x of [d.x0, d.x1]) for (let z = d.z0; z < d.z1; z += 6) if (dist(x, z + 3) > W + 2) B.box(x, 0, z + 3, 1, .8, 6, 0, COL.gold); reserve((d.x0 + d.x1) / 2, (d.z0 + d.z1) / 2, d.x1 - d.x0 + 6, d.z1 - d.z0 + 6); boat((d.x0 + d.x1) / 2, d.z0 + 10, .1, 11, pick(COL.cont)); boat((d.x0 + d.x1) / 2, d.z1 - 12, 3, 10, pick(COL.cont));
    }
    if (TH === 'centro') {
      plaza(-12, 125, 36, 30); plaza(-168, -88, 44, 34); court(-190, 127, 34, 19, lin(0x1f6b86), lin(0x8c3f2c)); court(168, 108, 46, 28, lin(0x3a7f3c), lin(0x2c5c30)); court(8, 40, 30, 17, lin(0x7a3fa0), lin(0x2b4f6e));
      centro(-420, -300, 420, 320, 32, 29, 30); vila(-280, 105, 60, 150, 10.5, 10);
    }
    if (TH === 'serra') {
      for (const [lx, lz, R] of [[20, 40, 52], [-255, -40, 20], [150, -60, 34]]) { const q = spot(lx, lz, R * 2 + 4, R * 1.7) || spot(lx, lz, R + 6, R); if (q) { const f = q && free(q[0], q[1], R * 2 + 4, R * 1.7, 4) ? 1 : .5; lake(q[0], q[1], R * f, .02); reserve(q[0], q[1], (R * 2 + 4) * f, R * 1.75 * f); } }
      const cabin = (x, z) => { const w = rr(7, 9.5), d = rr(7, 9), h = 3, rh = 4, c = mul(COL.wood, rr(.8, 1.4)), t = SNOW ? lin(0x7a4a3a) : lin(0x6a3b2c); if (!clear(x, z, w, d) || !nob(x, z, w + 2, d + 2) || !free(x, z, w, d, 6)) return; block(x, z, w, d, 5); B.box(x, 0, z, w, h, d, 0, c); B.box(x + 1, 1, z + d / 2 + .04, 1.4, 1.3, .08, 0, COL.warm, 4, 1); B.box(x - 2, 1, z + d / 2 + .04, 1.2, 1.3, .08, 0, COL.warm, 4, 1); B.quad([x - w / 2 - .7, h - .5, z + d / 2 + .6], [x, h + rh, z + d / 2 + .6], [x, h + rh, z - d / 2 - .6], [x - w / 2 - .7, h - .5, z - d / 2 - .6], t, 8); B.quad([x, h + rh, z + d / 2 + .6], [x + w / 2 + .7, h - .5, z + d / 2 + .6], [x + w / 2 + .7, h - .5, z - d / 2 - .6], [x, h + rh, z - d / 2 - .6], mul(t, .85), 8); B.box(x + w * .28, h + 1, z - d * .2, .9, 3.4, .9, 0, COL.conc); light(x, z + d / 2 + 3, 13, WARM, .6, { soft: 1 }); };
      for (const [x, z, n] of [[-60, 150, 9], [110, 130, 8], [80, -80, 7], [-120, -90, 6], [-240, 90, 5], [330, 10, 6], [-60, 230, 8]]) for (let i = 0; i < n; i++) cabin(x + rr(-34, 34), z + rr(-22, 22));
      for (let i = 0; i < 46; i++) { const x = rr(-400, 400), z = rr(-290, 300); if (free(x, z, 5, 5, 4) && clear(x, z, 5, 5) && nob(x, z, 5, 5)) rock(x, z, rr(1.6, 4.4), SNOW ? [.42, .46, .52] : [.16, .16, .17]); }
      for (let i = 0; i < 5200; i++) { const x = rr(-420, 412), z = rr(-300, 318), q = Math.sin(x * .021) + Math.cos(z * .027 + x * .008); if (rnd() > .62 + q * .3) continue; const h = rr(6, 11); if (free(x, z, 4, 4, 4.5) && clear(x, z, 5, 5) && nob(x, z, 2.6, 2.6)) pine(x, z, Math.min(h, (dist(x, z) - W) * 1.1)); }
      sign = 3; for (const s of [90, 470]) { RN.trackPoint(T, s, -(W + 9), P); if (nob(P.x, P.z, 14, 6) && free(P.x, P.z, 14, 6, 2)) { B.box(P.x, 0, P.z, 14, 4.5, 6, 0, COL.wood); block(P.x, P.z, 14, 6, 4.5); neonAt(P.x, P.z + 3.1, 4.5, 14, s < 100 ? 3 : 2); } }
    }
    if (TH === 'sertao') {
      const rc = lin(0x8c5230); if (T.def.ravine) { const rv = T.def.ravine, zc = rv.z || 170, edge = (z, k) => 2.5 * Math.sin(z * .09 + k) + 1.6 * Math.sin(z * .23 + k * 2), n = 90;
      for (let i = 0; i < n; i++) { const z0 = -330 + i * 7.4, z1 = z0 + 7.4, a0 = rv.x0 + edge(z0, 1) * (Math.abs(z0 - zc) < 24 ? .1 : 1), a1 = rv.x0 + edge(z1, 1) * (Math.abs(z1 - zc) < 24 ? .1 : 1), b0 = rv.x1 + edge(z0, 4) * (Math.abs(z0 - zc) < 24 ? .1 : 1), b1 = rv.x1 + edge(z1, 4) * (Math.abs(z1 - zc) < 24 ? .1 : 1); if (z0 < zc - 110) continue; const y = .03, m0 = (a0 + b0) / 2, m1 = (a1 + b1) / 2; for (const [u0, u1, v0, v1, k] of [[0, .16, 0, .16, .55], [.16, .34, .16, .34, .26], [.34, .66, .34, .66, .05], [.66, .84, .66, .84, .20], [.84, 1, .84, 1, .42]]) { const l = (a, b, t) => a + (b - a) * t; B.quad([l(a0, b0, u0), y, z0], [l(a1, b1, v0), y, z1], [l(a1, b1, v1), y, z1], [l(a0, b0, u1), y, z0], mul(rc, k), 6); } void m0; void m1; if (i % 2 && Math.abs(z0 - zc) > 20) { rock(a0 - 2, z0, rr(1.2, 2.6), rc); rock(b0 + 2, z0 + 3, rr(1.2, 2.6), rc); } }
      reserve((rv.x0 + rv.x1) / 2, 200, 44, 290); }
      const cactus = (x, z) => { const h = rr(3, 5.5), c = mul(lin(0x3f6b34), rr(.8, 1.2)); B.cyl(x, 0, z, .45, h, c, mul(c, 1.3), 7); for (const s of [-1, 1]) { B.box(x + s * .9, h * .45, z, 1.2, .5, .5, 0, c); B.cyl(x + s * 1.4, h * .45, z, .34, h * .4, c, mul(c, 1.3), 6); } block(x, z, 2, 1.4, h); };
      { const sq = spot(-200, -90, 34, 44); if (sq) { const x = sq[0], z = sq[1] - 5; reserve(sq[0], sq[1], 34, 44); B.box(x, 0, z, 9, 7, 16, 0, COL.white); B.quad([x - 5, 6.8, z + 8.4], [x, 11, z + 8.4], [x, 11, z - 8.4], [x - 5, 6.8, z - 8.4], COL.tile[0], 8); B.quad([x, 11, z + 8.4], [x + 5, 6.8, z + 8.4], [x + 5, 6.8, z - 8.4], [x, 11, z - 8.4], mul(COL.tile[0], .8), 8); B.box(x, 0, z + 10, 4, 14, 4, 0, COL.white); B.box(x, 14, z + 10, 3, 2, 3, 0, COL.tile[1]); B.box(x, 16, z + 10, .25, 2.4, .25, 0, COL.dark); B.box(x, 17.2, z + 10, 1.3, .25, .25, 0, COL.dark); block(x, z + 2, 9, 20, 11); light(x, z + 18, 16, GOLD, .6); for (const s of [-1, 1]) for (let k = 0; k < 4; k++) B.quad([x - 18 + k * 12, 5 + (k % 2), z + 26 + s * 3], [x - 8 + k * 12, 5, z + 26 + s * 3], [x - 8 + k * 12, 4.7, z + 26 + s * 3 + .4], [x - 18 + k * 12, 4.7 + (k % 2), z + 26 + s * 3 + .4], pick([COL.red, COL.gold, COL.cyan]), 6); } }
      vila(-260, -140, -150, -55, 15, 13); vila(110, 55, 250, 130, 17, 15); vila(-320, 200, 260, 250, 19, 16); vila(120, -170, 230, -100, 18, 15);
      for (let i = 0; i < 520; i++) { const x = rr(-410, 410), z = rr(-300, 318); if (!free(x, z, 4, 4, 4.5) || !clear(x, z, 4, 4) || !nob(x, z, 3, 3)) continue; const q = rnd(); if (q < .45) cactus(x, z); else if (q < .72) rock(x, z, rr(1.2, 4.6), rc); else tree(x, z, rr(1.6, 2.6), pick([lin(0x7a7a32), lin(0x8c6f2a), lin(0x5f7034), COL.ipe[0]])); }
      for (const [x, z] of [[-60, 95], [190, 96], [-250, -240]]) if (nob(x, z, 5, 5) && free(x, z, 6, 6, 3)) { for (const a of [-1.4, 1.4]) for (const b of [-1.4, 1.4]) B.box(x + a, 0, z + b, .25, 9, .25, 0, COL.pole); B.cyl(x, 9, z, 2.6, 3, lin(0x9aa0a8), lin(0x7c838c)); block(x, z, 5, 5, 11, 0, { lift: 1 }); }
    }
    if (TH === 'porto') {
      pool(-900, -700, 900, -222, .03, 1); for (let x = -430; x < 430; x += 9) B.box(x, 0, -221, .8, .9, .8, 0, COL.gold); B.box(0, 0, -219, 1800, .5, 2.4, 0, COL.conc);
      const ship = (x, z, l) => { const hull = pick([lin(0x4a1d22), lin(0x1d3148), lin(0x2a2d33)]); B.box(x, 0, z, l, 5, 25, 0, hull, 0, 0, lin(0x3a3f4a)); for (let i = 0; i < 9; i++) B.box(x + l / 2 + i * 1.5, 0, z, 1.6, 5, 24 - i * 2.6, 0, hull); for (let a = -l / 2 + 26; a < l / 2 - 4; a += 12.8) for (let q = -9; q <= 9; q += 2.9) { const n = 1 + (rnd() * 3 | 0); for (let k = 0; k < n; k++) { const c = mul(pick(COL.cont), rr(.8, 1.2)); B.box(x + a, 5 + k * 2.7, z + q, 2.6, 2.66, 12.1, Math.PI / 2, c, 1, 0, c, 1); } } B.box(x - l / 2 + 10, 5, z, 12, 13, 22, 0, COL.white, 3, 3, COL.roof[0], 2); light(x - l / 2 + 26, z + 6, 24, COLD, .4); light(x + l * .3, z + 18, 20, SOD, .4); block(x, z, l, 26, 6); };
      ship(-150, -252, 170); ship(110, -254, 150);
      const crane = (x, z) => { const c = lin(0xc85a1c); for (const a of [-7, 7]) for (const b of [0, 16]) B.box(x + a, 0, z + b, 1.2, 20, 1.2, 0, c); for (const a of [-2, 2]) B.box(x + a, 20, z - 14, .9, 1.4, 66, 0, c); for (let b = -46; b < 18; b += 6) B.box(x, 20.6, z + b, 4, .4, .4, 0, c); B.box(x, 19.6, z + 6, 6, 4, 6, 0, COL.dark); B.box(x - 2.4, 21.6, z - 44, .5, .4, .5, 0, COL.red, 4, 3); light(x, z - 4, 26, COLD, .5); block(x, z + 8, 14, 3, 18, 0, { lift: 1 }); };
      for (const x of [-190, -110, 60, 150]) if (dist(x, -200) > W + 12) crane(x, -214);
      const yard = (x0, z0, x1, z1) => { for (let x = x0; x < x1; x += 13.4) for (let z = z0; z < z1; z += 3.1) { if (((z - z0) / 3.1 | 0) % 6 === 5 || !free(x, z, 12.5, 2.8, 6) || !clear(x, z, 12, 2.6) || !nob(x, z, 11, 2) || rnd() < .12) continue; const n = Math.min(1 + (rnd() * 3 | 0), (dist(x, z) - W) / 6 | 0) || 1; for (let l = 0; l < n; l++) container(x, z, Math.PI / 2, l); } for (let x = x0 + 20; x < x1; x += 44) for (let z = z0 + 16; z < z1; z += 38) light(x, z, 24, pick([SOD, COLD, SOD, CYAN]), .45, { lamp: 1 }); };
      yard(-90, -30, 30, 60); yard(100, -30, 330, 40); yard(-60, -150, 230, -95); yard(-280, -30, -200, 50);
      const shed = (x, z, w, dd) => { if (!free(x, z, w, dd, 6) || !clear(x, z, w, dd) || !nob(x, z, w, dd)) return; const h = rr(6, 9), c = pick([0x5c5148, 0x4a525e, 0x6a4a3c, 0x57606a].map(lin)), f = pick(COL.roof), r = 2.8; block(x, z, w, dd, h + 1); B.box(x, 0, z, w, h, dd, 0, c); B.quad([x - w / 2 - .4, h, z + dd / 2 + .4], [x + w / 2 + .4, h, z + dd / 2 + .4], [x + w / 2 + .4, h + r, z], [x - w / 2 - .4, h + r, z], mul(f, 1.3), 2); B.quad([x + w / 2 + .4, h, z - dd / 2 - .4], [x - w / 2 - .4, h, z - dd / 2 - .4], [x - w / 2 - .4, h + r, z], [x + w / 2 + .4, h + r, z], f, 2); for (let a = -w / 2 + 5; a < w / 2 - 3; a += 8) B.quad([x + a, h + r * .72, z + dd * .16], [x + a + 1.8, h + r * .72, z + dd * .16], [x + a + 1.8, h + r * .92, z + dd * .06], [x + a, h + r * .92, z + dd * .06], [1, .72, .4], 4, rnd() < .5 ? .7 : .12); if (rnd() < .4) neonAt(x, z + dd / 2 + .5, h, Math.min(20, w * .8), sign++ % 9); };
      for (let x = -400; x < 410; x += 46) for (const z of [90, 122, 150, 235, 270, -10, -90]) shed(x, z, 38, 24);
      const tank = (x, z, q) => { if (!free(x, z, q * 2, q * 2, 5) || !clear(x, z, q * 2, q * 2) || !nob(x, z, q * 2, q * 2)) return; B.cyl(x, 0, z, q, 6, lin(0x9aa0a8), lin(0x7c838c)); block(x, z, q * 2, q * 2, 6, 0, { round: 1 }); }; for (let i = 0; i < 120; i++) tank(rr(-400, 400), rr(-205, 300), rr(4, 8));
      centro(-420, 215, 420, 320, 34, 30, 16);
    }
    if (TH !== 'serra' && TH !== 'sertao') {
    // preenche os vazios com arvoredo, carros e luz de quintal
    for (let k = 0; k < 900; k++) { const x = rr(-420, 410), z = rr(-300, 198); if (Math.abs(x - 198) < 48 && Math.abs(z - 107) < 44 && orla) continue; if (TH === 'porto' && z < -200) continue; if (blocks.some(b => Math.abs(b.x - x) < b.w / 2 + 4.2 && Math.abs(b.z - z) < b.d / 2 + 4.2) || !clear(x, z, 4, 4) || !free(x, z, 4, 4, 5)) continue; const q = rnd(); if (q < .86) tree(x, z, rr(2.2, 3.6), rnd() < .24 ? pick(COL.ipe) : null); else parkCar(x, z, rnd() * 6, true); if (q < .12) light(x + 4, z + 3, 12, pick([WARM, GOLD, MINT, VIO]), .42, { soft: 1 }); }
    }
    // árvores nas calçadas
    if (orla || TH === 'centro') for (let s = 5; s < L; s += 15.5) for (const sd of [-1, 1]) { if (rnd() < .3 || inGap(s)) continue; RN.trackPoint(T, s, sd * (W + 4.6), P); if (T.Y[P.i] > .1 || (orla && P.z > 198) || (P.x > CX0 - 4 && P.x < CX1 + 4) || dist(P.x, P.z) < W + 3.6 || dist2(P.x, P.z, P.i) < W + 5) continue; tree(P.x, P.z, rr(1.7, 2.4), rnd() < .22 ? pick(COL.ipe) : null); }

    /* ---------- bandeirinhas e cordões de luz sobre a avenida da vila ---------- */
    for (const s0 of orla ? [1800, 1822, 1844, 1990, 2012, 460] : TH === 'serra' ? [] : TH === 'centro' ? [1500, 1520, 700] : TH === 'sertao' ? [30, 50] : []) { const cs = [COL.red, COL.gold, COL.cyan, COL.white, COL.pink, lin(0x3fae5a)], n = 26, f = (u, dy) => { RN.trackPoint(T, s0 + Math.sin(u * 3.14) * 2, RN.lerp(-W - 2.5, W + 2.5, u), P); return [P.x, 8.2 - Math.sin(u * 3.14) * 1.3 + (dy || 0), P.z]; }; RN.trackPoint(T, s0, 0, P); if (T.Y[P.i] > .1) continue; for (let k = 0; k < n; k++) { const a = f(k / n), b = f((k + .7) / n), h = P.h, dx = Math.sin(h) * .85, dz = Math.cos(h) * .85, c = cs[k % 6]; const m = f((k + .35) / n); B.quad(a, b, [m[0] + dx, m[1] - .3, m[2] + dz], [m[0] + dx, m[1] - .3, m[2] + dz], c, 6); if (k % 4 === 0) B.box(a[0], a[1], a[2], .3, .3, .3, 0, COL.warm, 4, 1.6); } }

    /* ---------- largada de rua: risco de spray, tambores pegando fogo, farol de carro parado e a galera ---------- */
    const ST = { S: [[20, 4, 12, 0, 4, 2, 2, 12, 18, 24, 19, 35, 12, 41, 2, 37]], E: [[20, 0, 3, 0, 3, 41, 21, 41], [3, 20, 17, 19]], M: [[1, 42, 3, 0, 11, 20, 19, 0, 21, 42]], P: [[3, 43, 3, 0, 18, 0, 20, 13, 3, 21]], L: [[3, -2, 3, 41, 20, 41]], A: [[1, 42, 9, -2, 14, -2, 22, 40], [4, 26, 19, 26]], C: [[20, 6, 14, 0, 4, 0, 1, 8, 1, 33, 5, 40, 15, 40, 21, 33]] };
    { const put = (d0, k, txt, s0) => [...txt].forEach((ch, i) => { if (!ST[ch]) return; const at = (u, v) => { RN.trackPoint(T, s0 - v * k * 1.45, d0 + (i * 26 + u) * k, P); return [P.x, T.Y[P.i] + .075, P.z]; }; for (const st of ST[ch]) for (let q = 0; q < st.length - 2; q += 2) { let [u0, v0, u1, v1] = [st[q], st[q + 1], st[q + 2], st[q + 3]]; const l = Math.hypot(u1 - u0, v1 - v0), e = 1.7, uu = (u1 - u0) / l * 1.5, uv = (v1 - v0) / l * 1.5, nx = -(v1 - v0) / l * e, nv = (u1 - u0) / l * e; u0 -= uu; v0 -= uv; u1 += uu; v1 += uv; B.quad(at(u0 + nx, v0 + nv), at(u1 + nx, v1 + nv), at(u1 - nx, v1 - nv), at(u0 - nx, v0 - nv), [.60, .56, .48], 6); } }); put(-4.9, .135, 'SEM', 62); put(-8.3, .135, 'PLACA', 50); }
    for (const s of [0, 46, 92]) for (const sd of [-1, 1]) { RN.trackPoint(T, s, sd * (W + 1.3), P); B.cyl(P.x, 0, P.z, .55, 1.15, lin(0x7a3a1c), [.02, .02, .02], 9); fires.push([P.x, 1.2, P.z]); lights.push({ x: P.x, z: P.z, r: 13, c: [255, 140, 50], a: .55 }); }
    const FIN = T.end || (T.def.drag ? 400 : 0); if (FIN) { const f = (a, b) => { RN.trackPoint(T, FIN + a, b, P); return [P.x, T.Y[P.i] + .08, P.z]; }; for (let q = -T.half + .2; q < T.half - .4; q += .8) { const o = rnd() * .3; B.quad(f(-.9 - o, q), f(.9 + rnd() * .3, q), f(.9 + rnd() * .3, q + .82), f(-.9 - o, q + .82), [.72, .68, .6], 6); } for (const s of [0, 40]) for (const sd of [-1, 1]) { RN.trackPoint(T, FIN + s, sd * (W + 1.3), P); B.cyl(P.x, T.Y[P.i], P.z, .55, 1.15, lin(0x7a3a1c), [.02, .02, .02], 9); fires.push([P.x, T.Y[P.i] + 1.2, P.z]); lights.push({ x: P.x, z: P.z, r: 13, c: [255, 140, 50], a: .55 }); } }
    const people = [], put = (s, d, s2, d2) => { RN.trackPoint(T, s, d, P); const a = [P.x, P.z, P.h]; RN.trackPoint(T, s2, d2, P); people.push([a[0], a[1], P.x, P.z, a[2] + (d > 0 ? Math.PI / 2 : -Math.PI / 2)]); crowd.push([a[0], a[1]]); };
    for (let i = 0; i < 270; i++) { const bs = T.end && rnd() < .72 ? T.end : T.def.drag && rnd() < .55 ? 330 : 0, s = bs + rr(-40, T.def.drag ? 100 : 178), sd = rnd() < .5 ? -1 : 1; let s2, d2, t = 0; do { s2 = bs + rr(16, 172); d2 = rr(-W + .6, W - .6); t++; } while (t < 30 && [0, 1, 2, 3, 4, 5].some(k => Math.hypot(s2 - bs - 34 - k * 21, d2) < 7.4)); if (rnd() < .3) { s2 = s; d2 = sd * (W + 2); } put(s, sd * (W + 1.4 + rnd() * 2.9), s2, d2); }
    for (let k = 0; k < 16; k++) for (const sd of orla ? [-1] : [-1, 1]) { RN.trackPoint(T, -46 + k * 14, sd * (W + 7.6), P); if (dist(P.x, P.z) < W + 5.5 || !nob(P.x, P.z, 2, 2) || (P.x > CX0 - 3 && P.x < CX1 + 3)) continue; parked = 0; const h = P.h + (sd < 0 ? -1.75 : 1.75) + rr(-.25, .25); parkCar(P.x, P.z, h, true); const f = [Math.sin(h), Math.cos(h)]; light(P.x + f[0] * 6, P.z + f[1] * 6, 7, [255, 240, 210], .32, { soft: 1 }); }

    const maps = RN.makeLightMaps(lights, blocks, env); env.light = maps.light; env.refl = maps.refl; env.rect = RN.RECT; RN.applyEnv(env);
    const mat = RN.staticMaterial(); mat.uniforms = RN.U; for (const g of B.chunks(110)) scene.add(new THREE.Mesh(g, mat));
    { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-700, 11, -500, 700, 11, -500, 700, 11, 500, -700, 11, 500], 3)); g.setIndex([0, 2, 1, 0, 3, 2]); const h = new THREE.Mesh(g, RN.hazeMaterial()); h.frustumCulled = false; h.renderOrder = 8; scene.add(h); }
    return { glows, crowd, fires, people, verts: B.p.length / 3 };
  };
})(window.RN);
;
/* ===== crowd.js ===== */
/* A galera: um desenho só, animado na placa de vídeo. rush = 0 na calçada, 1 invadindo a rua. */
(function (RN) {
  'use strict';
  const mat = () => new THREE.ShaderMaterial({
    uniforms: Object.assign({ uRush: { value: 0 }, uHype: { value: .35 } }, RN.U),
    vertexShader: `attribute float aP;attribute vec4 iA;attribute vec4 iB;attribute vec3 iC;attribute vec3 iD;uniform float uRush,uHype,uTime;varying vec3 vC,vN,vW;
void main(){float d=iB.w;float t=clamp(uRush*1.7-d*.7,0.,1.);float e=t*t*(3.-2.*t);vec2 p=mix(iA.xy,iB.xy,e);float run=step(.001,t)*step(t,.999);vec2 dir=iB.xy-iA.xy;
float h=mix(iA.z,run>.5?atan(dir.x,dir.y):iB.z+sin(uTime*2.+d*30.)*.8,step(.001,t));float jp=abs(sin(uTime*(5.+d*3.)+d*40.))*(uHype*(.25+.75*step(.4,fract(d*7.3)))+run*.5)*.62;
vec3 q=position;if(aP>3.5){float w=sin(uTime*(6.+d*3.)+d*20.)*.5+.5;q.y+=w*.25*uHype;q.x*=1.+.3*w;}if(aP<.5)q.z+=sign(q.x)*sin(uTime*13.+d*9.)*.22*run*(1.-q.y);
float c=cos(h),s=sin(h);vec3 r=vec3(q.x*c+q.z*s,q.y+jp,-q.x*s+q.z*c)*1.12;vW=vec3(p.x+r.x,r.y,p.y+r.z);vN=vec3(normal.x*c+normal.z*s,normal.y,-normal.x*s+normal.z*c);vC=aP<.5?iD*.25+.01:aP<1.5?iC:aP<2.5?iD:aP<3.5?vec3(.02,.015,.012):iD;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader: `precision highp float;uniform sampler2D uLM;uniform vec4 uRect;uniform vec3 uSky,uSun;uniform vec4 uDyn[8];uniform vec4 uDynC[8];varying vec3 vC,vN,vW;
void main(){vec3 l=texture2D(uLM,(vW.xz-uRect.xy)*uRect.zw).rgb;l*=l*2.5;vec3 N=normalize(vN);float m=max(0.,dot(N,normalize(vec3(-.45,.8,-.35))));vec3 d=vec3(0.);for(int i=0;i<8;i++){vec2 q=vW.xz-uDyn[i].xz;float r=uDyn[i].w;float k=dot(q,q)/(r*r+.001);if(k<1.)d+=uDynC[i].rgb*(1.-k);}gl_FragColor=vec4(vC*(l*(.5+.5*N.y)+uSky*.5+uSun*m*.7+d*.8)*1.35,1.);}`
  });
  function body() { // partes: 0 pernas, 1 camisa, 2 pele, 3 cabelo, 4 braços
    const p = [], n = [], a = [], ix = [], box = (x, y, z, w, h, d, k) => { const F = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0]]; for (const f of F) { const u = f[1] ? [1, 0, 0] : [f[2], 0, -f[0]], v = f[1] ? [0, 0, -1] : [0, 1, 0], b = p.length / 3; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(x + (f[0] + u[0] * i + v[0] * j) * w / 2, y + (f[1] + u[1] * i + v[1] * j) * h / 2, z + (f[2] + u[2] * i + v[2] * j) * d / 2); n.push(...f); a.push(k); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); } };
    box(-.12, .35, 0, .18, .7, .22, 0); box(.12, .35, 0, .18, .7, .22, 0); box(0, 1, 0, .5, .62, .3, 1); box(0, 1.46, .02, .25, .26, .25, 2); box(0, 1.58, -.03, .29, .12, .3, 3); box(-.33, 1.35, .05, .13, .62, .14, 4); box(.33, 1.35, .05, .13, .62, .14, 4);
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(a, 1)); g.setIndex(ix); return g;
  }
  RN.buildPeople = function (scene, list) {
    const g = body(), N = list.length, A = [], B = [], C = [], D = [], rnd = RN.rng(9), sh = [0xd83a3a, 0xf0c030, 0x2f9e58, 0x2f6fd0, 0xe8e8e8, 0xe06a20, 0x8a3ad0, 0x30343c, 0xf23fa0, 0x12b8a0].map(RN.lin), sk = [0x7a4a30, 0xc08a62, 0x4a2c1c, 0xd8a47c, 0x9a6240].map(RN.lin);
    for (const q of list) { A.push(q[0], q[1], q[4], 0); B.push(q[2], q[3], rnd() * 6.3, rnd()); C.push(...sh[rnd() * sh.length | 0]); D.push(...sk[rnd() * sk.length | 0]); }
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(B), 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(new Float32Array(C), 3)); g.setAttribute('iD', new THREE.InstancedBufferAttribute(new Float32Array(D), 3)); g.instanceCount = N;
    const m = new THREE.Mesh(g, mat()); m.frustumCulled = false; m.userData.own = true; scene.add(m); return m;
  };
})(window.RN);
;
/* ===== garage.js ===== */
/* Garagem 3D: cenário fechado, carro ativo no centro e os outros estacionados ao fundo. */
(function (RN) {
  'use strict';
  /* sombra de contato no chão */
  const contact = (k, ord) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 p;void main(){float d=length(max(abs(p)-vec2(.55,1.8),0.));gl_FragColor=vec4(0.,0.,0.,smoothstep(.85,.10,d)*' + k + ');}' })); m.rotation.x = -Math.PI / 2; m.renderOrder = ord; return m; };
  RN.createGarage = function () {
    const lin = RN.lin, scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .5, 160), B = new RN.Builder(), rnd = RN.rng(31);
    const env = Object.assign(RN.makeEnv('noite', 'limpo'), { amb: [70, 66, 78], sky: [.05, .052, .07], sun: [.10, .095, .10], lo: [.93, .97, 1.12], hi: [1.07, 1, .90], refl0: 0, expo: 1.30, haze: [0, 0, 0], sa: .3, sh: .15, rect: { x: -32, z: -26, w: 64, h: 52 } });
    const floor = new THREE.BufferGeometry(); floor.setAttribute('position', new THREE.Float32BufferAttribute([-40, 0, -14, 40, 0, -14, 40, 0, 30, -40, 0, 30], 3)); floor.setAttribute('aT', new THREE.Float32BufferAttribute(new Array(16).fill(0), 4)); floor.setAttribute('aL', new THREE.Float32BufferAttribute([0, 0, 0, 0], 1)); floor.setIndex([0, 2, 1, 0, 3, 2]); const fm = RN.groundMaterial(6); fm.side = THREE.DoubleSide; fm.transparent = true; const fl = new THREE.Mesh(floor, fm); fl.frustumCulled = false; fl.renderOrder = 1; scene.add(fl);
    // estúdio: reflexos das luminárias na lataria e espelho no piso
    const st = RN.studioUniforms(); [[-4.3, -3, .14, 1.6], [4.3, -3, .14, 1.6], [-4.3, 5, .14, 1.6], [4.3, 5, .14, 1.6], [0, 1, .85, 2.6], [0, -5.5, 5.5, .10]].forEach((t, i) => st.uTube.value[i].set(...t)); st.uTubeN.value = 6; st.uWall.value.set(.12, .035, .040); st.uWallB.value.set(.030, .070, .085);
    const brick = lin(0x6b4334), conc = lin(0x7b7f88), dark = lin(0x22252c), steel = lin(0x59606c), red = lin(0xc0242c), yel = lin(0xffc21a), blue = lin(0x1f5a8c), wood = lin(0x8a6040), Z = -11.5, lights = [], blocks = [], b = (x, z, w, d, h, r) => blocks.push({ x, z, w, d, h, r: r || 0 });
    // parede de tijolo com mural, porta de enrolar e janelas altas
    for (let y = 0; y < 14; y++) for (let x = -17; x < 17; x++) { const o = (y % 2) * .9, c = .7 + rnd() * .5; B.box(x * 1.8 + o, y * .5 + .02, Z, 1.74, .46, .5, 0, brick.map(v => v * c)); }
    B.quad([-9.5, .7, Z + .3], [-.8, .7, Z + .3], [-.8, 5.6, Z + .3], [-9.5, 5.6, Z + .3], [1, 1, 1], 7, 4);
    B.box(8.2, 0, Z + .2, 8.4, 5.2, .3, 0, steel, 1); B.box(8.2, 5.2, Z + .3, 9, .5, .8, 0, dark); for (const s of [-1, 1]) B.box(8.2 + s * 4.35, 0, Z + .35, .35, 5.2, .5, 0, yel);
    const v = [9 * 153 + 3, 9 * 153 + 150].map(q => q / 1536); B.quad([-9.2, 6, Z + .5], [-1.2, 6, Z + .5], [-1.2, 7.3, Z + .5], [-9.2, 7.3, Z + .5], [1, 1, 1], 5, 9, [0, v[1], 1, v[1], 1, v[0], 0, v[0]]);
    lights.push({ x: -5, z: -8.5, r: 9, c: [255, 60, 90], a: .55, w: 7 });
    // bancada, painel de ferramentas, prateleira de pneus
    B.box(-14, 0, -9.6, 7, 1.05, 1.6, 0, wood); B.box(-14, 1.05, -9.6, 7.2, .12, 1.8, 0, steel); b(-14, -9.6, 7, 1.6, 1.1); B.box(-14, 1.9, -11.1, 6.6, 2.6, .15, 0, lin(0x2c4a5e));
    for (let i = 0; i < 15; i++) { const x = -16.9 + (i % 8) * .8, y = 2.1 + (i > 7 ? 1.2 : 0); B.box(x, y, -10.95, .12, .7 + rnd() * .3, .06, 0, steel); B.box(x, y - .02, -10.93, .18, .3, .1, 0, rnd() < .5 ? red : yel); }
    B.box(-12, 1.17, -9.6, .9, .55, .6, .3, red); B.box(-15.6, 1.17, -9.4, .7, .4, .5, -.2, blue); B.cyl(-13.6, 1.17, -9.7, .16, .4, yel, null, 8);
    const tire = (x, y, z) => { for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283, c = (k + 1) / 14 * 6.283, p = (q, r, h) => [x + Math.cos(q) * r, y + h, z + Math.sin(q) * r]; B.quad(p(c, .62, 0), p(a, .62, 0), p(a, .62, .42), p(c, .62, .42), [.018, .018, .02]); B.quad(p(a, .62, .42), p(c, .62, .42), p(c, .36, .42), p(a, .36, .42), [.03, .03, .033]); B.quad(p(a, .36, .42), p(c, .36, .42), p(c, .05, .34), p(a, .05, .34), k % 2 ? [.35, .36, .4] : [.12, .12, .14]); } };
    for (const [x, z, n] of [[-10, -9.6, 4], [-8.6, -9.9, 3], [14.4, -9.5, 4], [15.8, -9.2, 2], [12, 8, 2]]) { for (let i = 0; i < n; i++) tire(x + rnd() * .1, i * .43, z + rnd() * .1); b(x, z, 1.3, 1.3, n * .43); }
    // elevador, tambores, motor no cavalete, macaco
    for (const s of [-1, 1]) { B.box(-12.4 + s * 2.1, 0, -1.6, .5, 4.6, .6, 0, blue); B.box(-12.4 + s * 1.3, .25, -1.6, 1.4, .16, .3, 0, yel); } B.box(-12.4, 4.6, -1.6, 4.8, .3, .4, 0, blue); b(-12.4, -1.6, 4.6, .8, 3);
    B.cyl(3.0, 0, -10.2, .55, 1.4, blue, null, 14); B.cyl(4.2, 0, -10.6, .55, 1.4, red, null, 14); b(3.6, -10.4, 2.4, 1.2, 1.4);
    B.box(6.6, 0, -6.6, .12, 2.6, .12, 0, yel); B.box(6.6, 2.5, -6, .12, .12, 1.6, 0, yel); B.box(6.6, .9, -5.3, 1, .8, 1.1, .3, steel); B.box(6.6, 1.7, -5.3, .5, .3, .9, .3, red); b(6.6, -5.6, 1.4, 1.8, 1.8);
    B.box(-6.4, 0, -9.4, 1.5, 1.2, .8, 0, red); for (let i = 0; i < 3; i++) B.box(-6.4, .25 + i * .3, -9.38, 1.4, .03, .84, 0, dark); b(-6.4, -9.4, 1.6, .9, 1.2);
    // estrutura do teto e luminárias
    for (const x of [-13, -4.3, 4.3, 13]) for (const z of [-3, 5]) { B.box(x, 6.8, z, .24, .2, 3.4, 0, dark); B.box(x, 6.72, z, .16, .08, 3.2, 0, [1, .95, .84], 4, 3.2); if (Math.abs(x) < 9) lights.push({ x, z, r: 9, c: [255, 232, 200], a: .62 }); else lights.push({ x, z, r: 8, c: [255, 220, 180], a: .34 }); }
    for (let i = -2; i < 3; i++) B.box(i * 7, 7.2, 0, .3, .5, 24, 0, dark);
    lights.push({ x: 0, z: 0, r: 8, c: [255, 238, 214], a: .4, soft: 1 }, { x: 12, z: -4, r: 8, c: [80, 190, 255], a: .35, soft: 1 }, { x: -12, z: -2, r: 8, c: [255, 170, 90], a: .35, soft: 1 });
    const maps = RN.makeLightMaps(lights, blocks.concat([{ x: 0, z: 0, w: 2.0, d: 4.6, h: .4, r: 0 }]), env, env.rect, 13); env.light = maps.light; env.refl = maps.refl;
    const mat = RN.staticMaterial(); mat.uniforms = RN.U; for (const g of B.chunks(500)) { const m = new THREE.Mesh(g, mat); m.frustumCulled = false; scene.add(m); }

    const spots = [[0, 0, 0], [9.8, -5.2, -2.45], [-12.4, -2, 0], [13.6, 2.2, -2.1], [-17, 4, 1.0]]; let cars = [], key = '', t = 0, ang = .6, spin = 0;
    const comp = c => { const p = c.parts && RN.partsCatalog[c.parts.pneu.id]; return p ? { style: { rua: 0, esporte: 2, slick: 4, chuva: 5, neve: 3 }[p.comp], aro: p.aro } : { style: 1, aro: 17 }; };
    return {
      scene, cam, env, drag(dx) { spin = RN.clamp(spin + dx * .006, -3.1, 3.1); },
      set(list, active) { // refaz só quando muda algo
        const k = list.map(c => c.u + ':' + c.color + c.parts.pneu.id + (c.u === active ? '*' : '')).join(); if (k === key) return; key = k; for (const m of cars) { scene.remove(m.root, m.mir.root); m.mat.dispose(); m.mir.mat.dispose(); } cars = [];
        const o = list.slice().sort((a, b2) => (b2.u === active) - (a.u === active)).slice(0, spots.length); if (!list.some(c => c.u === active)) o.unshift(null);
        o.slice(0, spots.length).forEach((c, i) => { if (!c) return; const s = spots[i], w = comp(c), op = { hi: i === 0, style: w.style, aro: w.aro }, m = RN.assembleCar(c.id, c.color, op, RN.studioMaterial(st)), r = RN.assembleCar(c.id, c.color, { hi: false, style: w.style, aro: w.aro }, RN.studioMaterial(st, true)), y = i === 2 ? 1.0 : 0;
          for (const [q, f] of [[m, 1], [r, -1]]) { q.root.position.set(s[0], y * f, s[1]); q.root.rotation.y = s[2]; q.root.scale.set(1.04, f, 1); q.own.uSoot.value = RN.clamp((55 - c.est) / 80, 0, .65); q.own.uLamp.value = i ? .05 : .55; if (!i) for (const h of q.wheels) if (h.front) h.pivot.rotation.y = .42; scene.add(q.root); } m.mir = r; if (i !== 2) { const q = contact('.90', 2); q.position.y = .012; m.root.add(q); } cars.push(m); });
      },
      update(dt, w, h, shift) {
        t += dt; ang += ((.72 + Math.sin(t * .13) * .20 + spin) - ang) * Math.min(1, dt * 4); cam.aspect = w / h; const r = Math.max(9.6, 8.2 * Math.max(1, 1.9 / cam.aspect)); cam.position.set(Math.sin(ang) * r, 2.15 + Math.sin(t * .11) * .20, Math.cos(ang) * r); cam.up.set(0, 1, 0); cam.lookAt(0, .72, 0); cam.setViewOffset(w, h, w * (shift || -.08), h * .115, w, h); cam.updateProjectionMatrix();
        RN.U.uCam.value.copy(cam.position); st.uCam.value.copy(cam.position); for (let i = 0; i < 7; i++) RN.U.uHeadI.value[i] = 0; for (const d of RN.U.uDyn.value) d.set(0, 0, 0, 0); RN.U.uTime.value += dt;
      }
    };
  };

  /* Cabine de fotos: renderiza o carro 3D em estúdio e devolve uma imagem para os anúncios. */
  RN.createPhotoBooth = function (gl) {
    const W = 960, H = 472, rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 }), buf = new Uint8Array(W * H * 4), cv = document.createElement('canvas'), cx = cv.getContext('2d'), c2 = document.createElement('canvas'), x2 = c2.getContext('2d'), sh = RN.studioUniforms(), cam = new THREE.PerspectiveCamera(20, W / H, .1, 60), cache = new Map(), queue = []; cv.width = W; cv.height = H; c2.width = 560; c2.height = 275; x2.imageSmoothingQuality = 'high'; let busy = false;
    sh.uTone.value = 1; [[0, 0, 2.4, .5], [0, 2.8, 2.6, .2], [-3.2, 0, .2, 3], [3.2, 0, .2, 3]].forEach((t, i) => sh.uTube.value[i].set(...t)); sh.uTubeN.value = 4; sh.uWall.value.set(.05, .055, .075); sh.uWallB.value.set(.10, .10, .13);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.ShaderMaterial({ transparent: true, vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 p;void main(){float s=smoothstep(1.25,.35,length(max(abs(p)-vec2(.55,1.8),0.))*1.5+.3);gl_FragColor=vec4(0.,0.,0.,s*.85);}' })); shadow.rotation.x = -Math.PI / 2;
    function shoot(id, color, o) {
      const sc = new THREE.Scene(), c = RN.assembleCar(id, color, { hi: true, style: o.style, aro: o.aro }, RN.studioMaterial(sh)); c.own.uLamp.value = .4; c.own.uSoot.value = o.soot || 0; for (const w of c.wheels) if (w.front) w.pivot.rotation.y = .30; sc.add(shadow, c.root); const a = o.rear ? Math.PI - .7 : .78, d = 5.3 + c.d.L * .62; cam.position.set(Math.sin(a) * d, 1.55, Math.cos(a) * d); cam.lookAt(0, .56, 0); sh.uCam.value.copy(cam.position);
      const old = gl.getRenderTarget(), ca = gl.getClearAlpha(); gl.setClearColor(0x000000, 0); gl.setRenderTarget(rt); gl.clear(); gl.render(sc, cam); gl.readRenderTargetPixels(rt, 0, 0, W, H, buf); gl.setRenderTarget(old); gl.setClearColor(0x000000, ca); c.mat.dispose();
      const im = cx.createImageData(W, H); for (let y = 0; y < H; y++) im.data.set(buf.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); cx.putImageData(im, 0, 0); x2.clearRect(0, 0, 560, 275); x2.drawImage(cv, 0, 0, 560, 275); return c2.toDataURL('image/png');
    }
    function pump() { if (!queue.length) { busy = false; return; } const [k, a, cbs] = queue.shift(); let u = cache.get(k); if (!u) { u = shoot(...a); if (cache.size > 60) cache.delete(cache.keys().next().value); cache.set(k, u); } for (const f of cbs) f(u); setTimeout(pump, 16); }
    return { get(id, color, o, cb) { const k = [id, color, o.style, o.aro, (o.soot || 0).toFixed(1), o.rear ? 1 : 0].join(); if (cache.has(k)) { cb(cache.get(k)); return; } const q = queue.find(e => e[0] === k); if (q) q[2].push(cb); else queue.push([k, [id, color, o], [cb]]); if (!busy) { busy = true; setTimeout(pump, 10); } } };
  };
})(window.RN);
;
/* ===== fx.js ===== */
/* Efeitos: um único lote de sprites por camada, partículas em pool, marcas de pneu e luzes dinâmicas. */
(function (RN) {
  'use strict';
  const TL = RN.TILE, R = Math.random;

  function Batch(scene, mat, max, order) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.P = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.S = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); this.C = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.G = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2); this.gx = this.gz = 0;
    for (const [k, a] of [['iP', this.P], ['iS', this.S], ['iC', this.C], ['iG', this.G]]) { a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); }
    this.g = g; this.n = 0; this.max = max; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = order; scene.add(m); this.mesh = m;
  }
  /* a = 0 aditivo, a = 1 opaco */
  Batch.prototype.add = function (x, y, z, rot, w, h, tile, r, g, b, a) {
    if (this.n >= this.max) return; const i = this.n++, p = i * 4, s = i * 3; const P = this.P.array, S = this.S.array, C = this.C.array;
    P[p] = x; P[p + 1] = y; P[p + 2] = z; P[p + 3] = rot; S[s] = w; S[s + 1] = h; S[s + 2] = tile; C[p] = r; C[p + 1] = g; C[p + 2] = b; C[p + 3] = a; this.G.array[i * 2] = this.gx; this.G.array[i * 2 + 1] = this.gz;
  };
  Batch.prototype.flush = function () { this.g.instanceCount = this.n; for (const a of [this.P, this.S, this.C, this.G]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true; } this.n = 0; };

  RN.createFX = function () {
    let scene = new THREE.Scene(), T = null, world = null;
    const atlas = RN.makeAtlas(), mat = RN.spriteMaterial(atlas), low = new Batch(scene, mat, 520, 2), air = new Batch(scene, mat, 1100, 10); low.mesh.material = mat;
    const parts = Array.from({ length: 620 }, () => ({ on: false })); let pi = 0; const dyn = []; const cam = { yaw: 0 };

    /* marcas de pneu */
    const MAXS = 2600, sp = new Float32Array(MAXS * 12), sa = new Float32Array(MAXS * 4), si = new Uint16Array(MAXS * 6); for (let i = 0; i < MAXS; i++) si.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    const sg = new THREE.BufferGeometry(), spa = new THREE.BufferAttribute(sp, 3), saa = new THREE.BufferAttribute(sa, 1); spa.setUsage(THREE.DynamicDrawUsage); saa.setUsage(THREE.DynamicDrawUsage); sg.setAttribute('position', spa); sg.setAttribute('aA', saa); sg.setIndex(new THREE.BufferAttribute(si, 1));
    const sm = new THREE.Mesh(sg, RN.skidMaterial()); sm.material.side = THREE.DoubleSide; sm.frustumCulled = false; sm.renderOrder = 1; scene.add(sm); let sk = 0, dirty = [];
    const trail = {}; let GY = 0; const at = c => { GY = c ? c.y : 0; };
    function skid(id, x, z, h, a, y) {
      const t = trail[id] || (trail[id] = { on: false }); if (a <= .02) { t.on = false; return; }
      const w = .15, rx = -Math.cos(h) * w, rz = Math.sin(h) * w; if (!t.on) { Object.assign(t, { on: true, x, z, rx, rz, y, a: 0 }); return; }
      const d = Math.hypot(x - t.x, z - t.z); if (d < .7) return; if (d > 6) { t.on = false; return; }
      const o = sk * 12; sp.set([t.x - t.rx, t.y + .07, t.z - t.rz, t.x + t.rx, t.y + .07, t.z + t.rz, x + rx, y + .07, z + rz, x - rx, y + .07, z - rz], o); sa.set([t.a, t.a, a, a], sk * 4); dirty.push(sk); sk = (sk + 1) % MAXS; Object.assign(t, { x, z, rx, rz, a, y });
    }

    function spawn(o) { const p = parts[pi]; pi = (pi + 1) % parts.length; p.on = true; p.t = 0; p.y0 = GY; p.y = (o.y === undefined ? .6 : o.y) + GY; p.x = o.x; p.z = o.z; p.vx = o.vx || 0; p.vy = o.vy || 0; p.vz = o.vz || 0; p.life = o.life; p.s0 = o.s0; p.s1 = o.s1 === undefined ? o.s0 : o.s1; p.tile = o.tile; p.r = o.r; p.g = o.g; p.b = o.b; p.a = o.a || 0; p.al = o.al === undefined ? 1 : o.al; p.drag = o.drag || 0; p.rot = o.rot === undefined ? R() * 6.3 : o.rot; p.spin = o.spin || 0; p.streak = o.streak || 0; p.grav = o.grav || 0; }
    const flash = (x, z, r, cr, cg, cb, life) => { if (dyn.length > 4) dyn.shift(); dyn.push({ x, z, r, cr, cg, cb, life, t: 0 }); };
    const smoke = (x, z, vx, vz, size, dens, tint) => spawn({ x: x + R() * .5 - .25, z: z + R() * .5 - .25, y: .5 + R() * .4, vx: vx + R() * 2 - 1, vz: vz + R() * 2 - 1, vy: .8, life: .8 + R() * .7, s0: size * .5, s1: size * (2.2 + R()), tile: TL.smoke, r: tint[0], g: tint[1], b: tint[2], a: 1, al: dens, drag: 1.8, spin: R() - .5 });
    const sparks = (x, z, n, dx, dz, sp0) => { for (let i = 0; i < n; i++) { const a = R() * 6.3, v = sp0 * (.3 + R()); spawn({ x, z, y: .5 + R() * .5, vx: dx + Math.cos(a) * v, vz: dz + Math.sin(a) * v, vy: 2 + R() * 6, life: .22 + R() * .4, s0: .3, tile: TL.streak, r: 6, g: 3 + R() * 1.4, b: .9, drag: 2.2, streak: .05, grav: 16 }); } };
    const GREY = [.20, .20, .22], WARM = [.24, .19, .15], BLACK = [.03, .03, .035];
    /* pedaços de lataria: voam, caem e ficam girando no asfalto */
    const debris = (x, z, n, vx, vz, color) => { const c = new THREE.Color(color); for (let i = 0; i < n; i++) { const a = R() * 6.3, v = 4 + R() * 9, k = R() < .5; spawn({ x, z, y: .9, vx: vx + Math.cos(a) * v, vz: vz + Math.sin(a) * v, vy: 5 + R() * 8, life: .9 + R() * .8, s0: .45 + R() * .7, tile: TL.square, r: k ? c.r * .7 : .03, g: k ? c.g * .7 : .03, b: k ? c.b * .7 : .035, a: 1, al: 2.2, drag: .7, spin: 18 * (R() - .5), grav: 20 }); } };
    let shake = 0; const addShake = v => { shake = Math.min(1.4, shake + v); };

    RN.on('wall', e => { at(e.car); const n = e.power ? 10 + e.power * 22 : (R() < .5 ? 2 : 0); if (n) sparks(e.x, e.z, n, e.car.vx * .55 - e.nx * 5, e.car.vz * .55 - e.nz * 5, 9); if (e.power) { flash(e.x, e.z, 7, 2.2, 1.1, .4, .14); if (e.car.isPlayer) addShake(.25 + e.power * .55); } });
    RN.on('crash', e => { at(e.a); sparks(e.x, e.z, 6 + e.power * 22, (e.a.vx + e.b.vx) * .35, (e.a.vz + e.b.vz) * .35, 10); if (e.a.isPlayer || e.b.isPlayer) addShake(.2 + e.power * .5); });
    RN.on('shot', e => { at(e.car); const c = e.car, fx = Math.sin(c.h), fz = Math.cos(c.h); spawn({ x: e.x + fx, z: e.z + fz, vx: c.vx, vz: c.vz, y: .7, life: .06, s0: 3.4, s1: 1.4, tile: TL.star, r: 7, g: 4.2, b: 1.3 }); flash(e.x + fx * 2, e.z + fz * 2, 13, 2.6, 1.6, .6, .07); spawn({ x: e.x, z: e.z, y: 1, vx: c.vx * .8 - fz * 6, vz: c.vz * .8 + fx * 6, vy: 4, life: .4, s0: .22, tile: TL.glow, r: 2, g: 1.3, b: .3, grav: 14 }); if (c.isPlayer) addShake(.07); });
    RN.on('hit', e => { const mine = e.by && e.by.isPlayer; at(e.car); sparks(e.x, e.z, mine ? 20 : 11, e.vx * .16, e.vz * .16, 15); flash(e.x, e.z, 13, 4, 2.2, .7, .13); e.car.fxFlash = 1.6; debris(e.x, e.z, 2, e.car.vx * .7, e.car.vz * .7, e.car.who.color); smoke(e.x, e.z, e.car.vx * .5, e.car.vz * .5, 1.5, .45, BLACK);
      spawn({ x: e.x, z: e.z, y: 1.2, life: .13, s0: 6.5, s1: 3.5, tile: TL.star, r: 7, g: 4.4, b: 1.8 }); spawn({ x: e.x, z: e.z, y: .6, life: .26, s0: 1.5, s1: 7, tile: TL.ring, r: 2, g: 1, b: .35 });
      if (e.car.isPlayer) addShake(.34); else if (mine) addShake(.15); });
    RN.on('spun', e => { at(e.car); debris(e.car.x, e.car.z, 9, e.car.vx * .6, e.car.vz * .6, e.car.who.color); for (let i = 0; i < 14; i++) smoke(e.car.x, e.car.z, e.car.vx * .4, e.car.vz * .4, 2.6, .5, i % 3 ? GREY : BLACK); flash(e.car.x, e.car.z, 17, 4, 1.9, .5, .3); });
    RN.on('ricochet', e => at(null) || sparks(e.x, e.z, 5, 0, 0, 9));
    const boom = (x, z, k) => { flash(x, z, 24 * k, 5, 2.4, .9, .45); spawn({ x, z, y: 1.2, life: .16, s0: 13 * k, s1: 7 * k, tile: TL.glow, r: 9, g: 6, b: 3 }); spawn({ x, z, y: .3, life: .45, s0: 2, s1: 17 * k, tile: TL.ring, r: 1.6, g: .8, b: .35 }); for (let i = 0; i < 16; i++) { const a = R() * 6.3, v = 4 + R() * 11 * k; spawn({ x, z, y: .8, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 3, life: .3 + R() * .35, s0: 2.4 * k, s1: 4.4 * k, tile: TL.smoke, r: 3.4, g: 1.25 + R() * .5, b: .28, drag: 4 }); } for (let i = 0; i < 12; i++) smoke(x, z, (R() - .5) * 12, (R() - .5) * 12, 3.2 * k, .5, BLACK); sparks(x, z, 34, 0, 0, 20); };
    RN.on('mine', e => { at(e.car); boom(e.x, e.z, 1); addShake(e.car.isPlayer ? 1.1 : .2); });
    RN.on('cutFx', e => { GY = 0; debris(e.x, e.z, 8, 0, 0, e.car.who.color); boom(e.x, e.z, .8); });
    RN.on('wreck', e => { at(e.car); debris(e.car.x, e.car.z, 16, e.car.vx * .5, e.car.vz * .5, e.car.who.color); boom(e.car.x, e.car.z, 1.15); addShake(e.car.isPlayer ? 1.2 : .15); });
    RN.on('nitro', c => { at(c); const fx = Math.sin(c.h), fz = Math.cos(c.h); spawn({ x: c.x - fx * 2.6, z: c.z - fz * 2.6, y: .5, life: .3, s0: 2, s1: 9, tile: TL.ring, r: .3, g: 1.2, b: 2 }); if (c.isPlayer) addShake(.35); });
    RN.on('exitBoost', c => { at(c); const fx = Math.sin(c.h), fz = Math.cos(c.h); for (let i = 0; i < 9; i++) spawn({ x: c.x - fx * 2.5, z: c.z - fz * 2.5, y: .45, vx: c.vx * .6 - fx * 6 + (R() - .5) * 5, vz: c.vz * .6 - fz * 6 + (R() - .5) * 5, life: .18 + R() * .2, s0: 1.4, s1: .5, tile: TL.glow, r: 3.4, g: 1.5, b: .4 }); });
    RN.on('pickup', e => { at(e.car); const c = new THREE.Color(RN.itemsData[e.p.type].color); spawn({ x: e.p.x, z: e.p.z, y: .5, life: .4, s0: 3, s1: 12, tile: TL.ring, r: c.r * 1.8, g: c.g * 1.8, b: c.b * 1.8 }); if (e.car.isPlayer) for (let i = 0; i < 12; i++) { const a = R() * 6.3; spawn({ x: e.p.x, z: e.p.z, y: 1, vx: e.car.vx * .7 + Math.cos(a) * 9, vz: e.car.vz * .7 + Math.sin(a) * 9, life: .5, s0: .9, s1: .1, tile: TL.star, r: c.r * 3, g: c.g * 3, b: c.b * 3, drag: 2 }); } });
    RN.on('oiled', e => { at(e.car); for (let i = 0; i < 10; i++) smoke(e.car.x, e.car.z, e.car.vx * .4, e.car.vz * .4, 2.4, .5, GREY); if (e.car.isPlayer) addShake(.4); });

    RN.on('land', e => { const c = e.car, k = RN.clamp((e.hard - 4) / 13, 0, 1); at(c); if (k <= .05) return; for (let i = 0; i < 7 + k * 9; i++) { const a = R() * 6.3; smoke(c.x + Math.cos(a), c.z + Math.sin(a), c.vx * .4 + Math.cos(a) * 9, c.vz * .4 + Math.sin(a) * 9, 1.5 + k, .24, WARM); } sparks(c.x, c.z, 8 + k * 16, c.vx * .6, c.vz * .6, 7); spawn({ x: c.x, z: c.z, y: .15, life: .32, s0: 3, s1: 11, tile: TL.ring, r: .5, g: .42, b: .34 }); if (c.isPlayer) addShake(.25 + k * .6); });
    RN.on('splash', e => { GY = -1; for (let i = 0; i < 34; i++) { const a = R() * 6.3, v = 3 + R() * 9; spawn({ x: e.x, z: e.z, y: .3, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 8 + R() * 12, life: .7 + R() * .5, s0: .6, s1: 2.2, tile: TL.smoke, r: .35, g: .5, b: .6, a: 1, al: .5, grav: 22 }); } for (const s of [9, 15, 22]) spawn({ x: e.x, z: e.z, y: .1, life: .9, s0: 1, s1: s, tile: TL.ring, r: .3, g: .55, b: .7 }); GY = 0; });

    const icon = {}; for (const k in RN.itemsData) icon[k] = new THREE.Color(RN.itemsData[k].color);
    /* ---- festa da chegada: rojão, sinalizador, papel picado ---- */
    let bang = 0; const COLS = [[1, .25, .3], [1, .8, .25], [.25, .8, 1], [.45, 1, .5], [1, .4, .9]];
    function partyFX(race, dt, time) {
      const pl = race.player, k = race.partyAge || 0; GY = 0; if (dt <= 0) return;
      if ((bang -= dt) < 0) { bang = .22 + R() * .5; const a = R() * 6.3, d = 12 + R() * 34, x = pl.rx + Math.cos(a) * d, z = pl.rz + Math.sin(a) * d * .7, c = COLS[R() * 5 | 0], y = 20 + R() * 16; flash(x, z, 40, c[0] * 1.5, c[1] * 1.5, c[2] * 1.5, .3); spawn({ x, y, z, life: .16, s0: 13, s1: 6, tile: TL.glow, r: 6 * c[0], g: 6 * c[1], b: 6 * c[2] }); for (let i = 0; i < 30; i++) { const b = i / 30 * 6.3, v = 15 + R() * 5; spawn({ x, y, z, vx: Math.cos(b) * v, vz: Math.sin(b) * v, vy: R() * 8 - 2, life: .8 + R() * .5, s0: .42, tile: TL.streak, r: 5 * c[0], g: 5 * c[1], b: 5 * c[2], drag: 2, streak: .055, grav: 7 }); } RN.emit('firework', { x, z }); }
      for (const [i, s] of [[0, 24], [1, 61], [2, 103]]) { const P = {}; RN.trackPoint(T, (race.goal || 0) + s, (i % 2 ? 1 : -1) * (T.half - 1.5), P); if (R() < dt * 16) spawn({ x: P.x, z: P.z, y: .8, vx: 2 + R() * 2, vz: -1 + R() * 2, vy: 2.5, life: 2.2, s0: 1.4, s1: 9, tile: TL.smoke, r: i === 1 ? .06 : .62, g: i === 1 ? .34 : .05, b: i === 1 ? .55 : .10, a: 1, al: .42, drag: .6, spin: .5 }); low.add(P.x, .12, P.z, 0, 13, 13, TL.glow, i === 1 ? .1 : 1.1, i === 1 ? .7 : .1, i === 1 ? 1.1 : .16, 0); air.add(P.x, 1, P.z, time * 9, 2.6, 2.6, TL.star, i === 1 ? .8 : 5, i === 1 ? 3 : 1, i === 1 ? 5 : 1, 0); }
      if (k < 9) for (let i = 0; i < 2; i++) if (R() < dt * 45) { const c = COLS[R() * 5 | 0]; spawn({ x: pl.rx + (R() - .5) * 46, z: pl.rz + (R() - .5) * 34, y: 15, vx: R() * 4 - 2, vz: R() * 4 - 2, vy: -4, life: 3, s0: .55, tile: TL.square, r: c[0] * .8, g: c[1] * .8, b: c[2] * .8, a: 1, al: 1.6, spin: 9 * (R() - .5) }); }
    }

    return {
      attach(sc, track, w) { scene = sc; T = track; world = w; scene.add(low.mesh, air.mesh, sm); this.reset(); },
      cam, takeShake(dt) { shake *= Math.exp(-dt * 6); return shake; },
      reset() { for (const p of parts) p.on = false; dyn.length = 0; sa.fill(0); saa.clearUpdateRanges(); saa.needsUpdate = true; for (const k in trail) trail[k].on = false; shake = 0; },
      update(race, dt, time, view) {
        const up = Math.PI + cam.yaw; // ícones sempre legíveis para a câmera
        for (const c of race.all) {
          if (c.off) continue; const gy = c.gy || 0, cy = c.ry || 0, fly = Math.max(0, cy - gy); GY = cy; { const i = c.proj.i, q = c.air ? 0 : (T.Y[(i + 1) % T.N] - T.Y[(i + T.N - 1) % T.N]) / (2 * T.step) + (gy > T.Y[i] + .05 ? c.slope || 0 : 0); low.gx = T.TX[i] * q; low.gz = T.TZ[i] * q; }
          const x = c.rx, z = c.rz, h = c.rh, fx = Math.sin(h), fz = Math.cos(h), rx = -fz, rz = fx, S = c.data.shape, L = S.len / 2, moving = c.speed > 3, g = c.glow || (c.glow = new THREE.Color(c.who.glow)), me = c.isPlayer && !race.attract;
          const blink = c.invuln > 0 && Math.sin(time * 34) > .1; c.hide = blink && !race.attract;
          low.add(x + .5 + fly * .62, gy + .075, z + .45 + fly * .5, h, S.wid * (1.95 + fly * .1), S.len * (1.6 + fly * .06), TL.shadow, 0, 0, 0, .74 / (1 + fly * .12));
          const k = (me ? .62 : c.cop ? .2 : .36) / (1 + fly * .5); low.add(x, gy + .08, z, h, S.wid * 3.1, S.len * 1.95, TL.glow, g.r * k, g.g * k, g.b * k, 0);
          const bk = c.input.brake && race.phase === 'race' ? 1 : .22; low.add(x - fx * (L + 1.6), gy + .085, z - fz * (L + 1.6), h, 5.2, 5, TL.glow, .7 * bk, .03 * bk, .02 * bk, 0);
          if (c.cop) { const f = Math.sin(time * 16.3) > 0; low.add(x + rx * 2, gy + .09, z + rz * 2, 0, 21, 21, TL.glow, f ? 0 : 1.5, 0, f ? .05 : .06, 0); low.add(x - rx * 2, gy + .09, z - rz * 2, 0, 21, 21, TL.glow, 0, f ? .22 : 0, f ? 2.1 : 0, 0); air.add(x + rx * (f ? -.4 : .4), cy + 1.7, z + rz * (f ? -.4 : .4), 0, 6.5, 6.5, TL.star, f ? .15 : 2.6, f ? .5 : .08, f ? 3.2 : .15, 0); }
          for (const s of [-1, 1]) { const lx = rx * s * S.wid * .31, lz = rz * s * S.wid * .31; air.add(x + fx * (L - .1) + lx, cy + S.nose + .15, z + fz * (L - .1) + lz, 0, 1.3, 1.3, TL.glow, .75, .68, .5, 0); air.add(x - fx * L + lx, cy + S.deck + .1, z - fz * L + lz, 0, 1 + bk * 1.5, 1 + bk * 1.5, TL.glow, 1.5 * bk + .3, .05, .04, 0); }
          if (me) low.add(x, gy + .09, z, time * 1.2, 9, 9, TL.mark, .04, .42, .52, 0);
          // pneus
          const sl = Math.abs(c.vl || 0), hard = !c.air && !c.parked && (race.phase === 'race') && moving ? Math.max(c.input.brake && c.speed > 10 ? .5 : 0, RN.clamp((sl - 4.5) / 7, 0, 1), c.oilT > 0 ? .9 : 0, race.time < .9 ? .8 : 0) : 0;
          for (const s of [-1, 1]) {
            const wx = x - fx * S.len * .3 + rx * s * (S.wid / 2 - .1), wz = z - fz * S.len * .3 + rz * s * (S.wid / 2 - .1); skid(c.id * 2 + (s > 0), wx, wz, h, hard * .62, gy);
            if (dt > 0 && hard > .3 && R() < dt * 34 * hard) smoke(wx, wz, c.vx * .22, c.vz * .22, 1.5 + hard * .9, .2 + hard * .22, c.oilT > 0 ? GREY : WARM);
          }
          if (race.phase === 'countdown' && dt > 0 && R() < dt * 7) smoke(x - fx * L, z - fz * L, -fx * 2, -fz * 2, 1.2, .16, GREY);
          if (c.nitroT > 0) {
            for (const s of [-1, 1]) { const ex = x - fx * (L + .1) + rx * s * .45, ez = z - fz * (L + .1) + rz * s * .45, l = 3.4 + R() * 1.6; air.add(ex - fx * l * .4, cy + .45, ez - fz * l * .4, h + Math.PI, 1.15, l, TL.flame, .35, 1.3, 3.4, 0); air.add(ex - fx * .5, cy + .5, ez - fz * .5, h + Math.PI, .6, 1.8, TL.flame, 3, 3.2, 3.6, 0); }
            low.add(x - fx * (L + 2.5), gy + .09, z - fz * (L + 2.5), h, 9, 10, TL.glow, .1, .55, 1.3, 0);
            if (dt > 0 && R() < dt * 50) spawn({ x: x - fx * (L + 2), z: z - fz * (L + 2), y: .5, vx: c.vx * .5 + (R() - .5) * 4, vz: c.vz * .5 + (R() - .5) * 4, life: .3, s0: 1.3, s1: .3, tile: TL.glow, r: 2.4, g: .9 + R(), b: .5 + R() * 2 });
          } else if (c.boostT > 0) for (const s of [-1, 1]) air.add(x - fx * (L + 1) + rx * s * .45, cy + .45, z - fz * (L + 1) + rz * s * .45, h + Math.PI, .8, 2.4, TL.flame, 3, 1.3, .3, 0);
          if ((c.wreckT > 0 || (c.hp < 35 && !c.finished)) && dt > 0 && R() < dt * (c.wreckT > 0 ? 40 : 12)) smoke(x + fx, z + fz, c.vx * .4, c.vz * .4, 1.9, .5, BLACK);
          if (c.spikeT > 0 && dt > 0 && R() < dt * 18) sparks(x - fx * L, z - fz * L, 1, c.vx * .4, c.vz * .4, 4);
          // lataria: só aparece sobre carros feridos perto da câmera
          if (c.hp < (c.hpSeen === undefined ? 100 : c.hpSeen)) c.hpShow = 2.6; c.hpSeen = c.hp; c.hpShow = Math.max(0, (c.hpShow || 0) - dt);
          if (!race.attract && !c.isPlayer && c.hpShow > 0 && !c.finished) { const ux = -Math.sin(cam.yaw), uz = -Math.cos(cam.yaw), bx = x + ux * 4.2, bz = z + uz * 4.2 , f = Math.max(0, c.hp / 100); const px = Math.cos(cam.yaw), pz = -Math.sin(cam.yaw); for (let i = 0; i < 8; i++) { const on = i / 8 < f, o = (i - 3.5) * .55; air.add(bx + px * o, cy + 2, bz + pz * o, 0, .75, .75, TL.glow, on ? (f < .35 ? 2 : .5) : .12, on ? (f < .35 ? .3 : 1.6) : .12, on ? (f < .35 ? .2 : .9) : .14, 0); } }
        }
        // cápsulas
        low.gx = low.gz = 0; GY = 0;
        for (const p of race.pickups) {
          if (p.off > .4) continue; const c = icon[p.type], a = p.off > 0 ? 1 - p.off / .4 : 1, pu = .8 + .2 * Math.sin(time * 4 + p.s), cash = p.type === 'CASH', k = cash ? .78 : 1;
          const py = p.up ? 0 : p.y; if (p.up) { const b = 3.4 * k, bob = Math.sin(time * 3 + p.s) * .3; low.add(p.x + p.y * .6, .1, p.z + p.y * .5, 0, 3.4, 3.4, TL.glow, 0, 0, 0, .5 * a); air.add(p.x, p.y + bob, p.z, time * 2, 6 * k, 6 * k, TL.halo, c.r * a, c.g * a, c.b * a, 0); air.add(p.x, p.y + bob, p.z, up, b, b, TL[p.type], (c.r + .42) * a, (c.g + .42) * a, (c.b + .42) * a, a); continue; }
          low.add(p.x, py + .1, p.z, 0, 12 * k, 12 * k, TL.glow, c.r * .3 * a * pu, c.g * .3 * a * pu, c.b * .3 * a * pu, 0); low.add(p.x, py + .105, p.z, 0, 5.6 * k, 5.6 * k, TL.disc, c.r * .035 * a, c.g * .035 * a, c.b * .035 * a, .86 * a); low.add(p.x, py + .11, p.z, time * 1.4, 6.4 * k, 6.4 * k, TL.halo, c.r * 1.2 * a, c.g * 1.2 * a, c.b * 1.2 * a, 0);
          const b = 3.9 * k * (1 + .06 * Math.sin(time * 5 + p.s)); air.add(p.x, py + .9, p.z, up, b, b, TL[p.type], (c.r * 1.1 + .42) * a, (c.g * 1.1 + .42) * a, (c.b * 1.1 + .42) * a, a);
        }
        for (const h of race.hazards) {
          const a = Math.min(1, h.age * 5, (h.life - h.age) * 1.2);
          if (h.type === 'OIL') { const w = h.radius * 2.7 * Math.min(1, .35 + h.age * 3); low.add(h.x, h.y + .09, h.z, h.rot, w, w, TL.oil, .012 * a, .01 * a, .022 * a, .94 * a); low.add(h.x, h.y + .095, h.z, h.rot + .3, w * .84, w * .84, TL.oil, .06 * a, .016 * a, .13 * a, 0); low.add(h.x + Math.sin(time * .7) * .5, h.y + .1, h.z + Math.cos(time * .6) * .5, h.rot + 1.4, w * .58, w * .5, TL.oil, 0, .055 * a, .06 * a, 0); low.add(h.x - .8, h.y + .105, h.z - 1, .9, w * .16, w * .5, TL.glow, .5 * a, .45 * a, .62 * a, 0); low.add(h.x, h.y + .1, h.z, 0, w * 1.55, w * 1.55, TL.glow, .07 * a, .025 * a, .15 * a, 0); }
          else { const bl = Math.sin(h.age * 12) > 0 ? 1 : .25; low.add(h.x, h.y + .1, h.z, 0, 10, 10, TL.glow, 1.1 * bl, .1 * bl, .22 * bl, 0); air.add(h.x, h.y + .3, h.z, h.age, 2.6, 2.6, TL.mine, .03, .03, .035, 1); air.add(h.x, h.y + .5, h.z, 0, 2.2, 2.2, TL.glow, 4 * bl, .3 * bl, .6 * bl, 0); low.add(h.x, h.y + .11, h.z, -time * 2, 4.8, 4.8, TL.halo, 1.3, .16, .35, 0); }
        }
        for (const s of race.shots) if (s.on) { const a = Math.atan2(s.vx, s.vz); air.add(s.x - Math.sin(a) * 4, s.y + .8, s.z - Math.cos(a) * 4, a, 3.6, 13, TL.streak, 7, 3.8, 1, 0); air.add(s.x, s.y + .8, s.z, 0, 2.6, 2.6, TL.glow, 5, 3.4, 1.4, 0); }
        // partículas
        for (const p of parts) {
          if (!p.on) continue; p.t += dt; if (p.t >= p.life) { p.on = false; continue; } const k = p.t / p.life, d = Math.exp(-p.drag * dt); p.vx *= d; p.vz *= d; p.vy -= p.grav * dt; p.x += p.vx * dt; p.z += p.vz * dt; p.y = Math.max(p.y0 + .1, p.y + p.vy * dt); p.rot += p.spin * dt;
          const s = RN.lerp(p.s0, p.s1, Math.sqrt(k)), f = p.a ? (1 - k) * p.al * Math.min(1, k * 8) : 1 - k * k; if (p.streak) { const v = Math.hypot(p.vx, p.vz); air.add(p.x, p.y, p.z, Math.atan2(p.vx, p.vz), s * 2.6, s * 3 + v * p.streak * 2.6, TL.streak, p.r * f, p.g * f, p.b * f, 0); } else air.add(p.x, p.y, p.z, p.rot, s, s, p.tile, p.r * f, p.g * f, p.b * f, p.a * f);
        }
        // brilho dos postes visíveis e flashes da torcida
        for (const g of world.glows) if (Math.abs(g[0] - view.x) < view.r && Math.abs(g[2] - view.z) < view.r) air.add(g[0], g[1], g[2], 0, g[3], g[3], TL.glow, g[4] * g[7], g[5] * g[7], g[6] * g[7], 0);
        if (dt > 0) for (let i = 0; i < 2; i++) if (R() < .25) { const c = world.crowd[R() * world.crowd.length | 0]; if (Math.abs(c[0] - view.x) < view.r) spawn({ x: c[0], z: c[1], y: 1.7, life: .1, s0: 4.5, tile: TL.star, r: 3, g: 3.2, b: 3.6 }); }
        for (const f of world.fires) if (Math.abs(f[0] - view.x) < 110 && Math.abs(f[2] - view.z) < 110) { const k = .8 + .3 * Math.sin(time * 13 + f[0]) + R() * .2; air.add(f[0], f[1] + .3, f[2], 0, 4.6 * k, 4.6 * k, TL.glow, 2.4, .95, .2, 0); air.add(f[0] + Math.sin(time * 9 + f[2]) * .2, f[1] + .6, f[2], time * 3 + f[0], 1.7 * k, 2.3 * k, TL.flame, 4, 1.7, .35, 0); if (dt > 0 && R() < dt * 5) spawn({ x: f[0], z: f[2], y: f[1], vx: R() * 2 - 1, vz: R() * 2 - 1, vy: 6 + R() * 5, life: .8, s0: .25, tile: TL.glow, r: 5, g: 2, b: .4 }); }
        if (race.partyOn) partyFX(race, dt, time);
        const D = RN.U.uDyn.value, DC = RN.U.uDynC.value; for (let i = dyn.length - 1; i >= 0; i--) { dyn[i].t += dt; if (dyn[i].t > dyn[i].life) dyn.splice(i, 1); }
        const cops = (race.cops || []).filter(c => !c.off).sort((a, b) => Math.hypot(a.rx - view.x, a.rz - view.z) - Math.hypot(b.rx - view.x, b.rz - view.z)); for (let i = 0; i < 8; i++) { const q = i < 5 ? dyn[i] : null, cp = i > 5 ? cops[i - 6] : null; if (cp && !cp.off) { const f = Math.sin(time * 16.3) > 0; D[i].set(cp.rx, 0, cp.rz, 34); DC[i].set(f ? .05 : 1.5, .08, f ? 1.7 : .08, 0); continue; } if (q) { const f = 1 - q.t / q.life; D[i].set(q.x, 0, q.z, q.r); DC[i].set(q.cr * f, q.cg * f, q.cb * f, 0); } else { D[i].set(0, 0, 0, 0); DC[i].set(0, 0, 0, 0); } }
        const pl = race.player; if (pl && pl.nitroT > 0) { D[5].set(pl.rx - Math.sin(pl.rh) * 4, 0, pl.rz - Math.cos(pl.rh) * 4, 13); DC[5].set(.3, 1.1, 2.2, 0); }
        if (dirty.length) { spa.clearUpdateRanges(); saa.clearUpdateRanges(); const lo = Math.min(...dirty), hi = Math.max(...dirty); spa.addUpdateRange(lo * 12, (hi - lo + 1) * 12); saa.addUpdateRange(lo * 4, (hi - lo + 1) * 4); spa.needsUpdate = saa.needsUpdate = true; dirty = []; }
        low.flush(); air.flush();
      }
    };
  };
})(window.RN);
;
/* ===== render.js ===== */
/* Renderizador: cena, câmera overhead, qualidade adaptativa e pós-processamento. */
(function (RN) {
  'use strict';
  RN.createView = function (canvas) {
    const gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false }); gl.autoClear = true; gl.setClearColor(0x000000, 1);
    let scene = null, world = null, env = null, T = null, people = null; const cam = new THREE.PerspectiveCamera(30, 1, 12, 700), U = RN.U;
    U.uAsp.value = RN.makeAsphalt(); U.uSigns.value = RN.makeSigns();
    const meshes = [], fx = RN.createFX(), post = RN.postMaterials();
    /* troca de pista: joga fora a cidade anterior e levanta a nova */
    function loadTrack(track, e) {
      if (scene) { for (const m of meshes) scene.remove(m.root); scene.traverse(o => { if (o.geometry && !o.userData.keep) o.geometry.dispose(); if (o.material && o.userData.own) o.material.dispose(); }); if (env.light) { env.light.dispose(); env.refl.dispose(); } }
      T = track; env = e; scene = new THREE.Scene(); world = RN.buildWorld(scene, T, env); fx.attach(scene, T, world); people = RN.buildPeople(scene, world.people); for (const m of meshes) scene.add(m.root);
    }
    const tri = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post.final); tri.frustumCulled = false; const ps = new THREE.Scene(); ps.add(tri); const pc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const half = gl.capabilities.isWebGL2 && (gl.extensions.has('EXT_color_buffer_float') || gl.extensions.has('EXT_color_buffer_half_float')); const type = half ? THREE.HalfFloatType : THREE.UnsignedByteType;
    let W = 1, H = 1, main, a1, a2, b1, b2, q = 1; const quality = { scale: 1, msaa: 4, bloom: true, acc: 0, n: 0, hold: 0 };
    const rt = (w, h, s) => new THREE.WebGLRenderTarget(Math.max(2, w | 0), Math.max(2, h | 0), { type, samples: s || 0, depthBuffer: !!s, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });

    function size(w, h) {
      W = w; H = h; q = Math.min(window.devicePixelRatio || 1, 2) * quality.scale; gl.setPixelRatio(q); gl.setSize(w, h, false);
      for (const t of [main, a1, a2, b1, b2]) t && t.dispose(); const pw = w * q, ph = h * q;
      main = rt(pw, ph, quality.msaa); main.depthBuffer = true; a1 = rt(pw / 4, ph / 4); a2 = rt(pw / 4, ph / 4); b1 = rt(pw / 12, ph / 12); b2 = rt(pw / 12, ph / 12);
      cam.aspect = w / h; cam.updateProjectionMatrix(); post.final.uniforms.uAsp.value = w / h;
    }
    function tune(ms) { // reduz a resolução só se o aparelho não acompanhar
      quality.hold -= ms; if (quality.hold > 0 || ms > 200) return; quality.acc += ms; if (++quality.n < 70) return; const avg = quality.acc / quality.n; quality.acc = quality.n = 0;
      if (avg > 20.5 && quality.scale > .5) { if (quality.msaa > 2) quality.msaa = 2; else if (quality.scale < .7 && quality.bloom) quality.bloom = false; quality.scale = Math.max(.5, quality.scale * .85); size(W, H); quality.hold = 900; }
    }

    /* câmera */
    const C = { x: 0, z: 0, h: 82, yaw: 0, pitch: 80, init: false }, tgt = new THREE.Vector3(), up = new THREE.Vector3();
    /* a câmera acompanha a direção do carro com atraso: primeiro você vê o carro virar, depois o mundo gira. Rodada e óleo não a movem. */
    let ry = null; function carYaw(f, dt) { const v = Math.hypot(f.vx, f.vz), h = v > 7 && !f.party ? Math.atan2(f.vx, f.vz) : f.rh, calm = f.oilT > 0 || f.wreckT > 0 || v < 5 ? .15 : 1; if (ry === null) ry = T.H[f.proj.i]; ry += RN.wrapAngle(h - ry) * (1 - Math.exp(-dt * 2.5 * calm)); return ry; }
    function camera(f, dt, mode, lift) {
      let H0, pitch, tx, tz, yaw = 0, k = 3.4; const v = f.speed, base = 82 * Math.max(1, 1.05 / cam.aspect);
      if (mode === 'menu') { H0 = 50; pitch = 62; tx = f.rx + f.vx * .25; tz = f.rz + f.vz * .25; yaw = Math.sin(RN.U.uTime.value * .07) * .5; k = 3; tx -= Math.cos(yaw) * 15; tz += Math.sin(yaw) * 15; }
      else if (mode === 'grid') { const sg = RN.gameState.cameraMode === 'segue', h = T.H[f.proj.i], l = (sg ? 21 : 14) * (1 - lift) + 5; H0 = RN.lerp(base, 26, lift); pitch = RN.lerp(sg ? 69 : 80, 40, lift); yaw = sg ? h + Math.PI : 0; tx = f.rx + Math.sin(h) * l; tz = f.rz + Math.cos(h) * l; k = 8; }
      else if (mode === 'drag') { const h = T.H[f.proj.i]; H0 = 27 + v * .10; pitch = 36; yaw = h + Math.PI + .42; const l = 9 + v * .12; tx = f.rx + Math.sin(h) * l + Math.cos(h) * 5.5; tz = f.rz + Math.cos(h) * l - Math.sin(h) * 5.5; k = 9; }
      else if (mode === 'cine') { const [yo, hh, pp, lead, side] = RN.finale.shot(), h = Math.atan2(f.vx, f.vz); H0 = hh; pitch = pp; yaw = h + Math.PI + yo + Math.sin(RN.U.uTime.value * .16) * .10; tx = f.rx + Math.sin(h) * lead + Math.cos(h) * side; tz = f.rz + Math.cos(h) * lead - Math.sin(h) * side; k = 5; }
      else if (mode === 'finish') { H0 = 50; pitch = 50; const q = 9; tx = f.rx + Math.cos(C.yaw) * q; tz = f.rz - Math.sin(C.yaw) * q; k = 1.8; yaw = C.yaw + dt * .55; }
      else {
        const z = 1 + .10 * RN.clamp((v - 18) / 28, 0, 1) + (f.nitroT > 0 ? .05 : 0); H0 = base * z; pitch = 80;
        if (RN.gameState.cameraMode === 'segue') { const h = carYaw(f, dt); yaw = h + Math.PI; pitch = 69; H0 = base * 1.0 * (z + .06 * RN.clamp((v - 46) / 14, 0, 1)); const l = 21 + v * .16; tx = f.rx + Math.sin(h) * l; tz = f.rz + Math.cos(h) * l; k = 6; }
        else { tx = f.rx + f.vx * .44; tz = f.rz + f.vz * .40; }
      }
      if (!C.init) { Object.assign(C, { x: tx, z: tz, h: H0, yaw, pitch, init: true }); }
      // segue sem atraso acumulado: amortece só o deslocamento em relação ao carro
      const ox = tx - f.rx, oz = tz - f.rz, a = 1 - Math.exp(-dt * k); C.ox = C.ox === undefined ? ox : C.ox + (ox - C.ox) * a; C.oz = C.oz === undefined ? oz : C.oz + (oz - C.oz) * a;
      const bx = f.rx + C.ox, bz = f.rz + C.oz, j = 1 - Math.exp(-dt * 14); C.x += (bx - C.x) * j; C.z += (bz - C.z) * j; if (Math.hypot(bx - C.x, bz - C.z) > 60) { C.x = bx; C.z = bz; }
      C.h += (H0 - C.h) * (1 - Math.exp(-dt * 2.2)); C.pitch += (pitch - C.pitch) * (1 - Math.exp(-dt * 2.6)); C.yaw += RN.wrapAngle(yaw - C.yaw) * (1 - Math.exp(-dt * (mode === 'race' && RN.gameState.cameraMode === 'segue' ? 14 : 3.2)));
      const sh = fx.takeShake(dt) * (RN.reducedMotion ? .2 : 1), t = RN.U.uTime.value, sx = Math.sin(t * 71) * sh * 1.1, sz = Math.cos(t * 83) * sh * 1.1;
      const D = C.h / 2 / Math.tan(cam.fov * Math.PI / 360), p = C.pitch * Math.PI / 180, cy = Math.cos(C.yaw), sy = Math.sin(C.yaw), back = D * Math.cos(p);
      tgt.set(C.x + sx, 0, C.z + sz); cam.position.set(tgt.x + sy * back, D * Math.sin(p), tgt.z + cy * back); up.set(-sy, 0, -cy); cam.up.copy(up); cam.lookAt(tgt); U.uCam.value.copy(cam.position); fx.cam.yaw = C.yaw;
    }

    function setCars(cars) { for (const m of meshes) { if (m.root.parent) m.root.parent.remove(m.root); m.mat.dispose(); } meshes.length = 0; for (const c of cars) { const m = RN.buildCarMesh(c); if (scene) scene.add(m.root); meshes.push(m); } }
    function cars(race, dt) {
      race.all.forEach((c, i) => {
        const m = meshes[i], dead = c.wreckT > 0; m.root.visible = !c.hide && !c.off; if (c.off) { if (i < 7) U.uHeadI.value[i] = 0; return; }
        const fly = Math.max(0, c.ry - c.gy); m.root.position.set(c.rx, c.ry, c.rz); m.root.rotation.y = c.rh; m.root.scale.setScalar(1 + Math.min(.42, fly * .07));
        m.roll += (RN.clamp(-c.yaw * c.speed * .0035, -.13, .13) - m.roll) * Math.min(1, dt * 9); m.pitch += ((c.nitroT > 0 ? -.05 : c.input.brake ? .045 : 0) - Math.atan(c.slope || 0) - m.pitch) * Math.min(1, dt * 8); m.body.rotation.z = -m.roll; m.body.rotation.x = m.pitch;
        for (const w of m.wheels) { w.w.rotation.x += w.dir * c.speed * dt / m.wr; if (w.front) w.pivot.rotation.y = -c.steer * .42; }
        c.fxFlash = Math.max(0, (c.fxFlash || 0) - dt * 9); m.mat.own.uFlash.value = c.fxFlash; m.mat.own.uBrake.value = c.input.brake && race.phase === 'race' ? 1 : 0; m.mat.own.uSoot.value = dead ? 1 : RN.clamp((60 - c.hp) / 70, 0, 1);
        const f = c.data.shape.len / 2; if (i < 7) U.uHead.value[i].set(c.rx + Math.sin(c.rh) * f, c.rz + Math.cos(c.rh) * f, Math.sin(c.rh), Math.cos(c.rh)); if (i < 7) m.mat.own.uLamp.value = env.head > .3 ? 1 : .12; U.uHeadI.value[i] = (dead ? .15 : c.isPlayer ? .9 : .5) / (1 + fly * .35);
      });
    }
    const pass = (m, to) => { tri.material = m; gl.setRenderTarget(to); gl.render(ps, pc); };
    function draw(state) {
      gl.setRenderTarget(main); gl.render(state.scene || scene, state.cam || cam); const F = post.final.uniforms;
      if (quality.bloom) {
        const B = post.blur, u = B.uniforms; post.bright.uniforms.t.value = main.texture; post.bright.uniforms.px.value.set(1 / main.width, 1 / main.height); pass(post.bright, a1);
        u.t.value = a1.texture; u.d.value.set(1 / a1.width, 0); pass(B, a2); u.t.value = a2.texture; u.d.value.set(0, 1 / a1.height); pass(B, a1);
        u.t.value = a1.texture; u.d.value.set(1 / b1.width, 0); pass(B, b1); u.t.value = b1.texture; u.d.value.set(0, 1 / b1.height); pass(B, b2); u.t.value = b2.texture; u.d.value.set(1.6 / b1.width, 0); pass(B, b1); u.t.value = b1.texture; u.d.value.set(0, 1.6 / b1.height); pass(B, b2);
      }
      F.t.value = main.texture; F.b1.value = a1.texture; F.b2.value = b2.texture; F.uB.value = quality.bloom ? 1 : 0; F.uN.value = state.nitro * (RN.reducedMotion ? .3 : 1); F.uHurt.value = state.hurt; F.uDim.value = state.dim;
      const e = state.env || env; F.uLo.value.fromArray(e.lo); F.uHi.value.fromArray(e.hi); F.uExpo.value = e.expo; F.uRain.value = e.rain; F.uFlake.value = e.flakes; const c = Math.cos(C.yaw), sn = Math.sin(C.yaw), H = C.h || 80; F.uScr.value.set((C.x * c - C.z * sn) / H, -(C.x * sn + C.z * c) / H); F.uMist.value.set(e.sky[0] * .9 + e.haze[0] * 3, e.sky[1] * .9 + e.haze[1] * 3, e.sky[2] * .9 + e.haze[2] * 3, e.fog ? .55 : e.snow ? .16 : e.rain ? .18 : 0); pass(post.final, null);
    }
    return { gl, cam, fx, loadTrack, get scene() { return scene; }, get world() { return world; }, get env() { return env; }, get people() { return people; }, get aspect() { return cam.aspect; }, size, tune, camera, setCars, cars, draw, C, quality, resetCam() { ry = null; C.init = false; C.ox = C.oz = undefined; } };
  };
})(window.RN);
;
/* ===== audio.js ===== */
/* Áudio 100% sintetizado. */
(function (RN) {
  'use strict';
  let A = null, out, noise, eng, riv, tire, nit, wind, sir, mob;
  const G = v => { const g = A.createGain(); g.gain.value = v; return g; };
  const set = (p, v, t) => p.setTargetAtTime(v, A.currentTime, t || .04);

  function start() {
    if (A) { if (A.state !== 'running') A.resume(); return; }
    const K = window.AudioContext || window.webkitAudioContext; if (!K) return;
    try { A = new K(); } catch (e) { A = null; return; }
    const comp = A.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; out = G(RN.gameState.muted ? 0 : .8); out.connect(comp); comp.connect(A.destination);
    noise = A.createBuffer(1, A.sampleRate * 2, A.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (type, f, q) => { const s = A.createBufferSource(); s.buffer = noise; s.loop = true; const b = A.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = G(0); s.connect(b); b.connect(g); g.connect(out); s.start(); return { b, g }; };
    const engine = () => {
      const sh = A.createWaveShaper(), cu = new Float32Array(257); for (let i = 0; i < 257; i++) { const x = i / 128 - 1; cu[i] = Math.tanh(x * 2.6); } sh.curve = cu;
      const lp = A.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 3; const g = G(0), pre = G(.45), os = [['sawtooth', 1, .5], ['sawtooth', 1.006, .4], ['square', .5, .55], ['triangle', 2.01, .22]].map(([t, m, v]) => { const o = A.createOscillator(), q = G(v); o.type = t; o.connect(q); q.connect(pre); o.start(); return [o, m]; });
      pre.connect(sh); sh.connect(lp); lp.connect(g); g.connect(out); return { os, lp, g };
    };
    eng = engine(); riv = engine(); tire = loop('bandpass', 1250, 2.2); nit = loop('bandpass', 900, .7); wind = loop('lowpass', 420, .4); mob = loop('bandpass', 820, 1.1);
    { const o = A.createOscillator(), o2 = A.createOscillator(), b = A.createBiquadFilter(), g = G(0); o.type = 'sawtooth'; o2.type = 'square'; b.type = 'bandpass'; b.frequency.value = 1100; b.Q.value = .8; o.connect(b); o2.connect(b); b.connect(g); g.connect(out); o.start(); o2.start(); sir = { o, o2, g }; }
    const h = A.createOscillator(), hg = G(.012), hl = A.createBiquadFilter(); hl.type = 'lowpass'; hl.frequency.value = 180; h.type = 'sawtooth'; h.frequency.value = 60; h.connect(hl); hl.connect(hg); hg.connect(out); h.start(); // zumbido do porto
    if (A.state !== 'running') A.resume();
  }
  const tone = (f0, f1, t, v, type, at) => { if (!A) return; const w = A.currentTime + (at || 0), o = A.createOscillator(), g = A.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, w); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), w + t); g.gain.setValueAtTime(v, w); g.gain.exponentialRampToValueAtTime(.0008, w + t); o.connect(g); g.connect(out); o.start(w); o.stop(w + t + .02); };
  const burst = (type, f, q, t, v, f1) => { if (!A) return; const w = A.currentTime, s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, w); if (f1) b.frequency.exponentialRampToValueAtTime(f1, w + t); g.gain.setValueAtTime(v, w); g.gain.exponentialRampToValueAtTime(.0008, w + t); s.connect(b); b.connect(g); g.connect(out); s.start(w, Math.random()); s.stop(w + t + .02); };
  let me = null; const near = c => { if (!me || !c) return 0; const d = Math.hypot(c.x - me.x, c.z - me.z); return c === me ? 1 : Math.max(0, 1 - d / 75) ** 1.6 * .75; };
  const quiet = () => !me; // menu fica em silêncio

  RN.on('count', () => tone(520, 520, .22, .34, 'square'));
  RN.on('go', () => { tone(1040, 1040, .6, .36, 'square'); burst('bandpass', 1300, 1.2, 1.1, .35, 700); });
  RN.on('shot', e => { const v = near(e.car); if (v < .05 || quiet()) return; burst('lowpass', 2600, .8, .09, .75 * v, 500); tone(190, 60, .07, .5 * v, 'square'); });
  RN.on('hit', e => { const v = near(e.car); if (v > .05) { burst('bandpass', 2600 + Math.random() * 1500, 7, .14, 1.1 * v); burst('lowpass', 1200, .9, .12, .9 * v, 200); tone(240, 70, .09, .5 * v, 'square'); } });
  RN.on('wall', e => { const v = near(e.car); if (!v || !e.power) return; burst('lowpass', 900, .7, .28, .9 * v * (.4 + e.power), 160); burst('bandpass', 2300, 7, .3, .5 * v); tone(120, 45, .2, .6 * v); });
  RN.on('crash', e => { const v = Math.max(near(e.a), near(e.b)) * (.35 + e.power); if (v < .05) return; burst('lowpass', 1400, .8, .2, .8 * v, 200); burst('bandpass', 1900, 8, .24, .5 * v); });
  const boom = c => { const v = near(c); if (v < .04) return; burst('lowpass', 1900, .6, .8, 1.3 * v, 60); tone(110, 28, .6, 1 * v); burst('highpass', 3000, .5, .13, .5 * v); };
  RN.on('mine', e => boom(e.car)); RN.on('wreck', e => boom(e.car));
  RN.on('nitro', c => { const v = near(c); if (v < .05) return; tone(60, 34, .7, .8 * v); burst('bandpass', 500, 1, .6, .7 * v, 3200); });
  RN.on('jump', c => { const v = near(c); if (v > .1) burst('bandpass', 400, .8, .7, .35 * v, 1500); });
  RN.on('land', e => { const v = near(e.car); if (v < .1) return; const k = Math.min(1, e.hard / 15); tone(95, 34, .22, .9 * v * k); burst('lowpass', 1100, .8, .2, .7 * v * k, 180); burst('bandpass', 2600, 5, .16, .35 * v * k); });
  RN.on('splash', e => { const v = near(e.car); burst('lowpass', 2600, .5, .9, .9 * v, 200); });
  RN.on('spun', e => { const v = near(e.car); if (v > .05) { burst('bandpass', 1500, 3, .7, .8 * v, 700); burst('lowpass', 900, .8, .3, .9 * v, 120); } });
  RN.on('firework', e => { if (!me) return; const v = .5 + Math.random() * .4; burst('lowpass', 1500, .5, .5, .7 * v, 90); tone(90, 40, .25, .4 * v); setTimeout(() => burst('highpass', 4200, .6, .5, .12 * v), 160); });
  RN.on('engineFail', c => { if (c === me) for (const t of [0, .16, .3]) tone(130, 50, .12, .5, 'sawtooth', t); });
  RN.on('cash', k => { tone(1975, 1975, .08, .16, 'triangle'); tone(k > 0 ? 2637 : 1480, k > 0 ? 2637 : 1480, .3, .18, 'triangle', .07); });
  RN.on('wrench', () => { for (const t of [0, .09, .18, .27]) tone(1300, 900, .05, .16, 'square', t); });
  RN.on('tap', () => tone(900, 700, .035, .06, 'triangle'));
  RN.on('launch', c => { const v = near(c); if (v > .05) { burst('bandpass', 1300, 2.5, .8, .6 * v, 800); tone(70, 44, .3, .5 * v); } });
  RN.on('exitBoost', c => { if (c === me) { burst('lowpass', 1500, 1, .12, .7, 300); tone(90, 50, .16, .5, 'square'); } });
  RN.on('shift', c => { if (c === me) { burst('lowpass', 700, 1, .06, .3, 200); burst('highpass', 2600, .7, .16, .09, 5200); } });
  RN.on('oiled', e => { const v = near(e.car); if (v > .05) burst('bandpass', 700, 2, .5, .6 * v, 240); });
  RN.on('use', e => { if (e.type !== 'MG' && near(e.car) > .1) { tone(300, 90, .14, .3 * near(e.car), 'square'); burst('lowpass', 800, 1, .16, .4 * near(e.car), 200); } });
  RN.on('pickup', e => { if (e.car !== me) return; const t = e.p.type; if (t === 'CASH') { tone(1975, 1975, .1, .22, 'triangle'); tone(2637, 2637, .45, .26, 'triangle', .07); tone(5274, 5274, .3, .06, 'sine', .07); } else if (t === 'NITRO_CELL') { tone(300, 1300, .28, .28, 'sawtooth'); } else { tone(660, 660, .07, .2, 'square'); tone(990, 990, .13, .2, 'square', .07); } });
  RN.on('lap', e => { if (e.car === me) { tone(784, 784, .12, .22, 'square'); tone(1175, 1175, .3, .22, 'square', .12); } });
  RN.on('finish', e => { if (e.car === me) [523, 659, 784, 1046].forEach((f, i) => tone(f, f, .5, .22, 'square', i * .13)); });

  /* batida de rua para a chegada e a garagem */
  let beatT = 0, step = 0; const KICK = [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0], SNR = [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0], BASS = [55, 0, 0, 55, 0, 0, 65, 0, 0, 0, 49, 0, 49, 0, 0, 0];
  function beat(dt, vol, party) { if (!A || vol <= 0) return; beatT -= dt; if (beatT > 0) return; beatT += 60 / 130 / 4; if (beatT < 0) beatT = 0; const i = step++ % 16; if (KICK[i]) tone(150, 42, .16, vol); if (SNR[i]) { burst('bandpass', 1900, 1.2, .08, vol * .55); tone(420, 260, .05, vol * .3, 'triangle'); } if (i % 2 === 0) burst('highpass', 7000, .7, .03, vol * .16); if (BASS[i]) tone(BASS[i], BASS[i], .2, vol * .5, 'triangle'); if (party && i === 0 && Math.random() < .4) for (const f of [392, 494]) tone(f, f, .45, .09, 'sawtooth'); }

  /* tema do final: acordes largos, sem pressa */
  let at = 0, as = 0; const CH = [[164.8, 207.7, 246.9, 311.1], [146.8, 185, 246.9, 293.7], [138.6, 164.8, 207.7, 277.2], [110, 164.8, 220, 277.2]];
  function anthem(dt, big) { if (!A) return; at -= dt; if (at > 0) return; at = Math.max(0, at + 60 / 88 / 2); const i = as++ % 32, c = CH[i >> 3], k = i % 8; if (k === 0) { for (const f of c) tone(f, f, 3, .055, 'triangle'); tone(c[0] / 2, c[0] / 2, 2.6, .20, 'triangle'); } tone(c[[0, 2, 3, 1, 2, 3, 1, 2][k]] * 2, c[[0, 2, 3, 1, 2, 3, 1, 2][k]] * 2, .5, .05, 'sine'); if (big) { if (k % 4 === 0) tone(110, 40, .2, .32); if (k % 4 === 2) burst('highpass', 5200, .7, .09, .07); if (k === 6) tone(c[3] * 2, c[3] * 2, .9, .06, 'triangle'); } }
  RN.on('cut', e => { if (e.car === me) { tone(330, 110, .7, .3, 'sawtooth'); return; } tone(660, 660, .1, .22, 'square'); tone(440, 440, .3, .22, 'square', .12); }); RN.on('almost', () => { for (const q of [0, .18, .36]) tone(880, 880, .1, .22, 'square', q); }); RN.on('type', () => tone(1100, 900, .02, .025, 'triangle'));
  RN.audio = {
    start, beat, anthem, get ctx() { return A; },
    mute(m) { RN.gameState.muted = m; if (A) set(out.gain, m ? 0 : .8, .02); },
    update(race, on) {
      if (!A) return; me = on ? race.player : null; if (race.drag && race.cars.length < 2) return;
      if (!on) { for (const n of [eng, riv, tire, nit, wind, sir, mob]) set(n.g.gain, 0, .08); return; }
      const c = race.player, idle = race.phase === 'countdown', r = idle ? .34 + .28 * Math.abs(Math.sin(A.currentTime * 5.2)) : c.rpm, f = 38 + r * 118 + c.gear * 3.5;
      for (const [o, m] of eng.os) set(o.frequency, f * m, .025); set(eng.lp.frequency, 260 + r * 2300 + (c.nitroT > 0 ? 1500 : 0)); set(eng.g.gain, c.wreckT > 0 ? .03 : c.finished ? .06 : .17 + r * .06);
      let b = null, bd = 1e9; for (const o of race.cars) if (o !== c) { const d = Math.hypot(o.x - c.x, o.z - c.z); if (d < bd) { bd = d; b = o; } }
      if (!b) set(riv.g.gain, 0); else { const rf = (30 + b.rpm * 100 + b.gear * 3) * (1 + RN.clamp((c.speed - b.speed) * .004, -.1, .1)); for (const [o, m] of riv.os) set(o.frequency, rf * m, .04); set(riv.lp.frequency, 500 + b.rpm * 900); set(riv.g.gain, idle ? .05 : .11 * Math.max(0, 1 - bd / 55)); }
      { let v = 0; const near2 = race.cops.some(p => !p.off && !p.parked && Math.hypot(p.x - c.x, p.z - c.z) < 130); for (const p of race.cops) if (!p.off && p.wreckT <= 0) v = Math.max(v, 1 - Math.hypot(p.x - c.x, p.z - c.z) / 130); const f = near2 ? 720 + 380 * Math.sin(A.currentTime * 2.6) : 900 + 420 * (2 * Math.abs((A.currentTime * 3.2) % 1 - .5) * 2 - 1); set(sir.o.frequency, f, .02); set(sir.o2.frequency, f * 1.003, .02); set(sir.g.gain, Math.max(0, v) * .16, .08); }
      { const near0 = race.phase === 'countdown' ? .5 : Math.abs(RN.wrapDist(c.proj.s - 60, race.track.length)) < 120 ? .45 : 0; set(mob.g.gain, (race.partyOn ? .55 : near0) * (.32 + .1 * Math.sin(A.currentTime * 3.1) + .08 * Math.sin(A.currentTime * 7.7)), .2); set(mob.b.frequency, 760 + 160 * Math.sin(A.currentTime * 1.7), .2); }
      const sl = c.air || idle ? 0 : Math.max(RN.clamp((Math.abs(c.vl) - 4) / 9, 0, 1), c.oilT > 0 ? .8 : 0, c.input.brake && c.speed > 14 ? .35 : 0); set(tire.g.gain, sl * .34, .05); set(tire.b.frequency, 900 + c.speed * 13 + sl * 260);
      set(nit.g.gain, c.nitroT > 0 ? .5 : 0, .07); set(nit.b.frequency, c.nitroT > 0 ? 1500 : 500, .3); set(wind.g.gain, c.speed / 60 * .16, .1);
    }
  };
})(window.RN);
;
/* ===== input.js ===== */
/* Entrada: teclado + direção horizontal + botões, com multitoque.
   A direção só lê esquerda/direita. Cada dedo fica preso ao botão onde começou: escorregar não aciona o vizinho. */
(function (RN) {
  'use strict';
  const keys = {}, touch = {}, state = { steer: 0, brake: false, nitro: false, item: false }; let itemEdge = false, nitroEdge = false, used = false;
  const MAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'brake', KeyS: 'brake', ArrowDown: 'brake', ShiftLeft: 'nitro', ShiftRight: 'nitro', KeyE: 'item', KeyX: 'item', ControlLeft: 'item', ControlRight: 'item' };
  const pad = { steer: 0, brake: false, was: {} };
  const playing = () => !RN.gameState.paused && ['countdown', 'race'].indexOf(RN.gameState.screen) >= 0;
  addEventListener('keydown', e => { const k = MAP[e.code]; if (!k) return; RN.input.pc(true); if (playing()) e.preventDefault(); if (!e.repeat) { keys[k] = true; if (k === 'item') itemEdge = true; if (k === 'nitro') nitroEdge = true; } });
  addEventListener('keyup', e => { const k = MAP[e.code]; if (k) keys[k] = false; });

  /* controle: direcional ou alavanca esquerda; A ou RT nitro, X ou RB tiro, B ou LT freio, Start pausa */
  function readPad() {
    let g = null; try { for (const q of (navigator.getGamepads ? navigator.getGamepads() : [])) if (q && q.connected) { g = q; break; } } catch (e) { /* sem permissão */ } pad.steer = 0; pad.brake = false; if (!g) return;
    const on = i => !!(g.buttons[i] && (g.buttons[i].pressed || g.buttons[i].value > .4)), x = g.axes[0] || 0; pad.steer = on(14) ? -1 : on(15) ? 1 : Math.abs(x) > .14 ? Math.sign(x) * Math.pow((Math.abs(x) - .14) / .86, 1.2) : 0; pad.brake = on(1) || on(6);
    const now = { ok: on(0), nitro: on(0) || on(7), item: on(2) || on(5), pause: on(9), back: on(1), up: on(12) || g.axes[1] < -.6, down: on(13) || g.axes[1] > .6, left: on(14) || x < -.6, right: on(15) || x > .6 };
    for (const k in now) { if (now[k] && !pad.was[k]) { RN.input.pc(true); if (k === 'nitro') nitroEdge = true; if (k === 'item') itemEdge = true; RN.emit('pad', k); } pad.was[k] = now[k]; }
  }
  const DEAD = .1, st = { id: null, bx: 0, by: 0, x: 0 }, held = new Map(); let root, zone, base, knob, btns = [], R = 44;
  const local = t => (document.body.classList.contains('rot') ? [t.clientY, innerWidth - t.clientX] : [t.clientX, t.clientY]);
  const unit = () => (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--u')) || 4) * 12;
  function show() { const on = st.id !== null; zone.classList.toggle('on', on); base.style.transform = on ? `translate(${st.bx}px,${st.by - root.offsetTop}px) translate(-50%,-50%)` : ''; knob.style.transform = `translateX(${st.x * R}px)`; }
  function move(p) { let dx = p[0] - st.bx; if (Math.abs(dx) > R * 1.15) { st.bx += dx - Math.sign(dx) * R * 1.15; dx = p[0] - st.bx; } st.x = RN.clamp(dx / R, -1, 1); }
  /* botão tocado: dentro do círculo; se o dedo cair entre dois, vale o mais perto, com vantagem para o tiro */
  function hit(t) {
    let best = null, bd = 1e9; for (const b of btns) { const q = b.firstElementChild.getBoundingClientRect(), r = Math.max(q.width, q.height) / 2, d = Math.hypot(t.clientX - q.left - q.width / 2, t.clientY - q.top - q.height / 2) / r, k = b.dataset.k, lim = k === 'brake' ? 1.12 : k === 'item' ? 1.6 : 1.4; if (d < lim && d - (k === 'item' ? .25 : 0) < bd) { bd = d - (k === 'item' ? .25 : 0); best = k; } } return best;
  }
  const paint = () => { for (const b of btns) b.classList.toggle('on', !!touch[b.dataset.k]); if (zone) show(); };
  function scan(list) {
    const ids = new Set(); for (const t of list) {
      const id = t.identifier === undefined ? 'mouse' : t.identifier; ids.add(id); if (id === st.id) { move(local(t)); continue; } if (held.has(id)) continue;
      const k = hit(t); if (k) { held.set(id, k); if (k === 'item') itemEdge = true; if (k === 'nitro') nitroEdge = true; continue; }
      const p = local(t); if (st.id === null && p[0] < root.offsetWidth * .5) { R = unit(); st.id = id; st.bx = p[0]; st.by = p[1]; st.x = 0; } else held.set(id, 'none');
    }
    for (const id of [...held.keys()]) if (!ids.has(id)) held.delete(id); if (st.id !== null && !ids.has(st.id)) { st.id = null; st.x = 0; }
    const on = [...held.values()]; for (const k of ['brake', 'nitro', 'item']) touch[k] = on.includes(k); paint();
  }
  const clear = () => { for (const k in keys) keys[k] = false; for (const k in touch) touch[k] = false; held.clear(); itemEdge = nitroEdge = false; state.item = false; st.id = null; st.x = 0; paint(); };
  addEventListener('blur', clear);

  RN.input = {
    state, clear, readPad, get touched() { return used; },
    /* computador: teclas na tela; no toque volta o direcional */
    pc(on) { document.body.classList.toggle('pc', on); },
    bind(el) {
      root = el; zone = el.querySelector('#stick'); base = zone.querySelector('.base'); knob = zone.querySelector('.knob'); btns = [...el.querySelectorAll('[data-k]')];
      const h = e => { used = true; RN.input.pc(false); if (e.cancelable) e.preventDefault(); scan(e.touches); };
      for (const n of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) root.addEventListener(n, h, { passive: false });
      let down = false; root.addEventListener('mousedown', e => { down = true; scan([e]); }); addEventListener('mousemove', e => { if (down) scan([e]); }); addEventListener('mouseup', () => { if (down) { down = false; scan([]); } });
      root.addEventListener('contextmenu', e => e.preventDefault());
    },
    read() {
      state.steer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      if (st.id !== null && Math.abs(st.x) > DEAD) state.steer = Math.sign(st.x) * Math.pow((Math.abs(st.x) - DEAD) / (1 - DEAD), 1.2);
      if (pad.steer) state.steer = pad.steer; state.brake = !!(keys.brake || touch.brake || pad.brake); state.nitro = nitroEdge; if (itemEdge) state.item = true; itemEdge = false; return state;
    },
    usedNitro() { nitroEdge = false; state.nitro = false; }
  };
})(window.RN);
;
/* ===== hud.js ===== */
/* HUD, avisos, mini-mapa e telas. */
(function (RN) {
  'use strict';
  const $ = id => document.getElementById(id), hex = c => '#' + c.toString(16).padStart(6, '0');
  const fmt = t => { const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + s.toFixed(2).padStart(5, '0').replace('.', ','); };
  const brl = v => 'R$ ' + v.toLocaleString('pt-BR');
  let base = null, box = null, mapCtx, last = {}, bt = 0, T = null, S = 1;
  const put = (id, v) => { if (last[id] !== v) { last[id] = v; $(id).textContent = v; } };

  RN.hud = {
    fmt, brl,
    init(track) {
      T = track; const c = $('map'); S = 3; c.width = 150 * S; c.height = 92 * S; mapCtx = c.getContext('2d');
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < T.N; i++) { x0 = Math.min(x0, T.X[i]); x1 = Math.max(x1, T.X[i]); z0 = Math.min(z0, T.Z[i]); z1 = Math.max(z1, T.Z[i]); }
      const k = Math.min((c.width - 34) / (x1 - x0), (c.height - 34) / (z1 - z0)); box = { k, ox: c.width / 2 - (x0 + x1) / 2 * k, oy: c.height / 2 - (z0 + z1) / 2 * k };
      base = document.createElement('canvas'); base.width = c.width; base.height = c.height; const g = base.getContext('2d'); g.lineJoin = 'round';
      for (const [w, col] of [[17, 'rgba(4,7,14,.7)'], [9, 'rgba(236,240,248,.92)']]) { g.beginPath(); for (let i = 0; i < T.N; i += 2) g.lineTo(T.X[i] * k + box.ox, T.Z[i] * k + box.oy); g.closePath(); g.lineWidth = w; g.strokeStyle = col; g.stroke(); }
      for (const c of T.cross) { const x = c.x * k + box.ox, y = c.z * k + box.oy; g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillStyle = '#ffb13d'; g.fillRect(-8, -8, 16, 16); g.restore(); }
      g.fillStyle = '#ff2e63'; last = {}; g.fillRect(T.X[0] * k + box.ox - 3, T.Z[0] * k + box.oy - 11, 6, 22);
    },
    screen(s) { document.body.dataset.screen = s; },
    banner(t, col, big, hold) { const b = $('banner'); b.textContent = t; b.style.color = col || '#fff'; b.className = ''; void b.offsetWidth; b.className = big ? 'show big' : 'show'; bt = hold || 1.25; },
    tick(dt) { if (bt > 0 && (bt -= dt) <= 0) $('banner').className = ''; },
    update(race) {
      const p = race.player, md = race.mode, bust = Math.round((race.bust || 0) * 100), left = md === 'elimina' ? Math.max(0, Math.ceil(race.nextCut - race.time)) : 0; const war = md === 'guerra', tl = war ? Math.max(0, Math.ceil(race.endAt - race.time)) : 0; put('pos', md === 'fuga' ? bust + '%' : war ? String(race.kills) : String(p.place)); const sp = !!race.track.end; const dg = md === 'fuga' ? bust > 45 : war ? tl < 16 : md === 'elimina' && left < 8 && p.place === race.cars.length; if (last.dg !== dg) { last.dg = dg; $('pos-w').classList.toggle('dg', dg); } const ck = md === 'caca' && !p.finished && p.place > 1 && race.cars[1] ? Math.max(0, Math.round((race.cars.find(c => !c.isPlayer).progress - p.progress) / 5) * 5) : -1; put('lapn', war ? 'Tempo' : ck >= 0 ? 'Chefe a' : md === 'elimina' ? 'Corte em' : sp ? 'Faltam' : 'Volta'); put('lap', war ? tl + ' s' : ck >= 0 ? ck + ' m' : md === 'elimina' ? left + ' s' : sp ? Math.max(0, Math.round((race.goal - p.progress) / 10) * 10) + ' m' : Math.min(p.lap, race.laps) + '/' + race.laps); put('posn', md === 'fuga' ? (race.cars.length > 1 ? 'cerco, ' + p.place + 'º' : 'cerco') : war ? '/' + race.need + ' quebras' : '/' + race.cars.length); put('spd', String(Math.round(p.speed * RN.tuning.kmh))); put('cash', brl(p.cash));
      const lk = p.lockT > 0 ? Math.ceil(p.lockT) : 0; if (last.lk !== lk) { last.lk = lk; $('lock').hidden = !lk; if (lk) $('lockn').textContent = lk; }
      const n = Math.round(p.nitro / Math.max(.01, p.stats.nitroCap) * 100) / 100; if (last.n !== n) { last.n = n; $('narc').style.strokeDashoffset = String(100 - n * 100); $('knitro').classList.toggle('low', p.nitro < RN.tuning.nitroMin); $('knitro').style.display = p.stats.nitroCap > 0 ? '' : 'none'; }
      const hp = Math.round(p.hp); if (last.hp !== hp) { last.hp = hp; $('hpf').style.transform = 'scaleX(' + Math.max(0, hp / 100) + ')'; $('hp').classList.toggle('bad', hp < 35); }
      const it = p.burst > 0 ? 'MG' : p.item; if (last.it !== it) { last.it = it; const b = $('kitem'); b.dataset.item = it || ''; b.classList.toggle('low', !it); put('itn', it ? RN.itemsData[it].label : 'Vazio'); if (it) b.style.setProperty('--c', RN.itemsData[it].color); }
      const cnt = p.item && p.itemCount > 1 ? '×' + p.itemCount : ''; put('itc', cnt);
      const g = mapCtx; g.clearRect(0, 0, base.width, base.height); g.drawImage(base, 0, 0);
      for (const c of race.cops) if (!c.off) { const x = c.x * box.k + box.ox, y = c.z * box.k + box.oy; g.beginPath(); g.arc(x, y, 12, 0, 7); g.fillStyle = Math.sin(race.time * 16) > 0 ? '#ff2040' : '#2b6bff'; g.fill(); g.beginPath(); g.arc(x, y, 5, 0, 7); g.fillStyle = '#fff'; g.fill(); }
      for (const c of [...race.cars].sort((a, b) => a.isPlayer - b.isPlayer)) { const x = c.x * box.k + box.ox, y = c.z * box.k + box.oy, r = c.isPlayer ? 11 : 8; g.beginPath(); g.arc(x, y, r + 3, 0, 7); g.fillStyle = c.isPlayer ? '#fff' : '#05070d'; g.fill(); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = c.isPlayer ? '#00b4ff' : hex(c.who.color); g.fill(); }
    },
    finishDrag(race, out, win) {
      $('fpos').textContent = out.sc ? out.sc[0] + 'x' + out.sc[1] : win ? '1º' : '2º'; $('fmsg').textContent = out.boss ? 'Chefe derrotado!' : out.sc ? 'A série é dela. Tente de novo.' : win ? 'Levou na reta!' : 'Ficou para trás.'; const F = $('flist'); F.textContent = ''; for (const c of race.order) { const li = document.createElement('li'); if (c.isPlayer) li.className = 'me'; const d = document.createElement('i'), a = document.createElement('b'), n = document.createElement('span'), t = document.createElement('em'); d.style.background = hex(c.who.color); a.textContent = String(c.place); n.textContent = c.who.name; t.textContent = c.finished ? c.finishTime.toFixed(2).replace('.', ',') + ' s' : 'na pista'; li.append(a, d, n, t); F.append(li); }
      const M = $('fmoney'), p = race.player, row = (k, v, c) => { const a = document.createElement('dt'), d = document.createElement('dd'); a.textContent = k; d.textContent = v; if (c) a.className = d.className = c; if (v === '') { a.className += ' wd'; M.append(a); } else M.append(a, d); }; M.textContent = ''; row('Reação', p.dr.react.toFixed(2).replace('.', ',') + ' s', p.dr.react < .3 ? 'gd' : ''); row('Trocas perfeitas', p.dr.perfect + ' de ' + p.stats.gears, p.dr.perfect >= p.stats.gears - 1 ? 'gd' : ''); if (out.record) row('Recorde na reta', 'Sim', 'gd'); for (const n of out.news) row(n, '', 'gd'); if (out.bonus) row('Do chefe: ' + out.bonus, '', 'gd'); this.next(out, row); row('Saldo', (out.loss ? '-' : '+') + brl(out.loss || out.prize), 'tot ' + (out.loss ? 'bd' : 'gd'));
    },
    next(out, row) { if (out.first && out.boss < RN.LAST) row('Fase ' + (out.boss + 1) + ' aberta', '', 'nx'); else if (out.ready) row(RN.bossName(out.ready) + ' aceitou o desafio', '', 'nx'); },
    /* out = acerto de contas da carreira (null no racha rápido) */
    finish(race, out) {
      const p = race.player, L = race.track.length, pl = p.place; const md = race.mode, bs = out && out.isBoss; $('fpos').textContent = race.caught || race.failed ? 'FIM' : md === 'guerra' ? race.kills + '/' + race.need : pl + 'º'; $('fmsg').textContent = race.caught ? 'Preso. O carro volta, a moral não.' : race.failed ? 'Acabou o tempo com ' + race.kills + ' de ' + race.need + ' quebrados.' : bs ? (pl === 1 ? (md === 'fuga' ? 'Escapou! Chefe derrotado!' : 'Chefe derrotado!') : md === 'elimina' ? 'Cortado. Sobraram ' + (pl - 1) + '.' : 'O chefe continua de pé.') : ['Ganhou o racha!', 'Segundo. Paga a conta, mas só vitória conta.', 'Terceiro. Trocado no bolso, porta fechada.', 'Fora do bolo.', 'Comeu poeira.', 'Último. Doeu.'][pl - 1];
      const F = $('flist'); F.textContent = ''; race.order.forEach((c, i) => { const li = document.createElement('li'); if (c.isPlayer) li.className = 'me'; const d = document.createElement('i'), a = document.createElement('b'), n = document.createElement('span'), t = document.createElement('em'); d.style.background = hex(c.who.color); a.textContent = String(i + 1); n.textContent = c.who.name; t.textContent = race.caught && c.isPlayer ? 'preso' : md === 'guerra' ? (c.isPlayer ? race.kills + ' quebrados' : c.wrecks ? 'quebrou' + (c.wrecks > 1 ? ' ' + c.wrecks + 'x' : '') : 'inteiro') : md === 'elimina' ? (c.cutAt ? 'saiu ' + fmt(c.cutAt).slice(0, 4) : i ? 'na rua' : 'último de pé') : !c.finished ? 'na rua' : i ? '+' + (c.finishTime - race.order[0].finishTime).toFixed(1).replace('.', ',') : fmt(c.finishTime); li.append(a, d, n, t); F.append(li); });
      const M = $('fmoney'); M.textContent = ''; const row = (k, v, c) => { const a = document.createElement('dt'), d = document.createElement('dd'); a.textContent = k; d.textContent = v; if (c) { a.className = d.className = c; } if (v === '') { a.className += ' wd'; M.append(a); } else M.append(a, d); };
      if (p.lapTimes.length) row(race.track.end ? 'Tempo' : 'Melhor volta', fmt(Math.min(...p.lapTimes)));
      if (out) { if (out.prize) row('Prêmio', '+' + brl(out.prize), 'gd'); if (out.help) row('Vaquinha da oficina', '+' + brl(out.help), 'gd'); if (out.bonus) row((bs ? 'Do chefe: ' : 'Do dono: ') + out.bonus, '', 'gd'); this.next(out, row); if (out.loss) row('Aposta perdida', '-' + brl(out.loss), 'bd'); if (out.cash) row('Achado na rua', '+' + brl(out.cash), 'gd'); if (out.fine) row('Multa da polícia', '-' + brl(out.fine), 'bd'); for (const [n, x, y] of out.wear.slice(0, 5 - (out.bonus ? 1 : 0) - (out.first || out.ready ? 1 : 0))) row(n, x + '% › ' + y + '%', y < 30 ? 'bd' : ''); const t = out.prize + out.cash - out.loss - out.fine; row('Saldo', (t < 0 ? '-' : '+') + brl(Math.abs(t)), 'tot ' + (t < 0 ? 'bd' : 'gd')); }
      else row('Achado na rua', brl(p.cash), 'gd');
    }
  };

  const mine = c => c.isPlayer && !(RN.gameState.race && RN.gameState.race.attract);
  RN.on('count', n => RN.gameState.race && RN.gameState.race.drag ? 0 : RN.hud.banner(String(n), '#ffd166', true, .95));
  RN.on('go', () => RN.hud.banner('GO!', '#5dff9b', true, .9));
  RN.on('lap', e => { if (mine(e.car)) RN.hud.banner(e.last ? 'VOLTA FINAL!' : 'VOLTA ' + e.lap + '  ' + fmt(e.time), e.last ? '#ff5c86' : '#fff', false, 1.9); });
  let hits = 0, hitAt = 0; RN.on('hit', e => { if (e.by && mine(e.by)) { const n = performance.now(); hits = n - hitAt < 1500 ? hits + 1 : 1; hitAt = n; RN.hud.banner('ACERTOU!' + (hits > 1 ? ' ×' + hits : ''), '#ffb13d', false, .8); if (RN.hud.mark) RN.hud.mark(e.car, e.car.wreckT > 0); } });
  RN.on('oiled', e => { if (mine(e.car)) RN.hud.banner('DERRAPOU NO ÓLEO!', '#cdaaff'); else if (e.by && mine(e.by)) RN.hud.banner(e.car.who.name.toUpperCase() + ' CAIU NO SEU ÓLEO!', '#cdaaff'); });
  RN.on('mine', e => { if (mine(e.car)) RN.hud.banner('PISOU NA MINA!', '#ff5c86'); else if (e.by && mine(e.by)) RN.hud.banner(e.car.who.name.toUpperCase() + ' VOOU NA SUA MINA!', '#ff5c86'); });
  RN.on('wreck', e => { if (mine(e.car)) RN.hud.banner('LATARIA DESTRUÍDA', '#ff5c86', false, 1.5); else if (e.by && mine(e.by)) RN.hud.banner(e.car.who.name.toUpperCase() + ' QUEBROU!', '#ffb13d', false, 1.4); });
  RN.on('land', e => { if (mine(e.car) && e.t > .7) RN.hud.banner('VOOU ' + Math.round(e.dist) + ' m!', '#7df3ff', false, .95); });
  RN.on('splash', e => { if (mine(e.car)) RN.hud.banner(e.msg || 'CAIU NO CANAL!', '#7df3ff', false, 1.4); });
  RN.on('police', e => { if (mine(e.prey)) RN.hud.banner('POLÍCIA NA SUA COLA!', '#7fa8ff', false, 1.9); else if (Math.random() < .6) RN.hud.banner('POLÍCIA ATRÁS DE ' + e.prey.who.name.toUpperCase(), '#7fa8ff', false, 1.5); }); RN.on('blitz', () => RN.hud.banner('BLITZ À FRENTE!', '#ff8fa3', false, 1.9)); RN.on('policeGone', () => RN.hud.banner('DESPISTOU A POLÍCIA', '#5dff9b', false, 1.3));
  RN.on('spun', e => { if (mine(e.car)) RN.hud.banner('LEVOU UMA RAJADA!', '#ff5c86', false, 1.2); else if (e.by && mine(e.by)) RN.hud.banner(e.car.who.name.toUpperCase() + ' RODOU!', '#ffb13d', false, 1.4); });
  RN.on('cut', e => { if (!mine(e.car)) RN.hud.banner(e.car.who.name.toUpperCase() + (e.race.cars.length > 3 ? ' FORA! RESTAM ' + (e.race.cars.length - 1) : ' FORA!'), '#ffd166', false, 1.7); });
  RN.on('kill', e => RN.hud.banner(e.n < e.need ? e.n + ' DE ' + e.need + ' NO CHÃO!' : 'ACABOU A GUERRA!', '#ffb13d', true, 1.3));
  RN.on('almost', () => RN.hud.banner('QUASE PRESO! ACELERA!', '#ff5c86', false, 1.6));
  RN.on('locked', c => { if (mine(c)) RN.hud.banner('CORTOU CAMINHO!', '#ff5c86', true, 1.3); });
  RN.on('unlock', c => { if (mine(c)) RN.hud.banner('LIBERADO, CORRE!', '#5dff9b', false, 1.1); });
  RN.on('closeCall', c => { if (mine(c)) RN.hud.banner('POR UM FIO!  +NITRO', '#7df3ff', false, 1.1); });
  RN.on('crossHit', e => { if (mine(e.a) || mine(e.b)) RN.hud.banner('BATEU NO CRUZAMENTO!', '#ff8a3d', false, 1.3); });
  RN.on('engineFail', c => { if (mine(c)) RN.hud.banner('MOTOR FALHANDO!', '#ff5c86', false, 1.4); });
  RN.on('copDown', e => { if (mine(e.by)) RN.hud.banner('VIATURA FORA!  +' + brl(RN.policeData.reward), '#5dff9b', false, 1.9); });
  RN.on('pickup', e => { if (mine(e.car) && e.p.type === 'CASH') { const c = $('cash'); c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); } });
})(window.RN);
;
/* ===== save.js ===== */
/* Progresso: três vagas. Grava no navegador na hora e, quando existe conta, na conta do jogador logo depois.
   Nunca troca uma carreira mais adiantada por uma mais antiga. */
(function (RN) {
  'use strict';
  const N = 3, OLD = 'semplaca-carreira', OLDB = 'semplaca-reserva', KEY = i => OLD + '-' + i, BAK = i => OLDB + '-' + i, LAST = 'semplaca-vaga', DOC = i => 'carreira' + (i > 1 ? i : '');
  const doc = [], busy = [], next = [], last = [0, 0, 0, 0], seen = [-1, -1, -1, -1], tm = [], wait = [], mem = {}; let state = 'idle', slot = 1;
  const get = k => { try { const v = localStorage.getItem(k); if (v) return JSON.parse(v); } catch (e) { /* sem armazenamento */ } return mem[k] || null; }, set = (k, o) => { mem[k] = o; try { localStorage.setItem(k, JSON.stringify(o)); return true; } catch (e) { return false; } };
  const best = i => { const a = get(KEY(i)), b = get(BAK(i)); return !a ? b : !b ? a : (a.n || 0) >= (b.n || 0) ? a : b; };
  /* quem já jogava antes das vagas continua na vaga 1 */
  const old = (() => { const a = get(OLD), b = get(OLDB); return !a ? b : !b ? a : (a.n || 0) >= (b.n || 0) ? a : b; })(); if (old && !best(1)) { set(KEY(1), old); set(BAK(1), old); }
  slot = RN.clamp(+get(LAST) || 1, 1, N);
  async function push(i) {
    if (!doc[i] || busy[i] || !next[i]) return; if ((next[i].n || 0) < seen[i]) return; busy[i] = true; const o = next[i]; next[i] = null;
    try { await doc[i].set({ json: JSON.stringify(o), n: o.n, when: Date.now() }); seen[i] = o.n; last[i] = Date.now(); if (!o.gone) RN.emit('saved', 'conta'); } catch (e) { if (!next[i]) { next[i] = o; clearTimeout(tm[i]); tm[i] = setTimeout(() => push(i), 15000); } busy[i] = false; return; } busy[i] = false; if (next[i]) setTimeout(() => push(i), 1500);
  }
  async function find() {
    try {
      if (!window.claude || !window.claude.use) return; const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); if (!db || !user) return; const id = await user.id(); if (!id) return;
      await Promise.all([1, 2, 3].map(async i => { try { const d = db.doc('data/users/' + id + '/' + DOC(i)), snap = await d.get(); if (snap.metadata && snap.metadata.fromCache && !snap.exists) return; let o = null; if (snap.exists) { o = JSON.parse(snap.data().json); seen[i] = o.n || 0; } doc[i] = d; const cur = best(i); if (o && (!cur || (o.n || 0) > (cur.n || 0))) { set(KEY(i), o); set(BAK(i), o); } else if (cur) { next[i] = cur; push(i); } } catch (e) { /* tenta na próxima vez */ } }));
    } catch (e) { /* segue só neste aparelho */ }
  }
  RN.save = {
    N, get slot() { return slot; }, use(i) { slot = RN.clamp(i | 0, 1, N); set(LAST, slot); },
    /* melhor cópia deste navegador; vaga apagada conta como vazia */
    local(i) { const o = best(i || slot); return o && !o.gone ? o : null; },
    any() { for (let i = 1; i <= N; i++) if (this.local(i)) return true; return false; },
    write(force) { const i = slot, was = best(i); if (force || (was && was.gone)) RN.career.s.n = Math.max(seen[i], (was && was.n) || 0, RN.career.s.n || 0) + 1; const o = RN.career.dump(); if (force) set(BAK(i), o); const ok = set(KEY(i), o); if (force || o.n % 4 === 0) set(BAK(i), o); next[i] = o; if (ok) RN.emit('saved', 'aparelho'); clearTimeout(tm[i]); tm[i] = setTimeout(() => push(i), Math.max(300, 3000 - (Date.now() - last[i]))); },
    /* apaga a vaga, mas guarda uma cópia de segurança escondida neste aparelho */
    remove(i) { const o = best(i); if (o && !o.gone) set(BAK(i) + '-apagada', o); const g = { gone: 1, n: Math.max(seen[i], (o && o.n) || 0) + 1 }; set(KEY(i), g); set(BAK(i), g); next[i] = g; clearTimeout(tm[i]); push(i); },
    flush() { for (let i = 1; i <= N; i++) { clearTimeout(tm[i]); push(i); } },
    /* procura na conta; ready() espera a resposta (até ms) antes de começar do zero */
    start() { state = 'busy'; find().then(() => { state = 'done'; for (const f of wait.splice(0)) f(); }); },
    ready(ms) { return state === 'done' || state === 'idle' ? Promise.resolve() : new Promise(r => { wait.push(r); setTimeout(r, ms); }); }
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) RN.save.flush(); }); addEventListener('pagehide', () => RN.save.flush());
})(window.RN);
;
/* ===== phone.js ===== */
/* Telas da garagem: celular (rachas, peças, usados, carros, recados) e prancheta da oficina. */
(function (RN) {
  'use strict';
  const $ = id => document.getElementById(id), K = RN.career, P = RN.partsCatalog, G = RN.garageCars, esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), brl = RN.brl, hex = c => '#' + c.toString(16).padStart(6, '0');
  const V = { panel: 'phone', app: 'home', tab: 1, ev: null, sl: null, wk: 'pecas', all: false, start: 'grana', level: 'rua', used: 'car', pick: null, sure: null, toast: '' }; let onRace = () => {}, onChange = () => {};

  const I = { // ícones em traço
    level: '<path d="M4 20v-5m5.300 5V11m5.400 9V8M20 20V4"/>',
    race: '<path d="M4 21V4m0 1h13l-2.500 4L17 13H4"/>', part: '<circle cx="12" cy="12" r="3.200"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4M5 5l2.800 2.800m8.400 8.400L19 19M19 5l-2.800 2.800m-8.400 8.400L5 19"/>', used: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.500" cy="8.500" r="1.300"/>', car: '<path d="M3 16v-3l2-1 2.500-5h8l3 5 2.500 1v3zM6 16v2m12-2v2M7 12h11"/>', msg: '<path d="M4 4h16v12H10l-5 4v-4H4z"/>', back: '<path d="m15 4-8 8 8 8"/>',
    limpo: '<circle cx="12" cy="12" r="4.500"/><path d="M12 2v2.500M12 19.500V22M2 12h2.500M19.500 12H22M5 5l1.700 1.700M17.300 17.300 19 19M19 5l-1.700 1.700M6.700 17.300 5 19"/>', chuva: '<path d="M7 14a4 4 0 1 1 1-7.900A5 5 0 0 1 18 8a3 3 0 0 1 0 6zM8 17l-1 4m5-4-1 4m5-4-1 4"/>', neve: '<path d="M12 2v20M3.500 7l17 10M20.500 7l-17 10M9 3.500l3 3 3-3M9 20.500l3-3 3 3"/>', neblina: '<path d="M3 8h13M6 12h15M3 16h12M18 16h3M19 8h2"/>', noite: '<path d="M20 14A8.500 8.500 0 1 1 10 4a7 7 0 0 0 10 10z"/>' };
  const ic = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${I[n]}</svg>`;
  const btn = (a, i, t, c, dis) => `<button data-a="${a}" data-i="${esc(i)}" class="${c || ''}"${dis ? ' disabled' : ''}>${t}</button>`;
  const sure = (a, i, t, c) => btn(a, i, V.sure === a + i ? 'Confirma?' : t, (c || '') + (V.sure === a + i ? ' hot' : ''));
  const tag = b => `<i class="mk" style="--c:${RN.brands[b].color}">${RN.brands[b].name}</i>`;
  const bar = (est, teto, lab) => `<span class="est" role="img" aria-label="${lab || 'Estado'} ${est}%"><s style="width:${teto || 100}%"></s><b class="${est < 30 ? 'lo' : est < 60 ? 'md' : ''}" style="width:${est}%"></b></span><em>${est}%</em>`;
  /* foto 3D de estúdio do carro, com as rodas que ele tem */
  const WS = { rua: 0, esporte: 2, slick: 4, chuva: 5, neve: 3 };
  const photo = (id, color, car, cls) => { const p = car && P[car.parts.pneu.id], g = G[id]; return `<img class="ph ${cls || ''}" alt="" data-ph="${[id, color, p ? WS[p.comp] : id === 'soberano' ? 2 : g.stock[2] === 'rua' ? 0 : 2, p ? p.aro : g.aro[1], car ? Math.round(RN.clamp((55 - car.est) / 80, 0, .65) * 10) / 10 : 0].join(':')}">`; };
  const develop = box => { if (RN.booth) for (const im of box.querySelectorAll('img[data-ph]')) { const [id, c, st, aro, so] = im.dataset.ph.split(':'); RN.booth.get(id, +c, { style: +st, aro: +aro, soot: +so }, u => { im.src = u; im.classList.add('ok'); }); } };
  const SHOW = { rato: 0xc8102e, jagunco: 0xd9781a, brasao: 0x1d4f91, kuro200: 0x0796d8, k3: 0xe3e6ea, valkyrie: 0xb0121f, vipera: 0xffc21a, apex: 0x5f6b7a, rs: 0xe9ebee, eclipse: 0xff5a14 };
  const spec = p => ({ motor: () => p.cv + ' cv · tamanho ' + p.size, cambio: () => p.gears + ' marchas · até ' + p.max + ' cv', pneu: () => 'Aro ' + p.aro + ' · ' + RN.compounds[p.comp].tip, freio: () => 'Pede aro ' + p.aroMin + ' ou maior', nitro: () => 'Carga ' + String(p.cap).replace('.', ',') + '×', chassi: () => '+' + Math.round((p.armor - 1) * 100) + '% resistência · +' + p.kg + ' kg' })[p.slot]();
  const num = (v, n) => v.toFixed(n || 0).replace('.', ','), KM = RN.tuning.kmh;
  function gain(car, part) { const s = P[part.id].slot; if (s === 'nitro' || s === 'chassi') return ''; const d = K.worth(car, part); return `<u class="${d > 0 ? 'up' : d < 0 ? 'dn' : ''}">${d > 0 ? '+' : ''}${d} de potência</u>`; }
  /* o que muda no carro com esta peça: antes e depois, só o que mexe de verdade */
  function effects(car, part) {
    const s = P[part.id].slot, o = car.parts[s], p = P[part.id], was = o && P[o.id], L = [], add = (n, a, b, up) => L.push(`<span class="${up ? 'up' : 'dn'}">${n} <s>${a}</s> <b>${b}</b></span>`);
    if (s === 'nitro') { const v = q => P[q.id].cap * (.75 + .25 * q.est / 100), x = o ? v(o) : 0, y = v(part); if (Math.abs(x - y) > .02) add('Carga de nitro', o ? num(x, 1) + '×' : 'nenhuma', num(y, 1) + '×', y > x); }
    const a = RN.carStats(car); car.parts[s] = part; const b = RN.carStats(car); const wt = w => { const v = RN.carStats(car, w); return v ? v.pi : 0; }, n1 = [wt('chuva'), wt('neve')]; car.parts[s] = o; const n0 = [wt('chuva'), wt('neve')]; if (!a || !b) return '';
    if (Math.abs(b.top - a.top) * KM >= 1) add('Final', Math.round(a.top * KM), Math.round(b.top * KM) + ' km/h', b.top > a.top);
    const ta = RN.dragTime(a), tb = RN.dragTime(b); if (Math.abs(ta - tb) >= .02) add('400 m', num(ta, 2), num(tb, 2) + ' s', tb < ta);
    const pc = (n, k, m) => { const d = Math.round((b[k] / a[k] - 1) * 100); if (Math.abs(d) >= 1) L.push(`<span class="${(d > 0) === (m !== -1) ? 'up' : 'dn'}">${n} <b>${d > 0 ? '+' : ''}${d}%</b></span>`); }; pc('Curva', 'grip'); pc('Freio', 'brake'); if (s === 'chassi') pc('Resistência', 'armor');
    if (s === 'pneu') [['Na chuva', 0], ['Na neve', 1]].forEach(([n, i]) => { const d = n1[i] - n0[i]; if (Math.abs(d) >= 8 && (d > 0) !== (b.pi > a.pi)) L.push(`<span class="${d > 0 ? 'up' : 'dn'}">${n} <b>${d > 0 ? '+' : ''}${d}</b> de potência</span>`); });
    return L.length ? `<div class="fx">${L.join('')}</div>` : '<div class="fx"><span>Não muda nada que você sinta</span></div>';
  }
  /* selo: melhor, igual ou pior que a peça do carro */
  const seal = (car, part) => { const s = P[part.id].slot, d = K.worth(car, part), u = s === 'nitro' || s === 'chassi'; const w = P[part.id].comp; return d <= 0 && (w === 'chuva' || w === 'neve') ? `<i class="se r">PARA ${w === 'chuva' ? 'CHUVA' : 'NEVE'}</i>` : Math.abs(d) < 1 ? '<i class="se">IGUAL</i>' : `<i class="se ${d > 0 ? 'b' : 'w'}">${d > 0 ? 'MELHOR' : 'PIOR'}${u ? '' : ' ' + (d > 0 ? '+' : '') + d}</i>`; };
  const fitLine = (car, part) => { if (!car) return ''; const no = RN.fits(car, part), w = !no && RN.warns(car, part); return no ? `<p class="no">Não serve: ${esc(no)}</p>` : w ? `<p class="wn">${esc(w)}</p>` : ''; };

  /* ---------- celular ---------- */
  const head = t => `<header>${btn('app', 'home', ic('back'), 'bk')}<h2>${t}</h2></header>`;
  const A = {
    home() {
      const s = K.s, n = s.msgs.filter(m => m.isNew).length, of = s.ads.filter(a => a.offer).length, app = (id, i, t, c, b) => `<button class="app" data-a="app" data-i="${id}"><i style="--c:${c}">${ic(i)}${b ? `<b>${b}</b>` : ''}</i>${t}</button>`;
      return `<div class="home"><p class="clock">${['21:40', '22:15', '23:05', '00:30'][s.day % 4]}</p><div class="apps">${app('races', 'race', 'Fases', '#ff3b5c')}${app('parts', 'part', 'Peças', '#ff8a1f')}${app('used', 'used', 'Desapego', '#22b573', of)}${app('cars', 'car', 'Concessionária', '#3f7bff')}${app('msgs', 'msg', 'Recados', '#8b5cf6', n)}${app('level', 'level', 'Dificuldade', '#0fa3a3')}</div></div>`;
    },
    races() {
      const s = K.s, p = s.prog, c = K.car(); if (V.ev) return detail(); const n = V.tab, f = RN.fases[n], od = RN.progress.open(p, n), bt = !!p.boss[n];
      const tabs = `<div class="chips fz">${RN.fases.slice(1).map((x, i) => btn('ctab', i + 1, i + 1, (i + 1 === n ? 'on' : '') + (p.boss[i + 1] ? ' bt' : '') + (RN.progress.open(p, i + 1) ? '' : ' lk'))).join('')}</div>`, goals = `<ul class="mks">${RN.progress.need(p, n).map(g => `<li class="${g[1] ? 'ok' : ''}">${g[0]}</li>`).join('')}<li class="${bt ? 'ok' : ''}">Vencer ${n === RN.LAST ? 'o King' : 'o chefe: ' + esc(RN.bossName(n))}</li></ul>`;
      const b = K.bossEvent(n), bo = od && !K.locked(b), mi = RN.modeInfo[b.mode], who = n === RN.LAST ? RN.bigPortrait('King') : RN.portrait(f.boss.id), d = K.dragEvent(f.cls), dn = p.drag[f.cls], q = RN.rivalById(d.rival);
      return `<header>${btn('app', 'home', ic('back'), 'bk')}<h2>Fases</h2><span class="pct"><i style="width:${RN.progress.percent(p)}%"></i></span><b class="pcn">${RN.progress.percent(p)}%</b></header>` + tabs + `<div class="ls"><article class="fh"><h3><small>Fase ${n}</small> ${f.name}</h3><p>${f.blurb}</p>${od ? goals : `<p class="wn">Fechada. Vença ${esc(RN.bossName(n - 1))}, chefe da fase ${n - 1}.</p>`}</article>
        ${s.events.filter(e => e.fase === n).map(e => { const D = RN.tracksData[e.track], w = p.win[e.track], o = RN.rivalById(e.dono); return `<button class="card${od ? '' : ' dim'}" data-a="evt" data-i="${e.id}">${map(e.track)}<span class="ct"><b>${esc(D.name)}</b><span>${ic(e.time === 'noite' && e.weather === 'limpo' ? 'noite' : e.weather)} ${e.sprint ? 'Sprint' : e.laps + ' voltas'} · dono: ${esc(o.name)}</span>${w ? '<span class="ok">Vencida</span>' : p.pod[e.track] ? '<span class="wn">Pódio não basta: falta vencer</span>' : `<span class="gd">${K.prizeText(e.prize)}</span>`}</span><span class="pz">${brl(e.win[0] * RN.level.pay)}</span></button>`; }).join('')}
        <article class="ev dr${od ? '' : ' dim'}"><i class="av">${RN.portrait(q.id)}</i><div><h3>Arrancada, duelo ${d.n + 1} de 3</h3><p>${esc(q.name)} de ${G[q.car].name}.${dn >= f.duels ? ' <span class="ok">Meta feita.</span>' : ''}</p>${chase(d)}<p class="dots">${[0, 1, 2].map(i => `<b class="${i < dn ? 'on' : ''}"></b>`).join('')}</p></div><div class="pay"><b>${brl(d.pay * RN.level.pay)}</b><span>${d.stake ? 'Perde ' + brl(d.stake * RN.level.bet) : 'Sem aposta'}</span>${btn('drag', f.cls, 'Duelar', 'pri', !od || !!K.canRace(d))}</div></article>
        <button class="card bo${bo ? '' : ' dim'}" data-a="evt" data-i="boss${n}"><i class="av">${who}</i><span class="ct"><small>Chefe · ${mi[0]}</small><b>${f.boss.name}</b><span>${esc(RN.bossName(n))}${bt ? ' <span class="ok">derrotado</span>' : bo ? ' aceitou. É agora.' : ' espera você cumprir as metas.'}</span>${bt ? '' : `<span class="gd">${n === RN.LAST ? 'Vale o Soberano' : K.prizeText(f.boss.item)}</span>`}</span><span class="pz">${brl(b.win[0] * RN.level.pay)}</span></button></div>`;
    },
    cars() {
      const s = K.s; return head('Concessionária') + `<div class="ls">${RN.carOrder.map(id => { const g = G[id], st = RN.carStats(RN.newCar(id)), lk = RN.carFase[id]; return `<article class="it car${lk > s.prog.fase ? ' far' : ''}">${photo(id, SHOW[id])}<div><h3>${g.name} ${tag(g.brand)}</h3><p>${g.about}</p><p>${st.cv} cv · ${g.kg} kg · cofre ${g.cofre} · aro ${g.aro[0]}-${g.aro[1]} · nitro até ${g.nos} L</p></div><div class="pay"><span class="cl" data-c="${st.cls}">${st.cls} ${st.pi}</span><b>${brl(g.price)}</b>${lk > s.prog.fase ? `<span class="wn">Chega na fase ${lk}</span>` : sure('buyc', id, 'Comprar', s.cash < g.price ? 'off' : '')}</div></article>`; }).join('')}<p class="ft">Carro zero vem com tudo original em 100%. Perde valor na hora que sai da loja.</p></div>`;
    },
    used() {
      const s = K.s, c = K.car(), tabs = `<div class="chips">${btn('utab', 'car', 'Carros', V.used === 'car' ? 'on' : '')}${btn('utab', 'part', 'Peças', V.used === 'part' ? 'on' : '')}${btn('utab', 'ads', 'Meus anúncios' + (s.ads.some(a => a.offer) ? ' (proposta)' : ''), V.used === 'ads' ? 'on' : '')}</div>`; let h = '';
      if (V.used === 'ads') h = s.ads.map((a, i) => { const o = K.findOwned(a); return o ? `<article class="it"><div><h3>${a.kind === 'car' ? G[o.id].name : esc(P[o.id].name)}</h3><p>${a.offer ? esc(a.who) + ' oferece' : 'Esperando interessados. Corra um racha e volte.'}</p></div><div class="pay">${a.offer ? `<b>${brl(a.offer)}</b>${btn('acc', i, 'Aceitar', 'pri')}` : ''}${btn('unad', i, 'Tirar')}</div></article>` : ''; }).join('') || '<p class="ft">Você não anunciou nada. Anuncie carros e peças pela Oficina: demora, mas paga mais que o desmanche.</p>';
      else h = s.used.filter(l => l.kind === V.used).map(l => { const car = l.kind === 'car', o = l.item, id = o.id, est = l.seen ? o.est : l.said, off = l.said - o.est; let seen = ''; if (l.seen) seen = car ? `<p class="${off > 14 ? 'no' : 'ok'}">Mecânico: lataria ${o.est}%, ${['motor', 'cambio', 'pneu', 'freio'].map(k => RN.slots[k].toLowerCase().replace('rodas e ', '') + ' ' + o.parts[k].est + '%').join(', ')}. ${off > 14 ? 'Maquiado!' : 'Confere com o anúncio.'}</p>` : `<p class="${off > 14 ? 'no' : 'ok'}">Mecânico: ${o.est}% de verdade, conserta até ${o.teto}%.${off > 14 ? ' Maquiada!' : ''}</p>`;
        const st = car && RN.carStats(o), up = car && o.parts.motor.id !== G[id].stock[0];
        return `<article class="it${car ? ' car' : ''}">${car ? photo(id, o.color, o) : ''}<div><h3>${car ? G[id].name : esc(P[id].name)} ${tag(car ? G[id].brand : P[id].brand)}</h3><p class="qt">“${esc(l.note)}” ${esc(l.seller)}</p><p class="ln">${bar(est, 0, 'Estado anunciado')} ${l.seen ? 'real' : 'anunciado'}</p>${car ? `<p>${P[o.parts.motor.id].cv} cv${up ? ' (motor trocado)' : ''} · cofre ${G[id].cofre} · aro ${G[id].aro[0]}-${G[id].aro[1]}</p>` : `<p>${spec(P[id])}</p>${fitLine(c, id)}${c && !RN.fits(c, id) ? seal(c, { id, est, teto: 90 }) + effects(c, { id, est, teto: 90 }) : ''}`}${seen}</div><div class="pay">${st ? `<span class="cl" data-c="${st.cls}">${st.cls}</span>` : ''}<b>${brl(l.price)}</b>${btn('buyu', l.u, 'Comprar', 'pri', s.cash < l.price)}${l.seen ? '' : btn('insp', l.u, 'Mecânico ' + brl(K.inspectCost(l)), '', s.cash < K.inspectCost(l))}${l.hag ? '' : btn('hag', l.u, 'Pechinchar')}</div></article>`; }).join('') || '<p class="ft">Nada anunciado hoje. Volte depois do próximo racha.</p>';
      return head('Desapego') + tabs + `<div class="ls">${h}</div>`;
    },
    msgs() { const h = head('Recados') + `<div class="ls">${K.s.msgs.map(m => `<article class="bb${m.isNew ? ' nw' : ''}"><i class="av">${m.from === 'King' || m.from === 'Íris' ? RN.bigPortrait(m.from, 1) : RN.portrait((RN.roster.find(q => q.name === m.from) || { id: 'tonho' }).id, '#22b573')}</i><b>${esc(m.from)}</b> <span>dia ${m.day}</span><p>${esc(m.text)}</p></article>`).join('')}</div>`; K.s.msgs.forEach(m => { m.isNew = false; }); return h; }
  };

  const levels = on => Object.entries(RN.levels).map(([k, l]) => btn('level', k, `<b>${l.name}</b><span>${l.tip}</span>`, 'opt' + (k === on ? ' on' : ''))).join('');
  A.level = () => head('Dificuldade') + `<div class="ls">${levels(K.s.set.level)}<p class="ft">Pode trocar quando quiser. Muda o ritmo dos rivais, o quanto o carro vira, o dano das batidas e a aposta perdida. Ninguém dirige por você em nenhuma delas.</p></div>`;
  A.start = () => V.step ? `<header>${btn('step', '', ic('back'), 'bk')}<h2>Escolha a dificuldade</h2></header><div class="ls">${levels(V.level)}<p class="ft">Dá para trocar depois, no celular.</p></div><footer>${btn('begin', '', 'COMEÇAR', 'cta')}</footer>` : `<header class="solo"><h2>Como você chega na rua?</h2></header><div class="ls">${Object.entries(K.starts).map(([k, o]) => btn('start', k, `<b>${o.name} <em>${brl(o.cash)}${o.car ? ' + carro' : ''}</em></b><span>${o.tip}</span>`, 'opt' + (V.start === k ? ' on' : ''))).join('')}</div><footer>${btn('step', '1', 'PRÓXIMO', 'cta')}</footer>`;

  /* desenho do traçado */
  const maps = {}; function map(id, big) { if (!maps[id]) { const T = RN.buildTrack(RN.tracksData[id]), k = 92 / Math.max(660, 440 * 1.5), end = T.end ? Math.round(T.end / T.step) : T.N, pt = i => ((T.X[i] + 335) * k + 4).toFixed(1) + ' ' + ((T.Z[i] + 210) * k + 4).toFixed(1); let d = 'M' + pt(0); for (let i = 5; i < end; i += 5) d += 'L' + pt(Math.min(i, T.N - 1)); if (!T.end) d += 'Z'; const e = pt(T.end ? end - 1 : 0).split(' '), a = pt(0).split(' '); maps[id] = `<path d="${d}"/>${T.ramps.map(r => { const q = pt(Math.floor(r.s1 / T.step) % T.N).split(' '); return `<circle cx="${q[0]}" cy="${q[1]}" r="2.600" class="rp"/>`; }).join('')}${T.cross.map(c => `<path class="cx" d="M${((c.x + 335) * k + 4).toFixed(1)} ${((c.z + 210) * k + .2).toFixed(1)}l3.800 3.800-3.800 3.800-3.800-3.800z"/>`).join('')}<circle cx="${a[0]}" cy="${a[1]}" r="3.600" class="st"/>${T.end ? `<circle cx="${e[0]}" cy="${e[1]}" r="3.600" class="en"/>` : ''}`; } return `<svg class="mp${big ? ' big' : ''}" viewBox="0 0 100 66" aria-hidden="true">${maps[id]}</svg>`; }

  /* ficha do racha: condições, prêmios e análise de cada adversário */
  function detail() {
    const s = K.s, p = s.prog, c = K.car(), e = /^boss/.test(V.ev) ? K.bossEvent(+V.ev.slice(4)) : s.events.find(x => x.id === V.ev); if (!e) { V.ev = null; return A.races(); } const D = RN.tracksData[e.track], st = c && RN.carStats(c, e.weather), mine = st ? st.pi : 0, L = K.lineup(e), no = K.canRace(e), need = RN.piOf(RN.statsFromPI(e.pi, e.weather)), d = need - mine, rk = d < -45 ? ['Tranquilo', 'ok'] : d < 45 ? ['Parelho', 'wn'] : d < 135 ? ['Puxado', 'or'] : ['Loucura', 'no'], cp = c && P[c.parts.pneu.id].comp, R = RN.ranges, nr = (o, k) => RN.clamp((o[k] - R[k][0]) / (R[k][1] - R[k][0]), .02, 1);
    const tip = !c ? '' : e.weather === 'neve' && cp !== 'neve' ? 'Vai nevar. Com pneu ' + RN.compounds[cp].name.toLowerCase() + ' você perde muita curva.' : e.weather === 'chuva' && cp !== 'chuva' ? 'Vai chover. Pneu de chuva faz falta aqui.' : e.weather === 'limpo' && (cp === 'neve' || cp === 'chuva') ? 'Pista seca: esse pneu vai gastar rápido.' : '';
    let adv = ''; if (st && L.length) { const ds = [['na velocidade final', 'top'], ['na arrancada', 'accel'], ['na curva', 'grip'], ['no freio', 'brake']].map(([n, k]) => [n, nr(st, k) - L.reduce((a, o) => a + nr(o.carData.stats, k), 0) / L.length]).sort((a, b) => a[1] - b[1]), z = ds[0], y = ds[3]; adv = `Contra eles, você ${y[1] > .03 ? 'leva vantagem <b class="ok">' + y[0] + '</b>' : 'não leva vantagem em nada'}${z[1] < -.03 ? ' e perde <b class="no">' + z[0] + '</b>' : ''}.`; }
    const foe = (o, i) => { const q = RN.rivalById(o.rid), dp = o.pi - mine; return `<article class="foe"><i class="av">${q ? RN.portrait(o.rid) : ''}</i><div><h3>${esc(o.name)}${o.dono ? ' <u class="bs">' + (e.boss ? 'Chefe' : 'Dono da pista') + '</u>' : ''}</h3><p>${o.carData.name}, ${o.pi} de potência${mine ? ` <b class="${dp > 40 ? 'no' : dp < -40 ? 'ok' : 'wn'}">(${dp > 0 ? '+' : ''}${dp})</b>` : ''}</p><p class="qt">${esc(q.line)}</p><p><b class="ok">Forte:</b> ${esc(q.forte)}. <b class="no">Fraco:</b> ${esc(q.fraco)}.</p></div></article>`; };
    const king = !e.final ? '' : `<article class="foe kg"><i class="av">${RN.bigPortrait('King')}</i><div><h3>King <u class="bs">Dono da cidade</u></h3><p>Soberano, ${RN.piOf(L[0].carData.stats)} de potência</p><p class="qt">Íris vai no banco do carona, lendo a pista para ele.</p><p><b class="ok">Forte:</b> tudo. <b class="no">Fraco:</b> nunca precisou correr atrás de ninguém.</p></div></article>`;
    return `<header>${btn('evt', '', ic('back'), 'bk')}<h2>${esc(e.boss ? RN.fases[e.boss].boss.name : D.name)}</h2></header><div class="ls"><article class="top">${map(e.track, 1)}<div><p class="cond">${ic(e.weather)}${RN.weathers[e.weather]}</p><p class="cond">${ic(e.time === 'noite' ? 'noite' : 'limpo')}${RN.times[e.time]}</p><p>${e.boss ? esc(D.name) + (e.mode === 'duelo' || e.mode === 'dupla' || e.mode === 'caca' ? ', ' + e.laps + ' voltas' : '') : e.sprint ? 'Sprint, de um ponto a outro' : e.laps + ' voltas'}</p>${e.drag ? chase(e) : `<p>Você <b>${mine || '-'}</b> ${L.length ? 'contra' : 'para'} <b>${need}</b> <b class="${rk[1]}">${c ? rk[0] : ''}</b></p>`}</div></article>
      ${e.boss ? `<article class="ana md"><h3>${RN.modeInfo[e.mode][0]}</h3><p>${RN.modeInfo[e.mode][1]}</p></article>` : ''}
      ${adv || tip ? `<article class="ana"><p>${adv}</p>${tip ? `<p class="wn">${tip}</p>` : ''}</article>` : ''}
      <article class="prz"><div>${e.boss ? `<span>Se vencer</span><b>${brl(e.win[0] * RN.level.pay)}</b>` : e.win.map((v, i) => `<span>${i + 1}º</span><b>${brl(v * RN.level.pay)}</b>`).join('')}</div><p class="gd">${e.final && !e.rematch ? 'E a chave do Soberano' : K.prizeText(e.prize)}</p>${e.boss || p.win[e.track] ? '' : '<p class="wn">Só o 1º lugar conta para abrir o chefe.</p>'}<p>${e.stake ? 'Aposta de ' + brl(e.stake) + '. Se ficar fora do pódio você perde ' + [.5, .75, 1].map(q => brl(Math.round(e.stake * q * RN.level.bet / 10) * 10)).join(', ') + ' (4º, 5º e 6º).' : 'Sem aposta: perder não custa nada.'}</p></article>
      ${e.final ? king : L.map(foe).join('')}</div><footer>${no ? `<p class="no">${no}</p>` : ''}${btn('race', e.id, e.boss ? 'DESAFIAR' : 'TOPAR', 'cta', !!no)}</footer>`;
  }

  /* ---------- oficina: o que está no carro, o que você tem e o que a loja vende, tudo no mesmo lugar ---------- */
  const SI = { motor: '<path d="M4 10h3l2-3h6v3h3v3h2v5h-3v2H9l-3-3H4zM10 4h5M12 4v3"/>', cambio: '<path d="M6 5v14M12 5v14M18 5v7H6"/><circle cx="6" cy="4" r="1.500"/><circle cx="12" cy="4" r="1.500"/><circle cx="18" cy="4" r="1.500"/>', pneu: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 3v5M12 16v5M3 12h5M16 12h5"/>', freio: '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="2"/><path d="M18 6a8.500 8.500 0 0 1 2.500 6h-4a5 5 0 0 0-1.500-3.500z" fill="currentColor"/>', nitro: '<path d="M9 8h6v11a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2zM10.500 8V4h3v4M13.500 5H17"/>', chassi: '<path d="M4 20V9l5-5h6l5 5v11M4 20 20 9M20 20 4 9M9 4v16M15 4v16"/>' };
  const si = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round">${SI[k]}</svg>`;
  /* peças da loja que servem no carro e já chegaram, da melhor para a pior */
  const onSale = (c, k) => Object.values(P).filter(p => p.slot === k && RN.partFase(p.id) <= K.s.prog.fase && !RN.fits(c, p.id)).map(p => ({ p, x: { id: p.id, est: 100, teto: 100 } })).map(o => (o.d = K.worth(c, o.x), o)).sort((a, b) => b.d - a.d || a.p.price - b.p.price);
  const rep = (o, key) => { if (!o) return ''; const s = K.s, q = P[o.id], pn = q && q.slot === 'pneu', r = RN.canRepair(o) ? K.repairCost(o) : 0, f = RN.canRepair(o) && o.teto < 88 ? K.reformCost(o) : 0; return (r ? btn('fix', key, 'Consertar ' + brl(r), '', s.cash < r) : '') + (f ? btn('reform', key, 'Reforma ' + brl(f), '', s.cash < f) : '') + (pn && o.est < 45 ? '<span class="wn">Pneu gasto não conserta, só troca.</span>' : ''); };
  const ad = (kind, o) => (K.s.ads.some(a => a.item === o.u) ? '<span class="ok">Anunciado</span>' : btn('ad', kind + ':' + o.u, 'Anunciar'));
  const sellP = x => sure('sell', 'part:' + x.u, 'Vender ' + brl(K.scrap('part', x))) + ad('part', x);
  const hd = (t, back) => `<header>${back ? btn('sl', '', ic('back'), 'bk') : ''}<h2>${t}</h2></header>`;
  function shop() {
    const s = K.s, c = K.car(); if (!c) return hd('Oficina') + '<div class="ls"><p class="ft">Sem carro, sem serviço. Compre um no celular, no Desapego ou na Concessionária.</p></div>'; if (V.sl) return slotView(c, V.sl);
    const g = G[c.id], st = RN.carStats(c), loose = s.stash.length, chips = `<div class="chips">${btn('wk', 'pecas', 'Peças do carro', V.wk === 'pecas' ? 'on' : '')}${btn('wk', 'prat', 'Prateleira (' + loose + ')', V.wk === 'prat' ? 'on' : '')}${btn('wk', 'carro', 'Lataria e venda', V.wk === 'carro' ? 'on' : '')}</div>`; let h = '';
    if (V.wk === 'pecas') {
      const own = {}, sale = {}; let tot = 0; for (const k of Object.keys(RN.slots)) { own[k] = K.bestOwned(c, k); if (own[k]) tot++; sale[k] = onSale(c, k)[0]; }
      h = `${tot ? btn('best', '', `<b>Montar o melhor que eu já tenho</b><span>${Object.keys(own).filter(k => own[k]).map(k => RN.slots[k].toLowerCase()).join(', ')} na prateleira</span>`, 'bst') : ''}${st.over > 0 ? '<p class="wn">O motor passa do limite do câmbio: patina e gasta rápido. Troque o câmbio.</p>' : ''}${st.fail ? '<p class="no">Motor no osso: vai falhar durante o racha.</p>' : ''}
        <div class="tls">${Object.keys(RN.slots).map(k => { const q = c.parts[k], p = q && P[q.id], u = k === 'nitro' || k === 'chassi', o = own[k], b = sale[k]; const nt = o ? `<em class="b">Melhor na prateleira${u ? '' : ' +' + o.gain}</em>` : b && b.d > 1 ? `<em class="${s.cash >= b.p.price ? 'g' : 'x'}">Na loja: ${u ? 'melhor' : '+' + b.d} por ${brl(b.p.price)}</em>` : `<em>${p ? 'O melhor desta fase' : 'Nada à venda ainda'}</em>`; return `<button class="tl${p ? '' : ' mt'}" data-a="sl" data-i="${k}"><i>${si(k)}</i><span><small>${RN.slots[k]}</small><b>${p ? esc(p.name) : 'Vazio'}</b></span>${q ? `<span class="tb">${bar(q.est, q.teto)}</span>` : ''}${nt}</button>`; }).join('')}</div>`;
    } else if (V.wk === 'prat') {
      h = '<p class="ft">Aqui fica tudo que está fora do carro. O que serve aparece primeiro.</p>' + s.stash.slice().sort((a, b) => !!RN.fits(c, a) - !!RN.fits(c, b)).map(x => { const no = RN.fits(c, x), p = P[x.id]; return `<article class="pc"><div class="ph1"><h3><small>${RN.slots[p.slot]}</small> ${esc(p.name)}</h3>${no ? '<i class="se w">NÃO SERVE</i>' : seal(c, x)}</div><p class="ln">${bar(x.est, x.teto)}</p>${no ? `<p class="no">${esc(no)}</p>` : effects(c, x)}<div class="r3">${no ? '' : btn('inst', x.u, 'Instalar', K.worth(c, x) > 0 ? 'pri' : '')}${rep(x, 'st:' + x.u)}${sellP(x)}</div></article>`; }).join('');
      if (!loose) h = '<p class="ft">Vazia. A peça que sai do carro vem parar aqui.</p>';
    } else h = `<article class="pc"><h3>Lataria</h3><p class="ln">${bar(c.est, c.teto)} ${c.races} rachas, ${c.wins} vitórias</p><div class="r3">${rep(c, 'car') || '<span class="ok">Inteira</span>'}</div></article>
      <article class="pc"><h3>Pintura <small>${brl(250)}</small></h3><div class="cols">${RN.paints.map(k => `<button data-a="paint" data-i="${k}" style="background:${hex(k)}" aria-label="Pintar" class="${k === c.color ? 'on' : ''}"${s.cash < 250 ? ' disabled' : ''}></button>`).join('')}</div></article>
      <article class="pc"><h3>Vender o ${g.name}</h3><p>Vale uns ${brl(RN.carValue(c))}. Vai com as peças que estão nele.</p><div class="r3">${c.id === 'soberano' ? '<span class="wn">Esse não se vende.</span>' : sure('sell', 'car:' + c.u, 'Desmanche ' + brl(K.scrap('car', c))) + ad('car', c)}</div></article>`;
    return chips + (s.cars.length > 1 ? `<div class="chips cr">${s.cars.map(q => btn('active', q.u, G[q.id].name, q.u === c.u ? 'on' : '')).join('')}</div>` : '') + `<div class="ls">${h}</div>`;
  }
  /* um lugar do carro: instalada, as suas e as da loja, cada uma dizendo o que muda */
  function slotView(c, k) {
    const s = K.s, q = c.parts[k], p = q && P[q.id], f = s.prog.fase, mine = s.stash.filter(x => P[x.id].slot === k), ok = mine.filter(x => !RN.fits(c, x)).sort((a, b) => K.worth(c, b) - K.worth(c, a)), no = mine.filter(x => RN.fits(c, x)), L = onSale(c, k), warn = x => { const w = RN.warns(c, x); return w ? `<p class="wn">${esc(w)}</p>` : ''; };
    const it = (x, price) => { const y = P[x.id], d = K.worth(c, x), dis = price && s.cash < price; return `<article class="pc${d > 0 ? ' up1' : ''}"><div class="ph1"><h3>${esc(y.name)}</h3>${seal(c, x)}</div><p class="ln">${price ? '' : bar(x.est, x.teto) + ' '}<span>${spec(y)}</span></p>${effects(c, x)}${warn(x)}<div class="r3">${price ? btn('buyp', y.id, (d > 0 ? 'Comprar e instalar ' : 'Comprar ') + brl(price), d > 0 ? 'pri' : '', dis) + (dis ? `<span class="wn">Faltam ${brl(price - s.cash)}</span>` : '') : btn('inst', x.u, 'Instalar', d > 0 ? 'pri' : '') + rep(x, 'st:' + x.u) + sellP(x)}</div></article>`; };
    const grp = (t, h) => (h ? `<h4>${t}</h4>${h}` : ''); let store = '';
    if (k === 'pneu') store = [['Loja: para pista seca', o => o.p.comp !== 'chuva' && o.p.comp !== 'neve'], ['Loja: para chuva', o => o.p.comp === 'chuva'], ['Loja: para neve', o => o.p.comp === 'neve']].map(([t, fn]) => grp(t, L.filter(fn).map(o => it(o.x, o.p.price)).join(''))).join('');
    else { const up = L.filter(o => o.d > 1), dn = L.filter(o => o.d <= 1); store = grp('Loja: melhores que a sua', up.map(o => it(o.x, o.p.price)).join('')) || `<h4>Loja</h4><p class="ft">${L.length ? 'Você já tem o melhor que a loja vende nesta fase.' : 'Nada desse tipo serve no seu carro por enquanto.'}</p>`; if (dn.length) store += btn('all', '', V.all ? 'Esconder as iguais e piores' : 'Ver iguais e piores (' + dn.length + ')', 'mr') + (V.all ? dn.map(o => it(o.x, o.p.price)).join('') : ''); }
    const nx = Object.values(P).filter(y => y.slot === k && RN.partFase(y.id) > f && !RN.fits(c, y.id) && K.worth(c, { id: y.id, est: 100, teto: 100 }) > 1).sort((a, b) => RN.partFase(a.id) - RN.partFase(b.id) || a.price - b.price).slice(0, 2);
    return hd(RN.slots[k], 1) + `<div class="ls"><h4 class="ins">Instalado no ${G[c.id].name}</h4><article class="pc now">${p ? `<div class="ph1"><h3>${esc(p.name)}</h3><i class="se on">NO CARRO</i></div><p class="ln">${bar(q.est, q.teto)} <span>${spec(p)}</span></p><div class="r3">${rep(q, k)}${k === 'nitro' || k === 'chassi' ? btn('take', k, 'Tirar') : ''}</div>` : '<h3>Vazio</h3><p>Nada instalado aqui.</p>'}</article>
      ${grp('Você já tem', ok.map(x => it(x)).join(''))}${store}${grp('Chega nas próximas fases', nx.map(y => { const x = { id: y.id, est: 100, teto: 100 }; return `<article class="pc far"><div class="ph1"><h3>${esc(y.name)}</h3><i class="se">FASE ${RN.partFase(y.id)}</i></div>${effects(c, x)}<p>${brl(y.price)}</p></article>`; }).join(''))}${grp('Suas, mas não servem neste carro', no.map(x => `<article class="pc far"><h3>${esc(P[x.id].name)}</h3><p class="no">${esc(RN.fits(c, x))}</p><div class="r3">${sellP(x)}</div></article>`).join(''))}</div>`;
  }

  /* ---------- ações ---------- */
  const say = t => { V.toast = t; const e = $('toast'); e.textContent = t; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); };
  const stash = u => K.s.stash.find(p => p.u === +u), owned = i => { const [k, u] = i.split(':'); return [k, k === 'car' ? K.s.cars.find(c => c.u === +u) : stash(u)]; }, target = i => (i === 'car' ? K.car() : i.startsWith('st:') ? stash(i.slice(3)) : K.car().parts[i]);
  /* comprou, montou: a melhor fica no carro e a outra vai para a prateleira */
  const settled = p => { const c = K.car(), y = P[p.id], wet = y.comp === 'chuva' || y.comp === 'neve', d = K.mount(p); if (d > 0) RN.emit('wrench'); return d > 0 ? y.name + ' instalado' + (y.slot === 'nitro' || y.slot === 'chassi' ? '!' : ': +' + d + ' de potência!') : d === null ? 'Comprado. ' + (c ? RN.fits(c, p) : 'Sem carro, ficou na prateleira.') : wet ? 'Guardado na prateleira. Antes de correr com tempo ruim o jogo oferece a troca.' : 'Comprado. A do carro ainda é melhor, então foi para a prateleira.'; };
  const DO = {
    sl(i) { V.sl = i || null; V.all = false; V.panel = 'shop'; }, wk(i) { V.wk = i; }, all() { V.all = !V.all; }, best() { const c = K.car(), a = RN.carStats(c).pi, n = K.bestFit(c), d = RN.carStats(c).pi - a; if (n) { say((n > 1 ? n + ' peças montadas' : 'Peça montada') + (d > 0 ? ': +' + d + ' de potência!' : '!')); RN.emit('wrench'); } },
    app(i) { if (i === 'parts') { V.panel = 'shop'; V.wk = 'pecas'; V.sl = null; return; } V.app = i; V.panel = 'phone'; V.ev = null; if (i === 'races') { const p = K.s.prog; V.tab = Math.min(RN.LAST, p.fase); } }, ctab(i) { V.tab = +i; }, level(i) { if (V.app === 'start') V.level = i; else K.setLevel(i); }, start(i) { V.start = i; }, step(i) { V.step = i; }, begin() { if (K.begin(V.start, V.level)) V.app = K.s.cars.length ? 'races' : 'used'; V.tab = 1; V.step = ''; }, evt(i) { V.ev = i || null; }, drag(i) { const e = K.dragEvent(i); if (!K.canRace(e)) { onRace(e); return true; } }, panel(i) { V.panel = V.panel === i ? '' : i; V.sl = null; if (i === 'phone' && V.panel) V.app = V.app || 'home'; }, utab(i) { V.used = i; }, 
    race(i) { const e = /^boss/.test(i) ? K.bossEvent(+i.slice(4)) : K.s.events.find(x => x.id === i); V.ev = null; if (e && !K.canRace(e)) { onRace(e); return true; } },
    buyp(i) { const p = K.buyNew('part', i); if (p) { say(settled(p)); RN.emit('cash', -1); } },
    buyc(i) { if (K.buyNew('car', i, 0xc9ccd2)) { K.s.active = K.s.cars[K.s.cars.length - 1].u; say(G[i].name + ' na garagem!'); RN.emit('cash', -1); } }, buyu(i) { const l = K.s.used.find(x => x.u === +i); if (l && K.buyUsed(l)) { if (l.kind === 'car') K.s.active = l.item.u; say(l.kind === 'car' ? G[l.item.id].name + ' na garagem!' : settled(l.item)); RN.emit('cash', -1); } },
    insp(i) { const l = K.s.used.find(x => x.u === +i); if (l && K.inspect(l)) say(l.said - l.item.est > 14 ? 'O mecânico achou maquiagem!' : 'Tudo certo com o anúncio.'); },
    hag(i) { const l = K.s.used.find(x => x.u === +i), r = l && K.haggle(l); if (r) say(r === 'ok' ? 'Fechou por ' + brl(l.price) + '!' : r === 'gone' ? 'O vendedor se ofendeu e tirou o anúncio.' : 'Não baixa nem um real.'); },
    acc(i) { const a = K.s.ads[+i]; if (a && K.accept(a)) { say('Vendido!'); RN.emit('cash', 1); } }, unad(i) { K.s.ads.splice(+i, 1); },
    active(i) { K.s.active = +i; }, inst(i) { const p = stash(i), c = K.car(); if (p && c) { const w = RN.warns(c, p); if (K.install(c, p)) { say(w || P[p.id].name + ' instalado!'); RN.emit('wrench'); } } }, take(i) { if (K.remove(K.car(), i)) RN.emit('wrench'); },
    fix(i) { if (K.fix(target(i))) { say('Consertado, mas a peça ficou um pouco mais cansada.'); RN.emit('wrench'); } }, reform(i) { if (K.fix(target(i), true)) { say('Reformado, quase novo.'); RN.emit('wrench'); } }, paint(i) { if (K.paint(K.car(), +i)) RN.emit('wrench'); },
    sell(i) { const [k, o] = owned(i); if (o) { K.sellNow(k, o); say('Vendido pro desmanche.'); RN.emit('cash', 1); } }, ad(i) { const [k, o] = owned(i); if (o) { K.advertise(k, o); say('Anunciado. As propostas chegam depois do próximo racha.'); } }
  };
  const CONFIRM = { buyc: 1, sell: 1 };

  function draw(keep) {
    const fe = document.activeElement, fk = fe && fe.dataset && fe.dataset.a && $('gar').contains(fe) ? `#gar [data-a="${fe.dataset.a}"][data-i="${CSS.escape(fe.dataset.i || '')}"]` : ''; const box = $('scr'), sh = $('clip'), y = [box.querySelector('.ls'), sh.querySelector('.ls')].map(e => (e ? e.scrollTop : 0)), s = K.s, c = K.car(), st = c && RN.carStats(c);
    document.body.dataset.panel = V.panel; document.body.dataset.app = V.app; $('gcash').textContent = brl(s.cash); $('gday').textContent = (s.prog.fase > RN.LAST ? 'Rei da rua' : 'Fase ' + s.prog.fase + ' de ' + RN.LAST) + ' · Dia ' + s.day + ' · ' + RN.rankOf(s.rep);
    if (V.panel === 'phone') { box.innerHTML = A[V.app](); develop(box); const on = box.querySelector('.ctab.on,[data-a=ctab].on'); if (on) on.parentNode.scrollLeft = on.offsetLeft - 130; const l = box.querySelector('.ls'); if (l && keep) l.scrollTop = y[0]; } if (V.panel === 'shop') { sh.innerHTML = shop(); const l = sh.querySelector('.ls'); if (l && keep) l.scrollTop = y[1]; }
    const R = RN.ranges, w = k => Math.round(RN.clamp((st[k] - R[k][0]) / (R[k][1] - R[k][0]), .03, 1) * 100);
    $('ginfo').innerHTML = c ? `<h2>${G[c.id].name} ${tag(G[c.id].brand)}</h2><div class="pi"><span class="cl" data-c="${st.cls}">${st.cls}</span><b>${st.pi}</b> de potência · ${st.cv} cv</div><dl>${[['Final', 'top'], ['Arrancada', 'accel'], ['Curva', 'grip'], ['Freio', 'brake']].map(([n, k]) => `<dt>${n}</dt><dd><i style="width:${w(k)}%"></i></dd>`).join('')}</dl>` : '<h2>Garagem vazia</h2><p>Abra o celular e procure um carro no Desapego.</p>';
    for (const b of document.querySelectorAll('#gnav [data-i]')) b.setAttribute('aria-pressed', String(V.panel === b.dataset.i || (b.dataset.a === 'app' && V.panel === 'phone' && V.app === 'races'))); const n = s.msgs.filter(m => m.isNew).length + s.ads.filter(a => a.offer).length; $('gdot').hidden = !n; $('wdot').hidden = !c || !Object.keys(RN.slots).some(k => K.bestOwned(c, k));
    if (fk && !document.contains(fe)) { const q = document.querySelector(fk) || box.querySelector('.cta,.ls button'); if (q) q.focus({ preventScroll: true }); }
    onChange();
  }
  /* arrancada: o tempo a bater e o caminho até ele */
  function chase(e) {
    if (!e.mt) return ''; const [me, go] = e.mt, h = `<p>Tempo a bater: <b>${go.toFixed(2).replace('.', ',')} s</b>. Seu carro faz ${me.toFixed(2).replace('.', ',')} s.</p>`; if (me <= go + .03) return h + `<p class="ok">${me < go - .12 ? 'Você tem mais carro. Falta o pé.' : 'Seu carro está no nível. Agora é no pé.'}</p>`;
    const p = K.dragPlan(go); return h + (p ? `<p class="wn">Para chegar lá: ${p.car ? esc(p.car) + (p.parts.length ? ' com ' : '') : ''}${p.parts.map(esc).join(' + ')} (${p.cost ? brl(p.cost) : 'você já tem'})</p>` : '<p class="wn">Carro para isso só chega nas lojas mais para a frente. Ainda não é obrigatório.</p>');
  }
  RN.phone = {
    init(o) {
      onRace = o.race; onChange = o.change;
      $('gar').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled || b.classList.contains('off')) return; const a = b.dataset.a, i = b.dataset.i; RN.emit('tap'); if (CONFIRM[a] && V.sure !== a + i) { V.sure = a + i; draw(true); return; } V.sure = null; const nav = a === 'step' || a === 'begin' || a === 'ctab' || a === 'evt' || a === 'app' || a === 'panel' || a === 'sl' || a === 'wk' || a === 'utab'; if (DO[a](i)) return; if (!nav || a === 'begin') RN.save.write(); draw(!nav); });
    },
    photo, develop, card: (o) => { const c = o.cars.find(c => c.u === o.active); return c ? photo(c.id, c.color, c) : ''; },
    /* Esc: volta um passo dentro do celular e depois fecha */
    back() { V.sure = null; if (V.panel === 'shop' && V.sl) V.sl = null; else if (V.panel === 'phone' && V.ev) V.ev = null; else if (V.panel === 'phone' && V.app !== 'home') V.app = 'home'; else V.panel = ''; draw(); },
    show(app) { V.sure = null; V.sl = null; V.panel = app === 'parts' ? 'shop' : 'phone'; V.app = app === 'parts' ? 'home' : app || 'home'; draw(); }, draw, get view() { return V; }
  };
})(window.RN);
;
/* ===== finale.js ===== */
/* O final: chave na mesa, amanhecer na orla, o destino de cada um e o nome do novo rei. */
(function (RN) {
  'use strict';
  const $ = id => document.getElementById(id), SHOTS = [[0, 24, 33, 13, 6], [1.45, 25, 36, 5, 0], [Math.PI - .35, 27, 34, -3, 3], [.45, 58, 52, 14, 0], [-1.3, 24, 34, 6, 0], [0, 88, 60, 20, 0]]; // giro, altura, inclinação, avanço, lado
  let h = null, t = 0, cue = 0, list = [], shot = -1, race = null, done = null;
  const card = html => { const e = $('cct'); e.classList.remove('on'); setTimeout(() => { e.innerHTML = html; e.classList.toggle('on', !!html); }, 380); };
  function script(s) {
    const L = [[1.2, '<p class="sm">5h40 da manhã. Nenhuma sirene.</p>'], [5.4, '']], brl = RN.brl, races = s.stats.races + (s.stats.drags || 0); let q = 6.2; const add = (d, x) => { L.push([q, x]); q += d; };
    add(4.2, `<p class="sm">Foram</p><h3>${s.endDay || s.day} dias</h3><p>do primeiro racha até a Coroa</p>`); add(4.2, `<h3>${races} corridas</h3><p>${s.stats.wins} vitórias, ${brl(s.cash)} no bolso</p>`); add(4.2, `<h3>18 fases</h3><p>e ninguém mais pergunta o seu nome</p>`);
    for (const [id, n, tx] of RN.epilogue) add(4.3, `<i class="av">${id === 'King' ? RN.bigPortrait('King') : RN.portrait(id)}</i><h4>${n}</h4><p>${tx}</p>`);
    add(4.4, `<i class="av">${RN.bigPortrait('Íris', 1)}</i><h4>Íris</h4><p>“E agora, para onde?”</p>`); add(4.4, `<h4>Você</h4><p>“Para frente. O resto a gente vê no retrovisor.”</p>`); add(1.2, '');
    L.push([q, 'FIM']); return L;
  }
  RN.finale = {
    get on() { return !!race; },
    /* hooks: { load, begin, view, state, entry } */
    start(hooks, K, cb) {
      h = hooks; done = cb; t = cue = 0; shot = -1; list = script(K.s); h.load('docas', 'aurora', 'limpo'); const P = Object.assign({}, h.entry, { traits: { pace: 1 } });
      const riv = ['navalha', 'katia', 'donalu', 'pivete', 'vovo'].map(id => { const q = RN.rivalById(id); return K.entry(q.name, q.car, q.color, RN.statsFromPI(700, 'limpo'), .95, .6, { pace: 1 }, q.color); });
      h.begin({ attract: true, rivals: riv, player: P }); race = RN.gameState.race; const T = race.track, G = {};
      [race.player].concat(race.cars.filter(c => !c.isPlayer)).forEach((c, k) => { const s = 300 - k * 13, d = k % 2 ? 3 : -2.4; RN.trackPoint(T, s, d, G); Object.assign(c, { x: G.x, z: G.z, h: G.h, vx: Math.sin(G.h) * 22, vz: Math.cos(G.h) * 22, item: null, itemCount: 0, burst: 0, nitro: 0 }); RN.project(T, c.x, c.z, G.i, c.proj); c.lastS = c.proj.s; c.progress = s; c.topMul = k ? .565 : .56; });
      for (const b of race.brains) { b.prof = b.prof.map(v => Math.min(v * .72, 30)); b.nitroCd = b.itemCd = 1e9; b.side = 0; } race.pickups.forEach(p => { p.off = 1e9; });
      $('cin').className = ''; $('cct').className = ''; $('cct').innerHTML = ''; RN.gameState.screen = 'cine'; RN.hud.screen('cine');
    },
    update(dt) {
      t += dt; while (cue < list.length && t >= list[cue][0]) { const x = list[cue++][1]; if (x === 'FIM') { card(''); $('cin').className = 'end'; race.partyOn = true; race.partyAge = 0; } else card(x); }
      const n = Math.floor(t / 7.5) % SHOTS.length; if (n !== shot) { shot = n; h.view.resetCam(); return true; } return false;
    },
    shot: () => ($('cin').className === 'end' ? SHOTS[5] : SHOTS[Math.max(0, shot)]),
    skip() { if (!race) return; if ($('cin').className !== 'end') { t = list[list.length - 1][0] - .01; card(''); } },
    stop() { race = null; if (done) done(); }
  };
})(window.RN);
;
/* ===== main.js ===== */
/* Laço principal: menu, garagem, corrida e a ligação entre os módulos. */
(function (RN) {
  'use strict';
  const GS = RN.gameState, $ = id => document.getElementById(id), stage = $('stage'), DT = 1 / 120, mode = () => RN.modes[GS.race && GS.race.drag ? 'arrancada' : 'pista'], K = RN.career;
  RN.reducedMotion = matchMedia('(prefers-reduced-motion:reduce)').matches; GS.cameraMode = 'segue';
  let view, garage, T, W = 1, H = 1, last = 0, acc = 0, nitroFx = 0, hurt = 0, endT = 0, dim = 0, manual = false, event = null, busted = false, walls = 0, loaded = '', ending = false;

  /* Em pé, o jogo gira sozinho: funciona mesmo com a rotação do celular travada. */
  function layout() {
    const w = innerWidth, h = innerHeight, rot = h > w && matchMedia('(pointer:coarse)').matches; W = rot ? h : w; H = rot ? w : h;
    stage.style.width = W + 'px'; stage.style.height = H + 'px'; stage.style.transform = rot ? 'translateX(' + H + 'px) rotate(90deg)' : 'none'; document.documentElement.style.setProperty('--u', Math.min(H / 100, W / 150) + 'px'); document.body.classList.toggle('rot', rot);
    if (view) view.size(W, H); document.documentElement.style.setProperty('--z', document.body.classList.contains('pc') ? RN.clamp(H / 640, 1, 1.9).toFixed(3) : '1');
  }
  let lt = 0; addEventListener('resize', () => { clearTimeout(lt); lt = setTimeout(layout, 60); });

  /* ---------- vibração e marcas de acerto ---------- */
  const live = () => GS.race && !GS.race.attract, vib = p => { try { if (navigator.vibrate && RN.input.touched) navigator.vibrate(p); } catch (e) { /* sem suporte */ } }, buzz = (t, f, p) => RN.on(t, e => { const c = f(e); if (c && c.isPlayer && live()) vib(p); });
  RN.on('wall', e => { if (e.power && e.car.isPlayer && live()) vib(18 + e.power * 40); }); RN.on('crash', e => { if ((e.a.isPlayer || e.b.isPlayer) && live()) vib(22); });
  for (const [t, f, p] of [['shot', e => e.car, 9], ['hit', e => e.car, 20], ['hit', e => e.by, 12], ['mine', e => e.car, [60, 30, 90]], ['land', e => e.car, 35], ['splash', e => e.car, [80, 40, 80]], ['oiled', e => e.car, [25, 25, 25, 25, 25]], ['spun', e => e.car, [40, 30, 60]], ['nitro', c => c, 45]]) buzz(t, f, p);
  for (const t of ['hit', 'mine', 'wreck']) RN.on(t, e => { if (e.car.isPlayer && live()) hurt = Math.min(1, hurt + (t === 'hit' ? .35 : 1)); });
  RN.on('wall', e => { if (e.power && e.car.isPlayer) walls++; });
  RN.on('wreck', e => { if (e.car.isPlayer && live() && GS.race.cops.some(c => !c.off && !c.parked && Math.hypot(c.x - e.car.x, c.z - e.car.z) < 14)) busted = true; });
  RN.hud.mark = (car, kill) => { const v = new THREE.Vector3(car.rx, car.ry + 1, car.rz).project(view.cam), m = $('hitm'); m.style.left = (v.x * .5 + .5) * W + 'px'; m.style.top = (-v.y * .5 + .5) * H + 'px'; m.setAttribute('class', ''); void m.getBoundingClientRect(); m.setAttribute('class', kill ? 'go kill' : 'go'); };

  /* ---------- chegada: a rua vira festa ---------- */
  RN.on('finish', e => { if (!e.car.isPlayer) return; endT = 3.6; GS.screen = 'finish'; e.race.partyOn = true; e.race.partyAge = 0; RN.hud.screen('ending'); const pl = e.race.order.indexOf(e.car) + 1; const lost = e.race.caught ? 'PRESO!' : e.race.failed ? 'ACABOU O TEMPO' : e.race.mode === 'elimina' && pl > 1 ? 'CORTADO!' : ''; e.race.partyOn = !lost; RN.hud.banner(lost || (pl === 1 ? 'É SEU!' : pl + 'º LUGAR'), lost ? '#ff5c6e' : pl === 1 ? '#ffd166' : '#fff', true, 2.2); });

  /* ---------- pistas ---------- */
  const env = {}; void env;
  function load(trackId, time, weather) { const key = [trackId, time, weather].join(); if (key === loaded) { RN.applyEnv(view.env); return; } T = RN.buildTrack(RN.tracksData[trackId]); view.loadTrack(T, RN.makeEnv(time, weather)); RN.hud.init(T); loaded = key; }
  const busy = (text, fn) => { const l = $('load'); l.textContent = text; document.body.classList.remove('ready'); setTimeout(() => { fn(); document.body.classList.add('ready'); last = performance.now(); }, 60); };

  function begin(opts) {
    GS.race = RN.modes[opts.drag ? 'arrancada' : 'pista'].create(T, opts); walls = 0; document.body.classList.toggle('drag', !!opts.drag); if (opts.cash) GS.race.cashValue = opts.cash; GS.race.all.forEach(c => { c.rx = c.x; c.rz = c.z; c.rh = c.h; c.ry = c.y; }); view.setCars(GS.race.all); view.fx.reset(); view.resetCam(); view.people.material.uniforms.uRush.value = 0; acc = 0; endT = 0; hurt = 0; dim = 0; busted = false; RN.input.clear(); GS.paused = false; document.body.classList.remove('paused');
  }
  function fullscreen() { if (matchMedia('(pointer:coarse)').matches) try { const p = !document.fullscreenElement && document.documentElement.requestFullscreen && document.documentElement.requestFullscreen({ navigationUI: 'hide' }); if (p) p.then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {}); } catch (e) { /* segue sem tela cheia */ } }

  /* ---------- pergunta rápida antes da largada ---------- */
  let askEnd = null;
  function ask(title, text, opts, back) {
    const E = $('ask'); $('askt').textContent = title; $('askp').innerHTML = text; const box = $('asko'); box.textContent = ''; askEnd = v => { askEnd = null; E.classList.remove('on'); if (v) v(); else if (back) back(); };
    for (const o of opts) { const b = document.createElement('button'); b.className = 'aop' + (o.main ? ' on' : ''); b.disabled = !!o.dis; b.innerHTML = `<b>${o.t}</b><span>${o.s || ''}</span>`; b.onclick = () => { RN.emit('tap'); askEnd(o.fn); }; box.append(b); }
    E.classList.add('on'); const f = box.querySelector('.on:not(:disabled)') || box.querySelector('button:not(:disabled)'); if (f) f.focus({ preventScroll: true });
  }
  /* chuva, neve ou pista seca com o pneu errado: oferece a troca na hora */
  function tyreAsk(ev, go) {
    const c = K.car(), P = RN.partsCatalog, t = c && c.parts.pneu && P[c.parts.pneu.id]; if (!t || ev.drag) return go(); const wet = ev.weather === 'chuva' || ev.weather === 'neve', want = wet ? ev.weather : null, off = t.comp === 'chuva' || t.comp === 'neve'; if (wet ? t.comp === want && c.parts.pneu.est >= 30 : !off) return go();
    const now = RN.carStats(c, ev.weather).pi, pow = p => { const o = c.parts.pneu; c.parts.pneu = p; const v = RN.carStats(c, ev.weather); c.parts.pneu = o; return v ? v.pi : 0; }, ok = p => P[p.id].slot === 'pneu' && (wet ? P[p.id].comp === want : P[p.id].comp !== 'chuva' && P[p.id].comp !== 'neve') && !RN.fits(c, p) && p.est >= 25;
    const own = K.s.stash.filter(ok).sort((a, b) => pow(b) - pow(a))[0], shop = ['esporte', 'rua'].map(k => 'pn-' + k + '-' + t.aro), nid = wet ? 'pn-' + want + '-' + t.aro : shop.find(i => RN.partFase(i) <= K.s.prog.fase && P[i].price <= K.s.cash) || shop[1], n = P[nid], np = { id: nid, est: 100, teto: 100 }, nm = p => RN.compounds[P[p.id].comp].name.toLowerCase();
    const gn = own ? pow(own) - now : 0, gb = pow(np) - now, O = [], sg = v => (v > 0 ? '+' : '') + v + ' de potência'; if (gn > 0) O.push({ t: 'Usar o pneu de ' + nm(own) + ' que você já tem', s: own.est + '% de borracha · ' + sg(gn), main: 1, fn() { K.install(c, own); RN.emit('wrench'); RN.save.write(); go(); } });
    if (gb > 0 && (!own || gb > gn + 12)) O.push({ t: 'Comprar e montar ' + n.name.toLowerCase(), s: RN.brl(n.price) + (K.s.cash - n.price < ev.stake ? ' · falta dinheiro' : ' · ' + sg(gb)), main: !O.length, dis: K.s.cash - n.price < ev.stake, fn() { const p = K.buyNew('part', nid); if (p) { K.install(c, p); RN.emit('wrench'); RN.save.write(); } go(); } });
    if (!O.length) return go(); O.push({ t: 'Correr com o pneu de ' + nm(c.parts.pneu), s: wet ? 'Você perde curva e freio. Coragem.' : 'Gasta muito mais rápido no seco.', fn: go });
    ask(ev.weather === 'neve' ? 'Vai nevar. Trocar o pneu?' : ev.weather === 'chuva' ? 'Vai chover. Trocar o pneu?' : 'Pista seca. Tirar o pneu de ' + nm(c.parts.pneu) + '?', `${RN.tracksData[ev.track].name}. Seu carro está com <b>${now}</b> de potência nesse clima. O pneu tirado volta para a prateleira.`, O);
  }
  /* tela cheia no computador */
  function full() { try { if (document.fullscreenElement) document.exitFullscreen(); else { const p = document.documentElement.requestFullscreen(); if (p && p.catch) p.catch(() => {}); } } catch (e) { /* bloqueado pelo navegador */ } }
  /* controle nos menus: anda pelos botões visíveis e confirma com A */
  RN.on('pad', k => {
    if (k === 'pause') { pause(); return; } if (GS.screen === 'race' && !GS.paused) { if (k === 'ok' && document.body.classList.contains('drag')) dragPress(); return; } if (GS.screen === 'countdown' && !GS.paused) return;
    if (line) { if (k === 'ok') line(); return; } const root = $('ask').classList.contains('on') ? $('ask') : $('slots').classList.contains('on') ? $('slots') : GS.paused ? $('pau') : $({ menu: 'menu', garage: 'gar', finish: 'fin', cine: 'cin' }[GS.screen] || 'stage');
    if (k === 'back') { if ($('ask').classList.contains('on')) askEnd(); else if (GS.screen === 'garage' && RN.phone.view.app !== 'start') RN.phone.back(); else if (root === $('slots')) refreshMenu(); return; }
    const L = [...root.querySelectorAll('button:not(:disabled),input')].filter(b => b.offsetParent && getComputedStyle(b).visibility !== 'hidden'), cur = document.activeElement; if (!L.length) return; if (k === 'ok') { (L.includes(cur) ? cur : L.find(b => b.classList.contains('cta')) || L[0]).click(); return; }
    const dir = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[k]; if (!dir) return; if (!L.includes(cur)) { L[0].focus(); return; } const c = b => { const q = b.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; }, o = c(cur); let best = null, bd = 1e9;
    for (const b of L) { if (b === cur) continue; const q = c(b), f = (q[0] - o[0]) * dir[0] + (q[1] - o[1]) * dir[1], s = Math.abs((q[0] - o[0]) * dir[1]) + Math.abs((q[1] - o[1]) * dir[0]); if (f > 4 && f + s * 2.2 < bd) { bd = f + s * 2.2; best = b; } } if (best) { best.focus(); best.scrollIntoView({ block: 'nearest' }); }
  });
  function careerRace(ev) { if (!ev.tyre && !ev.drag) { ev.tyre = 1; tyreAsk(ev, () => careerRace(ev)); return; } event = ev; RN.audio.start(); fullscreen(); if (ev.boss && !ev.seen) { ev.seen = 1; scene('b' + ev.boss, () => careerRace(ev)); return; } if (ev.drag) { busy('Alinhando na faixa…', () => { load(ev.track, ev.time, ev.weather); const q = RN.rivalById(ev.rival), st = RN.statsFromPI(ev.pi, 'limpo'); if (ev.boss && !ev.score) ev.score = [0, 0]; begin({ drag: true, seed: ev.seed + (ev.score ? (ev.score[0] + ev.score[1]) * 7 : 0), skill: ev.skill, dist: 400, player: K.playerEntry(ev), rival: K.entry(q.name, q.car, q.color, st, .9, .5, {}, q.color) }); GS.screen = 'race'; RN.hud.screen('race'); dragStart(q); $('restart').textContent = 'Abandonar duelo'; }); return; }
    busy('Fechando a rua…', () => { load(ev.track, ev.time, ev.weather); begin({ laps: ev.laps, mode: ev.mode, need: ev.need, head: ev.head, endAt: ev.endAt, seed: ev.seed, cops: ev.cops, cash: RN.classData[ev.cls].cash, rivals: K.lineup(ev), player: K.playerEntry(ev) }); go(); }); }
  const pick = a => a[Math.random() * a.length | 0]; let quickOpts = null;
  function quickRace(again) {
    if (!again || !quickOpts) { const t = pick(Object.keys(RN.tracksData).filter(k => !RN.tracksData[k].drag && k !== 'coroa')), D = RN.tracksData[t], id = pick(['kuro200', 'k3', 'valkyrie', 'vipera']), w = pick(D.weathers), st = RN.statsFromPI(430, w); st.nitroCap = 1.2; quickOpts = { t, time: pick(D.times), w, player: { name: 'Você', carData: { id, name: RN.garageCars[id].name, stats: st, shape: RN.garageCars[id].shape }, color: 0x0796d8, glow: 0x00e5ff } }; }
    event = null; RN.audio.start(); fullscreen(); const q = quickOpts; busy('Fechando a rua…', () => { load(q.t, q.time, q.w); begin({ laps: 2, cops: 2, rivals: quickFoes(q.w), player: q.player }); go(); });
  }
  const quickFoes = w => { const sv = RN.save.local(); if (sv && sv.set && RN.levels[sv.set.level]) RN.level = RN.levels[sv.set.level]; const L = RN.roster.slice().sort(() => Math.random() - .5).slice(0, 5); return L.map((q, i) => { const st = RN.statsFromPI(400 + q.t.pi + 18 - i * 10, w); return K.entry(q.name, q.car, q.color, st, q.t.skill, q.t.wits, Object.assign({}, q.t, { pace: RN.level.pace[2] - RN.level.gap * i }), q.color); }); };

  /* ---------- arrancada ---------- */
  const polar = (a, r) => { const t = (-140 + a * 280) * Math.PI / 180; return [Math.sin(t) * r, -Math.cos(t) * r]; }, arc = (a, b, r) => { const p = polar(a, r), q = polar(b, r); return `M${p[0].toFixed(1)} ${p[1].toFixed(1)}A${r} ${r} 0 0 1 ${q[0].toFixed(1)} ${q[1].toFixed(1)}`; };
  function dragStart(q) {
    const Z = RN.dragZones(GS.race.player.stats, 1); const sc = event && event.score; $('dn1').textContent = sc ? 'Você ' + sc[0] : 'Você'; $('dn2').textContent = sc ? q.name + ' ' + sc[1] : q.name; $('dbt').textContent = 'LARGAR'; $('dhi').textContent = 'Espere a luz verde e largue com o ponteiro no verde'; let h = ''; for (let i = 0; i <= 10; i++) { const a = polar(i / 10, 100), b = polar(i / 10, 86); h += `<path d="M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}" stroke="#fff" stroke-width="${i % 5 ? 2 : 4}" opacity=".85"/>`; } $('dk').innerHTML = h;
    zones(Z.launch); RN.hud.banner(sc && sc[0] + sc[1] ? 'PLACAR ' + sc[0] + ' x ' + sc[1] : q.name.toUpperCase() + '  400 metros', '#fff', false, 1.4);
  }
  const zones = (z, good, top) => { $('dz').innerHTML = (good ? `<path d="${arc(good, top, 92)}" fill="none" stroke="#ffc21a" stroke-width="24"/>` : `<path d="${arc(.50, .88, 92)}" fill="none" stroke="#ffc21a" stroke-width="24"/>`) + `<path d="${arc(z[0], z[1], 92)}" fill="none" stroke="#3dff7d" stroke-width="26"/>` + `<path d="${arc(good ? top : .97, 1, 92)}" fill="none" stroke="#ff2e44" stroke-width="24"/>`; };
  function dragHud() {
    const r = GS.race, c = r.player, d = c.dr, L = $('dli').children; for (let i = 0; i < 4; i++) L[i].className = d.foul ? 'r' : i < 3 ? (r.stage > i && r.stage < 4 ? 'y' : '') : r.stage === 4 ? 'g' : '';
    $('dnd').setAttribute('transform', 'rotate(' + (-140 + RN.clamp(d.rpm + Math.sin(performance.now() * .061) * .005 * (.4 + d.rpm), 0, 1.03) * 280).toFixed(1) + ')'); $('dg').textContent = d.gone ? d.gear : 'N'; $('dv').textContent = Math.round(c.speed * RN.tuning.kmh) + ' km/h'; $('dp1').style.width = Math.min(100, c.progress / r.goal * 100) + '%'; $('dp2').style.width = Math.min(100, r.cars[1].progress / r.goal * 100) + '%';
    if (d.gone && r.zoned !== d.gear && d.gear < c.stats.gears) { r.zoned = d.gear; const Z = RN.dragZones(c.stats, d.gear, d.z[d.gear]); zones(Z.shift, Z.good, Z.top); $('dbt').textContent = 'MARCHA'; $('dhi').textContent = 'Troque a marcha com o ponteiro no verde'; } if (d.gear > 2 || c.finished) $('dhi').textContent = ''; $('dbt').style.opacity = d.gone && d.gear >= c.stats.gears ? .4 : 1;
  }
  function dragPress() { const r = GS.race; if (!r || !r.drag || GS.paused || GS.screen !== 'race') return; RN.modes.arrancada.press(r); const b = $('dbt'); b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 90); vib(18); }
  RN.on('dragMsg', e => { RN.hud.banner(e.t, ['#ff5c6e', '#ffd166', '#5dff9b'][e.k], false, .8); });
  RN.on('dragEnd', e => { if (!e.car.isPlayer || GS.race.ended) return; GS.race.ended = 1; const w = GS.race.winner === e.car; RN.hud.banner(w ? 'GANHOU!' : 'PERDEU', w ? '#5dff9b' : '#ff5c6e', true, 1.8); endT = 2.4; });

  /* ---------- cenas com o King ---------- */
  const face = w => (w === 'King' || w === 'Íris' ? RN.bigPortrait(w) : RN.portrait((RN.roster.find(q => q.name === w) || { id: 'tonho' }).id, w === 'Tonho' ? '#22b573' : undefined)); let line = null, whoK = '', typing = 0;
  function scene(id, done) {
    const L = RN.kingScenes[id]; if (!L) { if (done) done(); return; } const E = $('sce'), K1 = $('sck'), I1 = $('sci'); let i = -1, full = ''; if (!I1.firstChild) I1.innerHTML = RN.bigPortrait('Íris'); const left = L.filter(q => q[0] !== 'Íris' && q[0] !== '@').map(q => q[0]); I1.hidden = !L.some(q => q[0] === 'Íris'); K1.hidden = !left.length;
    const put = w => { if (w && w !== whoK) { whoK = w; K1.innerHTML = face(w); K1.classList.toggle('sm', w !== 'King'); } }; put(left[0]);
    const show = () => { const [w, t] = L[i]; clearInterval(typing); E.classList.toggle('tt', w === '@'); if (w === '@') { $('stn').textContent = 'FASE ' + t; $('stt').textContent = RN.fases[t].name; $('stb').textContent = RN.fases[t].blurb; full = ''; return; } if (w !== 'Íris') put(w); E.classList.toggle('lat', w !== 'Íris' && w !== 'King'); E.classList.toggle('irs', w === 'Íris'); E.classList.toggle('kgs', w === 'King'); $('scn').textContent = w; $('sct').textContent = full = t; K1.classList.toggle('sp', w !== 'Íris'); I1.classList.toggle('sp', w === 'Íris'); RN.emit('type'); };
    line = () => { if (++i < L.length) show(); else { E.classList.remove('on', 'tt'); line = null; if (done) done(); } }; E.classList.add('on'); line();
  }
  function playQueue() { const q = K.s.queue; if (!q.length || line || GS.screen !== 'garage' || RN.phone.view.app === 'start') return; const id = q.shift(); RN.save.write(); scene(id, playQueue); }

  function go() { GS.screen = 'countdown'; RN.hud.screen('race'); $('restart').textContent = event ? 'Abandonar racha' : 'Recomeçar'; const D = RN.tracksData[loaded.split(',')[0]], e = view.env; RN.hud.banner(D.name.toUpperCase() + '  ' + RN.weathers[e.weather].toLowerCase(), '#fff', false, .9); }

  function finishRace(quit) {
    const race = GS.race, p = race.player; ending = false;
    if (race.drag && event.score && !quit) { event.score[race.winner === p ? 0 : 1]++; if (Math.max(...event.score) < 2) { endT = 0; careerRace(event); return; } }
    if (race.drag) { const w = !quit && (event.score ? event.score[0] > 1 : race.winner === p), bad = Math.max(0, p.dr.shifts - p.dr.perfect), out = K.settleDrag(event, { win: w, time: p.finishTime || 99, bad: Math.min(3, bad) }); RN.save.write(); GS.screen = 'finish'; GS.paused = false; document.body.classList.remove('paused'); if (event.score) out.sc = event.score; RN.hud.finishDrag(race, out, w); $('again').textContent = 'PRA GARAGEM'; askRetry(!w); RN.hud.screen('finish'); endT = 0; $('again').focus({ preventScroll: true }); return; } if (quit) { race.order = race.order.filter(c => c !== p).concat(p); p.place = 6; }
    p.place = race.order.indexOf(p) + 1; if ((race.caught || quit) && event && event.boss) p.place = Math.max(2, p.place); let out = null; if (event) { out = K.settle(event, { place: p.place, cash: p.cash, minHp: p.minHp, wrecks: p.wrecks, walls, gap: p.finishTime && race.order[0].finishTime ? Math.max(0, p.finishTime - race.order[0].finishTime) : 20, busted, best: p.lapTimes.length ? Math.min(...p.lapTimes) : 0 }); out.isBoss = !!event.boss; ending = !!out.ending; RN.save.write(); }
    RN.hud.finish(race, out); $('again').textContent = ending ? 'PEGAR A CHAVE' : event ? 'PRA GARAGEM' : 'OUTRO RACHA'; askRetry(!!event && p.place > 1); GS.screen = 'finish'; GS.paused = false; document.body.classList.remove('paused'); RN.hud.screen('finish'); endT = 0; $('again').focus({ preventScroll: true });
  }

  /* perdeu? corre de novo sem passar pela garagem */
  function rematch() { if (!event) return null; const e = event.boss ? K.bossEvent(event.boss) : event.drag ? K.dragEvent(event.cls) : K.s.events.find(x => x.track === event.track); return e && !K.canRace(e) ? e : null; }
  const askRetry = lost => { const e = lost && rematch(); $('retry').hidden = !e; $('retry').onclick = () => { if (e) careerRace(e); }; };

  /* ---------- final do jogo ---------- */
  function finaleStart() {
    GS.screen = 'cine'; RN.hud.screen('cine'); $('cin').className = 'key'; GS.race.partyOn = true; const G = RN.garageCars.soberano, st = RN.statsFromPI(700, 'limpo'); st.mass = G.kg / 1120;
    scene('win', () => busy('A orla, de manhã cedo…', () => RN.finale.start({ load, begin, view, entry: { name: 'Você', carData: { id: 'soberano', name: G.name, stats: st, shape: G.shape }, color: RN.king.color, glow: 0xffc861 } }, K, () => busy('Abrindo a garagem…', () => openGarage('home')))));
  }

  /* ---------- dicas na primeira corrida ---------- */
  const TIPS = [['Arraste o dedo no lado esquerdo para virar', 'Vire com as setas ou A e D'], ['O carro acelera sozinho. Freie antes da curva', 'O carro acelera sozinho. S ou seta para baixo freia'], ['Rampa azul: passe por cima para voar', 'Rampa azul: passe por cima para voar'], ['Nitro na reta, com o carro alinhado', 'Nitro na reta: tecla Shift'], ['Tiro: aponte para o carro da frente e aperte', 'Tiro: aponte para o carro da frente e aperte E']]; let tipN = -1;
  function tips() { const r = GS.race, on = event && !event.boss && !event.drag && K.s.stats.races === 0 && GS.screen === 'race', n = on ? Math.floor((r.time - 1.5) / 6.5) : -1, k = n >= 0 && n < TIPS.length && (r.time - 1.5) % 6.5 < 5 ? n : -1; if (k === tipN) return; tipN = k; const e = $('tip'); e.classList.toggle('on', k >= 0); if (k >= 0) e.textContent = TIPS[k][RN.input.touched || !document.body.classList.contains('pc') ? 0 : 1]; }

  /* ---------- telas ---------- */
  function menu() { busy('Fechando a rua…', () => { load('docas', 'noite', 'limpo'); begin({ attract: true }); GS.screen = 'menu'; RN.hud.screen('menu'); refreshMenu(); }); }
  function refreshMenu() {
    const s = RN.save.local(), any = RN.save.any(), f = s && s.prog && (s.prog.k === 18 ? s.prog.fase : 0); $('go').textContent = s ? 'CONTINUAR' : 'JOGAR'; $('renew').hidden = !any; $('slots').classList.remove('on');
    $('mfase').textContent = !s ? RN.LAST + ' fases até o King.' : !f ? 'Sua carreira está guardada. Agora com ' + RN.LAST + ' fases.' : f > RN.LAST ? 'Rei da rua. As ' + RN.LAST + ' fases vencidas.' : 'Vaga ' + RN.save.slot + ' · Fase ' + f + ' de ' + RN.LAST + ': ' + RN.fases[f].name;
  }
  /* ---------- as três vagas ---------- */
  let del = 0; const hours = t => (t >= 3600 ? Math.floor(t / 3600) + ' h ' : '') + Math.floor(t % 3600 / 60) + ' min';
  function slots() {
    const box = $('slo'); box.innerHTML = [1, 2, 3].map(i => { const s = RN.save.local(i); if (!s) return `<article class="slt vz"><small>Vaga ${i}</small><p>Vazia</p><button class="cta" data-s="${i}">NOVA</button></article>`;
      const p = s.prog || {}, k = p.k === 18, f = k ? p.fase : 0, c = s.cars.find(q => q.u === s.active), pc = k ? RN.progress.percent(p) : 0;
      return `<article class="slt${i === RN.save.slot ? ' cur' : ''}"><small>Vaga ${i} · dia ${s.day}</small>${RN.phone.card(s)}<h3>${!f ? 'Carreira antiga' : f > RN.LAST ? 'Rei da rua' : 'Fase ' + f + ' de ' + RN.LAST}</h3><p>${!f ? 'Será convertida para as 18 fases' : f > RN.LAST ? 'Jogo vencido' : RN.fases[f].name}</p><div class="pbar" role="img" aria-label="${pc}% da carreira"><i style="width:${pc}%"></i><b>${pc}%</b></div><dl><dt>Dinheiro</dt><dd>${RN.brl(s.cash)}</dd><dt>Carro</dt><dd>${c ? RN.garageCars[c.id].name : 'nenhum'}</dd><dt>Vitórias</dt><dd>${s.stats.wins} de ${s.stats.races}</dd><dt>Tempo na pista</dt><dd>${hours(s.stats.time || 0)}</dd></dl><div class="sbt"><button class="cta" data-s="${i}">JOGAR</button><button class="sub${del === i ? ' hot' : ''}" data-x="${i}">${del === i ? 'Apagar mesmo?' : 'Apagar'}</button></div></article>`; }).join(''); RN.phone.develop(box);
    $('slots').classList.add('on');
  }
  function openGarage(app) { if (!garage) garage = RN.createGarage(); RN.audio.start(); GS.screen = 'garage'; GS.paused = false; dim = 0; RN.applyEnv(garage.env); RN.hud.screen('garage'); RN.phone.show(app); garage.set(K.s.cars, K.s.active); setTimeout(playQueue, 350); }
  /* antes de começar do zero, espera a resposta da conta: pode haver uma carreira guardada lá */
  function career(i) {
    if (i) RN.save.use(i); fullscreen(); RN.audio.start(); $('slots').classList.remove('on'); const l = $('load'); l.textContent = 'Procurando sua carreira…'; document.body.classList.remove('ready');
    RN.save.ready(RN.save.local() ? 1200 : 7000).then(() => { if (!K.load(RN.save.local())) K.fresh(); RN.save.write(); busy('Abrindo a garagem…', () => openGarage(!K.s.start ? 'start' : K.s.cars.length ? 'home' : 'used')); });
  }
  let sv = 0; RN.on('saved', w => { const e = $('saved'); e.textContent = w === 'conta' ? 'Progresso salvo na sua conta' : 'Progresso salvo'; e.classList.add('on'); clearTimeout(sv); sv = setTimeout(() => e.classList.remove('on'), 1800); });

  function pause(on) { if (GS.screen !== 'countdown' && GS.screen !== 'race') return; GS.paused = on === undefined ? !GS.paused : on; document.body.classList.toggle('paused', GS.paused); RN.input.clear(); if (GS.paused) $('resume').focus({ preventScroll: true }); }
  function mute() { RN.audio.mute(!GS.muted); document.body.classList.toggle('muted', GS.muted); $('bmute').setAttribute('aria-pressed', String(GS.muted)); $('bmute').setAttribute('aria-label', GS.muted ? 'Ligar som' : 'Desligar som'); }
  function camMode() { GS.cameraMode = GS.cameraMode === 'fixa' ? 'segue' : 'fixa'; $('bcam').textContent = 'Câmera: ' + (GS.cameraMode === 'fixa' ? 'fixa' : 'segue a rua'); }

  /* ---------- quadro ---------- */
  function advance(dt) {
    const race = GS.race, inp = RN.input.read(); acc += dt; let n = 0;
    while (acc >= DT && n < 10) { mode().step(race, DT, inp); acc -= DT; n++; if (race.player.nitroT > 0 || race.player.nitro < RN.tuning.nitroMin) RN.input.usedNitro(); }
    if (n) RN.input.usedNitro(); if (n === 10) acc = 0; if (race.partyOn) race.partyAge += dt;
    if (GS.screen === 'countdown' && race.phase === 'race') GS.screen = 'race'; if (event && GS.screen === 'race' && K.s) K.s.stats.time = (K.s.stats.time || 0) + dt;
    for (const c of race.all) { if (c.off) continue; const q = c.party ? 0 : acc; c.ry = c.air ? c.y + c.vy * q : c.y; c.rx = c.x + c.vx * q; c.rz = c.z + c.vz * q; c.rh = c.h + c.yaw * q; }
  }
  let shotF = null;
  function render(dt) {
    const race = GS.race, p = race.player, U = RN.U; U.uTime.value += dt; const f = race.attract && GS.screen !== 'cine' ? race.order[Math.floor(U.uTime.value / 9) % 3] : p; if (race.attract && GS.screen !== 'cine' && shotF !== f) { view.resetCam(); shotF = f; dim = .15; }
    view.camera(f, dt, GS.screen === 'cine' && race.attract ? 'cine' : race.drag ? 'drag' : race.attract ? 'menu' : race.partyOn && (p.party || endT < 1.6) ? 'finish' : race.phase === 'countdown' ? 'grid' : 'race', RN.clamp((race.count - .9) / 2.2, 0, 1));
    const pm = view.people.material.uniforms; pm.uRush.value += ((race.partyOn && race.partyAge > .8 ? 1 : 0) - pm.uRush.value) * Math.min(1, dt * .8); pm.uHype.value = race.partyOn ? 1.25 : race.phase === 'countdown' ? .9 : .5;
    view.cars(race, dt); view.fx.update(race, dt, U.uTime.value, { x: view.C.x, z: view.C.z, r: 125 });
    nitroFx += ((p.nitroT > 0 && !race.attract ? 1 : 0) - nitroFx) * Math.min(1, dt * 7); hurt = Math.max(0, hurt - dt * 2.4); dim = Math.min(1, dim + dt * 2.2); view.draw({ nitro: nitroFx, hurt, dim });
  }
  function renderGarage(dt) { const p = document.body.dataset.panel; dim = Math.min(1, dim + dt * 2.5); garage.update(dt, W, H, p ? .22 : 0); view.draw({ scene: garage.scene, cam: garage.cam, env: garage.env, nitro: 0, hurt: 0, dim }); }
  function frame(now) {
    requestAnimationFrame(frame); if (manual) return; RN.input.readPad(); const ms = now - last; last = now; if (ms <= 0 || !document.body.classList.contains('ready')) return; const dt = Math.min(ms / 1000, 1 / 14);
    if (GS.screen === 'garage') { view.tune(ms); renderGarage(dt); RN.audio.beat(dt, .05); }
    else if (GS.screen === 'cine') { advance(dt); if (RN.finale.on) { if (RN.finale.update(dt)) dim = .1; RN.audio.anthem(dt, $('cin').className === 'end'); } else RN.audio.beat(dt, .08); render(dt); }
    else if (GS.race && !GS.paused) {
      advance(dt); if (GS.screen !== 'menu') { if (GS.race.drag) dragHud(); else RN.hud.update(GS.race); tips(); view.tune(ms); } RN.hud.tick(dt); if (endT > 0 && (endT -= dt) <= 0) finishRace(); render(dt); if (GS.race.partyOn) RN.audio.beat(dt, .20, true);
    }
    if (GS.race) RN.audio.update(GS.race, GS.screen !== 'menu' && GS.screen !== 'cine' && GS.screen !== 'garage' && !GS.paused);
  }

  async function boot() {
    RN.input.pc(matchMedia('(hover:hover) and (pointer:fine)').matches); layout(); try { await Promise.race([Promise.all([document.fonts.load('italic 900 70px "Big Shoulders Display"'), document.fonts.load('700 20px "Barlow Condensed"')]), new Promise(r => setTimeout(r, 1500))]); } catch (e) { /* usa a fonte de reserva */ }
    try { view = RN.createView($('gl')); RN.booth = RN.createPhotoBooth(view.gl); layout(); load('docas', 'noite', 'limpo'); } catch (e) { console.error(e); $('load').textContent = 'Este navegador não conseguiu abrir o 3D (WebGL). Tente pelo Chrome ou Safari atualizado.'; return; }
    RN.input.bind($('pads')); RN.phone.init({ race: careerRace, change() { if (garage) garage.set(K.s.cars, K.s.active); if (K.s.queue.length && GS.screen === 'garage' && RN.phone.view.app !== 'start') setTimeout(playQueue, 300); } });
    begin({ attract: true }); GS.screen = 'menu'; RN.hud.screen('menu'); refreshMenu();
    $('go').onclick = () => career(false); $('quick').onclick = () => quickRace(); $('renew').onclick = () => { del = 0; slots(); }; $('sback').onclick = () => { del = 0; refreshMenu(); };
    $('slo').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; RN.emit('tap'); if (b.dataset.s) career(+b.dataset.s); else if (del !== +b.dataset.x) { del = +b.dataset.x; slots(); } else { RN.save.remove(del); del = 0; slots(); } });
    $('cskip').onclick = () => RN.finale.skip(); $('cend').onclick = () => { $('cin').className = ''; RN.finale.stop(); };
    $('again').onclick = () => { if (ending) { ending = false; finaleStart(); } else if (event) busy('Abrindo a garagem…', () => openGarage('home')); else quickRace(); }; $('restart').onclick = () => { if (event) finishRace(true); else quickRace(true); }; $('resume').onclick = () => pause(false); $('bpause').onclick = () => pause(); $('bmute').onclick = mute; $('bcam').onclick = camMode; $('ghome').onclick = menu; $('bfull').onclick = $('mfull').onclick = full;
    let gx = null; $('gl').addEventListener('pointerdown', e => { gx = [e.clientX, e.clientY]; }); addEventListener('pointermove', e => { if (gx && GS.screen === 'garage' && garage) { garage.drag(document.body.classList.contains('rot') ? -(e.clientY - gx[1]) : -(e.clientX - gx[0])); gx = [e.clientX, e.clientY]; } }); addEventListener('pointerup', () => { gx = null; });
    addEventListener('keydown', e => { if (e.code === 'KeyP' || e.code === 'Escape') { if (GS.screen === 'garage') { const V = RN.phone.view; if ($('ask').classList.contains('on')) askEnd(); else if (V.app !== 'start' && !line) RN.phone.back(); } else if ($('slots').classList.contains('on')) refreshMenu(); else pause(); } else if (e.code === 'KeyF' && !e.repeat) full(); else if (e.code === 'KeyM') mute(); else if (e.code === 'KeyC') camMode(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); }); $('gl').addEventListener('webglcontextlost', e => { e.preventDefault(); pause(true); });
    RN.save.start(); RN.save.ready(9000).then(() => { if (GS.screen === 'menu') refreshMenu(); });
    $('sce').onclick = () => { if (line) line(); }; const db = $('dbt'); db.addEventListener('touchstart', e => { e.preventDefault(); dragPress(); }, { passive: false }); db.addEventListener('mousedown', dragPress); $('drg').addEventListener('touchstart', e => { if (e.target !== db && e.target.closest('#drg') && e.touches[0]) { e.preventDefault(); dragPress(); } }, { passive: false }); addEventListener('keydown', e => { if (!e.repeat && ['Space', 'KeyE', 'ArrowUp', 'KeyW'].includes(e.code) && document.body.classList.contains('drag')) { e.preventDefault(); dragPress(); } if (line && (e.code === 'Space' || e.code === 'Enter')) line(); });
    document.body.classList.add('ready'); last = performance.now(); requestAnimationFrame(frame);
    RN.debug = { view, get garage() { return garage; }, advance, render, renderGarage, careerRace, quickRace, openGarage, career, load, begin, go, finishRace, scene, finaleStart, tips, setDim(v) { dim = v; }, dragHud, dragPress, get line() { return line; }, manual(v) { manual = v; } };
  }
  boot();
})(window.RN);
;