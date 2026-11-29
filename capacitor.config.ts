import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'space.crestflow.app',
  appName: 'CrestFlow',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#0B0B0E',
    adjustMarginsForEdgeToEdge: 'auto',
  },
};

export default config;
