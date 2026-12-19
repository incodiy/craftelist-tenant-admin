import type { NextConfig } from "next";

const PREBUILT_INCODIY_DIST = /[\\/]packages[\\/][^\\/]+[\\/]dist[\\/]/;

const nextConfig: NextConfig = {
  output: "standalone",
  transpilePackages: ["@craftelist/ui"],
  webpack: (config) => {
    const patchRules = (rules: unknown[]) => {
      for (const rule of rules) {
        if (!rule || typeof rule !== "object") continue;
        const r = rule as {
          oneOf?: unknown[];
          rules?: unknown[];
          use?: unknown;
          exclude?: unknown;
        };
        if (Array.isArray(r.oneOf)) patchRules(r.oneOf);
        if (Array.isArray(r.rules)) patchRules(r.rules);
        const uses = Array.isArray(r.use) ? r.use : r.use ? [r.use] : [];
        const hasSwc = uses.some((u) => {
          const loader =
            typeof u === "string" ? u : (u as { loader?: string })?.loader;
          return typeof loader === "string" && loader.includes("next-swc-loader");
        });
        if (hasSwc) {
          const prev = r.exclude;
          r.exclude = Array.isArray(prev)
            ? [...prev, PREBUILT_INCODIY_DIST]
            : prev
              ? [prev, PREBUILT_INCODIY_DIST]
              : PREBUILT_INCODIY_DIST;
        }
      }
    };
    if (Array.isArray(config.module?.rules)) {
      patchRules(config.module.rules);
    }
    return config;
  },
};

export default nextConfig;
