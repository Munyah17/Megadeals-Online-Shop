import React from 'react';
import Records from './Records';

export default function Ads() {
  return (
    <Records type="ad" title="Ads" crumb="Content" singular="ad"
      fields={[
        { key: 'image', label: 'Image URL' },
        { key: 'url', label: 'Link', hint: 'Where shoppers land when they click — https:// or a /path on the shop.' },
        { key: 'location', label: 'Placement', kind: 'select', options: [['home', 'Home page'], ['category', 'Category pages'], ['sidebar', 'Sidebar']], half: true },
        { key: 'starts', label: 'Starts', half: true },
        { key: 'ends', label: 'Ends', half: true },
      ]} />
  );
}
