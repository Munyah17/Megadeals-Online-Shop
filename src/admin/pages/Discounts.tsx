import React from 'react';
import Records from './Records';

export default function Discounts() {
  return (
    <Records type="discount" title="Discounts & coupons" crumb="Ecommerce" singular="discount"
      fields={[
        { key: 'kind', label: 'Type', kind: 'select', options: [['percent', 'Percent off'], ['amount', 'Fixed amount off']], half: true },
        { key: 'value', label: 'Value', kind: 'number', half: true },
        { key: 'minimum', label: 'Minimum order ($)', kind: 'number', half: true },
        { key: 'limit', label: 'Usage limit', kind: 'number', half: true, hint: 'Empty = unlimited' },
        { key: 'starts', label: 'Starts', half: true },
        { key: 'ends', label: 'Ends', half: true },
      ]}
      columns={[
        { key: 'title', label: 'Code', sort: 'title', render: (r) => <b className="mono">{r.title as string}</b> },
        { key: 'value', label: 'Value', render: (r) => <span>{(r.kind as string) === 'percent' ? `${r.value}%` : `$${r.value}`}</span> },
      ]} />
  );
}
