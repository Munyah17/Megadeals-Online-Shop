import React from 'react';
import Records from './Records';

export default function FlashSales() {
  return (
    <Records type="flash-sale" title="Flash sales" crumb="Ecommerce" singular="flash sale"
      fields={[
        { key: 'percent', label: 'Discount %', kind: 'number', half: true, hint: 'Taken off the current price of each listed product.' },
        { key: 'products', label: 'Product IDs', hint: 'Space or comma separated product IDs included in the sale.' },
        { key: 'starts', label: 'Starts', half: true, hint: 'YYYY-MM-DD — empty means now' },
        { key: 'ends', label: 'Ends', half: true, hint: 'YYYY-MM-DD — empty means open-ended' },
      ]}
      columns={[
        { key: 'title', label: 'Name', sort: 'title', render: (r) => <b>{r.title as string}</b> },
        { key: 'percent', label: 'Discount', render: (r) => <b>{(r.percent as number) ?? 0}%</b> },
      ]} />
  );
}
