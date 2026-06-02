/**
 * Side-effect-only module: loads .env relative to this file's directory.
 * Import this FIRST in server.js so env vars are available when other
 * modules (e.g. Razorpay) initialise at import time.
 */
import dotenv from 'dotenv'
import { fileURLToPath } from 'url'
import path from 'path'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
dotenv.config({ path: path.join(__dirname, '..', '.env') })
