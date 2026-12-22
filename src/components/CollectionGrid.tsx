import { memo } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { colors, pageContentWidth } from '../theme';
import { COLLECTION_IMAGES } from './collection-images';

const GRID_GAP = 10;
const CARD_PADDING = 14;
const MIN_CARD_WIDTH = 230;

interface CollectionTileSpec {
  label: string;
  query: string;
  image: string;
}

interface CollectionGroupSpec {
  title: string;
  query: string;
  tiles: CollectionTileSpec[];
}

const COLLECTION_GROUPS: CollectionGroupSpec[] = [
  {
    title: 'Power up with solar',
    query: 'solar power',
    tiles: [
      { label: 'Solar panels', query: 'solar panels', image: COLLECTION_IMAGES.solarPanels },
      { label: 'Batteries', query: 'deep cycle batteries', image: COLLECTION_IMAGES.batteries },
      { label: 'Inverters', query: 'power inverters', image: COLLECTION_IMAGES.inverters },
      { label: 'Charge controllers', query: 'solar charge controllers', image: COLLECTION_IMAGES.chargeControllers },
    ],
  },
  {
    title: 'Upgrade your kitchen',
    query: 'kitchen appliances',
    tiles: [
      { label: 'Blenders & mixers', query: 'blenders mixers', image: COLLECTION_IMAGES.blendersMixers },
      { label: 'Coffee & tea', query: 'coffee machines', image: COLLECTION_IMAGES.coffeeTea },
      { label: 'Air purifiers', query: 'air purifiers', image: COLLECTION_IMAGES.airPurifiers },
      { label: 'Heaters', query: 'heaters', image: COLLECTION_IMAGES.heaters },
    ],
  },
  {
    title: 'Fix it, build it',
    query: 'diy tools',
    tiles: [
      { label: 'Lighting & fans', query: 'lighting fans', image: COLLECTION_IMAGES.lightingFans },
      { label: 'Plumbing', query: 'plumbing supplies', image: COLLECTION_IMAGES.plumbing },
      { label: 'Hardware', query: 'hardware tools', image: COLLECTION_IMAGES.hardware },
      { label: 'Tool storage', query: 'tool storage', image: COLLECTION_IMAGES.toolStorage },
    ],
  },
  {
    title: 'Home office & security',
    query: 'home office security',
    tiles: [
      { label: 'Office furniture', query: 'office furniture', image: COLLECTION_IMAGES.officeFurniture },
      { label: 'Security cameras', query: 'security cameras', image: COLLECTION_IMAGES.securityCameras },
      { label: 'Smart home', query: 'smart home', image: COLLECTION_IMAGES.smartHome },
      { label: 'Furniture', query: 'furniture', image: COLLECTION_IMAGES.furniture },
    ],
  },
  {
    title: 'Hit the road',
    query: 'car accessories',
    tiles: [
      { label: 'Car electronics', query: 'car electronics', image: COLLECTION_IMAGES.carElectronics },
      { label: 'Roof racks', query: 'roof racks', image: COLLECTION_IMAGES.roofRacks },
      { label: 'Jump starters', query: 'jump starters', image: COLLECTION_IMAGES.jumpStarters },
      { label: 'Car accessories', query: 'car accessories', image: COLLECTION_IMAGES.carAccessories },
    ],
  },
  {
    title: 'Travel ready',
    query: 'travel essentials',
    tiles: [
      { label: 'Luggage', query: 'luggage', image: COLLECTION_IMAGES.luggage },
      { label: 'Travel accessories', query: 'travel accessories', image: COLLECTION_IMAGES.travelAccessories },
      { label: 'Backpacks', query: 'backpacks', image: COLLECTION_IMAGES.backpacks },
      { label: 'Travel pillows', query: 'travel pillows', image: COLLECTION_IMAGES.travelPillows },
    ],
  },
  {
    title: 'Look & feel your best',
    query: 'beauty',
    tiles: [
      { label: 'Make-up', query: 'makeup', image: COLLECTION_IMAGES.makeup },
      { label: 'Fragrance', query: 'fragrance', image: COLLECTION_IMAGES.fragrance },
      { label: 'Skincare', query: 'skincare', image: COLLECTION_IMAGES.skincare },
      { label: 'Hair care', query: 'hair care', image: COLLECTION_IMAGES.hairCare },
    ],
  },
  {
    title: 'Make some music',
    query: 'musical instruments',
    tiles: [
      { label: 'Guitars', query: 'guitars', image: COLLECTION_IMAGES.guitars },
      { label: 'Keyboards', query: 'music keyboards', image: COLLECTION_IMAGES.keyboards },
      { label: 'Drums', query: 'drums', image: COLLECTION_IMAGES.drums },
      { label: 'Studio equipment', query: 'studio equipment', image: COLLECTION_IMAGES.studioEquipment },
    ],
  },
];

