import React from 'react';
import Records from './Records';

export default function Faqs({ cats }: { cats?: boolean }) {
  if (cats) return <Records type="faq-category" title="FAQ categories" crumb="FAQs" singular="category" fields={[{ key: 'description', label: 'Description', kind: 'textarea' }]} />;
  return (
    <Records type="faq" title="FAQs" crumb="FAQs" singular="question"
      fields={[
        { key: 'answer', label: 'Answer', kind: 'textarea' },
        { key: 'category', label: 'Category', half: true },
        { key: 'position', label: 'Sort position', kind: 'number', half: true },
      ]}
      columns={[
        { key: 'title', label: 'Question', sort: 'title', render: (r) => <b>{r.title as string}</b> },
        { key: 'category', label: 'Category', render: (r) => <span className="small muted">{(r.category as string) ?? '—'}</span> },
      ]} />
  );
}
