import { Category, KbArticle } from './models';
import { normalizeText } from './filters';

const STOP_WORDS = new Set(['para', 'como', 'com', 'sem', 'que', 'uma', 'por', 'dos', 'das', 'nos', 'nas', 'meu', 'minha', 'nao', 'esta', 'estou', 'the']);

export function tokenize(text: string): string[] {
  return normalizeText(text)
    .split(/[^a-z0-9-]+/)
    .filter((t) => t.length >= 3 && !STOP_WORDS.has(t));
}

export function scoreArticle(article: KbArticle, query: string, category?: Category | ''): number {
  const tokens = tokenize(query);
  if (tokens.length === 0) return 0;
  const title = normalizeText(article.title);
  const keywords = article.keywords.map(normalizeText);
  const summary = normalizeText(article.summary);
  let score = 0;
  for (const token of tokens) {
    if (keywords.some((k) => k === token || k.includes(token))) score += 3;
    if (title.includes(token)) score += 2;
    if (summary.includes(token)) score += 1;
  }
  if (score > 0 && category && article.category === category) score += 2;
  return score;
}

/** Sugere artigos relevantes para desviar chamados (deflexão). */
export function suggestArticles(articles: KbArticle[], query: string, category?: Category | '', limit = 3): KbArticle[] {
  return articles
    .map((article) => ({ article, score: scoreArticle(article, query, category) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || b.article.views - a.article.views)
    .slice(0, limit)
    .map((x) => x.article);
}

export function searchArticles(articles: KbArticle[], query: string, category: Category | ''): KbArticle[] {
  const inCategory = category ? articles.filter((a) => a.category === category) : articles;
  if (!normalizeText(query)) return inCategory;
  const tokens = tokenize(query);
  if (tokens.length === 0) {
    const q = normalizeText(query);
    return inCategory.filter((a) => normalizeText(`${a.title} ${a.summary}`).includes(q));
  }
  return inCategory
    .map((article) => ({ article, score: scoreArticle(article, query) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.article);
}

export function helpfulRate(article: KbArticle): number | null {
  const total = article.helpful + article.notHelpful;
  return total === 0 ? null : Math.round((article.helpful / total) * 100);
}
