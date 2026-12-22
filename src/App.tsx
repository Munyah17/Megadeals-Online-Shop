import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Header from './components/Header';
import CategoryNav from './components/CategoryNav';
import HeroBanner from './components/HeroBanner';
import BenefitsStrip from './components/BenefitsStrip';
import CategoryTiles from './components/CategoryTiles';
import DealsRow from './components/DealsRow';
import PromoTiles from './components/PromoTiles';
import CollectionRow, { type Collection } from './components/CollectionRow';
import ProductCard from './components/ProductCard';
import VendorChips from './components/VendorChips';
import NewsletterBand from './components/NewsletterBand';
import Footer from './components/Footer';
import SettingsSheet from './components/SettingsSheet';
import { CartProvider } from './state/cart';
import {
  browseProducts,
  getCategories,
  getConfig,
  saveConfig,
  searchProducts,
} from './api/client';
import { colors, pageContentWidth, pageMargin } from './theme';
import type {
  AppConfig,
  CategoriesMap,
  CategoryRef,
  Product,
  VendorMetaMap,
  VendorStatus,
} from './types';

const keyExtractor = (item: Product) => item.id;

// Homepage collection rows — resolved live against each vendor's category tree.
const COLLECTION_PICKS = [
  { match: 'home & kitchen', title: 'Upgrade your kitchen' },
  { match: 'computer', title: 'Level up your PC here' },
  { match: 'sport', title: 'Gear up to get fit' },
  { match: 'beauty', title: 'Shop all things beauty' },
];

function resolveCategory(cats: CategoriesMap | null, match: string): CategoryRef | null {
  if (!cats) return null;
  const needle = match.toLowerCase();
  for (const [vendor, vc] of Object.entries(cats)) {
    const hit = vc.categories?.find((c) => c.name.toLowerCase().includes(needle));
    if (hit) return { vendor, id: hit.id, name: hit.name };
  }
  return null;
}

