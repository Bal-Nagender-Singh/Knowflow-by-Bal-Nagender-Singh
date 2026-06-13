import { RetrievalAgent } from './agents/retrieval.agent';
import { prisma } from './services/prisma';

async function test() {
  console.log("=== RUNNING TEST ===");
  const r = await RetrievalAgent.retrieve("What is my primary backend framework?", []);
  console.log("Answer:", r.answer);
  console.log("Citations:", JSON.stringify(r.citations, null, 2));
}

test()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
