#!/usr/bin/env bun
import { pixooClient } from '../server/utils/pixooClient'

const ip = process.env.PIXOO_IP ?? '192.168.178.94'

console.log(`\nPixoo device check`)
console.log(`  Target : http://${ip}:9000/divoom_api`)
console.log(`  Command: Channel/SetIndex { SelectIndex: 0 } (clock face)\n`)

try {
  const result = await pixooClient.clearDisplay()
  console.log(`✓  Success — device switched to clock face`)
  console.log(`   ReturnCode: ${result.ReturnCode}`)
  process.exit(0)
}
catch (error) {
  console.error(`✗  Failed`)
  console.error(`   ${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
}
