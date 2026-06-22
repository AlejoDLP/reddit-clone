import dotenv from 'dotenv'
dotenv.config()

export const JWT_SECRET: string =
    process.env.JWT_SECRET || 'fallback_secret_change_me'
console.log('[Config] JWT_SECRET is:', JWT_SECRET.substring(0, 5) + '…')
