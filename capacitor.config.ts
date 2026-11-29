import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'space.crestflow.app',
  appName: 'CrestFlow',
  webDir: 'dist',
  server: {
    url: 'https://crestflow.space',
    androidScheme: 'https',
    allowNavigation: [
      'crestflow.space',
      '*.crestflow.space',
      'crestflow-14f4b.firebaseapp.com',
      'accounts.google.com',
      '*.googleapis.com',
      'api.razorpay.com',
      'checkout.razorpay.com',
    ],
  },
  android: {
    backgroundColor: '#0B0B0E',
    adjustMarginsForEdgeToEdge: 'force',
  },
};

export default config;
