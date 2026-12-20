import { useCallback, useMemo, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Text from '../components/AppText';
import ScreenFrame from '../components/ScreenFrame';
import FilterChips from '../components/FilterChips';
import FilterPicker from '../components/FilterPicker';
import FilterRow from '../components/FilterRow';
import GenreTree from '../components/GenreTree';
import Icon from '../components/Icon';
import useAsyncResource from '../hooks/useAsyncResource';
import { additionalFields, createDefaultFilters, filterFields, getFilterLabel } from '../data/filters';
import { preferenceGenres } from '../data/preferenceGenres';
import { genreTree } from '../data/genreTree';
import { getFavoriteGenres, previewBooks } from '../services/mockApi';
import { activeFilters, decodeFilters, removeFilter } from '../utils/searchFilters';
import { colors, fonts } from '../theme';

const genreTabs = [['genres', 'Жанры'], ['excludedGenres', 'Исключить']];

export default function SearchScreen() {
  const params = useLocalSearchParams();
  const [query, setQuery] = useState(typeof params.q === 'string' ? params.q : '');
  const [filters, setFilters] = useState(() => decodeFilters(params.filters));
  const [tab, setTab] = useState('genres');
  const [expanded, setExpanded] = useState([]);
  const [showExtra, setShowExtra] = useState(false);
  const [picker, setPicker] = useState(null);
  const [searchPrompt, setSearchPrompt] = useState(false);
  const active = useMemo(() => activeFilters(filters), [filters]);
  const search = query.trim();
  const loadCount = useCallback(() => previewBooks({ ...filters, search }), [filters, search]);
  const { data: count, loading } = useAsyncResource(loadCount);
  const preferences = useAsyncResource(getFavoriteGenres);
  const suggestions = preferenceGenres.filter(({ value, label }) =>
    preferences.data?.includes(value) && !filters.genres.includes(label))
    .map(({ label }) => ({ key: 'genres', value: label, label }));

  function submit() {
    Keyboard.dismiss();
    const combined = !search || active.length > 0;
    const target = { pathname: '/results', params: {
      mode: combined ? 'discover' : 'search', q: search, filters: JSON.stringify(filters),
    } };
    if (params.edit === '1') router.dismissTo(target);
    else router.push(target);
  }

  function submitText() {
    if (search) submit();
    else setSearchPrompt(true);
  }

  function selectGenre(key, label, children = []) {
    setFilters((previous) => {
      const selected = previous[key];
      const next = selected.includes(label)
        ? selected.filter((item) => item !== label)
        : [...selected.filter((item) => !children.includes(item)), label];
      return { ...previous, [key]: next };
    });
  }

  function renderField(field) {
    return <FilterRow key={field.key} label={field.label} value={getFilterLabel(field, filters[field.key])}
      onPress={() => { Keyboard.dismiss(); setPicker(field); }} />;
  }

  return (
    <ScreenFrame title="Поиск и подбор" accentBack>
      <KeyboardAvoidingView style={styles.body} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={styles.content}>
          <View style={styles.searchRow}>
            <TextInput value={query} onChangeText={(value) => { setQuery(value); setSearchPrompt(false); }} onSubmitEditing={submitText} returnKeyType="search"
              accessibilityLabel="Поиск книг, авторов и постов" placeholder="Название, автор или пост"
              placeholderTextColor={colors.secondary} autoCorrect={false} style={styles.input} />
            <Pressable accessibilityRole="button" accessibilityLabel="Искать книги, авторов и посты" onPress={submitText} style={styles.searchButton}>
              <Icon name="search" color={colors.text} />
            </Pressable>
          </View>
          {searchPrompt && <Text accessibilityRole="alert" style={styles.hint}>Введите название, имя автора или текст поста.</Text>}
          {!!suggestions.length && <View style={styles.section}>
            <Text accessibilityRole="header" style={styles.title}>По вашим интересам</Text>
            <FilterChips items={suggestions} onPress={({ key, value }) => {
              selectGenre(key, value, genreTree.find((group) => group.label === value)?.children);
              setTab('genres');
            }} />
          </View>}
          {!!(active.length || search) && <View style={styles.section}>
            <Text accessibilityRole="header" style={styles.title}>Активные фильтры</Text>
            <FilterChips removable items={[...(search ? [{ key: 'search', value: search, label: `«${search}»` }] : []), ...active]}
              onPress={(item) => item.key === 'search' ? setQuery('') : setFilters((previous) => removeFilter(previous, item))} />
          </View>}
          <View>
            {filterFields.slice(2).map(renderField)}
            <Pressable accessibilityRole="button" accessibilityLabel="Дополнительные фильтры" accessibilityState={{ expanded: showExtra }}
              onPress={() => setShowExtra(!showExtra)} style={styles.more}>
              <Text style={styles.title}>Дополнительные фильтры</Text><Icon name={showExtra ? 'up' : 'down'} color={colors.accent} size={20} />
            </Pressable>
            {showExtra && additionalFields.map(renderField)}
          </View>
          <View style={styles.section}>
            <View accessibilityRole="tablist" style={styles.tabs}>
              {genreTabs.map(([key, label]) => (
                <Pressable key={key} accessibilityRole="tab" aria-selected={tab === key} accessibilityState={{ selected: tab === key }}
                  onPress={() => setTab(key)} style={[styles.tab, tab === key && styles.selectedTab]}>
                  <Text style={styles.title}>{label}{filters[key].length ? ` (${filters[key].length})` : ''}</Text>
                </Pressable>
              ))}
            </View>
            <GenreTree selected={filters[tab]} expanded={expanded} onToggle={(label, children) => selectGenre(tab, label, children)}
              onExpand={(label) => setExpanded((previous) => previous.includes(label) ? previous.filter((item) => item !== label) : [...previous, label])} />
          </View>
        </ScrollView>
        <View style={styles.footer}>
          <Pressable accessibilityRole="button" onPress={() => { setQuery(''); setSearchPrompt(false); setFilters(createDefaultFilters()); }}
            style={styles.reset}><Text style={styles.resetLabel}>Сбросить</Text></Pressable>
          <Pressable accessibilityRole="button" onPress={submit} style={styles.submit}>
            <Text accessibilityLiveRegion="polite" style={styles.submitLabel}>{`К результатам${loading || count === null ? '' : ` · ${count}`}`}</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
      {!!picker && <Modal transparent animationType="fade" onRequestClose={() => setPicker(null)}>
        <View style={styles.body}>
          <FilterPicker field={picker} value={filters[picker.key]} onClose={() => setPicker(null)}
            onApply={(value) => { setFilters((previous) => ({ ...previous, [picker.key]: value })); setPicker(null); }} />
        </View>
      </Modal>}
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1 },
  content: { padding: 16, gap: 20 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { flex: 1, minWidth: 0, minHeight: 48, borderWidth: 1, borderColor: colors.accent, borderRadius: 10, paddingHorizontal: 12, fontFamily: fonts.regular, fontSize: 16, color: colors.text },
  searchButton: { width: 48, height: 48, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent },
  hint: { color: colors.secondary, fontSize: 14 },
  section: { gap: 10 },
  title: { color: colors.text, fontSize: 15, fontWeight: '700' },
  tabs: { flexDirection: 'row', backgroundColor: colors.segment, borderRadius: 12, padding: 3 },
  tab: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  selectedTab: { backgroundColor: colors.accent },
  more: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.panel, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.divider, padding: 12 },
  reset: { paddingHorizontal: 8, minHeight: 48, justifyContent: 'center' },
  resetLabel: { color: colors.accent, fontSize: 14, fontWeight: '700' },
  submit: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent, borderRadius: 10, paddingHorizontal: 8 },
  submitLabel: { color: colors.text, fontSize: 15, fontWeight: '700' },
});
