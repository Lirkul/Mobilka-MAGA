import { additionalFields, createDefaultFilters, filterFields, getFilterLabel } from '../data/filters.js';
import { normalizeText } from './filterBooks.js';

const fields = [...filterFields, ...additionalFields];
const defaults = createDefaultFilters();

export function decodeFilters(serialized) {
  const filters = createDefaultFilters();
  try {
    const input = JSON.parse(serialized || '{}');
    for (const field of fields) {
      const allowed = field.options.map((option) => option.value);
      const value = input?.[field.key];
      if (field.multiple && Array.isArray(value)) {
        filters[field.key] = [...new Set(value.map((item) =>
          allowed.find((option) => normalizeText(option) === normalizeText(item))).filter(Boolean))];
      } else if (!field.multiple && allowed.includes(value)) {
        filters[field.key] = value;
      }
    }
  } catch { /* Invalid links open the unfiltered catalog. */ }
  return filters;
}

export function activeFilters(filters) {
  return fields.flatMap((field) => {
    const value = filters[field.key] ?? defaults[field.key];
    if (Array.isArray(value)) return value.map((item) => ({
      key: field.key, value: item,
      label: field.key === 'excludedGenres' ? `Без «${item}»` : item,
    }));
    if (value === defaults[field.key]) return [];
    return [{ key: field.key, value, label: `${field.label}: ${getFilterLabel(field, value)}` }];
  });
}

export function removeFilter(filters, { key, value }) {
  const next = Array.isArray(filters[key]) ? filters[key].filter((item) => item !== value) : defaults[key];
  return { ...filters, [key]: next };
}
