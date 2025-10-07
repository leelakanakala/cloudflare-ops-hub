import { useState, useEffect } from "react";

const API_BASE = '/api/dynamic-split-tunnel';

export default function WarpDashboard() {
  const [status, setStatus] = useState(null);
  const [profiles, setProfiles] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    loadAccounts();
    loadStatus();
    loadProfiles();
  }, []);

  const addLog = (message, type = 'info') => {
    const timestamp = new Date().toLocaleTimeString();
    setLogs(prev => [...prev, { message, type, timestamp }].slice(-50));
  };

  const loadAccounts = async () => {
    try {
      const response = await fetch(`${API_BASE}/accounts`);
      const data = await response.json();
      if (data.success && data.data.accounts) {
        setAccounts(data.data.accounts);
        addLog(`Loaded ${data.data.accounts.length} accounts`, 'info');
      } else {
        addLog(`Failed to load accounts: ${data.error?.message || 'Unknown error'}`, 'error');
      }
    } catch (error) {
      addLog(`Error loading accounts: ${error.message}`, 'error');
    }
  };

  const loadStatus = async (accountId = null) => {
    try {
      const url = accountId ? `${API_BASE}/status?account_id=${accountId}` : `${API_BASE}/status`;
      const response = await fetch(url);
      const data = await response.json();
      if (data.success) {
        setStatus(data.data);
        if (data.data.selected_account_name) {
          setSelectedAccount({
            id: data.data.selected_account_id,
            name: data.data.selected_account_name
          });
        }
        addLog('Status loaded successfully', 'success');
      } else {
        addLog(`Failed to load status: ${data.error?.message || 'Unknown error'}`, 'error');
      }
    } catch (error) {
      addLog(`Error loading status: ${error.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  const loadProfiles = async (accountId = null) => {
    try {
      const url = accountId ? `${API_BASE}/profiles?account_id=${accountId}` : `${API_BASE}/profiles`;
      const response = await fetch(url);
      const data = await response.json();
      if (data.success && data.data.profiles) {
        setProfiles(data.data.profiles);
        addLog(`Loaded ${data.data.profiles.length} profiles for account`, 'info');
      } else {
        addLog(`Failed to load profiles: ${data.error?.message || 'Unknown error'}`, 'error');
      }
    } catch (error) {
      addLog(`Error loading profiles: ${error.message}`, 'error');
    }
  };

  const handleAccountChange = async (accountId) => {
    setLoading(true);
    setStatus(null);
    setProfiles([]);
    addLog('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━', 'info');
    try {
      const response = await fetch(`${API_BASE}/accounts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ account_id: accountId })
      });
      const data = await response.json();
      if (data.success) {
        const account = accounts.find(a => a.id === accountId);
        setSelectedAccount(account);
        addLog(`✓ Switched to account: ${account.name}`, 'success');
        addLog(`🔄 Loading account data...`, 'info');
        
        // Reload data for new account
        await loadStatus(accountId);
        await loadProfiles(accountId);
        
        addLog(`✅ Account data loaded successfully`, 'success');
        addLog('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━', 'info');
      } else {
        addLog(`✗ Failed to switch account: ${data.error?.message || 'Unknown error'}`, 'error');
      }
    } catch (error) {
      addLog(`✗ Error switching account: ${error.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  const triggerUpdate = async () => {
    if (!selectedAccount) {
      addLog('✗ No account selected', 'error');
      return;
    }
    
    setUpdating(true);
    addLog('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━', 'info');
    addLog(`🚀 Starting WARP profile update for: ${selectedAccount.name}`, 'info');
    try {
      const response = await fetch(`${API_BASE}/update`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          account_id: selectedAccount.id,
          force_fetch: false 
        })
      });
      const data = await response.json();
      if (data.success) {
        const result = data.data;
        const debug = result.debug_info;
        
        // Step 1: Source fetch info
        addLog(`📡 Fetching from: ${debug?.source_url || 'Unknown source'}`, 'info');
        addLog(`   Retrieved ${debug?.ips_fetched || 0} IP ranges and ${debug?.domains_fetched || 0} domains`, 'info');
        
        // Step 2: Comparison with existing
        if (debug?.no_changes) {
          addLog(`✓ No changes detected (previous: ${debug.previous_ips_count}, current: ${debug.ips_fetched})`, 'success');
          addLog(`   Profiles not updated - IP list unchanged`, 'info');
        } else {
          addLog(`📊 Comparing with existing KV data:`, 'info');
          addLog(`   Previous IPs: ${debug?.previous_ips_count || 0}`, 'info');
          addLog(`   Current IPs: ${debug?.ips_fetched || 0}`, 'info');
          addLog(`   ➕ Added: ${debug?.ips_newly_added || 0} new ranges`, debug?.ips_newly_added > 0 ? 'success' : 'info');
          addLog(`   ➖ Removed: ${debug?.ips_removed || 0} ranges`, debug?.ips_removed > 0 ? 'warning' : 'info');
          
          // Step 3: Profile updates
          addLog(`🔄 Updating WARP profiles...`, 'info');
          if (result.updated_profiles && result.updated_profiles.length > 0) {
            const successProfiles = result.updated_profiles.filter(p => p.success);
            const failedProfiles = result.updated_profiles.filter(p => !p.success);
            
            if (successProfiles.length > 0) {
              addLog(`✓ Successfully updated ${successProfiles.length} profile(s):`, 'success');
              successProfiles.forEach(p => {
                addLog(`   • ${p.profile_name}`, 'success');
              });
            }
            
            if (failedProfiles.length > 0) {
              addLog(`✗ Failed to update ${failedProfiles.length} profile(s):`, 'error');
              failedProfiles.forEach(p => {
                addLog(`   • ${p.profile_name}: ${p.reason || p.error || 'Unknown error'}`, 'error');
              });
            }
          }
        }
        
        addLog(`⏱️  Processing time: ${(result.processing_time_ms / 1000).toFixed(2)}s`, 'info');
        addLog(`✅ Update completed successfully`, 'success');
        addLog('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━', 'info');
        
        loadStatus();
        loadProfiles();
      } else {
        addLog(`✗ Update failed: ${data.error?.message || 'Unknown error'}`, 'error');
        if (data.error?.stack) {
          addLog(`   Stack: ${data.error.stack}`, 'error');
        }
      }
    } catch (error) {
      addLog(`✗ Error triggering update: ${error.message}`, 'error');
    } finally {
      setUpdating(false);
    }
  };

  const excludeProfiles = profiles.filter(p => p.exclude && p.exclude.length > 0);
  const includeProfiles = profiles.filter(p => p.include && p.include.length > 0);

  return (
    <div className="min-h-screen bg-white text-gray-900 font-sans">
      <div className="max-w-[1400px] mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-10">
          <div className="flex items-start justify-between mb-6">
            <div className="flex-1">
              <h1 className="text-4xl font-semibold mb-3 text-gray-900" style={{ fontFamily: "'Inter', sans-serif" }}>
                WARP Split Tunnel Manager
              </h1>
              <p className="text-lg text-gray-600">Automated IP range synchronization for Cloudflare WARP</p>
            </div>
            
            {/* Account Selector */}
            {accounts.length > 0 && (
              <div className="flex items-center gap-3 mt-2">
                <label className="text-sm font-medium text-gray-700">Account:</label>
                <div className="relative inline-block">
                  <select
                    value={selectedAccount?.id || ''}
                    onChange={(e) => handleAccountChange(e.target.value)}
                    className="appearance-none bg-white border border-gray-300 rounded-md px-4 py-2 pr-10 text-gray-900 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent cursor-pointer hover:border-gray-400 transition-colors"
                    style={{ minWidth: '250px', direction: 'ltr' }}
                    size={1}
                  >
                    {accounts.map(account => (
                      <option key={account.id} value={account.id}>
                        {account.name}
                      </option>
                    ))}
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-gray-700">
                    <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
                      <path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/>
                    </svg>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-12 gap-6">
          {/* Main Content - 9 columns */}
          <div className="col-span-9 space-y-6">
            {/* Status Cards */}
            {status && (
              <div className="grid grid-cols-4 gap-4">
                <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
                  <div className="text-gray-600 text-sm font-medium mb-2">Last Update</div>
                  <div className="text-2xl font-semibold text-gray-900">
                    {status.last_update ? new Date(status.last_update).toLocaleDateString() : 'Never'}
                  </div>
                  <div className="text-xs text-gray-500 mt-1">
                    {status.last_update ? new Date(status.last_update).toLocaleTimeString() : ''}
                  </div>
                </div>
                
                <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
                  <div className="text-gray-600 text-sm font-medium mb-2">Zoom IP Ranges</div>
                  <div className="text-2xl font-semibold text-gray-900">{status.zoom_ips_count || 0}</div>
                  <div className="text-xs text-gray-500 mt-1">Active ranges</div>
                </div>
                
                <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
                  <div className="text-gray-600 text-sm font-medium mb-2">WARP Profiles</div>
                  <div className="text-2xl font-semibold text-gray-900">{status.warp_profiles_count || 0}</div>
                  <div className="text-xs text-gray-500 mt-1">Total profiles</div>
                </div>
                
                <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
                  <div className="text-gray-600 text-sm font-medium mb-2">Status</div>
                  <div className="text-2xl font-semibold text-gray-900">
                    {status.last_update_success ? '✓ Active' : '✗ Inactive'}
                  </div>
                  <div className="text-xs text-gray-500 mt-1">System health</div>
                </div>
              </div>
            )}

            {/* Action Button */}
            <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
              <button
                onClick={triggerUpdate}
                disabled={updating}
                className="w-full bg-orange-500 hover:bg-orange-600 text-white font-semibold py-3 px-6 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3"
              >
                {updating ? (
                  <>
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                    <span>Updating...</span>
                  </>
                ) : (
                  <>
                    <span>🔄</span>
                    <span>Update WARP Profiles</span>
                  </>
                )}
              </button>
              <p className="text-center text-sm text-gray-600 mt-3">
                Syncs Zoom IP ranges to all WARP profiles in exclude mode
              </p>
            </div>

            {/* Profiles List */}
            <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
              <h2 className="text-xl font-semibold mb-4 flex items-center gap-2 text-gray-900">
                <span>📋</span> WARP Profiles
              </h2>
              <div className="max-h-[400px] overflow-y-auto space-y-4">
                {profiles.length > 0 ? (
                  <>
                    {excludeProfiles.length > 0 && (
                      <div>
                        <div className="font-semibold text-green-600 mb-3 flex items-center gap-2 text-sm">
                          <span className="bg-green-100 px-2 py-1 rounded">✓ EXCLUDE MODE</span>
                          <span className="text-gray-600">({excludeProfiles.length} profiles)</span>
                        </div>
                        <div className="text-xs text-gray-600 mb-3 italic">
                          These profiles allow Zoom IPs to bypass the tunnel
                        </div>
                        <div className="space-y-2">
                          {excludeProfiles.map((profile, idx) => (
                            <div key={idx} className="bg-green-50 border-l-4 border-green-500 p-3 rounded-r hover:bg-green-100 transition-colors">
                              <div className="font-semibold text-gray-900">{profile.name || 'Default Profile'}</div>
                              <div className="text-xs text-gray-600 mt-1">
                                {profile.exclude?.length || 0} excluded ranges
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    
                    {includeProfiles.length > 0 && (
                      <div className="mt-6">
                        <div className="font-semibold text-orange-600 mb-3 flex items-center gap-2 text-sm">
                          <span className="bg-orange-100 px-2 py-1 rounded">✗ INCLUDE MODE</span>
                          <span className="text-gray-600">({includeProfiles.length} profiles)</span>
                        </div>
                        <div className="text-xs text-gray-600 mb-3 italic">
                          Cannot be updated - Include mode specifies which IPs go through the tunnel
                        </div>
                        <div className="space-y-2">
                          {includeProfiles.map((profile, idx) => (
                            <div key={idx} className="bg-orange-50 border-l-4 border-orange-500 p-3 rounded-r opacity-60">
                              <div className="font-semibold text-gray-900">{profile.name || 'Default Profile'}</div>
                              <div className="text-xs text-gray-600 mt-1">
                                {profile.include?.length || 0} included ranges
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="text-center text-gray-600 py-10">
                    {loading ? (
                      <div className="flex items-center justify-center gap-2">
                        <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-orange-500"></div>
                        <span>Loading profiles...</span>
                      </div>
                    ) : (
                      'No profiles found'
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Debug Log - 3 columns */}
          <div className="col-span-3">
            <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-5 sticky top-6 max-h-[calc(100vh-3rem)]">
              <h3 className="text-lg font-semibold mb-4 flex items-center gap-2 text-gray-900">
                <span>🐛</span> Debug Log
              </h3>
              <div className="text-xs text-gray-600 mb-3 pb-3 border-b border-gray-200">
                Detailed execution logs for troubleshooting and monitoring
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
                    No activity yet. Click "Update WARP Profiles" to see logs.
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
