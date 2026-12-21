export default {
  Alarms: {
    AutoBackUp: {
      Name: 'ALARM_AUTO_BACK_UP'
    },
    SyncUpdatesCheck: {
      Name: 'ALARM_SYNC_UPDATES_CHECK',
      Period: 15
    }
  },
  Bookmarks: {
    DescriptionMaxLength: 300,
    HorizontalSeparatorTitle:
      '────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────',
    SeparatorUrl: 'xbs:separator',
    VerticalSeparatorTitle: '|'
  },
  Debounce: 300,
  I18n: {
    DefaultLocale: 'en'
  },
  InterfaceReadyTimeout: 100,
  LookaheadMinChars: 2,
  MinApiVersion: '1.1.9',
  PathToAssets: 'assets',
  QrCode: {
    Delimiter: '|$$|'
  },
  ReleaseNotesUrlStem: 'https://gitlab.com/privacy-and-activism/cryptosync-app/-/releases/v',
  ReleaseLatestUrl: 'https://gitlab.com/api/v4/projects/powertothepeople%2Fcryptosync-app/releases/permalink/latest',
  Title: 'CryptoSync',
  URL: {
    // Set at build time (webpack, default https://api.cryptosync.org); empty means the user enters their own service
    DefaultServiceUrl: process.env.CRYPTOSYNC_DEFAULT_SERVICE_URL ?? '',
    HttpRegex: '^https?://\\w+',
    ProtocolRegex: '^[\\w-]+:',
    ValidUrlRegex:
      '(?:[a-z0-9\\u00a1-\\uffff]{3,}:(?:\\/\\/)?)?(?:\\S+(?::\\S*)?@)?(?:(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)(?:\\.(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)){3})|(?:[a-z0-9\\u00a1-\\uffff]{3,}:[a-z0-9\\u00a1-\\uffff]{2,})|(?:(?:(?:[a-z0-9\\u00a1-\\uffff][a-z0-9\\u00a1-\\uffff_-]{0,62})?[a-z0-9\\u00a1-\\uffff]\\.)+(?:[a-z\\u00a1-\\uffff]{2,}\\.?))|(?:localhost))(?::\\d{2,5})?(?:[/?#]\\S*)?'
  }
};
