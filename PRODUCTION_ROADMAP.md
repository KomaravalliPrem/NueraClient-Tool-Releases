# 📋 PRODUCTION READINESS ACTION PLAN

## Week-by-Week Implementation Guide

---

## 📅 WEEK 1: CRITICAL BLOCKERS (47 hours)

### Day 1-2: Test Infrastructure (8 hours)
**Objective:** Get testing framework in place

**Tasks:**
1. Install Jest & testing libraries
```bash
npm install --save-dev jest @testing-library/react @testing-library/jest-dom babel-jest
```

2. Create `jest.config.js`
```javascript
export default {
  testEnvironment: 'jsdom',
  setupFilesAfterEnv: ['<rootDir>/src/setupTests.js'],
  moduleNameMapper: {
    '\\.(css|scss)$': 'identity-obj-proxy',
  },
  collectCoverageFrom: [
    'src/**/*.{js,jsx}',
    'electron/**/*.js',
    '!**/*.spec.{js,jsx}',
    '!**/node_modules/**'
  ],
  coverageThreshold: {
    global: { lines: 50 }
  }
};
```

3. Create `src/setupTests.js` for test configuration
4. Add to `package.json`:
```json
"scripts": {
  "test": "jest",
  "test:watch": "jest --watch",
  "test:coverage": "jest --coverage"
}
```

**Deliverable:** Tests can run without errors

---

### Day 2-3: Error Boundary & Error States (6 hours)
**Objective:** Ensure app doesn't crash on component errors

**Tasks:**
1. Verify ErrorBoundary wraps all routes in `src/App.jsx`
```jsx
<ErrorBoundary>
  <Layout>
    <Routes>
      {/* All routes */}
    </Routes>
  </Layout>
</ErrorBoundary>
```

2. Add error states to page components
```jsx
// Example for Subscribe.jsx
const [error, setError] = useState(null);

useEffect(() => {
  try {
    loadData();
  } catch (err) {
    setError(err.message);
  }
}, []);

if (error) {
  return <ErrorAlert message={error} />;
}
```

3. Create error UI components:
   - ErrorAlert.jsx (dismissible warning)
   - ErrorBoundary.jsx (existing, verify working)

4. Write tests:
```javascript
// __tests__/ErrorBoundary.test.jsx
test('renders error UI when child throws', () => {
  const ThrowError = () => { throw new Error('Test'); };
  render(
    <ErrorBoundary>
      <ThrowError />
    </ErrorBoundary>
  );
  expect(screen.getByText(/went wrong/i)).toBeInTheDocument();
});
```

**Deliverable:** Error Boundary tested & working, pages show error states

---

### Day 3: Core Service Tests (8 hours)
**Objective:** Test MQTT, Serial, and AI services

**Files to Test:**
1. `electron/MQTT_files/MQTT_Service.js` - Connection logic, message handling
2. `electron/Serial_files/Serial_Service.js` - Port operations
3. `electron/AI_files/AIService.js` - API integration

**Example test structure:**
```javascript
// electron/__tests__/MQTT_Service.test.js
describe('MQTTService', () => {
  test('connects to broker with credentials', async () => {
    const service = new MQTTService(mockWebContents, mockCallback, mockStore);
    await service.connect({ host: 'test.mosquitto.org', ... });
    expect(service.clients.size).toBe(1);
  });

  test('handles disconnection gracefully', async () => {
    // Test reconnection logic
  });

  test('publishes messages to topic', async () => {
    // Test publish flow
  });
});
```

**Target:** 20+ test cases, 60% line coverage of services

**Deliverable:** Service tests passing, coverage report generated

---

### Day 4: Data Migrations (6 hours)
**Objective:** Implement schema versioning for safe updates

**Tasks:**
1. Create migration system in `electron/StoreMigrations.js`:
```javascript
export const migrations = [
  {
    version: '0.0.7',
    description: 'Add credentialsKey field',
    migrate: (store) => {
      const conns = store.get('mqttConnections', []);
      conns.forEach((conn, idx) => {
        if (!conn.credentialsKey) {
          conn.credentialsKey = `conn_${idx}_${Date.now()}`;
          // TODO: Move password to keytar
        }
      });
      store.set('mqttConnections', conns);
    }
  }
];

export function runMigrations(store) {
  const currentVersion = store.get('_schemaVersion', '0.0.0');
  const targetVersion = require('../package.json').version;
  
  if (currentVersion !== targetVersion) {
    migrations
      .filter(m => m.version > currentVersion)
      .forEach(m => {
        console.log(`Running migration: ${m.version}`);
        m.migrate(store);
      });
    store.set('_schemaVersion', targetVersion);
  }
}
```

