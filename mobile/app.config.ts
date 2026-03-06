import type { ConfigContext, ExpoConfig } from "expo/config";
import appJson from "./app.json";

export default ({ config }: ConfigContext): ExpoConfig => {
  const baseConfig = (appJson as unknown as { expo: ExpoConfig }).expo;
  const easProjectId = process.env.EAS_PROJECT_ID;

  return {
    ...config,
    ...baseConfig,
    extra: {
      ...(baseConfig.extra ?? {}),
      eas: {
        projectId: easProjectId ?? "",
      },
    },
  };
};
