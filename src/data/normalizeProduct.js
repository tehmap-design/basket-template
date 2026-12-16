const text = value => typeof value === 'string' ? value : ''

/** Приводит документ Firestore к данным карточки; ID берётся из пути документа. */
export function normalizeProduct(id, data) {
  if (!text(data.name).trim() || !Number.isFinite(data.price) || data.price < 0) {
    throw new Error(`В документе products/${id} отсутствуют корректные название или цена.`)
  }

  const specifications = data.specifications
  const entries = specifications && typeof specifications === 'object' && !Array.isArray(specifications)
    ? Object.entries(specifications)
    : []

  return {
    id,
    name: data.name.trim(),
    price: data.price,
    previousPrice: Number.isFinite(data.previousPrice) ? data.previousPrice : undefined,
    description: text(data.description),
    image: text(data.image) || undefined,
    details: text(data.details) || text(data.description),
    care: text(data.care) || 'Рекомендации по уходу пока не указаны.',
    specifications: Object.fromEntries(entries
      .filter(([, value]) => ['string', 'number', 'boolean'].includes(typeof value))
      .map(([label, value]) => [label, String(value)])),
  }
}
