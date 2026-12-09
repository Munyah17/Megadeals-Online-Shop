import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, MapPin, MessageCircle, Search, ShieldCheck, Gift, Smartphone, SlidersHorizontal } from 'lucide-react';
import './kj-tech.css';

const inventory = [
  { id:'s25u-256', name:'Samsung Galaxy S25 Ultra', storage:'255GB', price:950, group:'Original Samsung', condition:'Original' },
  { id:'s24u', name:'Samsung Galaxy S24 Ultra', storage:'', price:750, group:'Original Samsung', condition:'Original' },
  { id:'s23u-256', name:'Samsung Galaxy S23 Ultra', storage:'256GB', price:530, group:'Original Samsung', condition:'Original' },
  { id:'s22u-256', name:'Samsung Galaxy S22 Ultra', storage:'256GB', price:420, group:'Original Samsung', condition:'Original' },
  { id:'s22u-128', name:'Samsung Galaxy S22 Ultra', storage:'128GB', price:380, group:'Original Samsung', condition:'Original' },
  { id:'s22p-128', name:'Samsung Galaxy S22 Plus', storage:'128GB', price:260, group:'Original Samsung', condition:'Original' },
  { id:'s21p-256', name:'Samsung Galaxy S21 Plus', storage:'256GB', price:220, group:'Original Samsung', condition:'Original' },
  { id:'s21p-128', name:'Samsung Galaxy S21 Plus', storage:'128GB', price:200, group:'Original Samsung', condition:'Original' },
  { id:'s21u-256', name:'Samsung Galaxy S21 Ultra', storage:'256GB', price:300, group:'Original Samsung', condition:'Original' },
  { id:'s21u-128', name:'Samsung Galaxy S21 Ultra', storage:'128GB', price:270, group:'Original Samsung', condition:'Original' },
  { id:'s20u-256', name:'Samsung Galaxy S20 Ultra', storage:'256GB', price:250, group:'Original Samsung', condition:'Original' },
  { id:'s20u-128', name:'Samsung Galaxy S20 Ultra', storage:'128GB', price:230, group:'Original Samsung', condition:'Original' },
  { id:'s20p-256', name:'Samsung Galaxy S20 Plus', storage:'256GB', price:200, group:'Original Samsung', condition:'Original' },
  { id:'s20p-128', name:'Samsung Galaxy S20 Plus', storage:'128GB', price:180, group:'Original Samsung', condition:'Original' },
  { id:'s20fe-128', name:'Samsung Galaxy S20 FE', storage:'128GB', price:150, group:'Original Samsung', condition:'Original' },
  { id:'lcd-s23u-256', name:'Samsung Galaxy S23 Ultra', storage:'256GB', price:450, group:'Small LCDs', condition:'Small LCD' },
  { id:'lcd-s22u-256', name:'Samsung Galaxy S22 Ultra', storage:'256GB', price:330, group:'Small LCDs', condition:'Small LCD' },
  { id:'lcd-s22u-128', name:'Samsung Galaxy S22 Ultra', storage:'128GB', price:300, group:'Small LCDs', condition:'Small LCD' },
  { id:'note20u-256', name:'Samsung Note 20 Ultra', storage:'256GB', price:250, group:'Note Series', condition:'Note Series' },
  { id:'note20u-128', name:'Samsung Note 20 Ultra', storage:'128GB', price:230, group:'Note Series', condition:'Note Series' },
  { id:'note10p-256', name:'Samsung Note 10 Plus', storage:'256GB', price:190, group:'Note Series', condition:'Note Series' },
  { id:'flip4-256', name:'Samsung Z Flip 4', storage:'256GB', price:260, group:'Z Flip Series', condition:'Z Flip' },
  { id:'flip3-256', name:'Samsung Z Flip 3', storage:'256GB', price:230, group:'Z Flip Series', condition:'Z Flip' },
  { id:'a31-128', name:'Samsung Galaxy A31', storage:'128GB', price:90, group:'A Series', condition:'A Series' },
  { id:'a17-128', name:'Samsung Galaxy A17', storage:'128GB', price:160, group:'A Series', condition:'A Series' },
  { id:'a16-128', name:'Samsung Galaxy A16', storage:'128GB', price:130, group:'A Series', condition:'A Series' },
  { id:'a15-128', name:'Samsung Galaxy A15', storage:'128GB', price:120, group:'A Series', condition:'A Series' },
  { id:'a14-128', name:'Samsung Galaxy A14', storage:'128GB', price:85, group:'A Series', condition:'A Series' },
  { id:'a07-128', name:'Samsung Galaxy A07', storage:'128GB', price:120, group:'A Series', condition:'A Series' },
  { id:'a07-64', name:'Samsung Galaxy A07', storage:'64GB', price:100, group:'A Series', condition:'A Series' },
  { id:'a06-128', name:'Samsung Galaxy A06', storage:'128GB', price:100, group:'A Series', condition:'A Series' },
  { id:'a05-128', name:'Samsung Galaxy A05', storage:'128GB', price:85, group:'A Series', condition:'A Series' },
  { id:'m53-128', name:'Samsung Galaxy M53', storage:'128GB', price:145, group:'M Series', condition:'M Series' },
  { id:'m44-128', name:'Samsung Galaxy M44', storage:'128GB', price:135, group:'M Series', condition:'M Series' },
  { id:'m33-128', name:'Samsung Galaxy M33', storage:'128GB', price:130, group:'M Series', condition:'M Series' },
  { id:'m23-128', name:'Samsung Galaxy M23', storage:'128GB', price:120, group:'M Series', condition:'M Series' },
  { id:'m17-128', name:'Samsung Galaxy M17', storage:'128GB', price:130, group:'M Series', condition:'M Series' },
  { id:'m14-128', name:'Samsung Galaxy M14', storage:'128GB', price:100, group:'M Series', condition:'M Series' },
  { id:'m16-128', name:'Samsung Galaxy M16', storage:'128GB', price:130, group:'M Series', condition:'M Series' },
  { id:'m07-128', name:'Samsung Galaxy M07', storage:'128GB', price:95, group:'M Series', condition:'M Series' },
  { id:'m06-128', name:'Samsung Galaxy M06', storage:'128GB', price:90, group:'M Series', condition:'M Series' },
  { id:'m05-128', name:'Samsung Galaxy M05', storage:'128GB', price:95, group:'M Series', condition:'M Series' }
];

