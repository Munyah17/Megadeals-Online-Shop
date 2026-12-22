import { memo } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors } from '../theme';
import Icon from './Icon';

interface Props {
  value: string;
  onChange: (t: string) => void;
  onSubmit: (q: string) => void;
  compact?: boolean; // mobile row — hide the categories dropdown segment
}

function SearchBar({ value, onChange, onSubmit, compact }: Props) {
  return (
    <View style={s.wrap}>
      <View style={s.icon}><Icon name="search" size={15} color="#8B93A7" /></View>
      <TextInput
        style={s.input}
        value={value}
        onChangeText={onChange}
        onSubmitEditing={() => onSubmit(value)}
        placeholder="Search for products, brands or categories..."
        placeholderTextColor="#8B93A7"
        returnKeyType="search"
      />
      {!compact ? (
        <View style={s.catSeg}>
          <Text style={s.catSegText}>All Categories</Text>
          <Text style={s.catChevron}>▾</Text>
        </View>
      ) : null}
      <Pressable style={s.btn} onPress={() => onSubmit(value)}>
        <Icon name="search" size={16} color={colors.navyDark} strokeWidth={2.4} />
      </Pressable>
    </View>
  );
}

export default memo(SearchBar);

const s = StyleSheet.create({
  wrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 4,
    overflow: 'hidden',
    height: 42,
  },
  icon: { paddingLeft: 13, justifyContent: 'center' },
  input: {
    flex: 1,
    paddingHorizontal: 10,
    fontSize: 13.5,
    color: colors.text,
    // @ts-ignore RN-web outline
    outlineStyle: 'none',
  },
  catSeg: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'stretch',
    paddingHorizontal: 14,
    borderLeftWidth: 1,
    borderLeftColor: colors.border,
    backgroundColor: '#FAFBFC',
  },
  catSegText: { fontSize: 12.5, fontWeight: '600', color: colors.text },
  catChevron: { fontSize: 11, color: colors.muted },
  btn: {
    backgroundColor: colors.accent,
    alignSelf: 'stretch',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
});
