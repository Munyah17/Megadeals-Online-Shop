import React from 'react';
import Records from './Records';

export default function Collections() {
  return (
    <Records type="product-collection" title="Product collections" crumb="Ecommerce" singular="collection"
      fields={[
        { key: 'description', label: 'Description', kind: 'textarea' },
        { key: 'image', label: 'Image URL' },
      ]} />
  );
}
