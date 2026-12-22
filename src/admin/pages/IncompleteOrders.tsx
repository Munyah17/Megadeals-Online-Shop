import React from 'react';
import { Link } from '../app';
import { PageHead } from '../ui';
import { OrdersTable } from './Orders';

export default function IncompleteOrders() {
  return (
    <>
      <PageHead crumbs={[<Link key="d" to="/admin">Dashboard</Link>, 'Ecommerce']} title="Incomplete orders" />
      <div className="alertbox info">Checkouts the customer started but never finished — phone numbers here are worth a follow-up call.</div>
      <OrdersTable incomplete />
    </>
  );
}
