import axios from 'axios';
import * as cheerio from 'cheerio';

export interface WebSearchResult {
  title: string;
  snippet: string;
  url: string;
}

export const SearchService = {
  /**
   * Performs a free web search using DuckDuckGo's HTML search interface.
   * Extracts top results with titles, snippets, and URLs.
   */
  async search(query: string): Promise<WebSearchResult[]> {
    try {
      console.log(`[SearchService] Searching the web for: "${query}"...`);
      const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
      const response = await axios.get(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'
        },
        timeout: 6000
      });

      const $ = cheerio.load(response.data);
      const results: WebSearchResult[] = [];

      $('.result__body').slice(0, 4).each((_, el) => {
        const titleEl = $(el).find('.result__title a');
        const title = titleEl.text().trim();
        const rawUrl = titleEl.attr('href') || '';
        const snippet = $(el).find('.result__snippet').text().trim();

        // Extract clean URL from DuckDuckGo's redirection format if necessary
        let cleanUrl = rawUrl;
        if (rawUrl.includes('uddg=')) {
          const match = rawUrl.match(/uddg=([^&]+)/);
          if (match && match[1]) {
            cleanUrl = decodeURIComponent(match[1]);
          }
        }

        if (title && snippet) {
          results.push({
            title,
            snippet,
            url: cleanUrl
          });
        }
      });

      console.log(`[SearchService] Found ${results.length} web search results.`);
      return results;
    } catch (error: any) {
      console.error('[SearchService] Web search failed:', error.message || error);
      return [];
    }
  }
};
