// Sidebar structure. `mod` = permission module required to see the item.
export interface NavItem {
  label: string; icon?: string; mod?: string; badge?: 'orders' | 'payments' | 'vendors' | 'withdrawals' | 'contact' | 'vendorProducts' | 'review';
  path?: string; plugin?: string; children?: NavItem[];
}

export const NAV: NavItem[] = [
  { label: 'Dashboard', icon: 'dashboard', path: '/admin' },
  {
    label: 'Ecommerce', icon: 'cart', badge: 'orders', children: [
      { label: 'Report', path: '/admin/ecommerce/report', mod: 'dashboard' },
      { label: 'Orders', path: '/admin/ecommerce/orders', mod: 'orders', badge: 'orders' },
      { label: 'Incomplete orders', path: '/admin/ecommerce/incomplete-orders', mod: 'orders' },
      { label: 'Order returns', path: '/admin/ecommerce/order-returns', mod: 'orders' },
      { label: 'Shipments', path: '/admin/ecommerce/shipments', mod: 'orders' },
      { label: 'Invoices', path: '/admin/ecommerce/invoices', mod: 'orders' },
      { label: 'Products', path: '/admin/ecommerce/products', mod: 'products' },
      { label: 'Product categories', path: '/admin/ecommerce/product-categories', mod: 'products' },
      { label: 'Product tags', path: '/admin/ecommerce/product-tags', mod: 'products' },
      { label: 'Product attributes', path: '/admin/ecommerce/product-attributes', mod: 'products' },
      { label: 'Product options', path: '/admin/ecommerce/product-options', mod: 'products' },
      { label: 'Product collections', path: '/admin/ecommerce/product-collections', mod: 'products' },
      { label: 'Product labels', path: '/admin/ecommerce/product-labels', mod: 'products' },
      { label: 'Brands', path: '/admin/ecommerce/brands', mod: 'products' },
      { label: 'Reviews', path: '/admin/ecommerce/reviews', mod: 'products' },
      { label: 'Flash sales', path: '/admin/ecommerce/flash-sales', mod: 'products' },
      { label: 'Discounts', path: '/admin/ecommerce/discounts', mod: 'products' },
      { label: 'Taxes', path: '/admin/ecommerce/taxes', mod: 'products' },
      { label: 'Customers', path: '/admin/ecommerce/customers', mod: 'customers' },
      { label: 'Bulk Price Updater', path: '/admin/ecommerce/bulk-prices', mod: 'pricing' },
      { label: 'Product Scraper', path: '/admin/ecommerce/scraper', mod: 'scraper' },
    ],
  },
  {
    label: 'Marketplace', icon: 'store', mod: 'marketplace', badge: 'vendors', children: [
      { label: 'Stores', path: '/admin/marketplace/stores', mod: 'marketplace' },
      { label: 'Applications', path: '/admin/marketplace/applications', mod: 'marketplace', badge: 'vendors' },
      { label: 'Payouts', path: '/admin/marketplace/withdrawals', mod: 'marketplace', badge: 'withdrawals' },
      { label: 'Settings', path: '/admin/marketplace/settings', mod: 'marketplace' },
    ],
  },
  { label: 'Pages', icon: 'file', path: '/admin/pages', mod: 'content' },
  {
    label: 'Blog', icon: 'blog', mod: 'content', plugin: 'blog', children: [
      { label: 'Posts', path: '/admin/blog/posts', mod: 'content' },
      { label: 'Categories', path: '/admin/blog/categories', mod: 'content' },
      { label: 'Tags', path: '/admin/blog/tags', mod: 'content' },
    ],
  },
  {
    label: 'Payments', icon: 'card', mod: 'payments', badge: 'payments', children: [
      { label: 'Transactions', path: '/admin/payments/transactions', mod: 'payments', badge: 'payments' },
      { label: 'Payment methods', path: '/admin/payments/methods', mod: 'payments' },
    ],
  },
  { label: 'UX/UI Designer', icon: 'brush', path: '/admin/design', mod: 'design' },
  {
    label: 'Intelligence Engine', icon: 'brain', mod: 'insights', plugin: 'intelligence', children: [
      { label: 'Dashboard', path: '/admin/intelligence', mod: 'insights' },
      { label: 'Offers', path: '/admin/intelligence/offers', mod: 'insights' },
      { label: 'Settings', path: '/admin/intelligence/settings', mod: 'insights' },
    ],
  },
  { label: 'AI Insights', icon: 'bulb', path: '/admin/ai-insights', mod: 'insights', plugin: 'insights' },
  { label: 'AI Insights Pro', icon: 'chart', path: '/admin/ai-insights-pro', mod: 'insights', plugin: 'insights' },
  { label: 'Ads', icon: 'ad', path: '/admin/ads', mod: 'content', plugin: 'ads' },
  { label: 'Contact', icon: 'mail', path: '/admin/contact', mod: 'customers', plugin: 'contact', badge: 'contact' },
  { label: 'Simple Sliders', icon: 'slider', path: '/admin/simple-sliders', mod: 'content', plugin: 'sliders' },
  {
    label: 'FAQs', icon: 'faq', mod: 'content', plugin: 'faqs', children: [
      { label: 'Questions', path: '/admin/faqs', mod: 'content' },
      { label: 'Categories', path: '/admin/faqs/categories', mod: 'content' },
    ],
  },
  { label: 'Newsletters', icon: 'news', path: '/admin/newsletters', mod: 'content', plugin: 'newsletters' },
  {
    label: 'Locations', icon: 'pin', mod: 'content', plugin: 'locations', children: [
      { label: 'Countries', path: '/admin/locations/countries', mod: 'content' },
      { label: 'States', path: '/admin/locations/states', mod: 'content' },
      { label: 'Cities', path: '/admin/locations/cities', mod: 'content' },
    ],
  },
  { label: 'Media', icon: 'photo', path: '/admin/media', mod: 'media' },
  { label: 'Settings', icon: 'options', path: '/admin/settings', mod: 'design' },
  {
    label: 'Platform Administration', icon: 'shield', mod: 'system', children: [
      { label: 'Users', path: '/admin/platform/users', mod: 'system' },
      { label: 'Roles & Permissions', path: '/admin/platform/roles', mod: 'system' },
      { label: 'Activity Logs', path: '/admin/platform/activity', mod: 'system' },
      { label: 'Backups', path: '/admin/platform/backups', mod: 'system' },
    ],
  },
];

export const VENDOR_NAV: NavItem[] = [
  { label: 'Dashboard', icon: 'dashboard', path: '/vendor' },
  { label: 'Products', icon: 'box', path: '/vendor/products' },
  { label: 'Orders', icon: 'orders', path: '/vendor/orders' },
  { label: 'Payouts', icon: 'wallet', path: '/vendor/payouts' },
  { label: 'Store profile', icon: 'store', path: '/vendor/store' },
];
