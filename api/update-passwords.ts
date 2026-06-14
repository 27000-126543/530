import { hashPassword } from './utils/password.js';
import { readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const dbPath = join(__dirname, '../data/db.json');

async function updatePasswords() {
  try {
    const dbData = JSON.parse(readFileSync(dbPath, 'utf-8'));
    
    const [adminPassword, marketerPassword, auditorPassword, analystPassword] = await Promise.all([
      hashPassword('admin123'),
      hashPassword('marketer123'),
      hashPassword('auditor123'),
      hashPassword('analyst123'),
    ]);

    dbData.users = dbData.users.map((user: any) => {
      switch (user.username) {
        case 'admin':
          return { ...user, password: adminPassword };
        case 'marketer':
          return { ...user, password: marketerPassword };
        case 'auditor':
          return { ...user, password: auditorPassword };
        case 'analyst':
          return { ...user, password: analystPassword };
        default:
          return user;
      }
    });

    writeFileSync(dbPath, JSON.stringify(dbData, null, 2), 'utf-8');
    console.log('Passwords updated successfully!');
    
    console.log('\nTest accounts:');
    console.log('  admin@example.com / admin123');
    console.log('  marketer@example.com / marketer123');
    console.log('  auditor@example.com / auditor123');
    console.log('  analyst@example.com / analyst123');
  } catch (error) {
    console.error('Failed to update passwords:', error);
    process.exit(1);
  }
}

updatePasswords();
