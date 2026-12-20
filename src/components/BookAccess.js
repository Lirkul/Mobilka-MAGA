import { Pressable, StyleSheet, View } from 'react-native';
import Text from './AppText';
import { series } from '../data/series';
import { colors } from '../theme';

export function canReadChapter(book, chapter) {
  return chapter.isFree || book.access === 'free' || book.isPurchased;
}

export default function BookAccess({ book, chapters, lockedTitle = null, onRead = null }) {
  const free = chapters.filter((chapter) => chapter.isFree || book.access === 'free');
  const subscription = book.access === 'series_subscription' && series.find((item) => item.id === book.seriesId);
  return <View style={styles.content}>
    {lockedTitle && <Text style={styles.label}>{lockedTitle}</Text>}
    <Text accessibilityRole="header" style={styles.heading}>
      {book.access === 'free' ? 'Свободный доступ' : book.isPurchased ? 'Полный доступ открыт' : 'Условия чтения'}
    </Text>
    <Text style={styles.label}>Бесплатные главы: {free.length} из {chapters.length}</Text>
    {book.isPurchased && <Text style={styles.label}>Доступно глав: {chapters.length}</Text>}
    {book.access === 'paid' && <Text style={styles.label}>Полный доступ к книге: {book.priceRub} ₽</Text>}
    {subscription && <Text style={styles.label}>Полный доступ по подписке на цикл «{subscription.title}» · {subscription.subscriptionPrice} ₽</Text>}
    {onRead && <Text style={styles.note}>Учебная демонстрация. Оплата недоступна.</Text>}
    {!!(onRead && free.length) && <Pressable accessibilityRole="button" onPress={() => onRead(free[0].id)} style={styles.button}>
      <Text style={styles.buttonLabel}>Читать бесплатный фрагмент</Text>
    </Pressable>}
  </View>;
}

const styles = StyleSheet.create({
  content: { gap: 7 },
  heading: { fontSize: 17, fontWeight: '700', color: colors.text },
  label: { fontSize: 14, lineHeight: 20, color: colors.text },
  note: { fontSize: 13, lineHeight: 18, color: colors.secondary },
  button: { minHeight: 48, marginTop: 4, paddingHorizontal: 10, borderRadius: 8, backgroundColor: colors.accent, justifyContent: 'center', alignItems: 'center' },
  buttonLabel: { color: colors.text, fontSize: 14, fontWeight: '700' },
});