2. Call in `electron/main.js` on app startup:
```javascript
import { runMigrations } from './StoreMigrations.js';
// In app.whenReady():
runMigrations(store);
```

3. Write migration tests:
```javascript
test('migrates connections to new schema', () => {
  const oldStore = { mqttConnections: [{ name: 'test', password: 'secret' }] };
  migrations[0].migrate(oldStore);
  expect(oldStore.mqttConnections[0]).toHaveProperty('credentialsKey');
});
```

**Deliverable:** Migration system tested, version tracked in store

---

### Day 4-5: Secure Credentials Storage (6 hours)
**Objective:** Move passwords from plaintext to OS keychain

**Tasks:**
1. Install keytar (already in optionalDependencies):
```bash
npm install keytar
```

2. Create `electron/CredentialManager.js`:
```javascript
import keytar from 'keytar';

export class CredentialManager {
  static async saveCredential(service, account, password) {
    try {
      return await keytar.setPassword(service, account, password);
    } catch (err) {
      console.warn('Keytar unavailable, using plaintext fallback:', err);
      return false; // Indicate fallback
    }
  }

  static async getCredential(service, account) {
    try {
      return await keytar.getPassword(service, account);
    } catch (err) {
      return null;
    }
  }

  static async deleteCredential(service, account) {
    try {
      return await keytar.deletePassword(service, account);
    } catch (err) {
      return false;
    }
  }
}
```

3. Integrate with MQTT_Service:
```javascript
// In connection flow
const password = await CredentialManager.getCredential('MQTT_View', profileName);
// Use password for connection
```

4. Update connection save:
```javascript
// Save only credentialsKey, not password
const credentialKey = `${profileName}_mqtt_${Date.now()}`;
await CredentialManager.saveCredential('MQTT_View', credentialKey, password);
connection.credentialsKey = credentialKey;
delete connection.password; // Remove plaintext
```

5. Write tests with mock keytar:
```javascript
test('saves password to keytar', async () => {
  jest.mock('keytar', () => ({ setPassword: jest.fn() }));
  const cm = new CredentialManager();
  await cm.saveCredential('test', 'user', 'pass');
  expect(keytar.setPassword).toHaveBeenCalled();
});
```

**Deliverable:** Credentials stored in OS keychain, migration path created

---

### Day 5-6: CI/CD Pipeline Setup (13 hours)
**Objective:** Automate testing & building

**Tasks:**
1. Create `.github/workflows/build.yml`:
```yaml
name: Build & Test

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    strategy:
      matrix:
        node-version: [18.x, 20.x]
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: ${{ matrix.node-version }}
          cache: 'npm'
      - run: npm ci
      - run: npm run lint
      - run: npm run test:coverage
      - uses: codecov/codecov-action@v3
        with:
          files: ./coverage/lcov.info

  build:
    runs-on: ${{ matrix.os }}
    strategy:
      matrix:
        os: [ubuntu-latest, windows-latest, macos-latest]
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
      - run: npm ci
      - run: npm run build
      - name: Upload artifacts
        uses: actions/upload-artifact@v3
        with:
          name: dist-${{ matrix.os }}
          path: dist
```

2. Integrate Sentry for error tracking:
```bash
npm install @sentry/electron
```

3. Add Sentry to `electron/main.js`:
```javascript
import * as Sentry from '@sentry/electron';

if (!isDev) {
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    tracesSampleRate: 0.1,
  });
}
```

4. Create `.env.production.example`:
```
SENTRY_DSN=https://your-key@sentry.io/your-project-id
```

5. Add error capture to preload:
```javascript
// Capture uncaught errors from renderer
process.on('uncaughtException', (error) => {
  Sentry.captureException(error);
});
```

**Deliverable:** CI/CD pipeline green on GitHub, Sentry integration working

---

### Day 6-7: Integration Testing (8 hours)
**Objective:** Test IPC communication and workflows

**Tasks:**
1. Create `electron/__tests__/IPC.integration.test.js`:
```javascript
describe('IPC Communication', () => {
  test('mqtt-connect triggers connection', async () => {
    const ipc = require('electron').ipcMain;
    const handler = jest.fn();
    ipc.on('mqtt-connect', handler);
    
    // Simulate renderer sending message
    await simulateIPC('mqtt-connect', mockOptions);
    
    expect(handler).toHaveBeenCalled();
  });

  test('MQTT message flows to renderer', async () => {
    // Test the handleIncomingMqttMessage callback
  });
});
```

