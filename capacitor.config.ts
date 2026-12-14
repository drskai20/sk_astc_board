export interface CapacitorAppConfig {
  appId: string;
  appName: string;
  webDir: string;
  server: {
    androidScheme: string;
  };
}

const config: CapacitorAppConfig = {
  appId: 'io.github.drskai20.skastcboard',
  appName: 'SK ASTC Board',
  webDir: 'dist/client',
  server: {
    androidScheme: 'https',
  },
};

export default config;
