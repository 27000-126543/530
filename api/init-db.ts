import { initDb } from './db/index.js'

async function main() {
  try {
    await initDb()
    console.log('Database initialized successfully')
    process.exit(0)
  } catch (error) {
    console.error('Failed to initialize database:', error)
    process.exit(1)
  }
}

main()
