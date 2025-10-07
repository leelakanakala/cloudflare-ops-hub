import { Link } from "react-router";
import { useState, useEffect } from "react";

const API_BASE = '/api/dynamic-split-tunnel';

export default function WarpProfiles() {
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadProfiles();
  }, []);

  const loadProfiles = async () => {
    try {
      const response = await fetch(`${API_BASE}/profiles`);
      const data = await response.json();
      if (data.success && data.data.profiles) {
        setProfiles(data.data.profiles);
      }
    } catch (error) {
      console.error('Error loading profiles:', error);
    } finally {
      setLoading(false);
    }
  };

  const excludeProfiles = profiles.filter(p => p.exclude && p.exclude.length > 0);
  const includeProfiles = profiles.filter(p => p.include && p.include.length > 0);

  return (
    <div className="min-h-screen bg-white p-6">
      <div className="max-w-[1400px] mx-auto">
        <Link to="/warp-manager" className="text-gray-600 hover:text-gray-900 text-sm mb-6 inline-block">
          ← Back to WARP Manager
        </Link>
        
        <h1 className="text-3xl font-semibold mb-6 text-gray-900">WARP Profiles</h1>
        
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500"></div>
          </div>
        ) : (
          <div className="space-y-6">
            {excludeProfiles.length > 0 && (
              <div>
                <h2 className="text-xl font-semibold text-green-600 mb-4">
                  Exclude Mode Profiles ({excludeProfiles.length})
                </h2>
                <div className="space-y-3">
                  {excludeProfiles.map((profile, idx) => (
                    <div key={idx} className="bg-green-50 border-l-4 border-green-500 p-4 rounded-r">
                      <div className="font-semibold text-gray-900">{profile.name || 'Default Profile'}</div>
                      <div className="text-sm text-gray-600 mt-1">
                        {profile.exclude?.length || 0} excluded IP ranges
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            {includeProfiles.length > 0 && (
              <div>
                <h2 className="text-xl font-semibold text-orange-600 mb-4">
                  Include Mode Profiles ({includeProfiles.length})
                </h2>
                <div className="space-y-3">
                  {includeProfiles.map((profile, idx) => (
                    <div key={idx} className="bg-orange-50 border-l-4 border-orange-500 p-4 rounded-r opacity-60">
                      <div className="font-semibold text-gray-900">{profile.name || 'Default Profile'}</div>
                      <div className="text-sm text-gray-600 mt-1">
                        {profile.include?.length || 0} included IP ranges
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            {profiles.length === 0 && (
              <div className="text-center text-gray-600 py-10">No profiles found</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