2. Add integration test helpers in `electron/__tests__/helpers.js`:
```javascript
export function mockWebContents() {
  return {
    send: jest.fn(),
    on: jest.fn(),
  };
}

export function mockStore() {
  const data = {};
  return {
    get: (key, def) => data[key] ?? def,
    set: (key, val) => { data[key] = val; },
  };
}
```

**Deliverable:** 10+ integration tests passing

---

## 📅 WEEK 2: HIGH PRIORITY ISSUES (19 hours)

### Day 1: Input Validation Layer (3 hours)
**Create `src/utils/validators.js`:**
```javascript
export const validators = {
  mqttTopic: (topic) => {
    if (!topic || typeof topic !== 'string') return false;
    return /^[a-zA-Z0-9/_$+\-#]+$/.test(topic);
  },
  
  serialPort: (port) => {
    return /^(COM\d+|\/dev\/tty\.[a-zA-Z0-9]+|\/dev\/ttyUSB\d+)$/.test(port);
  },
  
  mqttClientId: (id) => {
    return id && id.length <= 23; // MQTT spec
  },
  
  baudRate: (rate) => {
    return [9600, 14400, 19200, 38400, 57600, 115200].includes(rate);
  }
};

export function validateConnectionOptions(opts) {
  const errors = [];
  if (!opts.host) errors.push('Host required');
  if (!opts.port || opts.port < 1 || opts.port > 65535) errors.push('Invalid port');
  if (opts.clientId && !validators.mqttClientId(opts.clientId)) {
    errors.push('Invalid client ID');
  }
  return errors;
}
```

**Update `src/pages/Connections.jsx`:**
```jsx
const handleSave = () => {
  const errors = validateConnectionOptions(formData);
  if (errors.length > 0) {
    setFormErrors(errors);
    return;
  }
  // Save connection
};
```

**Deliverable:** All user inputs validated

---

### Day 1-2: Remove Debug Logging (2 hours)
**Tasks:**
1. Create production log level config:
```javascript
const LOG_LEVEL = isDev ? 'debug' : 'info'; // debug, info, warn, error
const shouldLog = (level) => {
  const levels = { debug: 0, info: 1, warn: 2, error: 3 };
  return levels[level] >= levels[LOG_LEVEL];
};
```

2. Replace all `console.log` with conditional logging:
```javascript
// Before
console.log('MQTT message received:', message);

// After
if (shouldLog('debug')) console.log('[DEBUG] MQTT message received');
```

3. Use systemLogger for important events:
```javascript
if (shouldLog('info')) {
  systemLogger('info', 'Connection established', `Profile: ${profileName}`);
}
```

**Deliverable:** No sensitive data in production logs

---

### Day 2-3: Plugin Health Monitoring (5 hours)
**Create `electron/PluginWatchdog.js`:**
```javascript
export class PluginWatchdog {
  constructor(pluginProcess, timeoutMs = 30000) {
    this.process = pluginProcess;
    this.timeout = null;
    this.isAlive = true;
    
    // Monitor process health
    this.startMonitoring();
  }

  startMonitoring() {
    this.timeout = setInterval(() => {
      if (!this.process || this.process.killed) {
        this.isAlive = false;
        this.onPluginDead?.();
        this.stopMonitoring();
      }
    }, 5000);
  }

  stopMonitoring() {
    if (this.timeout) clearInterval(this.timeout);
  }

  killPlugin(reason) {
    if (this.process && !this.process.killed) {
      console.warn(`Killing plugin: ${reason}`);
      this.process.kill();
    }
  }
}

// In PluginManager.js
this.watchdog = new PluginWatchdog(child);
this.watchdog.onPluginDead = () => {
  this.handlePluginCrash(pluginName);
};
```

**Tasks:**
1. Add timeout on plugin initialization
2. Add memory monitoring (RSS > 100MB kills plugin)
3. Add restart logic (auto-restart on crash, max 3 times)
4. Write tests

**Deliverable:** Crashed plugins don't hang app

---

### Day 3-4: Message Retention Policy (3 hours)
**Update `electron/main.js` message handling:**
```javascript
const MAX_MESSAGES_PER_TOPIC = 10000; // Increased from 200
const MAX_MESSAGE_AGE_MS = 24 * 60 * 60 * 1000; // 24 hours

function pruneOldMessages(messagesArray) {
  const now = Date.now();
  return messagesArray
    .filter(msg => now - msg.timestamp < MAX_MESSAGE_AGE_MS)
    .slice(-MAX_MESSAGES_PER_TOPIC);
}

// In handleIncomingMqttMessage
const key = `${profileTopicKey}`;
messagesMap[key] = pruneOldMessages([...messagesMap[key], messageData]);
```

