// Dynamic Threat Feed Import Routes
import { successResponse, errorResponse } from '../utils/api-response.js';
import { CLOUDFLARE_API_BASE, getCloudflareHeaders, getAccountId } from '../config/api-config.js';

export async function handleDynamicThreatFeed(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method;

  try {
    const { FeedManager } = await import('../threat-backend/services/feedManager.ts');
    const manager = new FeedManager(env);
    
    // GET /api/dynamic-threat-feed/status
    if (path === '/api/dynamic-threat-feed/status' && method === 'GET') {
      return await getStatus(env);
    }
    
    // GET /api/dynamic-threat-feed/sources
    if (path === '/api/dynamic-threat-feed/sources' && method === 'GET') {
      const sources = manager.getActiveSources();
      return successResponse(sources);
    }
    
    // POST /api/dynamic-threat-feed/update
    if (path === '/api/dynamic-threat-feed/update' && method === 'POST') {
      return await simpleUpdate(env);
    }
    
    // POST /api/dynamic-threat-feed/cleanup
    if (path === '/api/dynamic-threat-feed/cleanup' && method === 'POST') {
      return await cleanupGatewayLists(env);
    }
    
    // POST /api/dynamic-threat-feed/initialize
    if (path === '/api/dynamic-threat-feed/initialize' && method === 'POST') {
      const metadata = await manager.initialize();
      return successResponse(metadata);
    }
    
    // POST /api/dynamic-threat-feed/check-api-access
    if (path === '/api/dynamic-threat-feed/check-api-access' && method === 'POST') {
      return await checkIndicatorFeedAccess(env);
    }
    
    return errorResponse('Endpoint not found', null, 404);
    
  } catch (error) {
    console.error('[Dynamic Threat Feed] Error:', error);
    return errorResponse(error.message, error.stack);
  }
}

