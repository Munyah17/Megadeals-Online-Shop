import React from 'react';
import Records from './Records';

export default function Attributes() {
  return (
    <Records type="product-attribute" title="Product attributes" crumb="Ecommerce" singular="attribute"
      fields={[
        { key: 'values', label: 'Values', hint: 'Comma separated — e.g. Red, Green, Blue' },
        { key: 'display', label: 'Display as', kind: 'select', options: [['dropdown', 'Dropdown'], ['swatches', 'Swatches'], ['text', 'Text']], half: true },
      ]} />
  );
}
