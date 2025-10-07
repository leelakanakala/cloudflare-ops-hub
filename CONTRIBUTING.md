# Contributing to Ops Hub

Thank you for your interest in contributing to Ops Hub! This document provides guidelines and instructions for contributing.

## 🚀 Getting Started

1. **Fork the repository** on GitHub
2. **Clone your fork** locally:
   ```bash
   git clone https://github.com/YOUR_USERNAME/ops-hub-react.git
   cd ops-hub-react
   ```
3. **Install dependencies**:
   ```bash
   npm install
   ```
4. **Create a branch** for your feature:
   ```bash
   git checkout -b feature/your-feature-name
   ```

## 📝 Development Guidelines

### Code Style

- Use **ES6+ JavaScript** features
- Follow **existing code patterns** in the project
- Use **meaningful variable and function names**
- Add **comments** for complex logic
- Keep functions **small and focused**

### Project Structure

```
routes/          # Backend API routes (clean, focused modules)
app/             # Frontend React components
config/          # Configuration files
utils/           # Utility functions
threat-backend/  # Threat intelligence services
warp-backend/    # WARP profile services
```

### API Naming Convention

- Use descriptive, action-oriented names
- Examples:
  - `/api/dynamic-threat-feed/update` ✅
  - `/api/threat/simple-update` ❌

### Testing

Before submitting:

1. **Test locally**:
   ```bash
   npm run dev
   ```

2. **Test deployment**:
   ```bash
   npm run deploy
   ```

3. **Check logs**:
   ```bash
   wrangler tail --format pretty
   ```

## 🐛 Reporting Bugs

When reporting bugs, please include:

- **Description** of the issue
- **Steps to reproduce**
- **Expected behavior**
- **Actual behavior**
- **Screenshots** (if applicable)
- **Environment** (browser, OS, Cloudflare account type)

## ✨ Suggesting Features

Feature requests are welcome! Please:

- **Check existing issues** first
- **Describe the feature** clearly
- **Explain the use case**
- **Provide examples** if possible

## 📥 Pull Request Process

1. **Update documentation** if needed
2. **Test thoroughly** in your environment
3. **Write clear commit messages**:
   ```
   feat: add support for domain indicators
   fix: resolve Gateway List deletion issue
   docs: update API endpoint documentation
   ```

4. **Submit PR** with:
   - Clear title and description
   - Reference to related issues
   - Screenshots/logs if applicable

5. **Respond to feedback** promptly

## 🔒 Security

- **Never commit** API tokens or credentials
- Use **environment variables** for sensitive data
- Report security issues privately to maintainers

## 📋 Code Review Checklist

Before submitting, ensure:

- [ ] Code follows project style
- [ ] No console.logs in production code
- [ ] Error handling is proper
- [ ] API responses are consistent
- [ ] Documentation is updated
- [ ] No breaking changes (or clearly documented)
- [ ] Tested in local and deployed environment

## 🎯 Priority Areas

We especially welcome contributions in:

- Additional threat intelligence sources
- UI/UX improvements
- Performance optimizations
- Documentation improvements
- Test coverage
- Bug fixes

## 💬 Questions?

- Open a [Discussion](https://github.com/YOUR_USERNAME/ops-hub-react/discussions)
- Check existing [Issues](https://github.com/YOUR_USERNAME/ops-hub-react/issues)

## 📜 License

By contributing, you agree that your contributions will be licensed under the MIT License.

---

**Thank you for contributing to Ops Hub! 🙏**
