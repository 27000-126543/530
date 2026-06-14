import { comparePassword, hashPassword } from './utils/password.js';

async function test() {
  const plainPassword = 'admin123';
  const storedHash = '$2a$10$tFpakuM8vIVx43vOBFUYaOUyjyK3jJOmIiCZDWwxGVYMsy1OqEDC.';
  
  console.log('Testing password comparison...');
  console.log('Plain password:', plainPassword);
  console.log('Stored hash:', storedHash);
  
  const result = await comparePassword(plainPassword, storedHash);
  console.log('Compare result:', result);
  
  const newHash = await hashPassword(plainPassword);
  console.log('New hash:', newHash);
  
  const result2 = await comparePassword(plainPassword, newHash);
  console.log('Compare with new hash:', result2);
}

test().catch(console.error);
