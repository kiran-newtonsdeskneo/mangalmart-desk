export type UserRole = 'admin' | 'delivery' | 'customer';

export interface UserProfile {
  uid: string;
  name: string;
  email?: string;
  phone?: string;
  role: UserRole;
  active: boolean;
}

export type PackStatus = 'pending' | 'verified' | 'out_of_stock';

export interface OrderItem {
  id: string;
  name: string;
  variant?: string;
  price: number;
  mrp?: number;
  qty: number;
  barcode?: string;
  isLoose?: boolean;
  packStatus?: PackStatus;
}

export type FulfillmentType = 'Home Delivery' | 'Store Pickup';

export type OrderStatus =
  | 'Pending'
  | 'Packing'
  | 'Ready for Pickup'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled';

export interface Order {
  id: string;
  orderId: string;
  userId?: string;
  customerName: string;
  phone: string;
  customerEmail?: string;
  fulfillmentType: FulfillmentType;
  area?: string;
  address?: string;
  pickupSlot?: string;
  pickupTime?: string;
  deliverySlot?: string;
  timeSlot?: string;
  paymentMethod?: string;
  items: OrderItem[];
  subtotal: number;
  deliveryCharge: number;
  discount: number;
  couponCode?: string;
  totalAmount: number;
  status: OrderStatus;
  deliveryPin?: string | number;
  assignedDeliveryUid?: string;
  assignedDeliveryName?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  deliveredAt?: unknown;
  paymentCollected?: boolean;
}

export interface Product {
  id: string;
  name: string;
  nameEn?: string;
  category: string;
  variant: string;
  price: number;
  mrp: number;
  stock: number;
  barcode: string;
  isLoose: boolean;
  image: string;
  description: string;
  featured: boolean;
  updatedAt?: unknown;
}

export interface Category {
  id: string;
  name: string;
  nameEn?: string;
}

export type CouponType = 'percent' | 'flat';

export interface Coupon {
  id: string; // uppercase code
  type: CouponType;
  value: number;
  minOrder: number;
  maxDiscount: number;
  active: boolean;
}

export interface StoreSettings {
  storeName: string;
  storeAddress: string;
  storeMapsUrl: string;
  deliveryAreas: string[];
  freeDeliveryMinOrder: number;
  deliveryCharge: number;
  sameDayCutoffHour: number;
  appsScriptUrl: string;
}

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  storeName: 'MangalMart',
  storeAddress: '',
  storeMapsUrl: '',
  deliveryAreas: [],
  freeDeliveryMinOrder: 499,
  deliveryCharge: 25,
  sameDayCutoffHour: 18,
  appsScriptUrl: '',
};

export const DEFAULT_CATEGORIES: Array<{ name: string; nameEn: string }> = [
  { name: 'চাল ও ডাল', nameEn: 'Rice & Dal' },
  { name: 'তেল ও মসলা', nameEn: 'Oil & Spices' },
  { name: 'আটা ও ময়দা', nameEn: 'Atta & Flour' },
  { name: 'চা ও কফি', nameEn: 'Tea & Coffee' },
  { name: 'বিস্কুট ও স্ন্যাকস', nameEn: 'Biscuits & Snacks' },
  { name: 'সাবান ও ডিটারজেন্ট', nameEn: 'Soap & Detergent' },
  { name: 'পার্সোনাল কেয়ার', nameEn: 'Personal Care' },
  { name: 'পানীয় ও জুস', nameEn: 'Beverages & Juice' },
];
