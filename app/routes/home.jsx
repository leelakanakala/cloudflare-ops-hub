import { Link } from "react-router";

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-black">
      <div className="container mx-auto px-4 py-16">
        <header className="text-center mb-16">
          <h1 className="text-5xl font-bold mb-4 bg-gradient-to-r from-green-400 to-blue-500 bg-clip-text text-transparent">
            Cloudflare Ops Hub
          </h1>
          <p className="text-xl text-gray-400">
            Unified management platform for Cloudflare Zero Trust
          </p>
        </header>

        <div className="grid md:grid-cols-2 gap-8 max-w-5xl mx-auto">
          {/* WARP Split Tunnel Manager Card */}
          <Link
            to="/warp-manager"
            className="group relative bg-gray-800 rounded-2xl p-8 border border-gray-700 hover:border-green-500 transition-all duration-300 hover:shadow-2xl hover:shadow-green-500/20"
          >
            <div className="absolute top-4 right-4 text-4xl">🚀</div>
            <h2 className="text-2xl font-bold mb-3 text-green-400">
              WARP Split Tunnel Manager
            </h2>
            <p className="text-gray-400 mb-4">
              Automatically sync Cloudflare Zero Trust WARP profiles with external IP ranges
            </p>
            <ul className="space-y-2 text-sm text-gray-500">
              <li>✓ Manage WARP device profiles</li>
              <li>✓ Sync Zoom IP ranges</li>
              <li>✓ Split tunnel configuration</li>
              <li>✓ Automated updates</li>
            </ul>
            <div className="mt-6 text-green-400 group-hover:translate-x-2 transition-transform inline-flex items-center">
              Launch Tool →
            </div>
          </Link>

          {/* Dynamic Threat Feed Card */}
          <Link
            to="/threat-feed"
            className="group relative bg-gray-800 rounded-2xl p-8 border border-gray-700 hover:border-blue-500 transition-all duration-300 hover:shadow-2xl hover:shadow-blue-500/20"
          >
            <div className="absolute top-4 right-4 text-4xl">🛡️</div>
            <h2 className="text-2xl font-bold mb-3 text-blue-400">
              Dynamic Threat Feed
            </h2>
            <p className="text-gray-400 mb-4">
              Manage threat intelligence feeds for Cloudflare Gateway
            </p>
            <ul className="space-y-2 text-sm text-gray-500">
              <li>✓ Custom threat sources</li>
              <li>✓ Authentication headers</li>
              <li>✓ Automated feed updates</li>
              <li>✓ Gateway integration</li>
            </ul>
            <div className="mt-6 text-blue-400 group-hover:translate-x-2 transition-transform inline-flex items-center">
              Launch Tool →
            </div>
          </Link>
        </div>

        <footer className="text-center mt-16 text-gray-600 text-sm">
          <p>Powered by Cloudflare Workers & React Router v7</p>
        </footer>
      </div>
    </div>
  );
}
