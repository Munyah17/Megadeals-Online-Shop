import React from 'react';
import Records from './Records';

export default function Labels() {
  return (
    <Records type="product-label" title="Product labels" crumb="Ecommerce" singular="label"
      fields={[{ key: 'color', label: 'Colour', kind: 'color' }]} />
  );
}
