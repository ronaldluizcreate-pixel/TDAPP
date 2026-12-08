const VERB_RULES = [
  {
    verbs: ['comprar', 'adquirir', 'encomendar', 'pedir', 'mercado', 'farmacia', 'farmácia'],
    slug: 'compras',
    titulo: 'Compras',
    cor: '#10B981',
    bgSoft: '#ECFDF5',
    borderSoft: '#A7F3D0',
    icone: 'shopping-bag'
  },
  {
    verbs: ['pagar', 'transferir', 'pix', 'quitar', 'cobrar', 'fatura', 'boleto', 'depositar'],
    slug: 'pagamentos',
    titulo: 'Pagamentos',
    cor: '#F59E0B',
    bgSoft: '#FFFBEB',
    borderSoft: '#FDE68A',
    icone: 'credit-card'
  },
  {
    verbs: ['pesquisar', 'estudar', 'ler', 'buscar', 'investigar', 'aprender', 'revisar', 'ver'],
    slug: 'pesquisas',
    titulo: 'Pesquisas',
    cor: '#3B82F6',
    bgSoft: '#EFF6FF',
    borderSoft: '#BFDBFE',
    icone: 'search'
  },
  {
    verbs: ['programar', 'codar', 'desenvolver', 'criar', 'deployar', 'configurar', 'integrar', 'debugar', 'corrigir'],
    slug: 'programacoes',
    titulo: 'Programações',
    cor: '#8B5CF6',
    bgSoft: '#F5F3FF',
    borderSoft: '#DDD6FE',
    icone: 'code-2'
  },
  {
    verbs: ['ligar', 'mandar', 'enviar', 'responder', 'falar', 'avisar', 'chamar', 'marcar', 'agendar'],
    slug: 'contatos',
    titulo: 'Contatos & Mensagens',
    cor: '#EC4899',
    bgSoft: '#FDF2F8',
    borderSoft: '#FBCFE8',
    icone: 'message-circle'
  },
  {
    verbs: ['consertar', 'arrumar', 'limpar', 'organizar', 'lavar', 'trocar', 'instalar'],
    slug: 'casa-manutencao',
    titulo: 'Manutenção & Casa',
    cor: '#14B8A6',
    bgSoft: '#F0FDFA',
    borderSoft: '#99F6E4',
    icone: 'wrench'
  }
];

const FALLBACK_COLORS = [
  { cor: '#6366F1', bgSoft: '#EEF2FF', borderSoft: '#C7D2FE', icone: 'bookmark' },
  { cor: '#F97316', bgSoft: '#FFF7ED', borderSoft: '#FED7AA', icone: 'zap' },
  { cor: '#06B6D4', bgSoft: '#ECFEFF', borderSoft: '#A5F3FC', icone: 'layers' }
];

function classifyThought(rawText) {
  const cleaned = rawText.trim();
  const words = cleaned.split(/\s+/);
  const firstWordNorm = words[0]
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z]/g, '');

  const matchedRule = VERB_RULES.find(rule => rule.verbs.includes(firstWordNorm));

  if (matchedRule) {
    let remainder = words.slice(1).join(' ');
    remainder = remainder.replace(/^(depois\s+sobre|sobre|depois|o|a|os|as|um|uma|para)\s+/i, '').trim();
    const itemLimpo = remainder.length > 1
      ? remainder.charAt(0).toUpperCase() + remainder.slice(1)
      : cleaned.charAt(0).toUpperCase() + cleaned.slice(1);

    return {
      slug: matchedRule.slug,
      titulo: matchedRule.titulo,
      cor: matchedRule.cor,
      bgSoft: matchedRule.bgSoft,
      borderSoft: matchedRule.borderSoft,
      icone: matchedRule.icone,
      texto_limpo: itemLimpo,
      texto_original: cleaned
    };
  }

  if (firstWordNorm.length > 3 && /(ar|er|ir)$/.test(firstWordNorm) && words.length > 1) {
    const verbTitle = words[0].charAt(0).toUpperCase() + words[0].slice(1).toLowerCase();
    const palette = FALLBACK_COLORS[firstWordNorm.length % FALLBACK_COLORS.length];
    const remainder = words.slice(1).join(' ');
    return {
      slug: firstWordNorm,
      titulo: verbTitle,
      cor: palette.cor,
      bgSoft: palette.bgSoft,
      borderSoft: palette.borderSoft,
      icone: palette.icone,
      texto_limpo: remainder.charAt(0).toUpperCase() + remainder.slice(1),
      texto_original: cleaned
    };
  }

  return {
    slug: 'notas-rapidas',
    titulo: 'Notas Rápidas',
    cor: '#64748B',
    bgSoft: '#F8FAFC',
    borderSoft: '#E2E8F0',
    icone: 'sticky-note',
    texto_limpo: cleaned.charAt(0).toUpperCase() + cleaned.slice(1),
    texto_original: cleaned
  };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Use POST' });

  // Validação opcional de token (aceita via Header Authorization ou no corpo JSON)
  const expectedToken = process.env.API_TOKEN;
  const authHeader = (req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  const bodyToken = (req.body?.token || '').trim();

  if (expectedToken && authHeader !== expectedToken && bodyToken !== expectedToken) {
    return res.status(401).json({ ok: false, error: 'Token inválido' });
  }

  const texto = (req.body?.texto || '').trim();
  if (!texto) return res.status(400).json({ ok: false, error: 'Texto vazio' });

  const firebaseUrl = (process.env.FIREBASE_URL || '').replace(/\/$/, '');
  if (!firebaseUrl) {
    return res.status(500).json({ ok: false, error: 'FIREBASE_URL não configurada na Vercel' });
  }

  try {
    const parsed = classifyThought(texto);
    const itemId = 'item_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);

    // 1. Garante que os metadados do bloco existam sem apagar itens antigos (PATCH)
    await fetch(`${firebaseUrl}/blocos/${parsed.slug}.json`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        titulo: parsed.titulo,
        cor: parsed.cor,
        bgSoft: parsed.bgSoft,
        borderSoft: parsed.borderSoft,
        icone: parsed.icone
      })
    });

    // 2. Grava o novo item dentro do nó /itens/{itemId}
    await fetch(`${firebaseUrl}/blocos/${parsed.slug}/itens/${itemId}.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        texto_limpo: parsed.texto_limpo,
        texto_original: parsed.texto_original,
        concluido: false,
        criado_em: Date.now()
      })
    });

    return res.status(200).json({
      ok: true,
      bloco: parsed.titulo,
      item: parsed.texto_limpo,
      cor: parsed.cor
    });
  } catch (error) {
    return res.status(500).json({ ok: false, error: error.message });
  }
}
