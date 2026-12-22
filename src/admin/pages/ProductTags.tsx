import React from 'react';
import Records from './Records';

export default function ProductTags() {
  return <Records type="product-tag" title="Product tags" crumb="Ecommerce" singular="tag" fields={[{ key: 'description', label: 'Description', kind: 'textarea' }]} />;
}
