import Store from 'electron-store';
import { addSystemLog, getSystemLogs } from '../electron/SystemLogManager.js';

const appStore = new Store({ name: 'mqtt-data', projectName: 'mqtt-view' });
const sysStore = new Store({ name: 'system-logs', projectName: 'mqtt-view' });

const levels = ['debug','info','success','warning','error','script-error'];

async function runTest() {
  console.log('Clearing system logs...');
  sysStore.set('logs', []);

  const testCases = ['debug','info','warning','error'];

  for (const config of testCases) {
    console.log(`\n=== Configured logLevel: ${config} ===`);
    appStore.set('settings.app.logLevel', config);

    // clear logs before each run
    sysStore.set('logs', []);

    // Emit one message at each level
    for (const lvl of levels) {
      addSystemLog(null, 'TestProfile', lvl, `Test message at level ${lvl}`, `details-${lvl}`);
    }

    const saved = getSystemLogs();
    console.log(`Saved logs count: ${saved.length}`);
    console.log('Saved levels:', saved.map(l => l.level).join(', ') || '(none)');
  }

  console.log('\nTest completed.');
}

runTest().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});
