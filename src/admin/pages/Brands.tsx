import React from 'react';
import Records from './Records';

export default function Brands() {
  return (
    <Records type="brand" title="Brands" crumb="Ecommerce" singular="brand"
      fields={[
        { key: 'logo', label: 'Logo URL' },
        { key: 'website', label: 'Website', half: true },
        { key: 'description', label: 'Description', kind: 'textarea' },
      ]}
      columns={[
        { key: 'title', label: 'Name', sort: 'title', render: (r) => <b>{r.title as string}</b> },
        { key: 'products', label: 'Products', render: (r) => <b>{(r.products as number) ?? 0}</b> },
      ]} />
  );
}
