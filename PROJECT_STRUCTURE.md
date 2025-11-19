# Project Structure

## 📁 Directory Organization

```
NueraClient-Tool_9/
├── 📂 build/                    # Build configuration files
├── 📂 docs/                     # Documentation (moved from root)
├── 📂 electron/                 # Electron main process
│   ├── 📂 __tests__/           # Backend tests
│   ├── 📂 AI_files/            # AI service modules
│   ├── 📂 MQTT_files/          # MQTT service modules
│   ├── 📂 Serial_files/        # Serial communication modules
│   ├── 📂 sample-plugins/      # Example plugins
│   ├── 📄 main.js              # Main electron process
│   ├── 📄 preload.js           # Preload script
│   ├── 📄 LicenseManager.js    # License management
│   ├── 📄 ProductionLogger.js  # Production logging
│   └── 📄 SecureScriptRunner.js # Secure script execution
├── 📂 scripts/                 # Build and utility scripts
├── 📂 src/                     # React frontend source
│   ├── 📂 components/          # Reusable React components
│   ├── 📂 contexts/            # React contexts (Theme, Language)
│   ├── 📂 pages/               # Page components
│   ├── 📂 utils/               # Utility functions
│   ├── 📄 App.jsx              # Main React app
│   └── 📄 main.jsx             # React entry point
├── 📂 tools/                   # Development tools and servers
├── 📄 package.json             # Dependencies and scripts
├── 📄 vite.config.js           # Vite configuration
├── 📄 .env                     # Development environment
├── 📄 .env.production          # Production environment
└── 📄 README.md                # Project documentation
```

## 🏗️ Architecture

### Frontend (React + Vite)
- **Components**: Reusable UI components
- **Pages**: Route-specific page components  
- **Contexts**: Global state management (Theme, Language)
- **Utils**: Helper functions and utilities

### Backend (Electron)
- **Services**: Modular services (MQTT, Serial, AI, License)
- **Security**: Secure script execution and credential management
- **Logging**: Production-grade logging system
- **Plugins**: Extensible plugin architecture

### Configuration
- **Environment-based**: Different configs for dev/prod
- **Secure**: No hardcoded secrets or credentials
- **Flexible**: Easy to modify and extend

## 🔧 Key Files

| File | Purpose |
|------|---------|
| `electron/main.js` | Main Electron process, IPC handlers |
| `src/App.jsx` | React app root, routing |
| `electron/SecureScriptRunner.js` | Secure script execution |
| `electron/ProductionLogger.js` | Production logging |
| `electron/LicenseManager.js` | License validation |
| `package.json` | Dependencies and build scripts |

## 📋 Clean Code Practices

✅ **Implemented**:
- Consistent naming conventions
- Modular architecture
- Separation of concerns
- Environment-based configuration
- Secure credential handling
- Production-ready logging
- Comprehensive error handling

## 🚀 Build Process

1. **Development**: `npm run dev`
2. **Production**: `npm run build:prod`
3. **Testing**: `npm test`
4. **Linting**: `npm run lint`

The project is now well-organized and production-ready! 🎯