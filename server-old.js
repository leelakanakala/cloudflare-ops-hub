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
          const accountId = url.searchParams.get('account_id');
          let account;
          
          if (accountId) {
            const accounts = await manager.getAccounts();
            account = accounts.find(a => a.id === accountId);
            if (!account) {
              return Response.json({ success: false, error: { message: 'Account not found' } }, { status: 404 });
            }
          } else {
            account = await manager.getSelectedAccount();
            if (!account) {
              return Response.json({ success: false, error: { message: 'No account selected' } }, { status: 400 });
            }
          }
          
          const profiles = await manager.getWARPProfiles(account.id);
          return Response.json({ 
            success: true, 
            data: { account_id: account.id, account_name: account.name, profiles, count: profiles.length }
          }, {
            headers: { 'Access-Control-Allow-Origin': '*' }
          });
        }
        
        if (path === '/api/warp/accounts' && method === 'GET') {
          const accounts = await manager.getAccounts();
          return Response.json({ success: true, data: { accounts } }, {
            headers: { 'Access-Control-Allow-Origin': '*' }
          });
        }
        
        if (path === '/api/warp/accounts' && method === 'POST') {
          const body = await request.json();
          await manager.selectAccount(body.account_id);
          return Response.json({ success: true, data: { message: 'Account selected' } }, {
            headers: { 'Access-Control-Allow-Origin': '*' }
          });
        }
        
        if (path === '/api/warp/update' && method === 'POST') {
          const body = await request.json();
          // Use the currently selected account if no account_id provided
          let accountId = body.account_id;
          if (!accountId) {
            const account = await manager.getSelectedAccount();
            accountId = account?.id;
          }
          const result = await manager.performUpdate(accountId, body.force_fetch || false);
          return Response.json({ success: true, data: result }, {
            headers: { 'Access-Control-Allow-Origin': '*' }
          });
        }
        return Response.json({ success: false, error: { message: 'API endpoint not found' } }, { status: 404 });
      } catch (error) {
        console.error('API Error:', error);
        return Response.json({ 
          success: false, 
          error: { 
            message: error.message,
            stack: error.stack 
          }
        }, { 
          status: 500,
          headers: { 'Access-Control-Allow-Origin': '*' }
        });
      }
    }
    
    // Handle Threat Feed API routes (local backend)
    if (path.startsWith('/api/threat/')) {
      try {
        const { FeedManager } = await import('./threat-backend/services/feedManager.ts');
        const manager = new FeedManager(env);
        
        if (path === '/api/threat/status' && method === 'GET') {
          
          // Get R2 data for accurate stats
          const r2Object = await env.THREAT_STORAGE.get('simple-indicators.json');
          let r2Stats = null;
          
          if (r2Object) {
            const r2Data = await r2Object.json();
            r2Stats = {
              total_indicators: r2Data.length,
              last_updated: r2Object.uploaded || new Date().toISOString()
            };
          }
          
          // Get Gateway List info
          const accountId = env.SELECTED_ACCOUNT_ID || env.CLOUDFLARE_ACCOUNT_ID;
          const apiToken = env.CLOUDFLARE_API_TOKEN;
          const gatewayUrl = `https://api.cloudflare.com/client/v4/accounts/${accountId}/gateway/lists`;
          
          let cloudflareStats = { list_count: 0, total_items: 0 };
          
          try {
            const listResponse = await fetch(gatewayUrl, {
              headers: {
                'Authorization': `Bearer ${apiToken}`,
                'Content-Type': 'application/json'
              }
            });
            
            if (listResponse.ok) {
              const listData = await listResponse.json();
              if (listData.success && listData.result) {
                const ourLists = listData.result.filter(l => l.name.startsWith('ops-hub-'));
                cloudflareStats.list_count = ourLists.length;
                cloudflareStats.total_items = ourLists.reduce((sum, list) => sum + (list.count || 0), 0);
              }
            }
          } catch (error) {
            console.error('[Status] Failed to get Gateway Lists:', error);
          }
          
          const status = {
            metadata: {
              last_updated: r2Stats?.last_updated || null,
              total_indicators: r2Stats?.total_indicators || 0
            },
            r2_stats: r2Stats,
            cloudflare_stats: cloudflareStats
          };
          
          return Response.json({ success: true, data: status }, {
            headers: { 'Access-Control-Allow-Origin': '*' }
          });
        }
        
        if (path === '/api/threat/sources' && method === 'GET') {
          const sources = manager.getActiveSources();
          return Response.json({ success: true, data: sources }, {
            headers: { 'Access-Control-Allow-Origin': '*' }
          });
        }
        
        if (path === '/api/threat/update' && method === 'POST') {
          const result = await manager.updateThreatFeed();
          console.log('[Threat Feed] Update completed:', result.success);
          return Response.json({ success: result.success, data: result }, {
            headers: { 'Access-Control-Allow-Origin': '*' }
          });
        }
        
        if (path === '/api/threat/initialize' && method === 'POST') {
          const metadata = await manager.initialize();
          return Response.json({ success: true, data: metadata }, {
            headers: { 'Access-Control-Allow-Origin': '*' }
          });
        }
        
        if (path === '/api/threat/reset' && method === 'POST') {
          // Reset/clear all threat feed data
          const { StorageService } = await import('./threat-backend/services/storageService.ts');
          const storage = new StorageService(env);
          
          try {
            await storage.clearAllData();
            return Response.json({ 
              success: true, 
              message: 'All threat feed data cleared successfully' 
            }, {
              headers: { 'Access-Control-Allow-Origin': '*' }
            });
          } catch (error) {
            return Response.json({ 
              success: false, 
              error: { message: error.message } 
            }, {
              headers: { 'Access-Control-Allow-Origin': '*' }
            });
          }
        }
        
        if (path === '/api/threat/test-indicator-feed' && method === 'GET') {
          // Test if account has access to Indicator Feed API
          const accountId = env.SELECTED_ACCOUNT_ID || env.CLOUDFLARE_ACCOUNT_ID;
          const apiToken = env.CLOUDFLARE_API_TOKEN;
          
          if (!accountId || !apiToken) {
            return Response.json({ 
              success: false, 
              error: { message: 'Missing account ID or API token' } 
            }, {
              headers: { 'Access-Control-Allow-Origin': '*' }
            });
          }
          
          try {
            const testUrl = `https://api.cloudflare.com/client/v4/accounts/${accountId}/intel/indicator-feeds`;
            console.log(`Testing Indicator Feed API: ${testUrl}`);
            
            const response = await fetch(testUrl, {
              method: 'GET',
              headers: {
                'Authorization': `Bearer ${apiToken}`,
                'Content-Type': 'application/json'
              }
            });
            
            const data = await response.json();
            
            return Response.json({ 
              success: response.ok,
              status: response.status,
              data: data,
              message: response.ok 
                ? 'Indicator Feed API is available on your account!' 
                : 'Indicator Feed API not available (may require Enterprise plan)'
            }, {
              headers: { 'Access-Control-Allow-Origin': '*' }
            });
          } catch (error) {
            return Response.json({ 
              success: false, 
              error: { message: error.message } 
            }, {
              headers: { 'Access-Control-Allow-Origin': '*' }
            });
          }
        }
        
        if (path === '/api/threat/cleanup-lists' && method === 'POST') {
          // Cleanup endpoint - delete all Gateway Lists
          const accountId = env.SELECTED_ACCOUNT_ID || env.CLOUDFLARE_ACCOUNT_ID;
          const apiToken = env.CLOUDFLARE_API_TOKEN;
          const gatewayUrl = `https://api.cloudflare.com/client/v4/accounts/${accountId}/gateway/lists`;
          
          try {
            const listResponse = await fetch(gatewayUrl, {
              headers: {
                'Authorization': `Bearer ${apiToken}`,
                'Content-Type': 'application/json'
              }
            });
            
            const listData = await listResponse.json();
            const deletedLists = [];
            
            if (listData.success && listData.result) {
              for (const list of listData.result) {
                const deleteUrl = `${gatewayUrl}/${list.id}`;
                const deleteResponse = await fetch(deleteUrl, {
                  method: 'DELETE',
                  headers: {
                    'Authorization': `Bearer ${apiToken}`,
                    'Content-Type': 'application/json'
                  }
                });
                
                if (deleteResponse.ok) {
                  deletedLists.push({ name: list.name, id: list.id });
                }
              }
            }
            
            return Response.json({ 
              success: true,
              deleted_count: deletedLists.length,
              deleted_lists: deletedLists,
              message: `Deleted ${deletedLists.length} Gateway Lists`
            }, {
              headers: { 'Access-Control-Allow-Origin': '*' }
            });
          } catch (error) {
            return Response.json({ 
              success: false, 
              error: { message: error.message } 
            }, {
              status: 500,
              headers: { 'Access-Control-Allow-Origin': '*' }
            });
          }
        }
        
        if (path === '/api/threat/simple-update' && method === 'POST') {
          // Simple flow: Collect -> Store in R2 -> Create Indicator Feed
          const accountId = env.SELECTED_ACCOUNT_ID || env.CLOUDFLARE_ACCOUNT_ID;
          const apiToken = env.CLOUDFLARE_API_TOKEN;
          
          console.log('🚀 Simple Update: Starting...');
          
          try {
            // Step 1: Collect from small source
            console.log('📥 Step 1: Collecting from Emerging Threats (Small)...');
            const { ThreatCollector } = await import('./threat-backend/services/threatCollector.ts');
            const collector = new ThreatCollector(env);
            const result = await collector.collectThreatIntelligence();
            
            console.log(`✅ Collected ${result.indicators.size} indicators`);
            console.log(`   - IPs: ${result.stats.unique_ips}`);
            console.log(`   - Domains: ${result.stats.unique_domains}`);
            
            // Step 2: Store in R2
            console.log('💾 Step 2: Storing in R2...');
            const indicatorsArray = Array.from(result.indicators.values());
            const r2Data = JSON.stringify(indicatorsArray);
            
            await env.THREAT_STORAGE.put('simple-indicators.json', r2Data, {
              httpMetadata: {
                contentType: 'application/json'
              }
            });
            
            console.log(`✅ Stored ${indicatorsArray.length} indicators in R2 (${(r2Data.length / 1024).toFixed(2)} KB)`);
            
            // Step 3: Check for changes
            console.log('🔍 Step 3: Checking for changes...');
            
            const oldR2Object = await env.THREAT_STORAGE.get('simple-indicators-previous.json');
            let hasChanges = true;
            
            if (oldR2Object) {
              const oldData = await oldR2Object.json();
              const oldValues = new Set(oldData.map(ind => ind.value));
              const newValues = new Set(indicatorsArray.map(ind => ind.value));
              
              if (oldValues.size === newValues.size && 
                  [...oldValues].every(v => newValues.has(v))) {
                hasChanges = false;
                console.log('ℹ️  No changes detected in indicators');
              } else {
                console.log(`📊 Changes detected: ${oldValues.size} → ${newValues.size} indicators`);
              }
            } else {
              console.log('📊 First run - no previous data to compare');
            }
            
            if (!hasChanges) {
              console.log('⏭️  Skipping Gateway List update - no changes needed');
              console.log('🎉 Simple Update: Complete (no changes)!');
              
              return Response.json({ 
                success: true,
                list_id: null,
                list_name: 'ops-hub-simple-list',
                indicators_count: indicatorsArray.length,
                stats: {
                  unique_ips: result.stats.unique_ips,
                  unique_domains: result.stats.unique_domains,
                  sources_processed: result.stats.sources_processed,
                  sources_total: result.stats.sources_total
                },
                no_changes: true,
                message: 'No changes detected - Gateway List unchanged'
              }, {
                headers: { 'Access-Control-Allow-Origin': '*' }
              });
            }
            
            // Step 4: Delete old Gateway Lists
            console.log('🗑️  Step 4: Cleaning up old Gateway Lists...');
            
            const listName = 'ops-hub-simple-list';
            const gatewayUrl = `https://api.cloudflare.com/client/v4/accounts/${accountId}/gateway/lists`;
            
            // Check if list exists
            const listResponse = await fetch(gatewayUrl, {
              headers: {
                'Authorization': `Bearer ${apiToken}`,
                'Content-Type': 'application/json'
              }
            });
            
            const listData = await listResponse.json();
            
            // Delete all old ops-hub lists
            if (listData.success && listData.result) {
              const oldLists = listData.result.filter(l => l.name.startsWith('ops-hub-'));
              console.log(`   Found ${oldLists.length} old Gateway Lists to delete`);
              
              for (const list of oldLists) {
                const deleteUrl = `${gatewayUrl}/${list.id}`;
                await fetch(deleteUrl, {
                  method: 'DELETE',
                  headers: {
                    'Authorization': `Bearer ${apiToken}`,
                    'Content-Type': 'application/json'
                  }
                });
                console.log(`   Deleted: ${list.name} (${list.id})`);
              }
            }
            
            // Step 5: Create new Gateway List
            console.log('☁️  Step 5: Creating new Gateway List...');
            
            const createResponse = await fetch(gatewayUrl, {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${apiToken}`,
                'Content-Type': 'application/json'
              },
              body: JSON.stringify({
                name: listName,
                type: 'IP',
                description: 'Simple threat feed from Emerging Threats'
              })
            });
            
            const createData = await createResponse.json();
            
            if (!createResponse.ok) {
              throw new Error(`Failed to create Gateway List: ${JSON.stringify(createData)}`);
            }
            
            const listId = createData.result.id;
            console.log(`   Created new Gateway List: ${listId}`);
            
            // Step 6: Upload indicators to Gateway List
            console.log('📤 Step 6: Uploading indicators to Gateway List...');
            const items = indicatorsArray.map(ind => ({
              value: ind.value,
              comment: `Score: ${ind.score} - Sources: ${ind.sources.join(', ')}`
            }));
            
            const updateUrl = `${gatewayUrl}/${listId}`;
            const updateResponse = await fetch(updateUrl, {
              method: 'PATCH',
              headers: {
                'Authorization': `Bearer ${apiToken}`,
                'Content-Type': 'application/json'
              },
              body: JSON.stringify({
                append: items
              })
            });
            
            const updateData = await updateResponse.json();
            
            if (!updateResponse.ok) {
              throw new Error(`Failed to upload indicators: ${JSON.stringify(updateData)}`);
            }
            
            console.log(`✅ Uploaded ${items.length} indicators to Gateway List`);
            
            // Save current data as previous for next comparison
            await env.THREAT_STORAGE.put('simple-indicators-previous.json', r2Data, {
              httpMetadata: {
                contentType: 'application/json'
              }
            });
            console.log('💾 Saved current indicators for future comparison');
            
            console.log('🎉 Simple Update: Complete!');
            
            return Response.json({ 
              success: true,
              list_id: listId,
              list_name: listName,
              indicators_count: items.length,
              stats: {
                unique_ips: result.stats.unique_ips,
                unique_domains: result.stats.unique_domains,
                sources_processed: result.stats.sources_processed,
                sources_total: result.stats.sources_total
              },
              message: 'Successfully updated Gateway List!'
            }, {
              headers: { 'Access-Control-Allow-Origin': '*' }
            });
            
          } catch (error) {
            console.error('❌ Simple Update Error:', error);
            return Response.json({ 
              success: false, 
              error: { message: error.message, stack: error.stack } 
            }, {
              status: 500,
              headers: { 'Access-Control-Allow-Origin': '*' }
            });
          }
        }
        
        return Response.json({ success: false, error: { message: 'Threat API endpoint not found' } }, { 
          status: 404,
          headers: { 'Access-Control-Allow-Origin': '*' }
        });
      } catch (error) {
        console.error('[Threat Feed] Error:', error);
        return Response.json({
          success: false,
          error: { message: error.message }
        }, { 
          status: 500,
          headers: { 'Access-Control-Allow-Origin': '*' }
        });
      }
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
