import axios from 'axios';
import * as cheerio from 'cheerio';

/**
 * Scrapes a URL, cleans script/style tags, and extracts the page title and clean text content.
 * @param url Target URL
 */
export async function parseURL(url: string): Promise<{ title: string; text: string }> {
  try {
    const response = await axios.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
      },
      timeout: 10000
    });

    const html = response.data;
    const $ = cheerio.load(html);

    // Remove irrelevant tags
    $('script, style, iframe, noscript, nav, footer, header, svg, aside').remove();

    const title = $('title').text().trim() || url;

    const textParts: string[] = [];
    
    // Look for content containers
    const mainContent = $('article, main, [role="main"], #content, .content, .main-content');
    const root = mainContent.length > 0 ? mainContent : $('body');

    root.find('h1, h2, h3, h4, p, li, pre, code').each((_, el) => {
      const elementText = $(el).text().replace(/\s+/g, ' ').trim();
      if (elementText && elementText.length > 5) {
        textParts.push(elementText);
      }
    });

    let text = textParts.join('\n\n');
    if (!text) {
      // Fallback if no structured tags found
      text = $.text().replace(/\s+/g, ' ').trim();
    }

    return { title, text };
  } catch (error: any) {
    console.error('Error parsing URL:', error.message || error);
    throw new Error(`Failed to scrape content from URL: ${error.message || 'unknown error'}`);
  }
}
