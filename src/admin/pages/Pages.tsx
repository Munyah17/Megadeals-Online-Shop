import React from 'react';
import Records from './Records';

export default function Pages() {
  return (
    <Records type="page" title="Pages" crumb="Content" singular="page"
      fields={[
        { key: 'description', label: 'Short description', hint: 'Shown in search results and previews.' },
        { key: 'content', label: 'Page content', kind: 'textarea', hint: 'Plain text or basic HTML.' },
        { key: 'image', label: 'Image URL' },
      ]} />
  );
}
