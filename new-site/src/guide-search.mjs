const normalize = value => String(value || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\bx[ -]?ray\b/g, 'xray');

export function matchesGuideSearch(item, query, strings = {}) {
  const terms = normalize(query).trim().split(/\s+/).filter(Boolean);
  const text = normalize([item.title, item.summary, item.sheet?.title, item.sheet?.summary, item.searchTerms,
    ...(item.entries || []).flatMap(entry => [entry.title, entry.summary]),
  ].filter(Boolean).flatMap(value => {
    const translation = strings[String(value).trim().replace(/\s+/gu, " ")];
    return typeof translation === "string" ? [value, translation] : [value];
  }).join(' '));
  const words = new Set(text.split(/[^\p{L}\p{N}]+/u).filter(Boolean));
  return terms.every(term => /^[a-z0-9]{1,3}$/.test(term) ? words.has(term) : text.includes(term));
}
