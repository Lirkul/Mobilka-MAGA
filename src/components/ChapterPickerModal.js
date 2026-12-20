import { useState } from 'react';
import { FlatList, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Text from './AppText';
import Icon from './Icon';
import BookAccess, { canReadChapter } from './BookAccess';
import { colors } from '../theme';

export default function ChapterPickerModal({ visible, book, chapters, selectedId, onSelect, onClose }) {
  const [locked, setLocked] = useState(null);
  function close() {
    setLocked(null);
    onClose();
  }
  function back() {
    if (locked) setLocked(null);
    else close();
  }
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={back}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={back} accessibilityRole="button" accessibilityLabel="Закрыть оглавление" />
        <View accessibilityViewIsModal style={styles.dialog}>
          <View style={styles.header}>
            <Text accessibilityRole="header" style={styles.heading}>{locked ? 'Условия покупки' : 'Оглавление'}</Text>
            <Pressable onPress={back} accessibilityRole="button" accessibilityLabel={locked ? 'Вернуться к оглавлению' : 'Закрыть'} style={styles.close}>
              <Icon name={locked ? 'left' : 'close'} />
            </Pressable>
          </View>
          {locked ? <ScrollView contentContainerStyle={styles.conditions}>
            <BookAccess book={book} chapters={chapters} lockedTitle={locked.title} onRead={(id) => {
              setLocked(null);
              onSelect(chapters.some((chapter) => chapter.id === selectedId && chapter.isFree) ? selectedId : id);
            }} />
          </ScrollView> : <FlatList
            data={chapters}
            keyExtractor={(chapter) => chapter.id}
            renderItem={({ item }) => {
              const readable = canReadChapter(book, item);
              return (
              <Pressable
                onPress={() => readable ? onSelect(item.id) : setLocked(item)}
                accessibilityRole="button"
                accessibilityState={{ selected: item.id === selectedId }}
                style={({ pressed }) => [styles.chapter, !readable && styles.locked, (item.id === selectedId || pressed) && styles.selected]}
              >
                <View style={styles.chapterInfo}>
                  <Text style={[styles.title, item.id === selectedId && styles.current]}>{item.title}</Text>
                  <Text style={styles.date}>{new Date(item.publishedAt).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' })}</Text>
                </View>
                <View style={styles.accessRow}>
                  {!readable && <Icon name="lock" size={15} color={colors.secondary} />}
                  <Text style={[styles.access, readable && styles.available]}>
                    {item.isFree || book.access === 'free' ? 'Бесплатно' : readable ? 'Доступна' : 'Закрыта'}
                  </Text>
                </View>
              </Pressable>
            ); }}
            ListEmptyComponent={<Text style={styles.empty}>Главы пока не опубликованы.</Text>}
          />}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.66)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  dialog: { width: '100%', maxWidth: 448, maxHeight: '82%', backgroundColor: colors.card, borderRadius: 12, overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.header, paddingLeft: 18 },
  heading: { color: colors.text, fontSize: 20, fontWeight: '700', flex: 1 },
  close: { minWidth: 52, minHeight: 56, alignItems: 'center', justifyContent: 'center' },
  chapter: { minHeight: 72, padding: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.divider, flexDirection: 'row', gap: 12, alignItems: 'center' },
  selected: { backgroundColor: colors.segment },
  chapterInfo: { flex: 1, gap: 7 },
  title: { color: colors.text, fontSize: 15 },
  current: { color: colors.accent },
  date: { color: colors.secondary, fontSize: 12 },
  access: { color: colors.secondary, fontSize: 11 },
  accessRow: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  available: { color: colors.accent },
  locked: { backgroundColor: colors.panel },
  conditions: { padding: 18 },
  empty: { padding: 24, color: colors.secondary, fontSize: 15 },
});
