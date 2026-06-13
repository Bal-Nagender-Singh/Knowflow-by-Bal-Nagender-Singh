import { prisma } from './services/prisma';

async function check() {
  const doc = await prisma.document.findUnique({
    where: { id: '4d04ebfd-7058-4314-ba94-b7f667e448cf' }
  });
  if (doc) {
    const text = doc.content;
    const regex = /[\s\S]{0,300}2025[\s\S]{0,300}/gi;
    let match;
    console.log('Matches for 2025 with wider context:');
    while ((match = regex.exec(text)) !== null) {
      console.log(`- "${match[0].replace(/\s+/g, ' ').trim()}"\n`);
    }
  }
}

check().catch(console.error);
