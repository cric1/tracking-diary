import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.trackingdiary.android',
  appName: 'Tracking Diary',
  webDir: 'dist',
  android: {
    backgroundColor: '#FFFBF9',
    allowMixedContent: false
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_notification',
      iconColor: '#C84B78',
      sound: 'default'
    },
    CapacitorUpdater: {
      autoUpdate: false
    }
  }
};

export default config;
