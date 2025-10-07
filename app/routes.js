import { index, route } from "@react-router/dev/routes";

export default [
  index("routes/home.jsx"),
  route("warp-manager", "routes/warp-manager.jsx"),
  route("warp/status", "routes/warp.status.jsx"),
  route("warp/profiles", "routes/warp.profiles.jsx"),
  route("threat-feed", "routes/threat-feed.jsx"),
];
