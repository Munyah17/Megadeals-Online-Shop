import React from 'react';
import Records from './Records';

export default function ProductCategories() {
  return (
    <Records
      type="product-category" title="Product categories" crumb="Ecommerce" singular="category" parentable
      fields={[
        { key: 'description', label: 'Description', kind: 'textarea' },
        { key: 'image', label: 'Image URL', hint: 'https:// link or an uploaded /uploads/… path' },
        { key: 'position', label: 'Sort position', kind: 'number', half: true },
      ]}
      columns={[
        { key: 'title', label: 'Name', sort: 'title', render: (r) => <b>{r.title as string}</b> },
        { key: 'parent', label: 'Parent', render: (r) => <span className="small muted">{(r.parent as string) ?? '—'}</span> },
        { key: 'products', label: 'Products', render: (r) => <b>{(r.products as number) ?? 0}</b> },
      ]}
    />
  );
}