const groups = ['All phones','Original Samsung','Small LCDs','Note Series','Z Flip Series','A Series','M Series'];
const wa = '263771059617';

export default function KJTechStore() {
  const [group,setGroup] = useState('All phones');
  const [query,setQuery] = useState('');
  const [sort,setSort] = useState('featured');
  const shown = useMemo(() => {
    let list = inventory.filter(p => (group === 'All phones' || p.group === group) && (p.name + ' ' + p.storage).toLowerCase().includes(query.toLowerCase().trim()));
    if (sort === 'low') list = [...list].sort((a,b)=>a.price-b.price);
    if (sort === 'high') list = [...list].sort((a,b)=>b.price-a.price);
    return list;
  },[group,query,sort]);
  const message = (p) => encodeURIComponent('Hi Kudzie, I saw the ' + p.name + (p.storage ? ' ' + p.storage : '') + ' listed on Nexio Tech. Is it still available?');
  return <main className="kj-page">
    <div className="kj-crumb"><Link to="/"><ArrowLeft size={15}/> Back to Nexio Tech</Link><span>Partner store / Samsung phones</span></div>
    <section className="kj-hero">
      <div className="kj-hero-copy">
        <span className="kj-eyebrow"><i/> FEATURED PARTNER STORE</span>
        <div className="kj-store-title"><span className="kj-store-mark"><Smartphone size={28}/></span><div><h1>KJ Tech &amp; Accessories</h1><p>Samsung phones and accessories</p></div></div>
        <p className="kj-hero-desc">Explore the current Samsung phone catalogue from KJ Tech &amp; Accessories. Contact the seller directly to confirm availability before visiting.</p>
        <div className="kj-hero-actions"><a href={'https://wa.me/'+wa} target="_blank" rel="noreferrer"><MessageCircle size={17}/> Chat with seller <ArrowUpRight size={15}/></a><span><ShieldCheck size={16}/> Seller-listed catalogue</span></div>
      </div>
      <div className="kj-hero-art"><div className="kj-phone-back"></div><div className="kj-phone-front"><div className="kj-camera"></div><span>GALAXY</span></div><div className="kj-art-caption">SAMSUNG<br/><b>PHONE COLLECTION</b></div></div>
    </section>
    <section className="kj-perks"><div><Gift/><span><b>Free pouch</b><small>Included with every product</small></span></div><div><span className="kj-glasses">◉</span><span><b>Free shutter glasses</b><small>Included with every product</small></span></div><div><MapPin/><span><b>Visit the store</b><small>New Copacabana Mall · Table T1</small></span></div></section>
    <section className="kj-catalogue">
      <div className="kj-catalogue-head"><div><span className="kj-eyebrow">THE CATALOGUE</span><h2>Samsung phones</h2><p>{inventory.length} listed options · Prices in USD</p></div><div className="kj-search"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search model or storage..."/></div></div>
      <div className="kj-toolbar"><div className="kj-tabs">{groups.map(g=><button key={g} className={group===g?'active':''} onClick={()=>setGroup(g)}>{g}</button>)}</div><label className="kj-sort"><SlidersHorizontal size={15}/><select value={sort} onChange={e=>setSort(e.target.value)}><option value="featured">Featured</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option></select></label></div>
      <div className="kj-result-count">Showing {shown.length} of {inventory.length} products</div>
      {shown.length ? <div className="kj-grid">{shown.map(p=><article className="kj-product" key={p.id}><div className="kj-product-image"><span className="kj-product-tag">{p.condition}</span><img src="https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=640&q=85" alt="Illustrative Samsung smartphone product image"/><span className="kj-image-note">Representative image</span></div><div className="kj-product-info"><span className="kj-product-category">{p.group}</span><h3>{p.name}</h3><div className="kj-storage">{p.storage || 'Storage not specified'}</div><div className="kj-price-row"><strong>${p.price}</strong><span>USD</span></div><a className="kj-enquire" href={'https://wa.me/'+wa+'?text='+message(p)} target="_blank" rel="noreferrer"><MessageCircle size={15}/> Enquire on WhatsApp</a></div></article>)}</div> : <div className="kj-empty"><Search/><b>No matching phones</b><span>Try another model or category.</span></div>}
    </section>
    <section className="kj-contact"><div><span className="kj-eyebrow">FIND THE STORE</span><h2>Visit KJ Tech &amp; Accessories</h2><p>New Copacabana Mall, corner Jason Moyo and Cameroon Street, Harare. Find us at Table T1.</p></div><div className="kj-contact-actions"><a href={'https://wa.me/'+wa} target="_blank" rel="noreferrer"><MessageCircle size={17}/> 077 105 9617</a><small>Contact: Kudzie-Texh</small></div></section>
    <p className="kj-disclaimer">Catalogue and prices are supplied by the seller and may change. Please confirm stock, exact model and condition directly with the shop. Product images are illustrative. This catalogue is a frontend display only; stock, orders and price updates are not connected to a database.</p>
  </main>;
}