function Marketplace() {
  const { width } = useWindowDimensions();
  const horizontalMargin = pageMargin(width);
  const contentWidth = pageContentWidth(width);
  const columns = Math.max(2, Math.min(6, Math.floor(contentWidth / 210)));

  const [query, setQuery] = useState('');
  const [committed, setCommitted] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [vendorStatus, setVendorStatus] = useState<Record<string, VendorStatus> | null>(null);
  const [vendorMeta, setVendorMeta] = useState<VendorMetaMap | null>(null);
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [categories, setCategories] = useState<CategoriesMap | null>(null);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [activeCategory, setActiveCategory] = useState<CategoryRef | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [currency, setCurrency] = useState<'USD' | 'ZAR'>('USD');
  const modeRef = useRef<'browse' | 'search'>('browse');

  const isHome = !committed && !activeCategory;

  useEffect(() => {
    getConfig().then((c) => { setConfig(c); setVendorMeta(c.vendorMeta); }).catch(() => {});
    getCategories().then(setCategories).catch(() => {});
  }, []);

  const runSearch = useCallback(
    async (q: string, { cursor = null, append = false, category = activeCategory }: {
      cursor?: string | null; append?: boolean; category?: CategoryRef | null;
    } = {}) => {
      const browse = !q.trim();
      modeRef.current = browse ? 'browse' : 'search';
      if (append) setLoadingMore(true); else setLoading(true);
      setError(null);
      try {
        const catParam = category ? `${category.vendor}:${category.id}` : null;
        const data = browse
          ? await browseProducts({ vendors: selected, after: cursor, category: catParam })
          : await searchProducts(q, { vendors: selected, after: cursor, category: catParam });
        setProducts((p) => (append ? [...p, ...data.products] : data.products));
        setVendorStatus(data.vendors);
        setNext(data.next);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setLoading(false);
        setLoadingMore(false);
        setRefreshing(false);
      }
    },
    [selected, activeCategory]
  );

  useEffect(() => { runSearch(committed); }, [committed, runSearch]);
  useEffect(() => { runSearch(''); }, []); // eslint-disable-line

  // Fetch homepage collection rows once categories arrive
  useEffect(() => {
    if (!categories) return;
    let alive = true;
    Promise.all(
      COLLECTION_PICKS.map(async (pick) => {
        const cat = resolveCategory(categories, pick.match);
        if (!cat) return null;
        try {
          const d = await browseProducts({ category: `${cat.vendor}:${cat.id}` });
          return { title: pick.title, category: cat, products: d.products.slice(0, 12) };
        } catch {
          return null;
        }
      })
    ).then((rows) => {
      if (alive) setCollections(rows.filter((r): r is Collection => !!r && r.products.length > 0));
    });
    return () => { alive = false; };
  }, [categories]);

  const submit = useCallback((q: string) => {
    setActiveCategory(null);
    setCommitted(q.trim());
  }, []);

  const goHome = useCallback(() => {
    setQuery('');
    setCommitted('');
    setActiveCategory(null);
    setSelected([]);
  }, []);

  const toggleVendor = useCallback((id: string) => {
    setSelected((sel) =>
      id === '__all' ? [] : sel.includes(id) ? sel.filter((v) => v !== id) : [...sel, id]
    );
  }, []);

  const selectCategory = useCallback((cat: CategoryRef | null) => {
    setCommitted('');
    setActiveCategory(cat);
    setSelected(cat ? [cat.vendor] : []);
  }, []);

  // Promo/tiles CTA: jump to a matching category, else fall back to keyword search
  const promoPick = useCallback(
    (match: string) => {
      const cat = resolveCategory(categories, match);
      if (cat) selectCategory(cat);
      else {
        setActiveCategory(null);
        setCommitted(match.toLowerCase());
      }
    },
    [categories, selectCategory]
  );

  const onEndReached = useCallback(() => {
    if (next && !loadingMore && !loading) runSearch(committed, { cursor: next, append: true });
  }, [next, loadingMore, loading, committed, runSearch]);

  const onSaveConfig = useCallback(
    async (patch: Partial<AppConfig>) => {
      const c = await saveConfig(patch);
      setConfig(c);
      setVendorMeta(c.vendorMeta);
      runSearch(committed);
      getCategories().then(setCategories).catch(() => {});
    },
    [committed, runSearch]
  );

  const statusBanners = useMemo(
    () =>
      vendorStatus
        ? Object.entries(vendorStatus).map(([id, st]) =>
            st.ok ? null : (
              <View key={id} style={s.statusRow}>
                <Text style={s.statusLine}>
                  {(vendorMeta?.[id]?.name || id)}: {st.demo ? 'showing demo products — ' : ''}{st.error}
                </Text>
              </View>
            )
          )
        : null,
    [vendorStatus, vendorMeta, committed, runSearch]
  );

  const homeHeader = useMemo(
    () => (
      <View>
        <HeroBanner onShopNow={goHome} onPromo={promoPick} />
        <View style={{ marginTop: 14 }}><BenefitsStrip /></View>
        <CategoryTiles cats={categories} onSelect={selectCategory} onViewAll={() => setSelected([])} />
        <DealsRow products={products} currency={currency} vendorMeta={vendorMeta} onViewAll={goHome} />
        <PromoTiles onPick={promoPick} />
        {collections.map((c) => (
          <CollectionRow key={`${c.category.vendor}:${c.category.id}`} collection={c} currency={currency} vendorMeta={vendorMeta} onViewAll={selectCategory} />
        ))}
        <View style={s.gridHead}>
          <Text style={s.gridTitle}>Explore all products</Text>
        </View>
        <VendorChips meta={vendorMeta} status={vendorStatus} selected={selected} onToggle={toggleVendor} />
      </View>
    ),
    [goHome, promoPick, categories, selectCategory, products, currency, vendorMeta, collections, vendorStatus, selected, toggleVendor]
  );

  const resultsHeader = useMemo(
    () => (
      <View>
        <VendorChips meta={vendorMeta} status={vendorStatus} selected={selected} onToggle={toggleVendor} />
        <Text style={s.resultLabel}>
          {committed
            ? `Results for "${committed}"`
            : activeCategory
              ? `Browsing: ${vendorMeta?.[activeCategory.vendor]?.name || activeCategory.vendor} · ${activeCategory.name}`
              : 'All products'}
        </Text>
      </View>
    ),
    [vendorMeta, vendorStatus, selected, toggleVendor, committed, activeCategory]
  );

  return (
    <View style={s.root}>
      <Header
        query={query}
        onQueryChange={setQuery}
        onSubmit={submit}
        currency={currency}
        onToggleCurrency={() => setCurrency((c) => (c === 'USD' ? 'ZAR' : 'USD'))}
        onOpenSettings={() => setSettingsOpen(true)}
        onLogoPress={goHome}
      />
      <CategoryNav cats={categories} active={activeCategory} onSelect={selectCategory} />

      {loading ? (
        <View style={s.center}><ActivityIndicator size="large" color={colors.accent} /></View>
      ) : error ? (
        <View style={s.center}><Text style={s.errText}>API error: {error}</Text></View>
      ) : (
        <FlatList
          data={products}
          keyExtractor={keyExtractor}
          numColumns={columns}
          columnWrapperStyle={columns > 1 ? { gap: 12 } : undefined}
          contentContainerStyle={[s.list, { paddingHorizontal: horizontalMargin }]}
          ListHeaderComponent={
            <View>
              {statusBanners}
              {isHome ? homeHeader : resultsHeader}
            </View>
          }
          ListEmptyComponent={
            <View style={s.center}>
              <Text style={s.emptyTitle}>{committed ? 'No products found' : 'Nothing to show yet'}</Text>
              <Text style={s.emptySub}>{committed ? 'Try different keywords or vendors.' : 'Pick a department or search above.'}</Text>
            </View>
          }
          renderItem={({ item }) => (
            <View style={s.cell}>
              <ProductCard item={item} currency={currency} vendorMeta={vendorMeta} />
            </View>
          )}
          onEndReached={onEndReached}
          onEndReachedThreshold={0.6}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); runSearch(committed); }} />
          }
          ListFooterComponent={
            <View>
              {loadingMore ? <ActivityIndicator style={{ marginVertical: 16 }} color={colors.accent} /> : null}
              <NewsletterBand />
              <Footer />
            </View>
          }
          initialNumToRender={12}
          maxToRenderPerBatch={12}
          windowSize={7}
        />
      )}

      <SettingsSheet visible={settingsOpen} onClose={() => setSettingsOpen(false)} config={config} onSave={onSaveConfig} />
    </View>
  );
}

export default function App() {
  return (
    <CartProvider>
      <Marketplace />
    </CartProvider>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, width: '100%' },
  list: { paddingBottom: 40, paddingTop: 12, gap: 12 },
  cell: { flex: 1, minWidth: 0 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 80, gap: 8 },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: colors.text },
  emptySub: { fontSize: 14, color: colors.muted },
  errText: { color: colors.danger, fontWeight: '600' },
  statusRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#FFF7E6', borderRadius: 8, borderWidth: 1, borderColor: '#FDE3A7',
    paddingHorizontal: 10, paddingVertical: 6, marginBottom: 6,
  },
  statusLine: { fontSize: 12, color: '#8A6D1F', flexShrink: 1 },
  resultLabel: { fontSize: 15, fontWeight: '800', color: colors.text, marginTop: 8 },
  gridHead: { marginTop: 30, marginBottom: 10 },
  gridTitle: { fontSize: 20, fontWeight: '900', color: colors.text, letterSpacing: -0.3 },
});
