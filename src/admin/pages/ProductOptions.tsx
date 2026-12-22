import React from 'react';
import Records from './Records';

export default function ProductOptions() {
  return (
    <Records type="product-option" title="Product options" crumb="Ecommerce" singular="option"
      fields={[
        { key: 'values', label: 'Values', hint: 'Comma separated — e.g. Small, Medium, Large' },
        { key: 'kind', label: 'Type', kind: 'select', options: [['select', 'Choose one'], ['text', 'Free text']], half: true },
        { key: 'required', label: 'Required', kind: 'checkbox', half: true },
      ]} />
  );
}
