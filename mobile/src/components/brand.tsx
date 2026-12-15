import { Image, Linking, Pressable, Text, View } from 'react-native';

export const BRAND = {
  navy: '#22235b',
  blue: '#1f4c97',
  red: '#ee1c3a',
  redSoft: '#fdeef1',
  bg: '#f3f5fc',
  card: '#ffffff',
  line: '#dfe4f4',
  ink: '#161a3a',
  text: '#3a4263',
  muted: '#6a7391',
};

const FOOTER_URL = 'https://sanchalana.news';

export function BrandBar() {
  return (
    <View style={{ flexDirection: 'row', height: 6 }}>
      <View style={{ flex: 5, backgroundColor: BRAND.navy }} />
      <View style={{ flex: 3, backgroundColor: BRAND.blue }} />
      <View style={{ flex: 2, backgroundColor: BRAND.red }} />
    </View>
  );
}

export function BrandLogo({ size = 44 }: { size?: number }) {
  return (
    <Image
      source={require('../../assets/icon.png')}
      style={{ width: size, height: size, borderRadius: size * 0.25, borderWidth: 1, borderColor: BRAND.line }}
    />
  );
}

export function BrandFooter() {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 14, borderTopWidth: 1, borderTopColor: BRAND.line, backgroundColor: '#fff' }}>
      <Text style={{ color: BRAND.muted, fontSize: 12 }}>
        Designed by{' '}
        <Text style={{ color: BRAND.red, fontWeight: '700' }} onPress={() => void Linking.openURL(FOOTER_URL)}>
          Sanchalana Media PVT. LTD.
        </Text>
      </Text>
    </View>
  );
}
