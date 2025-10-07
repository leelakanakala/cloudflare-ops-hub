// Zoom IP Ranges Routes (legacy compatibility)
import { successResponse, errorResponse } from '../utils/api-response.js';

export async function handleZoomIPRanges(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method;

  try {
    // GET /api/zoom-ip-ranges
    if (path === '/api/zoom-ip-ranges' && method === 'GET') {
      const forceRefresh = url.searchParams.get('force') === 'true';
      const cacheKey = 'zoom-ip-ranges';
      
      if (!forceRefresh) {
        const cached = await env.ZOOM_IP_CACHE.get(cacheKey, { type: 'json' });
        if (cached) {
          return successResponse(cached, 'Returned cached data');
        }
      }
      
      const sourceUrl = env.ZOOM_IP_SOURCE_URL || 'https://assets.zoom.us/docs/ipranges/Zoom.txt';
      const response = await fetch(sourceUrl);
      
      if (!response.ok) {
        return errorResponse('Failed to fetch Zoom IP ranges');
      }
      
      const text = await response.text();
      const lines = text.split('\n').filter(line => line.trim() && !line.startsWith('#'));
      
      const data = {
        ip_ranges: lines,
        count: lines.length,
        last_updated: new Date().toISOString(),
        source: sourceUrl
      };
      
      await env.ZOOM_IP_CACHE.put(cacheKey, JSON.stringify(data), {
        expirationTtl: 86400 // 24 hours
      });
      
      return successResponse(data, 'Fetched fresh data');
    }
    
    return errorResponse('Endpoint not found', null, 404);
    
  } catch (error) {
    console.error('[Zoom IP Ranges] Error:', error);
    return errorResponse(error.message, error.stack);
  }
}
