import { prisma } from './prisma';

/**
 * Seeds default data into the database if empty.
 */
export async function seedDatabase() {
  try {
    console.log('Checking database seed state...');
    
    // 1. Ensure default team exists
    let defaultTeam = await prisma.team.findFirst();
    if (!defaultTeam) {
      defaultTeam = await prisma.team.create({
        data: {
          name: 'Engineering',
          description: 'Default organization engineering team',
        },
      });
      console.log('Created default team: Engineering');
    }
    
    // 2. Ensure default user exists
    let defaultUser = await prisma.user.findFirst({
      where: { email: 'alex@knowflow.ai' },
    });
    
    if (!defaultUser) {
      defaultUser = await prisma.user.create({
        data: {
          name: 'Alex Chen',
          email: 'alex@knowflow.ai',
          role: 'ADMIN',
          teamId: defaultTeam.id,
        },
      });
      console.log('Created default admin user: Alex Chen (alex@knowflow.ai)');
    }
    
    console.log('Database seed check complete.');
  } catch (error) {
    console.error('Error seeding database:', error);
  }
}
