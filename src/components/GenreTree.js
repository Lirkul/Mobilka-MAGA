import { Pressable, StyleSheet, View } from 'react-native';
import Text from './AppText';
import Icon from './Icon';
import { genreTree } from '../data/genreTree';
import { colors } from '../theme';

export default function GenreTree({ selected, expanded, onToggle, onExpand }) {
  function choice(label, checked, disabled = false, children = []) {
    return (
      <Pressable key={label} accessibilityRole="checkbox" accessibilityLabel={label}
        aria-checked={checked} accessibilityState={{ checked, disabled }}
        disabled={disabled} onPress={() => onToggle(label, children)} style={styles.choice}>
        <View style={[styles.marker, checked !== false && styles.marked]}>
          {checked === true && <Icon name="check" size={14} color={colors.panel} />}
          {checked === 'mixed' && <View style={styles.minus} />}
        </View>
        <Text style={[styles.label, disabled && styles.inherited]}>{label}</Text>
      </Pressable>
    );
  }

  return <View style={styles.tree}>
    {genreTree.map(({ label, children = [] }) => {
      const open = expanded.includes(label);
      const checked = selected.includes(label);
      const partial = children.some((name) => selected.includes(name));
      return <View key={label} style={styles.branch}>
        <View style={styles.row}>
          {choice(label, checked || (partial ? 'mixed' : false), false, children)}
          {!!children.length && <Pressable accessibilityRole="button"
            accessibilityLabel={`${open ? 'Свернуть' : 'Раскрыть'} «${label}»`}
            aria-expanded={open} accessibilityState={{ expanded: open }}
            onPress={() => onExpand(label)} style={styles.arrow}>
            <Icon name={open ? 'up' : 'down'} color={colors.accent} size={20} />
          </Pressable>}
        </View>
        {open && <View style={styles.children}>
          {children.map((name) => choice(name, checked || selected.includes(name), checked))}
        </View>}
      </View>;
    })}
  </View>;
}

const styles = StyleSheet.create({
  tree: { borderRadius: 14, backgroundColor: colors.card, paddingHorizontal: 12 },
  branch: { borderBottomColor: colors.divider, borderBottomWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', alignItems: 'center' },
  choice: { flex: 1, minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  marker: { width: 19, height: 19, borderRadius: 4, borderWidth: 1, borderColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  marked: { backgroundColor: colors.accent },
  minus: { backgroundColor: colors.panel, width: 9, height: 2 },
  label: { flexShrink: 1, color: colors.text, fontSize: 14 },
  inherited: { color: colors.secondary },
  arrow: { minWidth: 46, minHeight: 46, alignItems: 'center', justifyContent: 'center' },
  children: { marginLeft: 10, paddingLeft: 16, borderLeftColor: colors.divider, borderLeftWidth: 1 },
});
