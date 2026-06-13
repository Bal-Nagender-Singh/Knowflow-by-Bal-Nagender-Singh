import { prisma } from './services/prisma';

async function find() {
  const chunks = await prisma.chunk.findMany({
    where: {
      OR: [
        { chunkText: { contains: '2025', mode: 'insensitive' } },
        { chunkText: { contains: 'decision', mode: 'insensitive' } }
      ]
    },
    include: {
      document: true
    }
  });
  console.log(`Found ${chunks.length} matching chunks:`);
  for (const c of chunks) {
    console.log(`- Doc: ${c.document.title} (ID: ${c.documentId})`);
    console.log(`  Text: "${c.chunkText}"\n`);
  }
}

find().catch(console.error);
