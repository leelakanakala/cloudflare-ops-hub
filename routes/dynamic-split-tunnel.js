// Dynamic Split Tunnel Update Routes
import { successResponse, errorResponse } from '../utils/api-response.js';
import { WARPProfileManager } from '../warp-backend/services/warpProfileManager';

export async function handleDynamicSplitTunnel(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method;

  try {
    const manager = new WARPProfileManager(env);
    
    // GET /api/dynamic-split-tunnel/status
    if (path === '/api/dynamic-split-tunnel/status' && method === 'GET') {
      const accountId = url.searchParams.get('account_id');
      const status = await manager.getStatus(accountId);
      return successResponse(status);
    }
    
    // GET /api/dynamic-split-tunnel/profiles
    if (path === '/api/dynamic-split-tunnel/profiles' && method === 'GET') {
      const accountId = url.searchParams.get('account_id');
      let account;
      
      if (accountId) {
        const accounts = await manager.getAccounts();
        account = accounts.find(a => a.id === accountId);
        if (!account) {
          return errorResponse('Account not found', null, 404);
        }
      } else {
        account = await manager.getSelectedAccount();
        if (!account) {
          return errorResponse('No account selected', null, 400);
        }
      }
      
      const profiles = await manager.getWARPProfiles(account.id);
      return successResponse({
        account_id: account.id,
        account_name: account.name,
        profiles,
        count: profiles.length
      });
    }
    
    // GET /api/dynamic-split-tunnel/accounts
    if (path === '/api/dynamic-split-tunnel/accounts' && method === 'GET') {
      const accounts = await manager.getAccounts();
      return successResponse({ accounts });
    }
    
    // POST /api/dynamic-split-tunnel/accounts
    if (path === '/api/dynamic-split-tunnel/accounts' && method === 'POST') {
      const body = await request.json();
      await manager.selectAccount(body.account_id);
      return successResponse({ message: 'Account selected' });
    }
    
    // POST /api/dynamic-split-tunnel/update
    if (path === '/api/dynamic-split-tunnel/update' && method === 'POST') {
      const body = await request.json();
      
      // Use the currently selected account if no account_id provided
      let accountId = body.account_id;
      if (!accountId) {
        const account = await manager.getSelectedAccount();
        accountId = account?.id;
      }
      
      const result = await manager.performUpdate(accountId, body.force_fetch || false);
      return successResponse(result);
    }
    
    return errorResponse('Endpoint not found', null, 404);
    
  } catch (error) {
    console.error('[Dynamic Split Tunnel] Error:', error);
    return errorResponse(error.message, error.stack);
  }
}
