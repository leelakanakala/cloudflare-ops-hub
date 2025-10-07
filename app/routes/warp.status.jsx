import { Link } from "react-router";
import { useState, useEffect } from "react";

const API_BASE = '/api/dynamic-split-tunnel';

export default function WarpStatus() {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStatus();
  }, []);

  const loadStatus = async () => {
    try {
      const response = await fetch(`${API_BASE}/status`);
      const data = await response.json();
      if (data.success) {
        setStatus(data.data);
      }
    } catch (error) {
      console.error('Error loading status:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white p-6">
      <div className="max-w-[1400px] mx-auto">
        <Link to="/warp-manager" className="text-gray-600 hover:text-gray-900 text-sm mb-6 inline-block">
          ← Back to WARP Manager
        </Link>
        
        <h1 className="text-3xl font-semibold mb-6 text-gray-900">System Status</h1>
        
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500"></div>
          </div>
        ) : status ? (
          <div className="grid grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
              <div className="text-gray-600 text-sm font-medium mb-2">Last Update</div>
              <div className="text-2xl font-semibold text-gray-900">
                {status.last_update ? new Date(status.last_update).toLocaleString() : 'Never'}
              </div>
            </div>
            
            <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
              <div className="text-gray-600 text-sm font-medium mb-2">Zoom IP Ranges</div>
              <div className="text-2xl font-semibold text-gray-900">{status.zoom_ips_count || 0}</div>
            </div>
            
            <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
              <div className="text-gray-600 text-sm font-medium mb-2">WARP Profiles</div>
              <div className="text-2xl font-semibold text-gray-900">{status.warp_profiles_count || 0}</div>
            </div>
            
            <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
              <div className="text-gray-600 text-sm font-medium mb-2">Selected Account</div>
              <div className="text-xl font-semibold text-gray-900">
                {status.selected_account_name || 'None'}
              </div>
            </div>
          </div>
        ) : (
          <div className="text-center text-gray-600 py-10">Failed to load status</div>
        )}
      </div>
    </div>
  );
}
