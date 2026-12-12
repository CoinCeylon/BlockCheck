/** @type {import('next').NextConfig} */
const nextConfig = {
  // Mesh uses WebAssembly and Node-only packages; keep them out of the server bundle.
  serverExternalPackages: ["@meshsdk/core", "@meshsdk/core-cst"],
  webpack: (config) => {
    config.experiments = { ...config.experiments, asyncWebAssembly: true, layers: true };
    return config;
  },
  turbopack: {},
};
export default nextConfig;
