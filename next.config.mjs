/** @type {import('next').NextConfig} */
export default {
  reactStrictMode: true,
  experimental: { serverActions: { bodySizeLimit: '20mb' } }, // upload audio setlist (maks. 15 MB per file)
};
