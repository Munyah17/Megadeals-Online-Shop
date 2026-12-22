import React from 'react';
import Records from './Records';

export default function Taxes() {
  return (
    <Records type="tax" title="Taxes" crumb="Ecommerce" singular="tax"
      fields={[
        { key: 'percent', label: 'Rate %', kind: 'number', half: true },
        { key: 'country', label: 'Country', half: true, hint: 'Empty = applies everywhere' },
      ]}
      columns={[
        { key: 'title', label: 'Name', sort: 'title', render: (r) => <b>{r.title as string}</b> },
        { key: 'percent', label: 'Rate', render: (r) => <b>{(r.percent as number) ?? 0}%</b> },
      ]} />
  );
}
