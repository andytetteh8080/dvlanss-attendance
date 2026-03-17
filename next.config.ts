import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "www.dvla.gov.gh",
        port: "",
        pathname: "/images/**",
      },
      {
        protocol: "https",
        hostname: "www.dvla.gov.gh",
        port: "",
        pathname: "/public/galleries/**",
      },
      {
        protocol: "https",
        hostname: "dvla.gov.gh",
        port: "",
        pathname: "/images/**",
      },
      {
        protocol: "https",
        hostname: "dvla.gov.gh",
        port: "",
        pathname: "/public/galleries/**",
      },
    ],
  },
};

export default nextConfig;
