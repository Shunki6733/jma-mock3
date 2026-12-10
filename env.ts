import { defineEnv, string } from 'void/env'

export default defineEnv({
  SETTLEMENT_NOTE: string().default('AA405-v30 / AA402-v30'),
})
