// Mock NetInfo
jest.mock('@react-native-community/netinfo', () => ({
  addEventListener: jest.fn(() => jest.fn()),
  fetch: jest.fn(async () => ({ isConnected: true, isInternetReachable: true })),
}));

// Mock expo-image with lightweight RN Image for Jest
jest.mock('expo-image', () => {
  const mockReact = require('react');
  const { Image } = require('react-native');
  return {
    Image: (props: Record<string, unknown>) =>
      mockReact.createElement(Image, props),
  };
});

// Mock @shopify/flash-list with FlatList for reliable RNTL & Profiler testing
jest.mock('@shopify/flash-list', () => {
  const mockReact = require('react');
  const { FlatList } = require('react-native');
  const FlashList = mockReact.forwardRef(
    (props: Record<string, unknown>, ref: unknown) => {
      const {
        drawDistance: _drawDistance,
        getItemType: _getItemType,
        overrideItemLayout: _overrideItemLayout,
        maintainVisibleContentPosition: _mvcp,
        stickyHeaderConfig: _shc,
        onChangeStickyIndex: _ocsi,
        maxItemsInRecyclePool: _mirk,
        ...rest
      } = props;
      return mockReact.createElement(FlatList, { ...rest, ref });
    }
  );
  return { FlashList };
});

// Mock @expo/vector-icons
jest.mock('@expo/vector-icons/Ionicons', () => {
  const mockReact = require('react');
  const { Text } = require('react-native');
  return ({ name }: { name: string }) => mockReact.createElement(Text, null, name);
});
jest.mock('@expo/vector-icons', () => {
  const mockReact = require('react');
  const { Text } = require('react-native');
  const Icon = ({ name }: { name: string }) =>
    mockReact.createElement(Text, null, name);
  return {
    Ionicons: Icon,
    MaterialCommunityIcons: Icon,
    Feather: Icon,
  };
});

// Mock expo-sqlite in Jest so repository tests use explicit adapters or SQLite mocks cleanly
jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: jest.fn(async () => ({
    execAsync: jest.fn(async () => undefined),
    runAsync: jest.fn(async () => ({ changes: 1, lastInsertRowId: 1 })),
    getAllAsync: jest.fn(async () => []),
    getFirstAsync: jest.fn(async () => null),
    withTransactionAsync: jest.fn(async (fn: () => Promise<void>) => fn()),
  })),
}));

// Mock expo-splash-screen
jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(async () => true),
  hideAsync: jest.fn(async () => undefined),
  hide: jest.fn(),
  setOptions: jest.fn(),
}));

// Mock expo-file-system
jest.mock('expo-file-system', () => ({
  Paths: { cache: 'file:///cache/' },
  Directory: class MockDirectory {
    exists = true;
    uri = 'file:///cache/breed-images';
    create() {}
    delete() {}
  },
  File: class MockFile {
    exists = false;
    uri: string;
    constructor(...parts: unknown[]) {
      this.uri = String(parts[parts.length - 1] ?? 'file:///cache/mock.img');
    }
    info() {
      return { exists: true, size: 1024 };
    }
    delete() {}
    static async downloadFileAsync(url: string, dest: { uri: string }) {
      return { uri: dest.uri || url, info: () => ({ exists: true, size: 1024 }) };
    }
  },
}));
