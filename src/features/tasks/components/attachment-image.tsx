import { useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme';

interface AttachmentImageProps {
  uri: string;
  accessibilityLabel: string;
  testID?: string;
  onPress?: () => void;
}

export function AttachmentImage({
  uri,
  accessibilityLabel,
  testID,
  onPress,
}: AttachmentImageProps) {
  const theme = useTheme();
  const [failed, setFailed] = useState(false);
  const [previewVisible, setPreviewVisible] = useState(false);

  const image = failed ? (
    <View
      style={[
        styles.placeholder,
        {
          backgroundColor: theme.colors.primarySoft,
          borderColor: theme.colors.border,
          borderRadius: theme.radius.md,
          borderCurve: 'continuous',
        },
      ]}>
      <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
        Photo unavailable
      </Text>
    </View>
  ) : (
    <Image
      accessibilityIgnoresInvertColors
      onError={() => setFailed(true)}
      source={{ uri }}
      style={styles.image}
      testID={testID}
    />
  );

  const handlePress = onPress ?? (() => setPreviewVisible(true));

  return (
    <>
      <Pressable
        accessibilityLabel={accessibilityLabel}
        accessibilityRole="imagebutton"
        onPress={handlePress}
        style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}
        testID={testID ? `${testID}-pressable` : undefined}>
        {image}
      </Pressable>
      <Modal
        animationType="fade"
        onRequestClose={() => setPreviewVisible(false)}
        transparent
        visible={previewVisible}>
        <Pressable
          accessibilityLabel="Close photo preview"
          onPress={() => setPreviewVisible(false)}
          style={styles.previewBackdrop}>
          {!failed ? (
            <Image
              accessibilityIgnoresInvertColors
              resizeMode="contain"
              source={{ uri }}
              style={styles.previewImage}
            />
          ) : (
            <Text style={[theme.typography.body, { color: '#FFFFFF' }]}>
              Photo unavailable
            </Text>
          )}
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  image: {
    borderRadius: 12,
    height: 84,
    width: 84,
  },
  placeholder: {
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    height: 84,
    justifyContent: 'center',
    width: 84,
  },
  previewBackdrop: {
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.88)',
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  previewImage: {
    height: '100%',
    width: '100%',
  },
});
