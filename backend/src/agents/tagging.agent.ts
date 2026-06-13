import { GroqService } from '../services/groq.service';
import { prisma } from '../services/prisma';

const PREDEFINED_TAGS = [
  'HR', 'Finance', 'DevOps', 'Security', 'Engineering', 'Marketing',
  'Sales', 'Legal', 'Onboarding', 'AWS', 'Kubernetes', 'React',
  'Python', 'Database', 'API', 'Architecture', 'Compliance', 'Product',
  'Design', 'Operations', 'Infrastructure', 'Testing', 'Deployment',
];

export const TaggingAgent = {
  /**
   * Generates topic tags for a document and persists them.
   */
  async tagDocument(documentId: string): Promise<string[]> {
    const document = await prisma.document.findUnique({
      where: { id: documentId },
      select: { title: true, content: true },
    });

    if (!document) throw new Error('Document not found.');

    const contentSnippet = document.content.substring(0, 2000);

    const prompt = `Analyze this document and identify its main topics. 
Choose 3-6 tags from this list that best apply: ${PREDEFINED_TAGS.join(', ')}.
You may also add 1-2 custom tags not in the list if the content requires it.

Document: "${document.title}"
Content preview: ${contentSnippet}

Return ONLY a JSON array of tag strings, e.g.: ["HR", "Onboarding", "Compliance"]`;

    const raw = await GroqService.chatCompletion([
      { role: 'user', content: prompt },
    ], 'llama-3.3-70b-versatile');

    const match = raw.match(/\[[\s\S]*?\]/);
    if (!match) return [];

    const tags: string[] = JSON.parse(match[0]);

    // Upsert tags and link to document
    await Promise.all(
      tags.map(async (tagName) => {
        const tag = await prisma.tag.upsert({
          where: { name: tagName },
          update: {},
          create: { name: tagName },
        });

        // Link tag to document (avoid duplicate)
        await prisma.document.update({
          where: { id: documentId },
          data: {
            tags: { connect: { id: tag.id } },
          },
        });
      })
    );

    return tags;
  },
};
