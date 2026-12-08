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

function splitSmartItems(text) {
  const quoted = [];
  const masked = text.replace(/["“”']([^"“”']+)["“”']/g, (_, inner) => {
    const key = `__QUOTE_${quoted.length}__`;
    quoted.push(inner.trim());
    return key;
  });

  const rawParts = masked
    .split(/\s*(?:,|;|\be\b)\s*/i)
    .map(p => p.trim())
    .filter(Boolean);

  return rawParts.map(part =>
    part.replace(/__QUOTE_(\d+)__/g, (_, idx) => quoted[Number(idx)] || '')
  );
}

function classifyThoughtMultiple(rawText) {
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
    const parts = splitSmartItems(remainder || cleaned);

    return parts.map(part => {
      const cleanItem = part.replace(/^(o|a|os|as|um|uma)\s+/i, '').trim();
      const finalText = cleanItem.length > 0
        ? cleanItem.charAt(0).toUpperCase() + cleanItem.slice(1)
        : cleaned.charAt(0).toUpperCase() + cleaned.slice(1);

      return {
        slug: matchedRule.slug,
        titulo: matchedRule.titulo,
        cor: matchedRule.cor,
        bgSoft: matchedRule.bgSoft,
        borderSoft: matchedRule.borderSoft,
        icone: matchedRule.icone,
        texto_limpo: finalText,
        texto_original: cleaned
      };
    });
  }

  if (firstWordNorm.length > 3 && /(ar|er|ir)$/.test(firstWordNorm) && words.length > 1) {
    const verbTitle = words[0].charAt(0).toUpperCase() + words[0].slice(1).toLowerCase();
    const palette = FALLBACK_COLORS[firstWordNorm.length % FALLBACK_COLORS.length];
    const remainder = words.slice(1).join(' ');
    const parts = splitSmartItems(remainder);

    return parts.map(part => ({
      slug: firstWordNorm,
      titulo: verbTitle,
      cor: palette.cor,
      bgSoft: palette.bgSoft,
      borderSoft: palette.borderSoft,
      icone: palette.icone,
      texto_limpo: part.charAt(0).toUpperCase() + part.slice(1),
      texto_original: cleaned
    }));
  }

  const parts = splitSmartItems(cleaned);
  return parts.map(part => ({
    slug: 'notas-rapidas',
    titulo: 'Notas Rápidas',
    cor: '#64748B',
    bgSoft: '#F8FAFC',
    borderSoft: '#E2E8F0',
    icone: 'sticky-note',
    texto_limpo: part.charAt(0).toUpperCase() + part.slice(1),
    texto_original: cleaned
  }));
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Use POST' });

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
    const parsedList = classifyThoughtMultiple(texto);
    const first = parsedList[0];

    await fetch(`${firebaseUrl}/blocos/${first.slug}.json`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        titulo: first.titulo,
        cor: first.cor,
        bgSoft: first.bgSoft,
        borderSoft: first.borderSoft,
        icone: first.icone
      })
    });

    const updates = {};
    parsedList.forEach((parsed, idx) => {
      const itemId = 'item_' + (Date.now() + idx) + '_' + Math.random().toString(36).slice(2, 6);
      updates[itemId] = {
        texto_limpo: parsed.texto_limpo,
        texto_original: parsed.texto_original,
        valor: 0,
        concluido: false,
        arquivado: false,
        grupo_id: null,
        ordem: Date.now() + idx,
        criado_em: Date.now() + idx
      };
    });

    await fetch(`${firebaseUrl}/blocos/${first.slug}/itens.json`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates)
    });

    return res.status(200).json({
      ok: true,
      bloco: first.titulo,
      quantidade: parsedList.length,
      cor: first.cor
    });
  } catch (error) {
    return res.status(500).json({ ok: false, error: error.message });
  }
}
