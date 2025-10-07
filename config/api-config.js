// API Configuration Constants

export const API_ROUTES = {
  THREAT_FEED: '/api/dynamic-threat-feed',
  SPLIT_TUNNEL: '/api/dynamic-split-tunnel',
  ZOOM_IP: '/api/zoom-ip-ranges'
};

export const CLOUDFLARE_API_BASE = 'https://api.cloudflare.com/client/v4';

export function getCloudflareHeaders(apiToken) {
  return {
    'Authorization': `Bearer ${apiToken}`,
    'Content-Type': 'application/json'
  };
}

export function getAccountId(env) {
  return env.SELECTED_ACCOUNT_ID || env.CLOUDFLARE_ACCOUNT_ID;
}
