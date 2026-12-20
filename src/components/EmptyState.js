import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';
import Text from './AppText';
import FilterChips from './FilterChips';
import { colors } from '../theme';

function bookNoun(count) {
  const lastTwo = count % 100;
  if (lastTwo >= 11 && lastTwo <= 14) return 'книг';
  const last = count % 10;
  if (last === 1) return 'книгу';
  if (last >= 2 && last <= 4) return 'книги';
  return 'книг';
}

// Native vector illustration: no screenshot or cropped reference asset.
export default function EmptyState({ items, suggestion, onRemove, onEdit, onReset }) {
  const description = suggestion
    ? 'С этим ограничением совпадений нет. Остальные условия можно сохранить.'
    : items.length ? 'В каталоге нет книг по заданным условиям.' : 'Сейчас в каталоге нет доступных результатов.';
  const adjustment = suggestion?.filter.key === 'format' && suggestion.filter.value === 'audio'
    ? 'Убрать аудиоформат'
    : `Убрать «${suggestion?.filter.label}»`;
  const count = suggestion?.count;
  return <View testID="empty-state" style={styles.container}>
    <View style={styles.art}>
      <Svg width={126} height={120} viewBox="0 0 240 230" aria-hidden>
        <Ellipse cx={120} cy={210} rx={90} ry={10} fill="#173b4a" />
        <Path d="M25 185 47 165l22 15 29-28 35 26 34-20 40 30-17 17H36Z" fill="#a4dae8" />
        <Ellipse cx={126} cy={142} rx={52} ry={59} fill="#4286a7" />
        <Ellipse cx={126} cy={160} rx={34} ry={34} fill="#95cadb" />
        <Path d="m77 132-26 32 37 1M173 132l29 27-31 9M82 100l1-35 34 27m20 0 31-30 4 41" fill="#397793" />
        <Circle cx={104} cy={117} r={22} fill="#c9e9ed" /><Circle cx={147} cy={117} r={22} fill="#c9e9ed" />
        <Circle cx={109} cy={120} r={9} fill="#18374d" /><Circle cx={142} cy={120} r={9} fill="#18374d" />
        <Circle cx={112} cy={117} r={3} fill="white" /><Circle cx={145} cy={117} r={3} fill="white" />
        <Path d="m120 135 7 11 8-12M98 197l-6 10m57-10 7 10" fill="#ffc05f" stroke="#ffc05f" strokeWidth={3} />
        <Circle cx={55} cy={59} r={7} fill="#c9edf4" /><Circle cx={68} cy={52} r={11} fill="#c9edf4" /><Circle cx={80} cy={58} r={7} fill="#c9edf4" />
        <Circle cx={193} cy={101} r={6} fill="#c9edf4" /><Circle cx={204} cy={97} r={9} fill="#c9edf4" />
      </Svg>
    </View>
    <Text accessibilityRole="header" style={styles.heading}>Книги не найдены</Text>
    <Text style={styles.message}>{description}</Text>
    {!!items.length && <FilterChips items={items} removable onPress={onRemove} />}
    {!!suggestion && <Pressable accessibilityRole="button" onPress={() => onRemove(suggestion.filter)} style={[styles.action, styles.primary]}>
      <Text style={styles.actionLabel}>{`${adjustment} и показать ${count} ${bookNoun(count)}`}</Text>
    </Pressable>}
    <View style={styles.actions}>
      <Pressable accessibilityRole="button" onPress={onEdit} style={styles.action}><Text style={styles.actionLabel}>Изменить фильтры</Text></Pressable>
      <Pressable accessibilityRole="button" onPress={onReset} style={styles.action}><Text style={styles.actionLabel}>Сбросить фильтры</Text></Pressable>
    </View>
  </View>;
}
const styles = StyleSheet.create({
  container: { padding: 18, gap: 12 },
  art: { alignSelf: 'center' },
  heading: { color: colors.text, fontSize: 21, fontWeight: '700' },
  message: { color: colors.secondary, fontSize: 14, lineHeight: 20 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  action: { minHeight: 44, padding: 10, borderRadius: 8, backgroundColor: colors.segment, justifyContent: 'center' },
  primary: { backgroundColor: colors.accent },
  actionLabel: { color: colors.text, fontSize: 14, fontWeight: '700' },
});
