import React from 'react';
import Records from './Records';

export default function Locations({ tab }: { tab: string }) {
  if (tab === 'states') return <Records type="state" title="States / provinces" crumb="Locations" singular="state" fields={[{ key: 'country', label: 'Country', half: true }]} />;
  if (tab === 'cities') return <Records type="city" title="Cities" crumb="Locations" singular="city" fields={[{ key: 'state', label: 'State', half: true }]} />;
  return <Records type="country" title="Countries" crumb="Locations" singular="country" fields={[{ key: 'code', label: 'Code', half: true, hint: 'e.g. ZW' }]} />;
}
