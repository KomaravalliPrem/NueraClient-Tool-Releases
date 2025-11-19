# Security Policy

## Overview

This document outlines the security measures implemented in the MQTT-View application.

## Security Features

### 1. Input Validation
- All IPC (Inter-Process Communication) inputs are validated before processing
- Profile names, topics, QoS levels, and script names are sanitized
- Path traversal attacks are prevented in file operations

### 2. Script Sandboxing
- User scripts execute in isolated sandbox environment
- Dangerous operations (require, import, process, fs) are blocked
- Script execution has 5-second timeout limit
- Sandbox runs with `contextIsolation: true` and `nodeIntegration: false`

### 3. Credential Management
- Passwords stored securely using `keytar` (OS keychain)
- No plaintext passwords in electron-store
- API keys stored in system keychain when available

### 4. Content Security
- Context isolation enabled for all windows
- Node integration disabled in renderer processes
- Web security enforced
- Remote module disabled

### 5. Prototype Pollution Prevention
- Object sanitization prevents `__proto__`, `constructor`, `prototype` injection
- All user inputs sanitized before storage

## Known Limitations

### vm2 Package
The application currently uses `vm2` for script execution, which has known vulnerabilities:
- **Status**: Deprecated package with security issues
- **Risk**: Code injection possible in script execution
- **Mitigation**: Scripts run in sandboxed renderer with limited permissions
- **Recommendation**: Migrate to `isolated-vm` or remove script execution feature

### Test Files
- Test files contain mock credentials (safe - not production code)
- Sample plugins contain placeholder data (safe - demo code only)
- These are excluded from production builds

## Security Best Practices

### For Developers
1. Never commit real credentials to repository
2. Use environment variables for sensitive configuration
3. Validate all user inputs before processing
4. Keep dependencies updated
5. Review security scan results regularly

### For Users
1. Only install plugins from trusted sources
2. Review plugin permissions before enabling
3. Use strong passwords for MQTT connections
4. Enable credential storage only on trusted devices
5. Keep application updated

## Reporting Security Issues

If you discover a security vulnerability, please email: [security contact]

**Do not** create public GitHub issues for security vulnerabilities.

## Security Checklist for Production

- [ ] Remove all test/demo hardcoded credentials
- [ ] Update all dependencies to latest secure versions
- [ ] Replace vm2 with secure alternative
- [ ] Enable HTTPS for all external API calls
- [ ] Implement rate limiting for API requests
- [ ] Add CSRF tokens to IPC communications
- [ ] Enable code signing for releases
- [ ] Implement automatic security updates
- [ ] Add security headers to web content
- [ ] Audit plugin system for vulnerabilities

## Compliance

This application handles:
- MQTT credentials (passwords, certificates)
- API keys (AI services)
- User-generated scripts
- Network communications

Ensure compliance with relevant data protection regulations in your jurisdiction.

## Updates

This security policy is reviewed quarterly and updated as needed.

Last updated: 2024
