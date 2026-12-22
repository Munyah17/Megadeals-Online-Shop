import React from 'react';
import Records from './Records';

export default function Reviews() {
  return (
    <Records type="review" title="Reviews" crumb="Ecommerce" singular="review"
      fields={[
        { key: 'product_id', label: 'Product ID', kind: 'number', half: true },
        { key: 'rating', label: 'Rating (1-5)', kind: 'number', half: true },
        { key: 'customer', label: 'Customer name', half: true },
        { key: 'comment', label: 'Review', kind: 'textarea' },
      ]}
      columns={[
        { key: 'title', label: 'Title', sort: 'title', render: (r) => <b>{r.title as string}</b> },
        { key: 'product', label: 'Product', render: (r) => <span className="small">{(r.product as string) ?? '—'}</span> },
        { key: 'rating', label: 'Rating', render: (r) => <span>{(r.rating as number) ?? '—'}★</span> },
      ]} />
  );
}
