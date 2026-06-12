// Verifies the olk-backed tools against the REAL account. Run:
//   OLK_BIN="<path-to-olk.exe>" npx tsx scripts/verify-olk.ts
import { runTool } from '../src/tools';

async function main() {
  console.log('--- read_mail ---');
  console.log(await runTool('read_mail', {}));
  console.log('\n--- read_calendar ---');
  console.log(await runTool('read_calendar', {}));
}
main().catch((e) => {
  console.error('verify failed:', e);
  process.exit(1);
});
