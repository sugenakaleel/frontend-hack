declare module '*.png' {
  import type { ImageSourcePropType } from 'react-native';
  const source: ImageSourcePropType;
  export default source;
}

declare module '*.ttf' {
  const fontAssetId: number;
  export default fontAssetId;
}