**Add to settings UI:**
```jsx
<div>
  <label>Message Retention (hours)</label>
  <input type="number" value={settings.messageRetention} onChange={...} />
  <label>Max Messages per Topic</label>
  <input type="number" value={settings.maxMessages} onChange={...} />
</div>
```

**Deliverable:** Memory usage bounded and configurable

---

### Day 4-5: Message Pagination (6 hours)
**Install virtual scroll library:**
```bash
npm install react-window
```

**Update `src/pages/Subscribe.jsx`:**
```jsx
import { VariableSizeList } from 'react-window';

const MessageList = ({ messages, height, itemSize = 60 }) => {
  const Row = ({ index, style }) => (
    <div style={style}>
      {/* Render message row */}
    </div>
  );

  return (
    <VariableSizeList
      height={height}
      itemCount={messages.length}
      itemSize={() => itemSize}
      width="100%"
    >
      {Row}
    </VariableSizeList>
  );
};

// In component
<MessageList messages={filteredMessages} height={600} />
```

**Tasks:**
1. Add pagination controls (Load More button)
2. Add search indexing for fast filtering
3. Add sorting options
4. Write performance tests

**Deliverable:** Handles 100K+ messages without slowdown

---

## 📅 WEEK 3-4: MEDIUM PRIORITY (27 hours)

### Parallel Tasks (2 developers)
1. **TypeScript Migration** (16h) - Add tsconfig, gradually convert files
2. **Backup/Restore Feature** (3h) - UI + file operations
3. **Config Optimization** (6h) - Code signing, build optimization
4. **Listener Cleanup** (2h) - useEffect cleanup in components

---

## ✅ VERIFICATION CHECKLIST

### Week 1 Verification
- [ ] All tests pass: `npm run test`
- [ ] Coverage >= 50%: `npm run test:coverage`
- [ ] CI/CD pipeline green on GitHub
- [ ] Sentry integration working
- [ ] Credentials stored in keytar
- [ ] Error Boundary catches component errors
- [ ] Migration system tested

### Week 2 Verification
- [ ] Input validation prevents bad data
- [ ] No sensitive logs in production
- [ ] Plugin crashes don't hang app
- [ ] Message history doesn't exceed limits
- [ ] Subscribe page handles 100K+ messages
- [ ] Load testing passed

### Week 3-4 Verification
- [ ] TypeScript compilation passes
- [ ] Backup/restore tested
- [ ] Signed builds generated
- [ ] No memory leaks detected

---

## 📊 SUCCESS METRICS

**After Week 1:**
- Test coverage: 50%+
- CI/CD: 100% green
- Critical bugs: 0
- Production blockers: 5 → 0

**After Week 2:**
- Test coverage: 60%+
- All high-priority issues resolved
- Performance test passed
- Ready for beta testing

**After Week 3-4:**
- Test coverage: 70%+
- TypeScript migration 30% complete
- Signed builds working
- Ready for production release

---

## 📞 TEAM ASSIGNMENT

```
Developer A: Testing & CI/CD (Weeks 1-2)
- Jest setup
- Service tests
- CI/CD pipeline
- Sentry integration

Developer B: Features & Security (Weeks 1-3)
- Error Boundaries
- Credentials storage
- Migrations
- Input validation
- Logging cleanup
- Plugin monitoring

Developer C: Frontend Polish (Weeks 2-3)
- Message pagination
- UI error states
- Backup/restore
- TypeScript gradual migration
```

---

## 🎯 GO/NO-GO DECISION POINTS

**Week 1 End (Friday):**
- ✅ Can proceed to Week 2 only if:
  - All 5 critical blockers fixed
  - Tests >= 50% coverage
  - CI/CD pipeline green
  - No critical bugs in Sentry

**Week 2 End (Friday):**
- ✅ Can proceed to Week 3 only if:
  - All high-priority issues resolved
  - Load testing passed
  - Security audit completed
  - User acceptance testing ready

**Week 4 End (Friday):**
- ✅ Production release approved if:
  - All issues resolved
  - E2E tests passing
  - Staging environment tested
  - Release documentation complete

---

**Last Updated:** November 13, 2025  
**Next Review:** End of Week 1
