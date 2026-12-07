import { useEffect, useMemo, useRef, useState } from 'react';
import { Routes, Route, Link, NavLink, useLocation, useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { ShoppingCart, UserRound, Menu, X, ChevronDown, ChevronRight, ArrowRight, Heart, Star, Truck, ShieldCheck, RotateCcw, Headphones, Zap, Store, BadgePercent, Laptop, Smartphone, Watch, Home as HomeIcon, Shirt, Gamepad2, Sparkles, Mail, MapPin, Facebook, Instagram, Twitter, Check, SlidersHorizontal, Clock3, Tag, PackageCheck } from 'lucide-react';

const categories = [
  { name:'Laptops & Computers', icon:Laptop, count:'Explore' },
  { name:'Phones & Tablets', icon:Smartphone, count:'Explore' },
  { name:'Computer Components', icon:Zap, count:'Explore' },
  { name:'Monitors & Displays', icon:HomeIcon, count:'Explore' },
  { name:'Networking & Wi-Fi', icon:Tag, count:'Explore' },
  { name:'Gaming', icon:Gamepad2, count:'Explore' },
  { name:'Audio & Headphones', icon:Headphones, count:'Explore' },
  { name:'Storage & Memory', icon:PackageCheck, count:'Explore' },
  { name:'Printers & Office Tech', icon:Store, count:'Explore' },
  { name:'CCTV & Security', icon:ShieldCheck, count:'Explore' },
  { name:'Smart Home & IoT', icon:HomeIcon, count:'Explore' },
  { name:'Power & UPS', icon:Zap, count:'Explore' },
  { name:'TVs & Home Entertainment', icon:HomeIcon, count:'Explore' },
  { name:'Mobile Accessories', icon:Smartphone, count:'Explore' },
  { name:'Charging & Power', icon:Zap, count:'Explore' },
  { name:'Cables & Connectivity', icon:Tag, count:'Explore' }
];
const products = [
  {id:1,name:'Lenovo ThinkPad T14 Business Laptop',category:'Laptops & Computers',price:899,old:1049,off:14,rating:4.8,reviews:124,image:'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=700&q=85',badge:'BUSINESS PICK'},
  {id:2,name:'Samsung Galaxy S25 5G Smartphone',category:'Phones & Tablets',price:799,old:899,off:11,rating:4.7,reviews:86,image:'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=700&q=85',badge:'NEW ARRIVAL'},
  {id:3,name:'Logitech MX Master Wireless Mouse',category:'Computer Components',price:89,old:119,off:25,rating:4.6,reviews:58,image:'https://images.unsplash.com/photo-1527814050087-3793815479db?w=700&q=85'},
  {id:4,name:'Sony WH-1000XM5 Wireless Headphones',category:'Audio & Headphones',price:279,old:349,off:20,rating:4.5,reviews:213,image:'https://images.unsplash.com/photo-1546435770-a3e426bf472b?w=700&q=85',badge:'TOP PICK'},
  {id:5,name:'Samsung 990 PRO NVMe SSD 2TB',category:'Storage & Memory',price:169,old:209,off:19,rating:4.8,reviews:41,image:'https://images.unsplash.com/photo-1597872200969-2b65d56bd16b?w=700&q=85'},
  {id:6,name:'Mechanical RGB Gaming Keyboard',category:'Gaming',price:79,old:109,off:28,rating:4.7,reviews:92,image:'https://images.unsplash.com/photo-1595225476474-87563907a212?w=700&q=85'},
  {id:7,name:'27-inch 4K Computer Monitor',category:'Monitors & Displays',price:329,old:399,off:18,rating:4.4,reviews:73,image:'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=700&q=85'},
  {id:8,name:'Wi-Fi 6 Dual-Band Router',category:'Networking & Wi-Fi',price:119,old:149,off:20,rating:4.6,reviews:36,image:'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?w=700&q=85'},
  {id:9,name:'Apple iPhone 16 Pro',category:'Phones & Tablets',price:1099,old:1199,off:8,rating:4.9,reviews:142,image:'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?w=700&q=85',badge:'PREMIUM'},
  {id:10,name:'Google Pixel 9 Pro Smartphone',category:'Phones & Tablets',price:899,old:999,off:10,rating:4.8,reviews:67,image:'https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=700&q=85'},
  {id:11,name:'Xiaomi Redmi Note 14 Pro',category:'Phones & Tablets',price:299,old:349,off:14,rating:4.6,reviews:53,image:'https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=700&q=85'},
  {id:12,name:'Apple iPad Air 11-inch',category:'Phones & Tablets',price:649,old:699,off:7,rating:4.8,reviews:81,image:'https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?w=700&q=85'},
  {id:13,name:'Apple MacBook Pro 14-inch',category:'Laptops & Computers',price:1899,old:2099,off:10,rating:4.9,reviews:96,image:'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=700&q=85',badge:'EDITOR PICK'},
  {id:14,name:'Samsung 49-inch Curved Gaming Display',category:'Monitors & Displays',price:999,old:1149,off:13,rating:4.7,reviews:38,image:'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=700&q=85'},
  {id:15,name:'DJI Mini 4 Pro Drone',category:'Smart Home & IoT',price:759,old:829,off:8,rating:4.8,reviews:44,image:'https://images.unsplash.com/photo-1473968512647-3e447244af8f?w=700&q=85',badge:'PREMIUM TECH'},
  {id:16,name:'PlayStation 5 Console',category:'Gaming',price:549,old:599,off:8,rating:4.9,reviews:188,image:'https://images.unsplash.com/photo-1606813907291-d86efa9b94db?w=700&q=85'},
  {id:17,name:'Xbox Wireless Controller',category:'Gaming',price:69,old:79,off:13,rating:4.7,reviews:104,image:'https://images.unsplash.com/photo-1606144042614-b2417e99c4e3?w=700&q=85'},
  {id:18,name:'Logitech G Pro Wireless Gaming Mouse',category:'Gaming',price:119,old:149,off:20,rating:4.8,reviews:73,image:'https://images.unsplash.com/photo-1527814050087-3793815479db?w=700&q=85'},
  {id:19,name:'Bose QuietComfort Ultra Headphones',category:'Audio & Headphones',price:379,old:429,off:12,rating:4.8,reviews:92,image:'https://images.unsplash.com/photo-1546435770-a3e426bf472b?w=700&q=85',badge:'PREMIUM AUDIO'},
  {id:20,name:'JBL Flip 6 Portable Bluetooth Speaker',category:'Audio & Headphones',price:99,old:119,off:17,rating:4.6,reviews:116,image:'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=700&q=85'},
  {id:21,name:'Apple AirPods Pro 2',category:'Audio & Headphones',price:229,old:249,off:8,rating:4.8,reviews:137,image:'https://images.unsplash.com/photo-1600294037681-c80b4cb5b434?w=700&q=85'},
  {id:22,name:'TP-Link Deco Mesh Wi-Fi 6 System',category:'Networking & Wi-Fi',price:189,old:219,off:14,rating:4.7,reviews:61,image:'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?w=700&q=85'},
  {id:23,name:'Eufy 2K Smart Indoor Security Camera',category:'CCTV & Security',price:59,old:79,off:25,rating:4.6,reviews:49,image:'https://images.unsplash.com/photo-1557324232-b8917d3c3dcb?w=700&q=85'},
  {id:24,name:'Amazon Echo Smart Speaker',category:'Smart Home & IoT',price:89,old:109,off:18,rating:4.5,reviews:87,image:'https://images.unsplash.com/photo-1543512214-318c7553f230?w=700&q=85'},
  {id:25,name:'Crucial X9 Pro Portable SSD 2TB',category:'Storage & Memory',price:149,old:179,off:17,rating:4.7,reviews:58,image:'https://images.unsplash.com/photo-1597872200969-2b65d56bd16b?w=700&q=85'},
  {id:26,name:'Kingston Fury 32GB DDR5 Memory Kit',category:'Storage & Memory',price:119,old:139,off:14,rating:4.7,reviews:33,image:'https://images.unsplash.com/photo-1562976540-1502c2145186?w=700&q=85'},
  {id:27,name:'APC 1500VA Back-UPS Pro',category:'Power & UPS',price:249,old:289,off:14,rating:4.8,reviews:42,image:'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?w=700&q=85'},
  {id:28,name:'Anker 737 24,000mAh Power Bank',category:'Power & UPS',price:119,old:139,off:14,rating:4.7,reviews:75,image:'https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?w=700&q=85'}
  ,{id:29,name:'TCL 55-inch 4K UHD Smart TV',category:'TVs & Home Entertainment',price:529,old:649,off:18,rating:4.8,reviews:164,image:'https://images.unsplash.com/photo-1593359677879-a4bb92f829d1?w=700&q=85',badge:'POPULAR PICK'}
  ,{id:30,name:'Samsung 65-inch QLED 4K Smart TV',category:'TVs & Home Entertainment',price:899,old:1099,off:18,rating:4.9,reviews:142,image:'https://images.unsplash.com/photo-1593784991095-a205069470b6?w=700&q=85'}
  ,{id:31,name:'Samsung Galaxy S25 Ultra 5G',category:'Phones & Tablets',price:1199,old:1349,off:11,rating:4.9,reviews:211,image:'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=700&q=85',badge:'BEST SELLER'}
  ,{id:32,name:'Apple MacBook Air 13-inch M3',category:'Laptops & Computers',price:1299,old:1449,off:10,rating:4.9,reviews:176,image:'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=700&q=85'}
  ,{id:33,name:'Nintendo Switch OLED Console',category:'Gaming',price:349,old:399,off:13,rating:4.8,reviews:188,image:'https://images.unsplash.com/photo-1578303512597-81e6cc155b3e?w=700&q=85'}
  ,{id:34,name:'Anker 65W USB-C Fast Charger',category:'Charging & Power',price:39,old:49,off:20,rating:4.8,reviews:234,image:'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?w=700&q=85',badge:'TOP ACCESSORY'}
  ,{id:35,name:'Braided USB-C Fast Charging Cable 2m',category:'Cables & Connectivity',price:12,old:18,off:33,rating:4.7,reviews:198,image:'https://images.unsplash.com/photo-1583394838336-acd977736f90?w=700&q=85'}
  ,{id:36,name:'Anker 20,000mAh Power Bank',category:'Charging & Power',price:49,old:65,off:25,rating:4.9,reviews:276,image:'https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?w=700&q=85',badge:'BEST SELLER'}
  ,{id:37,name:'Samsung Galaxy Buds3 Pro',category:'Audio & Headphones',price:179,old:219,off:18,rating:4.8,reviews:187,image:'https://images.unsplash.com/photo-1600294037681-c80b4cb5b434?w=700&q=85'}
  ,{id:38,name:'Apple AirPods 4 Wireless Earbuds',category:'Audio & Headphones',price:149,old:169,off:12,rating:4.9,reviews:245,image:'https://images.unsplash.com/photo-1600294037681-c80b4cb5b434?w=700&q=85',badge:'POPULAR PICK'}
  ,{id:39,name:'3-in-1 Wireless Charging Station',category:'Charging & Power',price:59,old:79,off:25,rating:4.6,reviews:91,image:'https://images.unsplash.com/photo-1615526675159-e248c3021d3f?w=700&q=85'}
  ,{id:40,name:'HDMI 2.1 Ultra High Speed Cable',category:'Cables & Connectivity',price:16,old:24,off:33,rating:4.7,reviews:116,image:'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=700&q=85'}
  ,{id:41,name:'Sony WH-CH720N Wireless Headphones',category:'Audio & Headphones',price:99,old:129,off:23,rating:4.8,reviews:192,image:'https://images.unsplash.com/photo-1546435770-a3e426bf472b?w=700&q=85'}
  ,{id:42,name:'MagSafe Protective Phone Case',category:'Mobile Accessories',price:24,old:32,off:25,rating:4.7,reviews:154,image:'https://images.unsplash.com/photo-1603313011108-4c4f3e1c3c2a?w=700&q=85'}
  ,{id:43,name:'HP LaserJet Wireless Office Printer',category:'Printers & Office Tech',price:229,old:279,off:18,rating:4.6,reviews:88,image:'https://images.unsplash.com/photo-1612815154858-60aa4c59eaa6?w=700&q=85'}

];
const money = n => '$'