function CollectionTile({ tile, width, onPick }: { tile: CollectionTileSpec; width: number; onPick: (query: string) => void }) {
  return (
    <Pressable accessibilityLabel={`Shop ${tile.label}`} style={{ width }} onPress={() => onPick(tile.query)}>
      <View style={s.tileImageBox}>
        <Image source={{ uri: tile.image }} style={s.tileImage} resizeMode="contain" />
      </View>
      <Text style={s.tileLabel} numberOfLines={1}>{tile.label}</Text>
    </Pressable>
  );
}

function CollectionCard({ group, width, onPick }: { group: CollectionGroupSpec; width: number; onPick: (query: string) => void }) {
  const tileWidth = (width - CARD_PADDING * 2 - GRID_GAP - 3) / 2;

  return (
    <View style={[s.card, { width }]}>
      <View style={s.cardHead}>
        <Text style={s.cardTitle} numberOfLines={1}>{group.title}</Text>
        <Pressable accessibilityLabel={`View all ${group.title}`} onPress={() => onPick(group.query)}>
          <Text style={s.viewAll}>View All →</Text>
        </Pressable>
      </View>
      <View style={s.tileGrid}>
        {group.tiles.map((tile) => (
          <CollectionTile key={tile.label} tile={tile} width={tileWidth} onPick={onPick} />
        ))}
      </View>
    </View>
  );
}

function CollectionGrid({ onPick }: { onPick: (query: string) => void }) {
  const { width } = useWindowDimensions();
  const contentWidth = pageContentWidth(width);

  if (width < 600) {
    return (
      <View style={s.wrap}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.mobileRow}>
          {COLLECTION_GROUPS.map((group) => (
            <CollectionCard key={group.title} group={group} width={MIN_CARD_WIDTH + 6} onPick={onPick} />
          ))}
        </ScrollView>
      </View>
    );
  }

  const columns = Math.max(2, Math.min(5, Math.floor((contentWidth + GRID_GAP) / (MIN_CARD_WIDTH + GRID_GAP))));
  const cardWidth = (contentWidth - GRID_GAP * (columns - 1)) / columns;

  return (
    <View style={s.wrap}>
      <View style={s.grid}>
        {COLLECTION_GROUPS.map((group) => (
          <CollectionCard key={group.title} group={group} width={cardWidth} onPick={onPick} />
        ))}
      </View>
    </View>
  );
}

export default memo(CollectionGrid);

const s = StyleSheet.create({
  wrap: { marginTop: 28 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GRID_GAP,
  },
  mobileRow: {
    flexDirection: 'row',
    gap: GRID_GAP,
    paddingRight: 2,
  },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: CARD_PADDING,
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    minHeight: 20,
  },
  cardTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.2,
  },
  viewAll: {
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.muted,
  },
  tileGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GRID_GAP,
    marginTop: 10,
  },
  tileImageBox: {
    width: '100%',
    aspectRatio: 1.45,
    borderRadius: 7,
    backgroundColor: '#F5F6FA',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  tileImage: {
    width: '84%',
    height: '84%',
  },
  tileLabel: {
    marginTop: 5,
    fontSize: 11.5,
    lineHeight: 15,
    fontWeight: '500',
    color: '#4B5563',
  },
});
