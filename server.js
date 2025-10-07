import { getAssetFromKV } from "@cloudflare/kv-asset-handler";
import manifestJSON from "__STATIC_CONTENT_MANIFEST";
import { handleDynamicThreatFeed } from "./routes/dynamic-threat-feed.js";
import { handleDynamicSplitTunnel } from "./routes/dynamic-split-tunnel.js";
import { handleZoomIPRanges } from "./routes/zoom-ip-ranges.js";
import { CORS_HEADERS } from "./utils/api-response.js";

const assetManifest = JSON.parse(manifestJSON);

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;
    
    // Log every request with timestamp
    console.log(`[REQUEST ${new Date().toISOString()}] ${method} ${path}`);
    
    // Handle CORS preflight
    if (method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          ...CORS_HEADERS,
          'Access-Control-Max-Age': '86400'
        }
      });
    }
    
    // Route to appropriate handler
    if (path.startsWith('/api/dynamic-threat-feed')) {
      return handleDynamicThreatFeed(request, env);
    }
    
    if (path.startsWith('/api/dynamic-split-tunnel')) {
      return handleDynamicSplitTunnel(request, env);
    }
    
    if (path.startsWith('/api/zoom-ip-ranges')) {
      return handleZoomIPRanges(request, env);
    }
    
    // Legacy route compatibility (redirect to new routes)
    if (path.startsWith('/api/threat/')) {
      const newPath = path.replace('/api/threat/', '/api/dynamic-threat-feed/');
      return Response.redirect(url.origin + newPath, 301);
    }
    
    if (path.startsWith('/api/warp/')) {
      const newPath = path.replace('/api/warp/', '/api/dynamic-split-tunnel/');
      return Response.redirect(url.origin + newPath, 301);
    }
    
    // Unknown API route
    if (path.startsWith('/api/')) {
      return Response.json({
        success: false,
        error: { message: 'API endpoint not found' }
      }, {
        status: 404,
        headers: CORS_HEADERS
      });
    }
    
    // Serve static assets
    try {
      return await getAssetFromKV(
        { request, waitUntil: ctx.waitUntil.bind(ctx) },
        { ASSET_NAMESPACE: env.__STATIC_CONTENT, ASSET_MANIFEST: assetManifest }
      );
    } catch (error) {
      // Fallback to index.html for SPA routing
      try {
        const indexRequest = new Request(new URL("/index.html", url.origin), request);
        return await getAssetFromKV(
          { request: indexRequest, waitUntil: ctx.waitUntil.bind(ctx) },
          { ASSET_NAMESPACE: env.__STATIC_CONTENT, ASSET_MANIFEST: assetManifest }
        );
      } catch (e) {
        return new Response("Not Found", { status: 404 });
      }
    }
  },
};
