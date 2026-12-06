import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import {
  Linking,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getVariantUrl } from '../services/imageCache';
import { RADII, SPACING } from '../theme/tokens';
import type { BreedImage } from '../types/breed';
import { CachedBreedImage } from './CachedBreedImage';

interface ImageLightboxModalProps {
  readonly image: BreedImage | null;
  readonly breedName: string;
  readonly onClose: () => void;
}

export const ImageLightboxModal: React.FC<ImageLightboxModalProps> = ({
  image,
  breedName,
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  if (!image) return null;

  const largeUrl = getVariantUrl(image, 'large');
  const mediumUrl = getVariantUrl(image, 'medium');
  const authorLabel = image.attribution.author ?? 'Unknown author';
  const licenseLabel = image.attribution.license ?? 'License unspecified';
  const sourceLabel = image.attribution.source ?? 'dogapi.dog';

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View
        style={[
          styles.container,
          {
            paddingTop: insets.top + SPACING.sm,
            paddingBottom: insets.bottom + SPACING.md,
          },
        ]}
      >
        <View style={styles.topBar}>
          <Text style={styles.title} numberOfLines={1}>
            {breedName}
          </Text>
          <Pressable
            onPress={onClose}
            style={styles.closeBtn}
            accessibilityRole="button"
            accessibilityLabel="Close full screen image"
          >
            <Ionicons name="close" size={26} color="#FFFFFF" />
          </Pressable>
        </View>

        <View style={styles.imageStage}>
          <CachedBreedImage
            uri={largeUrl}
            placeholderUri={mediumUrl}
            variant="large"
            contentFit="contain"
            style={{ width: width - SPACING.lg * 2, height: height * 0.62 }}
            accessibilityLabel={`Full resolution photo of ${breedName}`}
          />
        </View>

        <View style={styles.attributionBox}>
          <Text style={styles.attrText}>Photo by {authorLabel}</Text>
          <View style={styles.linksRow}>
            {image.attribution.licenseUrl ? (
              <Pressable
                onPress={() => void Linking.openURL(image.attribution.licenseUrl!)}
                accessibilityRole="link"
              >
                <Text style={styles.linkText}>License: {licenseLabel}</Text>
              </Pressable>
            ) : (
              <Text style={styles.attrSubText}>License: {licenseLabel}</Text>
            )}

            {image.attribution.sourceUrl ? (
              <Pressable
                onPress={() => void Linking.openURL(image.attribution.sourceUrl!)}
                accessibilityRole="link"
              >
                <Text style={styles.linkText}>Source: {sourceLabel}</Text>
              </Pressable>
            ) : (
              <Text style={styles.attrSubText}>Source: {sourceLabel}</Text>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'rgba(10, 12, 16, 0.96)',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
    flex: 1,
  },
  closeBtn: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  imageStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attributionBox: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: RADII.md,
    padding: SPACING.md,
    gap: 6,
  },
  attrText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '600',
  },
  attrSubText: {
    color: '#CBD5E1',
    fontSize: 12,
  },
  linksRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.md,
  },
  linkText: {
    color: '#FDBA74',
    fontSize: 12.5,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
});
