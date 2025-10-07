# Cloudflare Ops Hub

> **Unified management platform for Cloudflare Zero Trust tools**  
> Built with React Router v7 and deployed as a Cloudflare Worker

[![Deploy to Cloudflare Workers](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/leelakanakala/cloudflare-ops-hub)

## 🚀 Features

### Dynamic Threat Feed Import
Automated threat intelligence collection and Gateway Lists management:
- ✅ Collect indicators from multiple threat intelligence sources
- ✅ Store indicators in Cloudflare R2
- ✅ Automatic Gateway Lists creation and updates
- ✅ Smart change detection (only updates when indicators change)
- ✅ Support for IPs and domains
- ✅ Real-time status dashboard with detailed logs

### Dynamic Split Tunnel Update
WARP device profile management with automatic IP range synchronization:
- ✅ Manage multiple Cloudflare accounts
- ✅ Sync split tunnel rules with external IP ranges (e.g., Zoom)
- ✅ Automatic profile updates across all WARP devices
- ✅ Real-time status monitoring

### Zoom IP Ranges
Fetch and cache Zoom IP ranges for split tunnel configuration:
- ✅ Automatic updates from Zoom's official source
- ✅ 24-hour caching for performance
- ✅ Force refresh capability

## 📋 Prerequisites

- Node.js 18+ and npm
- Cloudflare account with:
  - Workers (free tier works)
  - R2 storage (free tier: 10GB)
  - KV namespace (free tier works)
  - Zero Trust / Gateway (for threat feeds)
  - API token with appropriate permissions

## 🛠️ Installation

```bash
# Clone the repository
git clone https://github.com/leelakanakala/cloudflare-ops-hub.git
cd cloudflare-ops-hub

# Install dependencies
npm install

# Configure Cloudflare credentials
# Edit wrangler.jsonc with your account details

# Create required KV namespaces
wrangler kv:namespace create ZOOM_IP_CACHE
wrangler kv:namespace create THREAT_DATA

# Create R2 bucket
wrangler r2 bucket create ops-hub-threat-indicators

# Deploy to Cloudflare Workers
npm run deploy
```

## 🔧 Configuration

### Environment Variables (wrangler.jsonc)

```jsonc
{
  "vars": {
    "SELECTED_ACCOUNT_ID": "your-cloudflare-account-id",
    "CLOUDFLARE_API_TOKEN": "your-api-token",
    "ZOOM_IP_SOURCE_URL": "https://assets.zoom.us/docs/ipranges/Zoom.txt",
    "THREAT_SOURCES_CONFIG": "[{\"name\":\"Emerging Threats\",\"url\":\"...\",\"enabled\":true}]"
  }
}
```

### Threat Intelligence Sources

Configure threat sources in `THREAT_SOURCES_CONFIG`:

```json
[
  {
    "name": "Emerging Threats (Small)",
    "url": "https://rules.emergingthreats.net/blockrules/compromised-ips.txt",
    "format": "text",
    "enabled": true,
    "weight": 1.0
  }
]
```

## 🏗️ Architecture

### Project Structure

```
ops-hub-react/
├── app/                          # React Router frontend
│   ├── components/               # React components
│   │   ├── ThreatDashboard.jsx   # Threat feed UI
│   │   └── WarpDashboard.jsx     # Split tunnel UI
│   └── routes/                   # React Router routes
│       ├── home.jsx
│       ├── threat-feed.jsx
│       └── warp-manager.jsx
├── routes/                       # Backend API routes
│   ├── dynamic-threat-feed.js    # Threat intelligence endpoints
│   ├── dynamic-split-tunnel.js   # WARP profile endpoints
│   └── zoom-ip-ranges.js         # Zoom IP endpoints
├── threat-backend/               # Threat feed services
│   └── services/
│       ├── threatCollector.ts    # Collect from sources
│       ├── feedManager.ts        # Manage feeds
│       └── storageService.ts     # R2 storage
├── warp-backend/                 # WARP services
│   └── services/
│       └── warpProfileManager.js # Profile management
├── config/                       # Configuration
│   └── api-config.js             # API constants
├── utils/                        # Utilities
│   └── api-response.js           # Response helpers
└── server.js                     # Main router (85 lines!)
```

### API Endpoints

#### Dynamic Threat Feed
- `GET /api/dynamic-threat-feed/status` - Get current status
- `GET /api/dynamic-threat-feed/sources` - List threat sources
- `POST /api/dynamic-threat-feed/update` - Update threat feed
- `POST /api/dynamic-threat-feed/cleanup` - Delete all Gateway Lists
- `POST /api/dynamic-threat-feed/initialize` - Initialize feed
- `POST /api/dynamic-threat-feed/check-api-access` - Check API access

#### Dynamic Split Tunnel
- `GET /api/dynamic-split-tunnel/status` - Get status
- `GET /api/dynamic-split-tunnel/profiles` - List WARP profiles
- `GET /api/dynamic-split-tunnel/accounts` - List accounts
- `POST /api/dynamic-split-tunnel/accounts` - Select account
- `POST /api/dynamic-split-tunnel/update` - Update profiles

#### Zoom IP Ranges
- `GET /api/zoom-ip-ranges?force=true` - Get Zoom IP ranges

### Technology Stack

- **Frontend**: React Router v7, TailwindCSS
- **Backend**: Cloudflare Workers (Service Worker API)
- **Storage**: Cloudflare R2, KV
- **Build**: Vite, Wrangler
- **Language**: JavaScript/TypeScript

## 🚦 Usage

### Dynamic Threat Feed

1. Navigate to `/threat-feed`
2. View current status and active sources
3. Click "Update Threat Feed" to:
   - Collect indicators from sources
   - Store in R2
   - Create/update Gateway Lists
4. Use "Delete All Gateway Lists" for cleanup (requires double confirmation)

### Dynamic Split Tunnel

1. Navigate to `/warp-manager`
2. Select Cloudflare account
3. View current WARP profiles
4. Click "Update Split Tunnels" to sync IP ranges

## 🔒 Security

- API tokens stored as environment variables
- CORS headers properly configured
- Double confirmation for destructive actions
- No sensitive data in frontend code

## 📊 Monitoring

- Real-time logs in UI
- Cloudflare Workers analytics
- `wrangler tail` for live debugging

```bash
# Watch live logs
wrangler tail --format pretty
```

## 🤝 Contributing

Contributions welcome! Please:

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## 📝 License

MIT License - see LICENSE file for details

## 🙏 Acknowledgments

- Threat intelligence sources:
  - [Emerging Threats](https://rules.emergingthreats.net/)
- Built with [React Router v7](https://reactrouter.com/)
- Deployed on [Cloudflare Workers](https://workers.cloudflare.com/)

## 📞 Support

- Issues: [GitHub Issues](https://github.com/leelakanakala/cloudflare-ops-hub/issues)
- Discussions: [GitHub Discussions](https://github.com/leelakanakala/cloudflare-ops-hub/discussions)

---

**Made with ❤️ for Cloudflare Zero Trust administrators**
