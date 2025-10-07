import { useState, useEffect } from "react";

const API_BASE = '/api/dynamic-threat-feed';

export default function ThreatDashboard() {
  const [status, setStatus] = useState(null);
  const [sources, setSources] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    loadStatus();
    loadSources();
  }, []);

  const addLog = (message, type = 'info') => {
    const timestamp = new Date().toLocaleTimeString();
    setLogs(prev => [...prev, { message, type, timestamp }].slice(-50));
  };

  const loadStatus = async () => {
    try {
      const response = await fetch(`${API_BASE}/status`);
      
      if (!response.ok) {
        addLog(`Status API returned ${response.status}: ${response.statusText}`, 'error');
        setLoading(false);
        return;
      }
      
      const data = await response.json();
      
      if (data.success) {
        setStatus(data.data);
        addLog('Status loaded successfully', 'success');
      } else {
        addLog(`Failed to load status: ${data.error?.message || 'Unknown error'}`, 'error');
      }
    } catch (error) {
      addLog(`Error loading status: ${error.message}`, 'error');
      console.error('Status load error:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadSources = async () => {
    try {
      const response = await fetch(`${API_BASE}/sources`);
      
      if (!response.ok) {
        addLog(`Sources API returned ${response.status}: ${response.statusText}`, 'error');
        return;
      }
      
      const data = await response.json();
      
      if (data.success && data.data) {
        setSources(data.data);
        addLog(`Loaded ${data.data.length} threat sources`, 'info');
      } else {
        addLog(`Failed to load sources: ${data.error?.message || 'Unknown error'}`, 'error');
      }
    } catch (error) {
      addLog(`Error loading sources: ${error.message}`, 'error');
      console.error('Sources load error:', error);
    }
  };

  const cleanupLists = async () => {
    // First confirmation
    const firstConfirm = window.confirm(
      '⚠️ WARNING: This will DELETE ALL Gateway Lists in your account!\n\n' +
      'This action cannot be undone.\n\n' +
      'Are you sure you want to continue?'
    );
    
    if (!firstConfirm) {
      addLog('❌ Cleanup cancelled by user', 'info');
      return;
    }
    
    // Second confirmation
    const secondConfirm = window.confirm(
      '🚨 FINAL CONFIRMATION\n\n' +
      'This will permanently delete ALL Gateway Lists.\n\n' +
      'Type YES in your mind and click OK to proceed.'
    );
    
    if (!secondConfirm) {
      addLog('❌ Cleanup cancelled by user', 'info');
      return;
    }
    
    addLog('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━', 'info');
    addLog('🗑️  Starting Gateway Lists cleanup...', 'info');
    setUpdating(true);
    
    try {
      const response = await fetch(`${API_BASE}/cleanup`, { method: 'POST' });
      
      if (!response.ok) {
        const errorText = await response.text();
        addLog(`✗ Cleanup failed with status ${response.status}`, 'error');
        addLog(`   Error: ${errorText.substring(0, 200)}`, 'error');
        setUpdating(false);
        return;
      }
      
      const data = await response.json();
      
      if (data.success) {
        addLog('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━', 'success');
        addLog(`✓ ${data.message}`, 'success');
        addLog('', 'info');
        addLog(`📊 Deleted ${data.deleted_count} Gateway Lists:`, 'info');
        data.deleted_lists.slice(0, 5).forEach(list => {
          addLog(`  • ${list.name}`, 'info');
        });
        if (data.deleted_count > 5) {
          addLog(`  ... and ${data.deleted_count - 5} more`, 'info');
        }
        addLog('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━', 'success');
        loadStatus();
      } else {
        addLog(`✗ Cleanup failed: ${data.error?.message || 'Unknown error'}`, 'error');
      }
    } catch (error) {
      addLog(`✗ Error: ${error.message}`, 'error');
      console.error('Cleanup error:', error);
    } finally {
      setUpdating(false);
    }
  };

  const triggerUpdate = async () => {
    addLog('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━', 'info');
    addLog('🚀 Starting threat feed update...', 'info');
    
    setUpdating(true);
    
    try {
      const response = await fetch(`${API_BASE}/update`, { method: 'POST' });
      
      if (!response.ok) {
        const errorText = await response.text();
        addLog(`✗ Update failed with status ${response.status}`, 'error');
        addLog(`   Error: ${errorText.substring(0, 200)}`, 'error');
        setUpdating(false);
        return;
      }
      
      const data = await response.json();
      
      if (data.success) {
        addLog('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━', 'success');
        addLog(`✓ ${data.message || 'Update completed successfully'}`, 'success');
        addLog('', 'info');
        
        if (data.no_changes) {
          addLog('ℹ️  No changes detected:', 'info');
          addLog(`  • Indicators remain the same: ${data.indicators_count}`, 'info');
          if (data.stats) {
            addLog(`  • IPs: ${data.stats.unique_ips}`, 'info');
            addLog(`  • Domains: ${data.stats.unique_domains}`, 'info');
          }
          addLog('', 'info');
          addLog('⏭️  Gateway List update skipped - no changes needed', 'info');
        } else {
          addLog('📊 Summary:', 'info');
          addLog(`  • Gateway List Name: ${data.list_name}`, 'info');
          addLog(`  • Gateway List ID: ${data.list_id}`, 'info');
          addLog(`  • Total Indicators: ${data.indicators_count}`, 'info');
          if (data.stats) {
            addLog(`  • IPs: ${data.stats.unique_ips}`, 'info');
            addLog(`  • Domains: ${data.stats.unique_domains}`, 'info');
            addLog(`  • Sources: ${data.stats.sources_processed}/${data.stats.sources_total}`, 'info');
          }
          addLog('', 'info');
          addLog('✅ Data stored in R2: simple-indicators.json', 'info');
          addLog('✅ Old Gateway Lists deleted', 'info');
          addLog('✅ New Gateway List created in Cloudflare Zero Trust', 'info');
        }
        
        addLog('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━', 'success');
        loadStatus();
      } else {
        addLog(`✗ Update failed: ${data.error?.message || 'Unknown error'}`, 'error');
        if (data.error?.details) {
          console.error('Error details:', data.error.details);
        }
      }
    } catch (error) {
      addLog(`✗ Error: ${error.message}`, 'error');
      console.error('Update error:', error);
    } finally {
      setUpdating(false);
    }
  };

  const enabledSources = sources.filter(s => s.enabled);
  const disabledSources = sources.filter(s => !s.enabled);

  return (
    <div className="min-h-screen bg-white text-gray-900 font-sans">
      <div className="max-w-[1400px] mx-auto px-6 py-8">
        <div className="mb-10">
          <h1 className="text-4xl font-semibold mb-3 text-gray-900">
            Dynamic Threat Feed
          </h1>
          <p className="text-lg text-gray-600">Automated threat intelligence collection and Gateway Lists management</p>
        </div>

        <div className="grid grid-cols-12 gap-6">
          <div className="col-span-9 space-y-6">
            {status && (
              <div className="grid grid-cols-4 gap-4">
                <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
                  <div className="text-gray-600 text-sm font-medium mb-2">Last Update</div>
                  <div className="text-2xl font-semibold text-gray-900">
                    {status.metadata?.last_updated ? (
                      <>
                        <div>{new Date(status.metadata.last_updated).toLocaleString('en-US', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                          hour12: true
                        })}</div>
                        <div className="text-xs text-gray-500 mt-1">
                          {Intl.DateTimeFormat().resolvedOptions().timeZone}
                        </div>
                      </>
                    ) : 'Never'}
                  </div>
                </div>
                
                <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
                  <div className="text-gray-600 text-sm font-medium mb-2">Total Indicators</div>
                  <div className="text-2xl font-semibold text-gray-900">
                    {status.r2_stats?.total_indicators || status.metadata?.total_indicators || 0}
                  </div>
                  <div className="text-xs text-gray-500 mt-1">
                    From {enabledSources.length} active source{enabledSources.length !== 1 ? 's' : ''}
                  </div>
                </div>
                
                <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
                  <div className="text-gray-600 text-sm font-medium mb-2">Active Sources</div>
                  <div className="text-2xl font-semibold text-gray-900">{enabledSources.length}</div>
                </div>
                
                <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
                  <div className="text-gray-600 text-sm font-medium mb-2">Gateway Lists</div>
                  <div className="text-2xl font-semibold text-gray-900">
                    {status.cloudflare_stats?.list_count || 1}
                  </div>
                  <div className="text-xs text-gray-500 mt-1">
                    {status.cloudflare_stats?.total_items || 0} total items
                  </div>
                </div>
              </div>
            )}

            <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
              <button
                onClick={triggerUpdate}
                disabled={updating}
                className="w-full bg-orange-500 hover:bg-orange-600 text-white font-semibold py-3 px-6 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3 mb-3"
              >
                {updating ? (
                  <>
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                    <span>Updating...</span>
                  </>
                ) : (
                  <>
                    <span>🔄</span>
                    <span>Update Threat Feed</span>
                  </>
                )}
              </button>
              <p className="text-center text-sm text-gray-600 mb-4">
                Fetches latest threat intelligence and updates Gateway Lists
              </p>
              
              <div className="border-t border-gray-200 pt-4">
                <button
                  onClick={cleanupLists}
                  disabled={updating}
                  className="w-full bg-red-600 hover:bg-red-700 text-white font-semibold py-2 px-4 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  <span>🗑️</span>
                  <span>Delete All Gateway Lists</span>
                </button>
                <p className="text-center text-xs text-red-600 mt-2 font-medium">
                  ⚠️ DANGER: Permanently deletes ALL Gateway Lists
                </p>
              </div>
            </div>

            <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
              <h2 className="text-xl font-semibold mb-4 flex items-center gap-2 text-gray-900">
                <span>🌐</span> Threat Sources
              </h2>
              <div className="max-h-[400px] overflow-y-auto space-y-4">
                {sources.length > 0 ? (
                  <>
                    {enabledSources.length > 0 && (
                      <div>
                        <div className="font-semibold text-green-600 mb-3 flex items-center gap-2 text-sm">
                          <span className="bg-green-100 px-2 py-1 rounded">✓ ENABLED</span>
                          <span className="text-gray-600">({enabledSources.length} sources)</span>
                        </div>
                        <div className="space-y-2">
                          {enabledSources.map((source, idx) => (
                            <div key={idx} className="bg-green-50 border-l-4 border-green-500 p-3 rounded-r">
                              <div className="font-semibold text-gray-900">{source.name}</div>
                              <div className="text-xs text-gray-600 mt-1 truncate">{source.url}</div>
                              <div className="text-xs text-gray-500 mt-1">
                                Format: {source.format} | Weight: {source.weight}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    
                    {disabledSources.length > 0 && (
                      <div className="mt-6">
                        <div className="font-semibold text-gray-500 mb-3 flex items-center gap-2 text-sm">
                          <span className="bg-gray-100 px-2 py-1 rounded">✗ DISABLED</span>
                          <span className="text-gray-600">({disabledSources.length} sources)</span>
                        </div>
                        <div className="space-y-2">
                          {disabledSources.map((source, idx) => (
                            <div key={idx} className="bg-gray-50 border-l-4 border-gray-300 p-3 rounded-r opacity-60">
                              <div className="font-semibold text-gray-900">{source.name}</div>
                              <div className="text-xs text-gray-600 mt-1 truncate">{source.url}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="text-center text-gray-600 py-10">
                    {loading ? 'Loading sources...' : 'No sources configured'}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="col-span-3">
            <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-5 sticky top-6 max-h-[calc(100vh-3rem)]">
              <h3 className="text-lg font-semibold mb-4 flex items-center gap-2 text-gray-900">
                <span>🐛</span> Debug Log
              </h3>
              <div className="text-xs text-gray-600 mb-3 pb-3 border-b border-gray-200">
                Real-time execution logs
              </div>
              <div className="overflow-y-auto space-y-2 max-h-[calc(100vh-16rem)]">
                {logs.length > 0 ? (
                  logs.map((log, idx) => (
                    <div key={idx} className="text-xs font-mono bg-gray-50 p-2 rounded border-l-2 border-gray-300">
                      <span className="text-gray-500">[{log.timestamp}]</span>{' '}
                      <span className={
                        log.type === 'success' ? 'text-green-600 font-medium' :
                        log.type === 'error' ? 'text-red-600 font-medium' :
                        log.type === 'warning' ? 'text-orange-600 font-medium' :
                        'text-gray-700'
                      }>
                        {log.message}
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="text-center text-gray-500 py-10 text-sm">
                    No activity yet
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
