/**
 * Utility to convert an array of objects into standard CSV text
 */
export const convertToCSV = (items, fields) => {
  if (!items || !items.length) {
    return fields.map((f) => `"${f.label}"`).join(',') + '\n';
  }

  const headerRow = fields.map((f) => `"${f.label}"`).join(',');

  const rows = items.map((item) => {
    return fields
      .map((f) => {
        let val = typeof f.value === 'function' ? f.value(item) : item[f.value];
        if (val === null || val === undefined) val = '';
        val = String(val).replace(/"/g, '""'); // Escape double quotes
        return `"${val}"`;
      })
      .join(',');
  });

  return [headerRow, ...rows].join('\n');
};
