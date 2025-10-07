import { Link } from "react-router";
import ThreatDashboard from "../components/ThreatDashboard";

export default function ThreatFeed() {
  return (
    <div className="relative">
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-[1400px] mx-auto px-6 py-4">
          <Link to="/" className="text-gray-600 hover:text-gray-900 text-sm flex items-center gap-2 font-medium transition-colors">
            <span>←</span> Back to Home
          </Link>
        </div>
      </div>
      <ThreatDashboard />
    </div>
  );
}