// Get current status
async function getStatus(env) {
  const r2Object = await env.THREAT_STORAGE.get('simple-indicators.json');
  let r2Stats = null;
  
  if (r2Object) {
    const r2Data = await r2Object.json();
    r2Stats = {
      total_indicators: r2Data.length,
      last_updated: r2Object.uploaded || new Date().toISOString()
    };
  }
  
  const accountId = getAccountId(env);
  const apiToken = env.CLOUDFLARE_API_TOKEN;
  const gatewayUrl = `${CLOUDFLARE_API_BASE}/accounts/${accountId}/gateway/lists`;
  
  let cloudflareStats = { list_count: 0, total_items: 0 };
  
  try {
    const listResponse = await fetch(gatewayUrl, {
      headers: getCloudflareHeaders(apiToken)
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
  
  return successResponse(status);
}

// Simple update flow: Collect -> Store -> Update Gateway Lists
async function simpleUpdate(env) {
  const accountId = getAccountId(env);
  const apiToken = env.CLOUDFLARE_API_TOKEN;
  
  console.log('🚀 Dynamic Threat Feed: Starting update...');
  
  try {
    // Step 1: Collect indicators
    console.log('📥 Step 1: Collecting threat intelligence...');
    const { ThreatCollector } = await import('../threat-backend/services/threatCollector.ts');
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
      httpMetadata: { contentType: 'application/json' }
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
      
      if (oldValues.size === newValues.size && [...oldValues].every(v => newValues.has(v))) {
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
      console.log('🎉 Update Complete (no changes)!');
      
      return successResponse({
        list_id: null,
        list_name: 'ops-hub-simple-list',
        indicators_count: indicatorsArray.length,
        stats: {
          unique_ips: result.stats.unique_ips,
          unique_domains: result.stats.unique_domains,
          sources_processed: result.stats.sources_processed,
          sources_total: result.stats.sources_total
        },
        no_changes: true
      }, 'No changes detected - Gateway List unchanged');
    }
    
    // Step 4: Delete old Gateway Lists
    console.log('🗑️  Step 4: Cleaning up old Gateway Lists...');
    
    const listName = 'ops-hub-simple-list';
    const gatewayUrl = `${CLOUDFLARE_API_BASE}/accounts/${accountId}/gateway/lists`;
    
    const listResponse = await fetch(gatewayUrl, {
      headers: getCloudflareHeaders(apiToken)
    });
    
    const listData = await listResponse.json();
    
    if (listData.success && listData.result) {
      const oldLists = listData.result.filter(l => l.name.startsWith('ops-hub-'));
      console.log(`   Found ${oldLists.length} old Gateway Lists to delete`);
      
      for (const list of oldLists) {
        await fetch(`${gatewayUrl}/${list.id}`, {
          method: 'DELETE',
          headers: getCloudflareHeaders(apiToken)
        });
        console.log(`   Deleted: ${list.name} (${list.id})`);
      }
    }
    
    // Step 5: Create new Gateway List
    console.log('☁️  Step 5: Creating new Gateway List...');
    
    const createResponse = await fetch(gatewayUrl, {
      method: 'POST',
      headers: getCloudflareHeaders(apiToken),
      body: JSON.stringify({
        name: listName,
        type: 'IP',
        description: 'Dynamic threat feed from Emerging Threats'
      })
    });
    
    const createData = await createResponse.json();
    
    if (!createResponse.ok) {
      throw new Error(`Failed to create Gateway List: ${JSON.stringify(createData)}`);
    }
    
    const listId = createData.result.id;
    console.log(`   Created new Gateway List: ${listId}`);
    
    // Step 6: Upload indicators
    console.log('📤 Step 6: Uploading indicators to Gateway List...');
    const items = indicatorsArray.map(ind => ({
      value: ind.value,
      comment: `Score: ${ind.score} - Sources: ${ind.sources.join(', ')}`
    }));
    
    const updateResponse = await fetch(`${gatewayUrl}/${listId}`, {
      method: 'PATCH',
      headers: getCloudflareHeaders(apiToken),
      body: JSON.stringify({ append: items })
    });
    
    const updateData = await updateResponse.json();
    
    if (!updateResponse.ok) {
      throw new Error(`Failed to upload indicators: ${JSON.stringify(updateData)}`);
    }
    
    console.log(`✅ Uploaded ${items.length} indicators to Gateway List`);
    
    // Save current data as previous for next comparison
    await env.THREAT_STORAGE.put('simple-indicators-previous.json', r2Data, {
      httpMetadata: { contentType: 'application/json' }
    });
    console.log('💾 Saved current indicators for future comparison');
    
    console.log('🎉 Dynamic Threat Feed: Update Complete!');
    
    return successResponse({
      list_id: listId,
      list_name: listName,
      indicators_count: items.length,
      stats: {
        unique_ips: result.stats.unique_ips,
        unique_domains: result.stats.unique_domains,
        sources_processed: result.stats.sources_processed,
        sources_total: result.stats.sources_total
      }
    }, 'Successfully updated Gateway List!');
    
  } catch (error) {
    console.error('❌ Dynamic Threat Feed Update Error:', error);
    return errorResponse(error.message, error.stack);
  }
}

// Cleanup all Gateway Lists
async function cleanupGatewayLists(env) {
  const accountId = getAccountId(env);
  const apiToken = env.CLOUDFLARE_API_TOKEN;
  const gatewayUrl = `${CLOUDFLARE_API_BASE}/accounts/${accountId}/gateway/lists`;
  
  try {
    const listResponse = await fetch(gatewayUrl, {
      headers: getCloudflareHeaders(apiToken)
    });
    
    const listData = await listResponse.json();
    const deletedLists = [];
    
    if (listData.success && listData.result) {
      for (const list of listData.result) {
        const deleteResponse = await fetch(`${gatewayUrl}/${list.id}`, {
          method: 'DELETE',
          headers: getCloudflareHeaders(apiToken)
        });
        
        if (deleteResponse.ok) {
          deletedLists.push({ name: list.name, id: list.id });
        }
      }
    }
    
    return successResponse({
      deleted_count: deletedLists.length,
      deleted_lists: deletedLists
    }, `Deleted ${deletedLists.length} Gateway Lists`);
    
  } catch (error) {
    return errorResponse(error.message);
  }
}

// Check Indicator Feed API access
async function checkIndicatorFeedAccess(env) {
  const accountId = getAccountId(env);
  const apiToken = env.CLOUDFLARE_API_TOKEN;
  
  try {
    const response = await fetch(
      `${CLOUDFLARE_API_BASE}/accounts/${accountId}/intel/indicator-feeds`,
      { headers: getCloudflareHeaders(apiToken) }
    );
    
    const data = await response.json();
    
    return successResponse({
      status: response.status,
      data: data
    }, response.ok 
      ? 'Indicator Feed API is available!' 
      : 'Indicator Feed API not available (may require Enterprise plan)');
      
  } catch (error) {
    return errorResponse(error.message);
  }
}
