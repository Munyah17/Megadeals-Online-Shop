import React, { useEffect, useState } from 'react';
import { post } from '../api';
import { Link } from '../app';
import { Badge, Btn, Card, CardHead, DataTable, Field, In, Modal, PageHead, useList, useToast } from '../ui';
import Records from './Records';

export default function Sliders() {
  const [tab, setTab] = useState<'sliders' | 'slides'>('slides');
  return (
    <>
      <div className="tabs">
        <button className={`tab${tab === 'slides' ? ' on' : ''}`} onClick={() => setTab('slides')}>Slides</button>
        <button className={`tab${tab === 'sliders' ? ' on' : ''}`} onClick={() => setTab('sliders')}>Sliders</button>
      </div>
      {tab === 'sliders'
        ? <Records type="slider" title="Sliders" crumb="Content" singular="slider" fields={[{ key: 'key', label: 'Key', half: true, hint: 'Identifier the theme uses, e.g. home-main' }, { key: 'description', label: 'Description', kind: 'textarea' }]} />
        : <Records type="slide" title="Slides" crumb="Content" singular="slide" fields={[
            { key: 'slider', label: 'Slider key', half: true },
            { key: 'image', label: 'Image URL' },
            { key: 'subtitle', label: 'Subtitle', half: true },
            { key: 'position', label: 'Sort position', kind: 'number', half: true },
            { key: 'button', label: 'Button text', half: true },
            { key: 'link', label: 'Button link', half: true },
          ]} />}
    </>
  );
}
