import React, { useContext, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import './admin.css';
import { Portal, Shell, usePath, Link, RouterCtx } from './app';
import { canView } from './api';
import { ToastProvider, Empty } from './ui';
import { NAV, VENDOR_NAV } from './nav';

import Dashboard from './pages/Dashboard';
import Report from './pages/Report';
import Orders from './pages/Orders';
import OrderDetail from './pages/OrderDetail';
import IncompleteOrders from './pages/IncompleteOrders';
import OrderReturns from './pages/OrderReturns';
import Shipments from './pages/Shipments';
import Invoices from './pages/Invoices';
import Products from './pages/Products';
import ProductEdit from './pages/ProductEdit';
import ProductCategories from './pages/ProductCategories';
import ProductTags from './pages/ProductTags';
import Attributes from './pages/Attributes';
import ProductOptions from './pages/ProductOptions';
import Collections from './pages/Collections';
import Labels from './pages/Labels';
import Brands from './pages/Brands';
import Reviews from './pages/Reviews';
import FlashSales from './pages/FlashSales';
import Discounts from './pages/Discounts';
import Taxes from './pages/Taxes';
import Customers from './pages/Customers';
import BulkPrices from './pages/BulkPrices';
import Scraper from './pages/Scraper';
import Stores from './pages/Stores';
import Applications from './pages/Applications';
import Withdrawals from './pages/Withdrawals';
import MarketplaceSettings from './pages/MarketplaceSettings';
import Pages from './pages/Pages';
import Blog from './pages/Blog';
import Payments from './pages/Payments';
import Design from './pages/Design';
import Intelligence from './pages/Intelligence';
import AiInsights from './pages/AiInsights';
import Ads from './pages/Ads';
import Contact from './pages/Contact';
import Sliders from './pages/Sliders';
import Faqs from './pages/Faqs';
import Newsletters from './pages/Newsletters';
import Locations from './pages/Locations';
import Media from './pages/Media';
import Settings from './pages/Settings';
import Users from './pages/Users';
import Roles from './pages/Roles';
import Activity from './pages/Activity';
import Backups from './pages/Backups';
import VendorPortal from './vendor/VendorPortal';

type Route = { re: RegExp; c: (m: RegExpMatchArray) => React.ReactNode };

const A = (re: RegExp, c: (m: RegExpMatchArray) => React.ReactNode): Route => ({ re, c });

const ADMIN_ROUTES: Route[] = [
  A(/^\/admin\/?$/, () => <Dashboard />),
  A(/^\/admin\/ecommerce\/report$/, () => <Report />),
  A(/^\/admin\/ecommerce\/orders$/, () => <Orders />),
  A(/^\/admin\/ecommerce\/orders\/(\d+)$/, (m) => <OrderDetail id={+m[1]} />),
  A(/^\/admin\/ecommerce\/incomplete-orders$/, () => <IncompleteOrders />),
  A(/^\/admin\/ecommerce\/order-returns$/, () => <OrderReturns />),
  A(/^\/admin\/ecommerce\/shipments$/, () => <Shipments />),
  A(/^\/admin\/ecommerce\/invoices$/, () => <Invoices />),
  A(/^\/admin\/ecommerce\/products$/, () => <Products />),
  A(/^\/admin\/ecommerce\/products\/(new|\d+)$/, (m) => <ProductEdit id={m[1] === 'new' ? null : +m[1]} />),
  A(/^\/admin\/ecommerce\/product-categories$/, () => <ProductCategories />),
  A(/^\/admin\/ecommerce\/product-tags$/, () => <ProductTags />),
  A(/^\/admin\/ecommerce\/product-attributes$/, () => <Attributes />),
  A(/^\/admin\/ecommerce\/product-options$/, () => <ProductOptions />),
  A(/^\/admin\/ecommerce\/product-collections$/, () => <Collections />),
  A(/^\/admin\/ecommerce\/product-labels$/, () => <Labels />),
  A(/^\/admin\/ecommerce\/brands$/, () => <Brands />),
  A(/^\/admin\/ecommerce\/reviews$/, () => <Reviews />),
  A(/^\/admin\/ecommerce\/flash-sales$/, () => <FlashSales />),
  A(/^\/admin\/ecommerce\/discounts$/, () => <Discounts />),
  A(/^\/admin\/ecommerce\/taxes$/, () => <Taxes />),
  A(/^\/admin\/ecommerce\/customers$/, () => <Customers />),
  A(/^\/admin\/ecommerce\/bulk-prices$/, () => <BulkPrices />),
  A(/^\/admin\/ecommerce\/scraper\/matches$/, () => <Scraper initialTab="matches" />),
  A(/^\/admin\/ecommerce\/scraper$/, () => <Scraper />),
  A(/^\/admin\/marketplace\/stores$/, () => <Stores />),
  A(/^\/admin\/marketplace\/stores\/(\d+)$/, (m) => <Stores detailId={+m[1]} />),
  A(/^\/admin\/marketplace\/applications$/, () => <Applications />),
  A(/^\/admin\/marketplace\/withdrawals$/, () => <Withdrawals />),
  A(/^\/admin\/marketplace\/settings$/, () => <MarketplaceSettings />),
  A(/^\/admin\/pages$/, () => <Pages />),
  A(/^\/admin\/blog\/(posts|categories|tags)$/, (m) => <Blog tab={m[1]} />),
  A(/^\/admin\/payments\/(transactions|methods)$/, (m) => <Payments tab={m[1]} />),
  A(/^\/admin\/design$/, () => <Design />),
  A(/^\/admin\/intelligence$/, () => <Intelligence />),
  A(/^\/admin\/intelligence\/(offers|settings)$/, (m) => <Intelligence tab={m[1]} />),
  A(/^\/admin\/ai-insights(-pro)?$/, (m) => <AiInsights pro={!!m[1]} />),
  A(/^\/admin\/ads$/, () => <Ads />),
  A(/^\/admin\/contact$/, () => <Contact />),
  A(/^\/admin\/simple-sliders$/, () => <Sliders />),
  A(/^\/admin\/faqs$/, () => <Faqs />),
  A(/^\/admin\/faqs\/categories$/, () => <Faqs cats />),
  A(/^\/admin\/newsletters$/, () => <Newsletters />),
  A(/^\/admin\/locations\/(countries|states|cities)$/, (m) => <Locations tab={m[1]} />),
  A(/^\/admin\/media$/, () => <Media />),
  A(/^\/admin\/settings$/, () => <Settings />),
  A(/^\/admin\/platform\/users$/, () => <Users />),
  A(/^\/admin\/platform\/roles$/, () => <Roles />),
  A(/^\/admin\/platform\/activity$/, () => <Activity />),
  A(/^\/admin\/platform\/backups$/, () => <Backups />),
];

function flattenNav(items: typeof NAV): { path: string; mod?: string }[] {
  return items.flatMap((i) => [
    ...(i.path ? [{ path: i.path, mod: i.mod }] : []),
    ...(i.children ? flattenNav(i.children) : []),
  ]);
}

function Redirect({ to }: { to: string }) {
  const { go } = useContext(RouterCtx);
  useEffect(() => { go(to); }, []);
  return null;
}

function App() {
  const [path, go] = usePath();
  const vendor = path.startsWith('/vendor');
  return (
    <ToastProvider>
      <Portal>
        {(me) => {
          const isVendor = !me.user!.role && me.user!.storeId != null;
          if (isVendor && !vendor) return <RouterCtx.Provider value={{ path, go }}><Redirect to="/vendor" /></RouterCtx.Provider>;
          if (!isVendor && vendor) return <RouterCtx.Provider value={{ path, go }}><Redirect to="/admin" /></RouterCtx.Provider>;
          if (vendor) return <RouterCtx.Provider value={{ path, go }}><Shell vendor><VendorPortal path={path} /></Shell></RouterCtx.Provider>;
          const routes = ADMIN_ROUTES;
          const hit = routes.find((r) => r.re.test(path));
          // permission guard: find nav entry for this path
          const navEntry = flattenNav(NAV).filter((n) => path === n.path || (n.path !== '/admin' && path.startsWith(n.path + '/'))).sort((a, b) => b.path.length - a.path.length)[0];
          if (navEntry?.mod && !canView(me.user, navEntry.mod)) {
            return <RouterCtx.Provider value={{ path, go }}><Shell><Empty>You don't have permission to view this section.</Empty></Shell></RouterCtx.Provider>;
          }
          return (
            <RouterCtx.Provider value={{ path, go }}>
              <Shell>
                {hit ? hit.c(path.match(hit.re)!) : <Empty>Page not found — <Link to="/admin">back to dashboard</Link>.</Empty>}
              </Shell>
            </RouterCtx.Provider>
          );
        }}
      </Portal>
    </ToastProvider>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
