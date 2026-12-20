import { Pressable, StyleSheet, View } from 'react-native';
import Text from './AppText';
import Icon from './Icon';
import { colors } from '../theme';

export default function FilterChips({ items, onPress, removable = false }) {
  if (!items.length) return null;
  return <View style={styles.group}>
    {items.map((item) => (
      <Pressable key={`${item.key}:${item.value}`} accessibilityRole="button"
        accessibilityLabel={`${removable ? 'Убрать фильтр' : 'Добавить жанр'}: ${item.label}`}
        onPress={() => onPress(item)} style={styles.chip}>
        <Text style={styles.label}>{item.label}</Text>
        <Icon name={removable ? 'close' : 'plus'} color={colors.accent} size={15} />
      </Pressable>
    ))}
  </View>;
}

const styles = StyleSheet.create({
  group: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 44, maxWidth: '100%', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: colors.segment, flexDirection: 'row', gap: 8, alignItems: 'center' },
  label: { flexShrink: 1, color: colors.text, fontSize: 13 },
});
