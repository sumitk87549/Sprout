import { StyleSheet, Text, View } from 'react-native';

interface SproutLogoProps {
  size?: number;
  backgroundColor: string;
  color: string;
}

export function SproutLogo({ size = 72, backgroundColor, color }: SproutLogoProps) {
  return (
    <View
      accessible
      accessibilityLabel="Sprout logo"
      style={[
        styles.container,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor,
        },
      ]}>
      <Text style={[styles.initial, { color, fontSize: size * 0.42 }]}>S</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {
    fontWeight: '700',
  },
});
