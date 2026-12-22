// Sample products used when DEMO_FALLBACK is on and a vendor adapter fails.
// Keeps the marketplace usable/demoable even when a retailer blocks the server.
const SEED = {
  takealot: [
    { title: 'Samsung 55" Crystal UHD 4K Smart TV', priceZAR: 8999, rating: 4.6, reviews: 421, inStock: true, subtitle: 'UA55DU7000' },
    { title: 'Apple AirPods Pro (2nd Gen) USB-C', priceZAR: 4999, rating: 4.8, reviews: 2310, inStock: true },
    { title: 'Russell Hobbs 1.7L Cordless Kettle', priceZAR: 449, rating: 4.4, reviews: 987, inStock: true },
  ],
  woolworths: [
    { title: 'Country Road Linen Shirt', priceZAR: 1199, rating: 4.5, reviews: 23, inStock: true },
    { title: 'Free Range Whole Chicken 1.5kg', priceZAR: 129, rating: 4.2, reviews: 310, inStock: true },
    { title: 'Studio W Cotton Duvet Cover Set', priceZAR: 899, rating: 4.6, reviews: 67, inStock: true },
  ],
  mrp: [
    { title: 'Relaxed Fit Graphic Tee', priceZAR: 129.99, inStock: true, subtitle: 'White' },
    { title: 'High Rise Mom Jeans', priceZAR: 279.99, inStock: true, subtitle: 'Light Wash' },
    { title: 'Chunky Platform Sneakers', priceZAR: 399.99, inStock: true, subtitle: 'White' },
  ],
};

export function demoProducts(vendorId, query) {
  const q = (query || '').toLowerCase();
  return (SEED[vendorId] ?? [])
    .filter((p) => !q || p.title.toLowerCase().includes(q) || q.split(' ').some((w) => w.length > 2 && p.title.toLowerCase().includes(w)))
    .map((p, i) => ({
      id: `demo-${vendorId}-${i}`,
      vendor: vendorId,
      title: p.title,
      priceZAR: p.priceZAR,
      currency: 'ZAR',
      image: null,
      url: null,
      rating: p.rating ?? null,
      reviews: p.reviews ?? null,
      inStock: p.inStock,
      subtitle: p.subtitle ?? null,
      stockLabel: null,
      demo: true,
    }));
}
