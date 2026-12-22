import React from 'react';
import Records from './Records';

export default function Blog({ tab }: { tab: string }) {
  if (tab === 'categories') return <Records type="post-category" title="Blog categories" crumb="Blog" singular="category" parentable={false} fields={[{ key: 'description', label: 'Description', kind: 'textarea' }]} />;
  if (tab === 'tags') return <Records type="post-tag" title="Blog tags" crumb="Blog" singular="tag" fields={[{ key: 'description', label: 'Description', kind: 'textarea' }]} />;
  return (
    <Records type="post" title="Blog posts" crumb="Blog" singular="post"
      fields={[
        { key: 'excerpt', label: 'Excerpt', kind: 'textarea' },
        { key: 'content', label: 'Post content', kind: 'textarea' },
        { key: 'category', label: 'Category', half: true },
        { key: 'author', label: 'Author', half: true },
        { key: 'image', label: 'Featured image URL' },
      ]} />
  );
}
