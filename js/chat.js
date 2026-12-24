// Mensagens do celular: o que cada contato responde ao que o jogador escreve. Regras simples por assunto, sem tela e sem internet.
(() => {
  const K = SKI;
  const plain = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/(.)\1{2,}/g, '$1$1').replace(/[^a-z0-9?! ]/g, ' ').replace(/\s+/g, ' ').trim();
  // Assuntos em ordem: vale o primeiro que casar. O texto chega sem acento e em minúsculas
  const TOPICS = [
    ['embora', /\b(vai embora|pode ir (embora|pra casa|para casa)|volta pra (tua|sua) casa|quero (esquiar|descer|ficar) sozinh|me deixa sozinh|para de me seguir|nao vem|nao precisa vir)\b/],
    ['minhacasa', /\b(vou|to indo|posso ir|quero ir|passo|chego|indo)\b.*\b(ai|sua casa|tua casa|te ver|visitar|na casa)\b|\b(onde (voce|vc|tu|ce) mora|sua casa|tua casa|visitar)\b/],
    ['onde', /\b(cade|onde|ta vindo|esta vindo|vem vindo|demora|demorando|chegou|falta muito|ja vem|to esperando|estou esperando|ta chegando|ta longe)\b/],
    ['medo', /\b(medo|nervos[oa]|assustad[oa]|perigos[oa])\b/],
    ['queda', /\b(cai|caindo|tombo|machuquei|machucad[oa]|quebrei|perna|gesso|hospital|ambulancia|bati|batida|doi|doendo|dor)\b/],
    ['piscina', /\b(piscina|nadar|nadando|mergulh\w*|banheira)\b/],
    ['jogos', /\b(sinuca|fliperama|videogame|video game|bilhar|jogar)\b/],
    ['moto', /\b(moto|motinha|motoneve|snowmobile)\b/],
    ['convite', /\b(vem|vir|venha|venham|bora|vamos|vamo|cola|colar|partiu|junto|juntos|juntas|comigo|esquiar|descer|convid\w*|chamando|aparece|encontra|encontrar|quer (vir|ir|esquiar|descer))\b/],
    ['natal', /\b(natal|papai noel|presente|ano novo|reveillon)\b/],
    ['grana', /\b(dinheiro|grana|mesada|empresta|pix|money|compra pra mim|to sem|pobre|ric[oa])\b/],
    ['loja', /\b(comprei|comprar|loja|roupa|jaqueta|capacete|prancha|equipamento|esquis? nov\w*)\b/],
    ['manobra', /\b(manobra|mortal|giro|parafuso|360|pulei|pulo|salto|rampa|bandeira|medalha|ouro|recorde|ganhei)\b/],
    ['pista', /\b(pista|verde|azul|vermelha|preta|montanha|descida)\b/],
    ['foto', /\b(foto|selfie|video|filmei|filmar)\b/],
    ['fome', /\b(fome|comer|comida|jantar|almoc\w+|lanche|bolo|chocolate|pastel|coxinha|pizza|cafe)\b/],
    ['frio', /\b(frio|gelad[oa]|congel\w+|neve|nevando|tempo|clima)\b/],
    ['sono', /\b(sono|dormir|cansad[oa]|cama|preguica)\b/],
    ['carinho', /\b(te amo|amo (voce|vc)|gosto de (voce|vc)|saudade\w*|lind[oa]|beijo\w*|bjs?|abraco\w*|amor|fof[oa]|melhor (amigo|mae|pai|namorada))\b/],
    ['nome', /\b(meu nome|como eu (me )?chamo|quem sou eu)\b/],
    ['quem', /\b(quem e (voce|vc)|qual (e )?(o )?(seu|teu) nome|(seu|teu) nome)\b/],
    ['piada', /\b(piada|me faz rir|conta (uma|algo)|charada)\b/],
    ['fazendo', /\b(fazendo|faz ai|ta onde|que ta rolando|novidade\w*|conta as novas)\b/],
    ['tudobem', /\b(tudo bem|td bem|tudo bom|como (voce|vc|ce) (ta|esta|vai)|como vai|beleza\?|blz\?|de boa\?|suave\?)/],
    ['triste', /\b(triste|chatead[oa]|chorando|sozinh[oa]|mal hoje)\b/],
    ['raiva', /\b(chat[oa]|burr[oa]|idiota|feio|feia|ruim|odeio|raiva|besta|bobo|boba|otari[oa])\b/],
    ['desculpa', /\b(desculpa|foi mal|perdao)\b/],
    ['obrigado', /\b(obrigad[oa]|valeu|vlw|brigad[oa]|agradec\w+|tmj)\b/],
    ['tchau', /\b(tchau|falou|ate (mais|logo|amanha|ja)|fui|flw|boa noite|depois a gente)\b/],
    ['oi', /^(oi+e?|ola|e ai|eai|eae|opa|alo|hey|hello|salve|fala|bom dia|boa tarde)\b/],
    ['riso', /(k{2,}|(ha){2,}|(rs){1,}|(hua)+|\blol\b)/],
    ['sim', /^(sim|s|claro|quero|pode|pode ser|aham|isso|com certeza|ok|okay|beleza|blz|fechado|ta|ta bom|manda|demorou|show|top|legal|bom)\b/],
    ['nao', /^(nao|n|nem|nunca|agora nao|hoje nao|depois)\b/],
  ];
  const topic = text => { const p = plain(text); return (TOPICS.find(([, re]) => re.test(p)) || [/\?/.test(text) ? 'pergunta' : 'outro'])[0]; };

  // {n} vira o nome do jogador. "quer" no fim guarda uma pergunta: se a resposta for sim, a pessoa vem
  const SAY = {
    leo: {
      vem: ['Bora!! Tô calçando os esquis, chego em uns segundos', 'Partiu! Me espera aí que eu tô descendo o morro', 'Demorou! Já tô saindo de casa'], vindo: ['Calma, mano, tô chegando! Falta pouquinho', 'Tô na metade do caminho já'], aqui: ['Ué, tô do teu lado! Olha aqui', 'Já tô aqui contigo, kkkk'], longe: ['Tô em casa. Me chama que eu vou aí!', 'Tô aqui no sofá. Quer que eu vá esquiar contigo?|quer'],
      embora: ['Suave, vou pra casa então. Me chama depois!'], emboraNao: ['Mas eu nem fui aí, kkkk'], minhacasa: ['Cola aqui! Marca minha casa no mapa que a moto fica te esperando na volta', 'Vem! Tem batalha no fliperama te esperando'],
      medo: ['Relaxa, {n}. Começa pela verde que é tranquila', 'Vai de boa, freia nas curvas que dá certo'], queda: ['Eita! Tá inteiro? Descansa a perna um pouco', 'Kkkk foi feio, mas acontece com todo mundo. Tá bem mesmo?', 'Mano, cuidado com as árvores!'], piscina: ['Piscina no meio da neve, que vida boa! Já mergulhou hoje?', 'Bora ver quem atravessa nadando mais rápido'], jogos: ['Na sinuca eu ganho de você de olho fechado', 'Vem aqui em casa que eu te desafio na sinuca'], moto: ['A minha moto é a preta, a mais bonita da montanha', 'Subir de moto e descer de esqui: dia perfeito'],
      natal: ['Feliz Natal, {n}! Pedi um esqui novo, tomara que venha', 'Natal na neve é bom demais!'], grana: ['Tô liso, mano. Faz manobra que dá dinheiro', 'Pede pro teu pai, kkkk'], loja: ['Mostra aí! Aposto que ficou estiloso', 'Tem coisa muito irada naquela loja'], manobra: ['Irado! Agora emenda duas diferentes no mesmo salto, paga o dobro', 'Quero ver isso ao vivo!'], pista: ['A preta é a melhor, sem discussão', 'Na vermelha tem umas rampas boas demais'], foto: ['Manda no grupo! Ficou boa?', 'Faz uma foto no meio do mortal, fica irado'], fome: ['O pastel do Seu Zé é imbatível', 'Agora deu fome em mim também'], frio: ['Tá frio mas tá perfeito pra esquiar', 'Põe a luva, senão congela a mão'], sono: ['Dorme nada! Só mais uma descida', 'Descansa aí, campeão'],
      carinho: ['Você é meu melhor amigo, {n}. Tamo junto!', 'Valeu, mano! Tamo junto sempre'], nome: ['{n}, ué! Bateu a cabeça? kkkk'], quem: ['É o Léo, teu melhor amigo! Esqueceu?'], piada: ['O que o esqui falou pra neve? Tô caidinho por você, kkkk', 'Por que o boneco de neve não briga? Porque ele tem sangue frio!', 'Qual o cúmulo do esquiador? Descer na conversa dos outros'], fazendo: ['Jogando fliperama. Quer que eu vá aí esquiar?|quer', 'Passando cera nos esquis. Bora descer?|quer'], tudobem: ['Tudo certo! E você, bora descer?', 'De boa! Só faltou neve no meu quintal, kkkk'], triste: ['Que foi, {n}? Quer que eu vá aí?|quer'], raiva: ['Ô, calma! Bora descer uma pista que passa', 'Magoou, hein. Mentira, kkkk'], desculpa: ['Relaxa, tá tudo certo'], obrigado: ['Tamo junto!', 'De nada, mano'], tchau: ['Falou, {n}! Até a próxima descida', 'Flw! Me chama depois'], oi: ['E aí, {n}! Bora esquiar?|quer', 'Fala, {n}! Tudo certo?'], riso: ['Kkkkkk', 'Kkkk para, tô rindo sozinho aqui'], sim: ['Boa!', 'Fechou então'], nao: ['Suave, depois então', 'Beleza, você que sabe'], pergunta: ['Boa pergunta, não faço ideia, kkkk', 'Acho que sim, hein', 'Hmm, me explica melhor isso aí'], outro: ['Sério? Conta mais', 'Kkkk você é figura', 'Entendi. E a neve aí, tá boa?', 'Pode crer'],
    },
    bia: {
      vem: ['Vou sim! Só vou pegar meu snowboard', 'Oba! Me espera, já tô indo', 'Já tô saindo! Não desce sem mim'], vindo: ['Tô quase aí!', 'Calma, já tô chegando pertinho'], aqui: ['Tô do seu lado! Olha pra cá', 'Já cheguei! Tô aqui'], longe: ['Tô em casa. Quer que eu vá aí?|quer', 'Aqui no meu quarto. Me chama que eu vou!'],
      embora: ['Tá bom, vou pra casa. Me chama depois?'], emboraNao: ['Eu tô em casa, ué!'], minhacasa: ['Vem! Marca minha casa no mapa que eu te espero', 'Vou adorar! Minha casa tá no mapa'],
      medo: ['Calma, eu desço com você. Quer que eu vá aí?|quer', 'Vai devagar, {n}, uma curva de cada vez'], queda: ['Ai, não! Você se machucou? Descansa, tá?', 'Fiquei preocupada! Está tudo bem mesmo?', 'Cuidado, {n}! Olha as árvores'], piscina: ['Que delícia! A água tá quentinha?', 'Nadar olhando a neve é a melhor coisa'], jogos: ['Eu ganho de você no fliperama, quer ver?', 'Treina bastante, porque eu tô boa na sinuca'], moto: ['A minha é a roxa! Bora apostar corrida?', 'Vai devagar com essa moto, hein'],
      natal: ['Feliz Natal, {n}! Que bom ter você por perto', 'Já montei a árvore aqui em casa. Ficou linda!'], grana: ['Faz manobra que rende bastante!', 'Tô juntando pra uma prancha nova também'], loja: ['Quero ver como ficou! Manda foto', 'Tem uma jaqueta linda naquela loja'], manobra: ['Uau! Você tá mandando muito bem', 'Faz de novo quando eu estiver aí!'], pista: ['A azul é a minha preferida, dá pra ver a paisagem', 'Na preta eu fecho os olhos, kkkk'], foto: ['Manda! Vou pôr de fundo de tela', 'Tira uma lá de cima, com a montanha atrás'], fome: ['O bolo do Café Mirante é uma delícia. Vamos lá?|quer', 'Chocolate quente agora ia bem, né?'], frio: ['Se agasalha direitinho!', 'Adoro quando tá nevando'], sono: ['Descansa um pouquinho, amanhã tem mais', 'Dorme bem e sonha com neve'],
      carinho: ['Eu também gosto muito de você, {n}!', 'Ai, que fofo! Também tô com saudade'], nome: ['{n}! Meu nome preferido'], quem: ['Sou a Bia, ué! Que pergunta'], piada: ['Sabe o que o pinheiro falou pra neve? Você me deixou de cabelo branco!', 'O que é um pontinho branco na neve? Outro floquinho, kkkk'], fazendo: ['Ouvindo música. Quer que eu vá aí?|quer', 'Desenhando a montanha. E você?'], tudobem: ['Tudo ótimo! E com você, {n}?', 'Tudo bem sim! Melhor agora'], triste: ['Ah, não fica assim. Quer que eu vá aí?|quer'], raiva: ['Ei! Isso não foi legal', 'Respira, {n}. Uma descida resolve'], desculpa: ['Tudo bem, já passou'], obrigado: ['De nada!', 'Imagina!'], tchau: ['Tchau, {n}! Se cuida', 'Até já! Me manda foto'], oi: ['Oi, {n}! Que bom que você apareceu', 'Oiii! Vamos esquiar hoje?|quer'], riso: ['Kkkkk', 'Kkkk você me faz rir'], sim: ['Combinado!', 'Eba!'], nao: ['Tudo bem, fica pra depois', 'Ah, tá bom então'], pergunta: ['Hmm, não sei! O que você acha?', 'Acho que sim!', 'Me explica melhor?'], outro: ['Sério? Me conta mais!', 'Que legal, {n}!', 'Entendi! E como está a neve aí?', 'Haha, adorei'],
    },
    mae: {
      vem: ['Ah, meu amor, meu joelho não deixa. Mas vem aqui em casa que tem bolo!', 'Vai você, meu amor. Depois passa aqui e me conta tudo'], onde: ['Estou em casa, meu amor. Marca no mapa e vem me ver', 'Aqui na cozinha, como sempre!'], minhacasa: ['Vem sim! Vou pôr a mesa', 'Que alegria! Estou te esperando, meu amor'],
      medo: ['Não precisa ter pressa. Vai na pista verde, tá?', 'Se der medo, para e respira. A mamãe confia em você'], queda: ['Meu Deus, {n}! Está doendo? Descansa essa perna', 'Ai, meu coração! Capacete sempre, combinado?'], piscina: ['Se enxuga bem depois, senão pega resfriado!', 'Comeu agora? Espera um pouco para nadar'], jogos: ['Só mais uma partida e vai descansar, hein', 'Joga um pouco, mas depois vai tomar ar'], moto: ['Devagar com essa moto, pelo amor de Deus!', 'Usa o capacete na moto!'],
      natal: ['Feliz Natal, meu amor! A ceia está quase pronta', 'O peru já está no forno. Não se atrasa!'], grana: ['Pede para o seu pai, ele que cuida disso', 'Guarda um pouquinho também, meu amor'], loja: ['É quentinho? O importante é ser quentinho', 'Que bonito! Só não gasta tudo, hein'], manobra: ['De cabeça para baixo?! Nem me conta!', 'Que orgulho! Mas toma cuidado'], pista: ['Vai na verde, que é mais tranquila', 'A preta não, hein? A preta não!'], foto: ['Manda para eu mostrar para as vizinhas!', 'Que lindo! Vou imprimir'], fome: ['Tem bolo de cenoura aqui. Vem comer!', 'Você almoçou direito hoje?'], frio: ['Fecha o casaco e põe o gorro!', 'Leva mais uma blusa, meu amor'], sono: ['Vai descansar, meu amor. Boa noite', 'Dorme cedo que amanhã tem mais'],
      carinho: ['Também te amo muito, {n}!', 'Um beijo bem grande, meu amor'], nome: ['{n}, o nome mais lindo do mundo. Fui eu que escolhi!'], quem: ['É a mamãe! Já esqueceu de mim?'], piada: ['O que é que cai em pé e corre deitado? A chuva!'], fazendo: ['Fazendo um bolo. Vem provar!', 'Vendo a neve pela janela e pensando em você'], tudobem: ['Tudo ótimo, meu amor! E você, está comendo bem?', 'Tudo bem! Só com saudade'], triste: ['Vem cá que a mamãe faz um chocolate quente', 'O que foi, meu amor? Me conta'], raiva: ['Olha a educação, {n}!', 'Isso é jeito de falar?'], desculpa: ['Já passou, meu amor'], obrigado: ['De nada, meu amor!'], tchau: ['Tchau, meu amor! Vai com Deus', 'Beijo! Me liga quando chegar'], oi: ['Oi, meu amor! Tudo bem aí?', 'Oi, {n}! Já comeu?'], riso: ['Hahaha, você é uma figura'], sim: ['Que bom!', 'Está certo, meu amor'], nao: ['Tudo bem, você que sabe', 'Está bem, mas pensa com carinho'], pergunta: ['Não sei, meu amor. Pergunta para o seu pai', 'Acho que sim, mas toma cuidado'], outro: ['Que bom, meu amor!', 'É mesmo? Me conta mais', 'Está bem. Se cuida, hein!'],
    },
    pai: {
      vem: ['Hoje não dá, campeão, estou cuidando da lareira. Vem aqui depois!', 'Estou velho para isso, campeão! Mas quero ver o vídeo'], onde: ['Em casa, perto da lareira. Aparece aqui!', 'Aqui na garagem, arrumando a moto'], minhacasa: ['Vem, campeão! A lareira está acesa', 'Pode vir! A casa está no mapa'],
      medo: ['Olha sempre para onde quer ir, não para a árvore', 'Freia antes da curva, não no meio. Você consegue'], queda: ['Levanta, sacode a neve e segue. Está tudo inteiro?', 'Todo bom esquiador já caiu muito. Descansa e volta'], piscina: ['Quantas voltas você nadou? No meu tempo eu fazia vinte', 'Nadar é o melhor exercício para a perna'], jogos: ['Sinuca é geometria, campeão. Mira na beirada', 'Um dia eu te ensino a minha tacada secreta'], moto: ['Acelera na reta e alivia na curva', 'Cuida bem dessa moto, hein?'],
      natal: ['Feliz Natal, campeão! Tem um presente te esperando', 'Hoje tem ceia. Não chega tarde!'], loja: ['Equipamento bom faz diferença. Boa escolha', 'Compra o que ajuda a virar melhor, essa é a dica'], manobra: ['Esse é o meu campeão!', 'Duas manobras diferentes no mesmo salto pagam o dobro'], pista: ['Começa na azul para aquecer e depois vai na vermelha', 'Na preta, curva larga e paciência'], foto: ['Boa! Manda uma no meio do salto', 'Vou colocar na parede da sala'], fome: ['O pastel do Seu Zé é o melhor da montanha', 'Sua mãe fez bolo. Corre, antes que eu coma tudo'], frio: ['Neve boa hoje, hein? Está no ponto', 'Frio nada, isso é clima de campeão'], sono: ['Descansa, campeão. Músculo cresce dormindo'],
      carinho: ['Também te amo, campeão', 'Tenho muito orgulho de você, {n}'], nome: ['{n}, meu campeão!'], quem: ['É o seu pai, campeão!'], piada: ['Por que o esquiador foi ao banco? Para ver se o saldo caía mais devagar que ele!', 'É pavê ou pra comer? Essa nunca falha!'], fazendo: ['Rachando lenha para a lareira', 'Consertando a moto de neve'], tudobem: ['Tudo certo, campeão! E a neve?', 'Tudo em ordem por aqui'], triste: ['Vem aqui conversar, campeão. A lareira está acesa'], raiva: ['Ei, respeito, campeão', 'Esfria a cabeça na neve e depois a gente conversa'], desculpa: ['Tudo certo, campeão'], obrigado: ['De nada, campeão!'], tchau: ['Até mais, campeão! Juízo', 'Falou! Boa descida'], oi: ['Fala, campeão! Como está a neve?', 'Oi, {n}! Tudo certo?'], riso: ['Hahaha! Puxou o pai'], sim: ['Isso aí!', 'Muito bem'], nao: ['Tudo bem, fica para outra', 'Você que manda'], pergunta: ['Boa pergunta. Acho que sim', 'Pergunta para a sua mãe, ela sabe tudo'], outro: ['Isso aí, campeão!', 'Entendi. E as pistas, como estão?', 'Muito bom!'],
    },
  };
  const last = {}, one = (id, list) => { const free = list.filter(t => t !== last[id]), t = free[Math.floor(Math.random() * free.length)] || list[0]; last[id] = t; return t; };
  const HOUSE = { leo: 'leo', bia: 'bia', mae: 'pais', pai: 'pais' }, asked = {};
  // Resposta de uma pessoa. status: 'aqui', 'vindo' ou 'casa'. Devolve { text, come, go, mark }
  function reply(id, text, { status = 'casa', name = '', allowance } = {}) {
    const S = SAY[id], pal = id === 'leo' || id === 'bia'; let t = topic(text), list, out = {};
    if (asked[id] && t === 'sim') t = 'convite'; asked[id] = false;
    if (t === 'convite') { if (!pal) { list = S.vem; out.mark = HOUSE[id]; } else if (status === 'casa') { list = S.vem; out.come = true; } else list = status === 'vindo' ? S.vindo : S.aqui; }
    else if (t === 'onde' && pal) list = status === 'aqui' ? S.aqui : status === 'vindo' ? S.vindo : S.longe;
    else if (t === 'embora') { if (!pal) list = S.tchau; else if (status === 'casa') list = S.emboraNao; else { list = S.embora; out.go = true; } }
    else if (t === 'minhacasa') { if (pal && status === 'aqui') list = S.aqui; else { list = S.minhacasa; out.mark = HOUSE[id]; } }
    else if (t === 'grana' && id === 'pai') list = [allowance?.() ? 'Está bem, mandei $ 50. O resto você ganha na pista!' : 'De novo? Já ajudei hoje! O resto você ganha na pista'];
    else list = S[t] || S.outro;
    let line = one(id, list); if (line.endsWith('|quer')) { line = line.slice(0, -5); if (pal && status === 'casa') asked[id] = true; }
    out.text = name ? line.replaceAll('{n}', name) : line.replace(/,? \{n\}(?=[,.!?]| |$)/g, '').replace(/^\{n\}[,!]? ?/, '').replaceAll('{n}', 'você'); out.text = out.text[0].toUpperCase() + out.text.slice(1); return out;
  }
  // Conversas guardadas: [minha?, texto, hora]
  const log = id => K.store.get('conversas', {})[id] || [], add = (id, me, text) => { const all = K.store.get('conversas', {}); (all[id] ||= []).push([me ? 1 : 0, String(text).slice(0, 160), Date.now()]); all[id] = all[id].slice(-40); K.store.set('conversas', all); };
  K.chat = { reply, topic, log, add, HOUSE, people: SAY };
})();
