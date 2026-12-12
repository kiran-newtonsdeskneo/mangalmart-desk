import React, { createContext, useContext, useState } from 'react';
import type { OrderStatus } from './types';

export type Lang = 'bn' | 'en';

export const translations = {
  bn: {
    brandName: 'মঙ্গলমার্ট ডেস্ক',
    brandSub: 'স্টোর ও ডেলিভারি অপারেশনস',
    loginTitle: 'স্টাফ লগইন',
    loginSubtitle: 'শুধুমাত্র অনুমোদিত অ্যাডমিন ও ডেলিভারি পার্টনারের জন্য',
    email: 'ইমেইল ঠিকানা',
    emailPlaceholder: 'staff@mangalmart.com',
    password: 'পাসওয়ার্ড',
    passwordPlaceholder: 'পাসওয়ার্ড লিখুন',
    showPassword: 'পাসওয়ার্ড দেখান',
    hidePassword: 'পাসওয়ার্ড লুকান',
    signIn: 'লগইন করুন',
    signingIn: 'যাচাই হচ্ছে...',
    signOut: 'লগআউট',
    confirmLogoutTitle: 'লগআউট করতে চান?',
    confirmLogoutMsg: 'আপনার বর্তমান সেশন বন্ধ হয়ে যাবে এবং পুনরায় লগইন করতে হবে।',
    confirmLogoutBtn: 'হ্যাঁ, লগআউট করুন',
    unauthorizedError: 'এই অ্যাপটি শুধুমাত্র অনুমোদিত স্টোর অ্যাডমিন ও ডেলিভারি পার্টনারের জন্য',
    invalidCredentials: 'ইমেইল বা পাসওয়ার্ড সঠিক নয়। অনুগ্রহ করে আবার চেষ্টা করুন।',
    networkError: 'ইন্টারনেট সংযোগ বিচ্ছিন্ন। অনুগ্রহ করে নেটওয়ার্ক পরীক্ষা করুন।',
    tooManyRequests: 'অনেকবার ভুল চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।',
    loginFailed: 'লগইন করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।',
    checkingSession: 'সেশন যাচাই হচ্ছে...',
    switchToEnglish: 'ইংরেজি ভাষায় পরিবর্তন করুন',
    switchToBengali: 'বাংলা ভাষায় পরিবর্তন করুন',

    // Navigation (Desktop + Short Mobile Bottom Nav)
    navOrders: 'অর্ডার',
    navProducts: 'পণ্য ও স্টক',
    navCoupons: 'কুপন ও ক্যাটাগরি',
    navStaff: 'স্টাফ ও সেটিংস',
    navOrdersShort: 'অর্ডার',
    navProductsShort: 'পণ্য',
    navCouponsShort: 'কুপন',
    navStaffShort: 'সেটিংস',
    adminRole: 'স্টোর অ্যাডমিন',
    deliveryRole: 'ডেলিভারি পার্টনার',

    // Header & Sound
    soundOn: 'সাউন্ড চালু',
    soundOff: 'সাউন্ড বন্ধ',
    soundToggleAriaOn: 'অর্ডার অ্যালার্ট সাউন্ড চালু আছে, বন্ধ করতে ট্যাপ করুন',
    soundToggleAriaOff: 'অর্ডার অ্যালার্ট সাউন্ড বন্ধ আছে, চালু করতে ট্যাপ করুন',
    enableSoundPrompt: 'নতুন অর্ডারের অ্যালার্ট সাউন্ড চালু করতে এখানে ট্যাপ করুন',
    enableSoundBtn: 'সাউন্ড সক্রিয় করুন',
    dismiss: 'বন্ধ করুন',
    newOrderToast: 'নতুন অর্ডার এসেছে!',

    // KPIs
    kpiPending: 'পেন্ডিং অর্ডার',
    kpiPackingReady: 'প্যাকিং / প্রস্তুত',
    kpiOutForDelivery: 'ডেলিভারির পথে',
    kpiTodaySales: 'আজকের বিক্রি',

    // Statuses (Full Bengali)
    all: 'সব',
    statusPending: 'পেন্ডিং',
    statusPacking: 'প্যাকিং',
    statusReadyPickup: 'পিকআপের জন্য প্রস্তুত',
    statusOutDelivery: 'ডেলিভারির পথে',
    statusDelivered: 'ডেলিভারড',
    statusCancelled: 'বাতিল',

    // Fulfillment & Payment Labels
    homeDelivery: '🚚 হোম ডেলিভারি',
    storePickup: '🏪 দোকান পিকআপ',
    pickupAtStore: 'দোকান থেকে সংগ্রহ',
    pickupSlotLabel: 'পিকআপ সময়:',
    paymentCash: 'নগদ',
    paymentUpiAtStore: 'দোকানে UPI',
    paymentUpi: 'UPI',
    paymentCashAtStore: 'দোকানে নগদ',
    paymentOnline: 'অনলাইন পেমেন্ট',

    // Orders list & pricing breakdown
    searchOrders: 'অর্ডার আইডি, নাম, ফোন বা এলাকা খুঁজুন...',
    noOrdersFound: 'এই ফিল্টারে কোনো অর্ডার পাওয়া যায়নি',
    itemsCount: 'টি পণ্য',
    call: 'কল করুন',
    map: 'ম্যাপ',
    callCustomerAria: 'কাস্টমারকে কল করুন',
    pricingBreakdownTitle: 'মূল্যের বিবরণ',
    itemsSubtotalLabel: 'পণ্যের মূল্য (সাবটোটাল)',
    dealItemsLabel: 'ডিল আইটেম',
    discountLabel: 'ছাড়',
    deliveryFeeLabel: 'ডেলিভারি চার্জ',
    totalLabel: 'মোট',
    dealTag: 'ডিল',
    freeLabel: 'ফ্রি',

    // Invoice & Share
    openInvoiceBtn: 'ইনভয়েস ও শেয়ার',
    invoiceTitle: 'ক্যাশ মেমো / ইনভয়েস',
    invoiceOrderLabel: 'অর্ডার আইডি',
    invoiceDateLabel: 'তারিখ ও সময়',
    invoiceCustomerLabel: 'কাস্টমার',
    invoiceFulfillmentLabel: 'ডেলিভারি ধরন',
    invoicePaymentLabel: 'পেমেন্ট মাধ্যম',
    invoiceItemCol: 'পণ্য',
    invoiceQtyCol: 'পরিমাণ',
    invoiceAmountCol: 'টাকা',
    downloadReceiptPng: 'ছবি সেভ করুন (PNG)',
    shareReceiptBtn: 'ইনভয়েস শেয়ার করুন',
    receiptSharedMsg: 'ইনভয়েস শেয়ার করা হয়েছে',
    receiptCopiedFallback: 'ইনভয়েস টেক্সট কপি হয়েছে ও ছবি ডাউনলোড হয়েছে',

    // Order actions
    packOrder: 'প্যাকিং শুরু করুন',
    continuePacking: 'প্যাকিং দেখুন',
    selectDeliveryPartner: 'ডেলিভারি পার্টনার বাছুন',
    assignDispatch: 'ডেলিভারিতে পাঠান',
    markReadyPickup: 'পিকআপের জন্য প্রস্তুত',
    completePickup: 'পিকআপ সম্পন্ন করুন',
    cancelOrder: 'অর্ডার বাতিল',
    confirmCancelTitle: 'অর্ডার বাতিল করবেন?',
    confirmCancelMsg: 'এই অর্ডারটি বাতিল হিসেবে চিহ্নিত করা হবে। আপনি কি নিশ্চিত?',
    keepOrder: 'না, থাকুক',
    yesCancel: 'হ্যাঁ, বাতিল করুন',
    viewItems: 'পণ্য তালিকা',
    hideItems: 'লুকান',
    assignedTo: 'দায়িত্বে:',
    noActiveRiders: 'কোনো সক্রিয় ডেলিভারি পার্টনার নেই',

    // Packing Modal
    packingTitle: 'অর্ডার প্যাকিং ও বারকোড স্ক্যান',
    startCamera: 'ক্যামেরা চালু করুন',
    stopCamera: 'ক্যামেরা বন্ধ করুন',
    manualBarcodePlaceholder: 'বারকোড স্ক্যান বা টাইপ করে Enter চাপুন...',
    scanBarcodeBtn: 'মেলান',
    barcodeMatched: '✓ প্যাক হয়েছে:',
    barcodeNotFound: 'এই বারকোডটি অর্ডারের কোনো পণ্যের সাথে মেলেনি',
    verifiedBadge: '✓ প্যাক হয়েছে',
    outOfStockBadge: '❌ স্টক শেষ',
    pendingPackBadge: 'বাকি আছে',
    confirmHandBtn: 'হাতে টিক',
    uncheckBtn: 'টিক সরান',
    outOfStockBtn: 'স্টক শেষ',
    undoBtn: 'ফিরিয়ে আনুন',
    looseItem: 'খোলা পণ্য',
    oldBill: 'আগের বিল',
    adjustedBill: 'নতুন বিল',
    subtotal: 'সাবটোটাল',
    deliveryCharge: 'ডেলিভারি চার্জ',
    discount: 'ছাড়',
    totalPayable: 'মোট প্রদেয়',
    outOfStockSyncNote: 'সেভ করলে স্টক শেষ হওয়া পণ্যগুলোর স্টক স্বয়ংক্রিয়ভাবে ০ হয়ে যাবে।',
    savePacking: 'প্যাকিং সেভ করুন',
    saving: 'সেভ হচ্ছে...',
    close: 'বন্ধ করুন',
    packedProgress: 'প্যাক সম্পন্ন',

    // Pickup Modal
    pickupModalTitle: 'দোকান পিকআপ সম্পন্ন করুন',
    enterCustomerPin: 'কাস্টমারের ৪ সংখ্যার পিন লিখুন',
    pinPlaceholder: '৪ সংখ্যার পিন',
    pinMismatch: 'পিন নম্বর সঠিক নয়! কাস্টমারের অর্ডারের পিন যাচাই করুন।',
    paymentReceivedMethod: 'পেমেন্ট মাধ্যম নিশ্চিত করুন',
    cash: 'নগদ',
    upi: 'দোকানে UPI',
    confirmHandover: 'পিকআপ ও পেমেন্ট নিশ্চিত করুন',

    // Products Tab & Deal Badges
    addProduct: 'নতুন পণ্য যোগ করুন',
    editProduct: 'পণ্য এডিট করুন',
    editShort: 'এডিট',
    actionsColumn: 'অ্যাকশন',
    decreaseStockAria: 'স্টক কমান',
    increaseStockAria: 'স্টক বাড়ান',
    searchProducts: 'পণ্যের নাম (বাংলা/ইংরেজি) বা বারকোড খুঁজুন...',
    allCategories: 'সব ক্যাটাগরি',
    lowStockFilter: 'কম / শেষ স্টক (≤ ৫)',
    noProductsFound: 'কোনো পণ্য পাওয়া যায়নি',
    stockZero: 'স্টক ০',
    restock: 'রিস্টক',
    inStock: 'স্টক',
    outOfStockText: 'স্টক শেষ',
    deleteProductTitle: 'পণ্য মুছে ফেলবেন?',
    deleteProductMsg: 'এই পণ্যটি স্থায়ীভাবে ডিলিট হয়ে যাবে। আপনি কি নিশ্চিত?',
    delete: 'ডিলিট',
    cancel: 'বাতিল',
    save: 'সেভ করুন',
    dealBadge: 'ডিল',
    dealPausedBadge: 'ডিল (বন্ধ)',
    zeroPriceWarningBadge: 'দাম ₹০ (সংশোধন প্রয়োজন)',
    minCartUnlockShort: 'ন্যূনতম কার্ট',

    // Product Form
    prodNameBn: 'পণ্যের নাম (বাংলা)',
    prodNameEn: 'পণ্যের নাম (ইংরেজি)',
    prodNamesHint: 'বাংলা বা ইংরেজি অন্তত একটি নাম লিখুন। একটি না থাকলে অন্যটি দেখাবে।',
    prodCategory: 'ক্যাটাগরি *',
    prodVariant: 'ইউনিট / ওজন * (যেমন: 1 kg, 500 g, 1 L, 1 pc)',
    prodVariantPlaceholder: '1 kg / 500 g / 1 L / 1 pc',
    prodPrice: 'বিক্রয় মূল্য (₹) *',
    prodMrp: 'এমআরপি / MRP (₹) *',
    prodStock: 'স্টক সংখ্যা *',
    prodBarcode: 'বারকোড নম্বর',
    scanWithCamera: 'স্ক্যান',
    prodIsLoose: 'খোলা পণ্য (চাল, ডাল, আলু ইত্যাদি)',
    prodFeatured: 'ফিচার্ড / জনপ্রিয় পণ্য',
    prodDesc: 'বিবরণ (ঐচ্ছিক)',
    prodImage: 'পণ্যের ছবি',
    uploadImageBtn: 'ছবি তুলুন / আপলোড করুন',
    uploadingImage: 'আপলোড হচ্ছে...',
    imageUrlPlaceholder: 'অথবা ছবির URL দিন...',
    offLabel: 'ছাড়',
    errNameRequired: 'অনুগ্রহ করে বাংলা অথবা ইংরেজি পণ্যের নাম লিখুন।',
    errVariantRequired: 'অনুগ্রহ করে ইউনিট / ওজন লিখুন (যেমন: 1 kg, 500 g, 1 L, 1 pc)।',
    errNormalPriceZero: 'সাধারণ পণ্যের বিক্রয় মূল্য ₹০-এর বেশি হতে হবে। ফ্রি গিফট বা ₹০ পণ্যের জন্য "ডিল আইটেম" চালু করুন।',
    warnPriceAboveMrp: 'সতর্কতা: বিক্রয় মূল্য MRP-এর চেয়ে বেশি হয়েছে। অনুগ্রহ করে দাম যাচাই করুন।',

    // Deal Item Setup
    dealToggleLabel: 'ডিল আইটেম (কার্টের মূল্য পূরণ হলে আনলক)',
    dealToggleSub: 'নির্দিষ্ট কার্ট মূল্যে কাস্টমারের জন্য বিশেষ অফার বা ফ্রি গিফট',
    dealActiveToggle: 'ডিল সক্রিয় রাখুন',
    dealPriceLabel: 'ডিল মূল্য (₹) — ০ দিলে ফ্রি গিফট',
    dealMinCartLabel: 'আনলক করার ন্যূনতম কার্ট মূল্য (₹) *',
    dealMaxQtyLabel: 'প্রতি অর্ডারে সর্বোচ্চ সংখ্যা',
    dealStartsAtLabel: 'শুরুর তারিখ (ঐচ্ছিক)',
    dealEndsAtLabel: 'শেষের তারিখ (ঐচ্ছিক)',
    dealStockLimitLabel: 'ডিল স্টক সীমা (ঐচ্ছিক)',
    errDealInvalid: 'ডিল মূল্য ০ বা তার বেশি এবং ন্যূনতম কার্ট মূল্য সঠিক হতে হবে।',

    // Coupons & Categories
    couponsTitle: 'কুপন কোড ম্যানেজার',
    couponCode: 'কুপন কোড (যেমন: MANGAL10)',
    couponType: 'ছাড়ের ধরন',
    percentType: 'শতাংশ (%)',
    flatType: 'নির্দিষ্ট টাকা (₹)',
    couponValue: 'ছাড়ের মান',
    minOrder: 'ন্যূনতম অর্ডার (₹)',
    maxDiscount: 'সর্বোচ্চ ছাড় (₹)',
    minOrderShort: 'ন্যূনতম',
    maxDiscountShort: 'সর্বোচ্চ',
    activeLabel: 'সক্রিয়',
    inactiveLabel: 'নিষ্ক্রিয়',
    createCoupon: 'কুপন তৈরি করুন',
    noCoupons: 'কোনো কুপন নেই',

    categoriesTitle: 'পণ্য ক্যাটাগরি',
    catNameBn: 'ক্যাটাগরি নাম (বাংলা)',
    catNameEn: 'ইংরেজি নাম (ঐচ্ছিক)',
    addCategory: 'ক্যাটাগরি যোগ করুন',
    seedDefaultCategories: 'ডিফল্ট ক্যাটাগরি যোগ করুন',
    noCategories: 'কোনো ক্যাটাগরি নেই। এক ক্লিকে ডিফল্ট ক্যাটাগরি যোগ করুন।',

    // Staff & Store Settings
    staffTitle: 'ডেলিভারি পার্টনার ম্যানেজার',
    addDeliveryPartner: 'ডেলিভারি পার্টনার যোগ / আপডেট',
    firebaseUid: 'Firebase Auth UID *',
    firebaseUidPlaceholder: 'Firebase Auth UID পেস্ট করুন...',
    uidPrefix: 'আইডি:',
    editPartnerAria: 'পার্টনার এডিট করুন',
    removeAreaAria: 'এলাকা সরান',
    staffName: 'পুরো নাম *',
    staffEmail: 'ইমেইল',
    staffPhone: 'ফোন নম্বর',
    savePartner: 'পার্টনার সেভ করুন',
    noStaff: 'কোনো ডেলিভারি পার্টনার যুক্ত নেই',

    settingsTitle: 'স্টোর সেটিংস',
    deliverySettingsHeading: 'ডেলিভারি ও স্টোর সময় সেটিংস',
    storeName: 'দোকানের নাম',
    storeAddress: 'দোকানের ঠিকানা',
    storeMapsUrl: 'Google Maps লিংক',
    deliveryAreas: 'ডেলিভারি এলাকা সমূহ',
    addAreaPlaceholder: 'নতুন এলাকার নাম লিখে যোগ করুন...',
    addBtn: 'যোগ করুন',
    freeDeliveryMin: 'ফ্রি ডেলিভারির ন্যূনতম মূল্য (₹) (ডিল আইটেম বাদে)',
    standardDeliveryCharge: 'ডেলিভারি চার্জ (₹)',
    minOrderValueLabel: 'ন্যূনতম অর্ডার মূল্য (₹) (ঐচ্ছিক)',
    openingTimeLabel: 'দোকান খোলার সময়',
    closingTimeLabel: 'দোকান বন্ধের সময়',
    storeStatusOverrideLabel: 'দোকান খোলা / বন্ধ ম্যানুয়াল নিয়ন্ত্রণ',
    overrideAuto: 'সময় অনুযায়ী স্বয়ংক্রিয়',
    overrideOpen: 'ম্যানুয়ালি খোলা',
    overrideClosed: 'ম্যানুয়ালি বন্ধ',
    cutoffHour: 'সেম-ডে ডেলিভারি কাটঅফ সময় (০–২৩ ঘণ্টা)',
    appsScriptUrl: 'Google Apps Script URL (ঐচ্ছিক)',
    appsScriptHelp: 'এটি সম্পূর্ণ ঐচ্ছিক। কোড পরিবর্তন না করেই অটোমেটিক জিমেইল অর্ডার অ্যালার্ট চালু করতে পরে এখানে URL যোগ করা যাবে।',
    saveSettings: 'সেটিংস সেভ করুন',
    settingsSaved: 'স্টোর সেটিংস সফলভাবে সেভ হয়েছে',
    accountSectionTitle: 'অ্যাকাউন্ট',
    signedInAsLabel: 'লগইনকৃত অ্যাকাউন্ট',

    // Delivery Partner App
    activeDeliveries: 'চলমান ডেলিভারি',
    completedDeliveries: 'সম্পন্ন ডেলিভারি',
    collectAmount: 'সংগ্রহযোগ্য টাকা',
    paidAmount: 'সংগৃহীত টাকা',
    enterDeliveryPin: 'কাস্টমারের ৪ সংখ্যার ডেলিভারি পিন',
    completeDeliveryBtn: 'ডেলিভারি সম্পন্ন করুন',
    deliverySuccess: 'ডেলিভারি সফলভাবে সম্পন্ন হয়েছে!',
    noActiveDeliveries: 'এই মুহূর্তে আপনার কোনো চলমান ডেলিভারি নেই',
    noCompletedDeliveries: 'এখনো কোনো ডেলিভারি সম্পন্ন হয়নি',
    reducedBillNotice: 'স্টক শেষ থাকা পণ্য বাদ দিয়ে নতুন বিল নির্ধারণ করা হয়েছে',

    // Generic feedback
    savedSuccess: 'সফলভাবে সেভ হয়েছে',
    actionError: 'কাজটি সম্পন্ন করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।',
    cameraError: 'ক্যামেরা চালু করা যায়নি। ব্রাউজার/অ্যাপের ক্যামেরা পারমিশন দিন।',
  },
  en: {
    brandName: 'MangalMart Desk',
    brandSub: 'Store & Delivery Operations',
    loginTitle: 'Staff Login',
    loginSubtitle: 'Authorized Store Admins & Delivery Partners Only',
    email: 'Email Address',
    emailPlaceholder: 'staff@mangalmart.com',
    password: 'Password',
    passwordPlaceholder: 'Enter password',
    showPassword: 'Show password',
    hidePassword: 'Hide password',
    signIn: 'Sign In',
    signingIn: 'Verifying...',
    signOut: 'Sign Out',
    confirmLogoutTitle: 'Sign out now?',
    confirmLogoutMsg: 'Your current session will end and you will need to sign in again.',
    confirmLogoutBtn: 'Yes, Sign Out',
    unauthorizedError: 'Unauthorized access. This app is strictly for authorized Store Admins and Delivery Partners.',
    invalidCredentials: 'Invalid email or password. Please try again.',
    networkError: 'Network error. Please check your internet connection.',
    tooManyRequests: 'Too many failed attempts. Please wait a moment and try again.',
    loginFailed: 'Unable to sign in. Please try again.',
    checkingSession: 'Verifying session...',
    switchToEnglish: 'Switch language to English',
    switchToBengali: 'Switch language to Bengali',

    // Navigation (Desktop + Short Mobile Bottom Nav)
    navOrders: 'Orders',
    navProducts: 'Products',
    navCoupons: 'Coupons',
    navStaff: 'Settings',
    navOrdersShort: 'Orders',
    navProductsShort: 'Products',
    navCouponsShort: 'Coupons',
    navStaffShort: 'Settings',
    adminRole: 'Store Admin',
    deliveryRole: 'Delivery Partner',

    // Header & Sound
    soundOn: 'Sound: ON',
    soundOff: 'Sound: OFF',
    soundToggleAriaOn: 'Alert sound is ON. Tap to turn OFF',
    soundToggleAriaOff: 'Alert sound is OFF. Tap to turn ON',
    enableSoundPrompt: 'Tap to enable live new-order alert sounds',
    enableSoundBtn: 'Enable Sound',
    dismiss: 'Dismiss',
    newOrderToast: 'New Order Received!',

    // KPIs
    kpiPending: 'Pending Orders',
    kpiPackingReady: 'Packing / Ready',
    kpiOutForDelivery: 'Out for Delivery',
    kpiTodaySales: "Today's Sales",

    // Statuses
    all: 'All',
    statusPending: 'Pending',
    statusPacking: 'Packing',
    statusReadyPickup: 'Ready for Pickup',
    statusOutDelivery: 'Out for Delivery',
    statusDelivered: 'Delivered',
    statusCancelled: 'Cancelled',

    // Fulfillment & Payment Labels
    homeDelivery: '🚚 Home Delivery',
    storePickup: '🏪 Store Pickup',
    pickupAtStore: 'Pickup at store',
    pickupSlotLabel: 'Pickup slot:',
    paymentCash: 'Cash',
    paymentUpiAtStore: 'UPI at Store',
    paymentUpi: 'UPI',
    paymentCashAtStore: 'Cash at Store',
    paymentOnline: 'Online Payment',

    // Orders list & pricing breakdown
    searchOrders: 'Search order ID, customer, phone, or area...',
    noOrdersFound: 'No orders match the selected filters',
    itemsCount: 'items',
    call: 'Call',
    map: 'Map',
    callCustomerAria: 'Call customer',
    pricingBreakdownTitle: 'Pricing Breakdown',
    itemsSubtotalLabel: 'Items subtotal',
    dealItemsLabel: 'Deal items',
    discountLabel: 'Discount',
    deliveryFeeLabel: 'Delivery fee',
    totalLabel: 'Total',
    dealTag: 'Deal',
    freeLabel: 'Free',

    // Invoice & Share
    openInvoiceBtn: 'Invoice & Share',
    invoiceTitle: 'Order Invoice / Receipt',
    invoiceOrderLabel: 'Order ID',
    invoiceDateLabel: 'Date & Time',
    invoiceCustomerLabel: 'Customer',
    invoiceFulfillmentLabel: 'Fulfillment',
    invoicePaymentLabel: 'Payment',
    invoiceItemCol: 'Item',
    invoiceQtyCol: 'Qty',
    invoiceAmountCol: 'Amount',
    downloadReceiptPng: 'Save Receipt (PNG)',
    shareReceiptBtn: 'Share Invoice',
    receiptSharedMsg: 'Invoice shared successfully',
    receiptCopiedFallback: 'Invoice text copied & PNG downloaded',

    // Order actions
    packOrder: 'Pack Order',
    continuePacking: 'Open Packing',
    selectDeliveryPartner: 'Select Delivery Partner',
    assignDispatch: 'Assign & Dispatch',
    markReadyPickup: 'Ready for Pickup',
    completePickup: 'Complete Pickup',
    cancelOrder: 'Cancel Order',
    confirmCancelTitle: 'Cancel this order?',
    confirmCancelMsg: 'This order will be marked as Cancelled. Are you sure?',
    keepOrder: 'Keep Order',
    yesCancel: 'Yes, Cancel',
    viewItems: 'Items',
    hideItems: 'Hide',
    assignedTo: 'Assigned:',
    noActiveRiders: 'No active delivery partners',

    // Packing Modal
    packingTitle: 'Order Packing & Barcode Scan',
    startCamera: 'Start Camera',
    stopCamera: 'Stop Camera',
    manualBarcodePlaceholder: 'Scan or type barcode & press Enter...',
    scanBarcodeBtn: 'Match',
    barcodeMatched: '✓ Verified:',
    barcodeNotFound: 'Scanned barcode does not match any item in this order',
    verifiedBadge: '✓ Packed',
    outOfStockBadge: '❌ Out of Stock',
    pendingPackBadge: 'Pending',
    confirmHandBtn: 'Confirm',
    uncheckBtn: 'Uncheck',
    outOfStockBtn: 'Out of Stock',
    undoBtn: 'Undo',
    looseItem: 'Loose item',
    oldBill: 'Original Bill',
    adjustedBill: 'Adjusted Bill',
    subtotal: 'Subtotal',
    deliveryCharge: 'Delivery Charge',
    discount: 'Discount',
    totalPayable: 'Final Bill',
    outOfStockSyncNote: 'Saving will automatically set stock to 0 for out-of-stock products.',
    savePacking: 'Save Packing',
    saving: 'Saving...',
    close: 'Close',
    packedProgress: 'Packed',

    // Pickup Modal
    pickupModalTitle: 'Complete Store Pickup',
    enterCustomerPin: "Enter Customer's 4-Digit PIN",
    pinPlaceholder: '4-digit PIN',
    pinMismatch: 'Incorrect PIN. Please verify the 4-digit PIN with the customer.',
    paymentReceivedMethod: 'Confirm Payment Collected',
    cash: 'Cash',
    upi: 'UPI at Store',
    confirmHandover: 'Confirm Pickup & Payment',

    // Products Tab & Deal Badges
    addProduct: 'Add Product',
    editProduct: 'Edit Product',
    editShort: 'Edit',
    actionsColumn: 'Actions',
    decreaseStockAria: 'Decrease stock',
    increaseStockAria: 'Increase stock',
    searchProducts: 'Search product (Bengali/English) or barcode...',
    allCategories: 'All Categories',
    lowStockFilter: 'Low / Out of Stock (≤ 5)',
    noProductsFound: 'No products found',
    stockZero: 'Stock 0',
    restock: 'Restock',
    inStock: 'Stock',
    outOfStockText: 'Out of Stock',
    deleteProductTitle: 'Delete product?',
    deleteProductMsg: 'This product will be permanently removed from inventory.',
    delete: 'Delete',
    cancel: 'Cancel',
    save: 'Save',
    dealBadge: 'Deal',
    dealPausedBadge: 'Deal (Paused)',
    zeroPriceWarningBadge: 'Price ₹0 (Needs fix)',
    minCartUnlockShort: 'Min cart',

    // Product Form
    prodNameBn: 'Product Name (Bengali)',
    prodNameEn: 'Product Name (English)',
    prodNamesHint: 'Provide Bengali or English name (or both). If one is empty, the other is used as fallback.',
    prodCategory: 'Category *',
    prodVariant: 'Unit / Weight * (e.g. 1 kg, 500 g, 1 L, 1 pc)',
    prodVariantPlaceholder: '1 kg / 500 g / 1 L / 1 pc',
    prodPrice: 'Selling Price (₹) *',
    prodMrp: 'MRP (₹) *',
    prodStock: 'Stock Count *',
    prodBarcode: 'Barcode Number',
    scanWithCamera: 'Scan',
    prodIsLoose: 'Loose item (rice, dal, potatoes, etc.)',
    prodFeatured: 'Featured product',
    prodDesc: 'Description (optional)',
    prodImage: 'Product Image',
    uploadImageBtn: 'Take Photo / Upload',
    uploadingImage: 'Uploading...',
    imageUrlPlaceholder: 'Or paste image URL...',
    offLabel: 'OFF',
    errNameRequired: 'Please enter a Bengali or English product name.',
    errVariantRequired: 'Please enter a unit / weight (e.g. 1 kg, 500 g, 1 L, 1 pc).',
    errNormalPriceZero: 'Selling price for regular products must be greater than ₹0. Enable "Deal item" for ₹0 / free gift items.',
    warnPriceAboveMrp: 'Warning: Selling price is higher than MRP. Please double-check before saving.',

    // Deal Item Setup
    dealToggleLabel: 'Deal item (unlock at cart value)',
    dealToggleSub: 'Special unlock offer or free gift when cart reaches minimum value',
    dealActiveToggle: 'Deal active',
    dealPriceLabel: 'Deal Price (₹) — 0 = Free gift',
    dealMinCartLabel: 'Minimum Cart Value to Unlock (₹) *',
    dealMaxQtyLabel: 'Max Qty Per Order',
    dealStartsAtLabel: 'Start Date (optional)',
    dealEndsAtLabel: 'End Date (optional)',
    dealStockLimitLabel: 'Deal Stock Limit (optional)',
    errDealInvalid: 'Deal price must be 0 or more and minimum cart value must be valid.',

    // Coupons & Categories
    couponsTitle: 'Coupon Codes',
    couponCode: 'Coupon Code (e.g. MANGAL10)',
    couponType: 'Discount Type',
    percentType: 'Percent (%)',
    flatType: 'Flat (₹)',
    couponValue: 'Value',
    minOrder: 'Min Order (₹)',
    maxDiscount: 'Max Discount (₹)',
    minOrderShort: 'Min',
    maxDiscountShort: 'Max',
    activeLabel: 'Active',
    inactiveLabel: 'Inactive',
    createCoupon: 'Create Coupon',
    noCoupons: 'No coupons configured',

    categoriesTitle: 'Product Categories',
    catNameBn: 'Category Name (Bengali)',
    catNameEn: 'English Name (optional)',
    addCategory: 'Add Category',
    seedDefaultCategories: 'Seed Default Categories',
    noCategories: 'No categories yet. Seed default grocery categories in one click.',

    // Staff & Store Settings
    staffTitle: 'Delivery Partners',
    addDeliveryPartner: 'Add / Edit Delivery Partner',
    firebaseUid: 'Firebase Auth UID *',
    firebaseUidPlaceholder: 'Paste Firebase Auth UID...',
    uidPrefix: 'UID:',
    editPartnerAria: 'Edit delivery partner',
    removeAreaAria: 'Remove area',
    staffName: 'Full Name *',
    staffEmail: 'Email',
    staffPhone: 'Phone Number',
    savePartner: 'Save Partner',
    noStaff: 'No delivery partners added yet',

    settingsTitle: 'Store Settings',
    deliverySettingsHeading: 'Delivery & Store Hours Settings',
    storeName: 'Store Name',
    storeAddress: 'Store Address',
    storeMapsUrl: 'Google Maps URL',
    deliveryAreas: 'Delivery Areas',
    addAreaPlaceholder: 'Type neighborhood name and add...',
    addBtn: 'Add',
    freeDeliveryMin: 'Free Delivery Min (₹) (Deal items excluded)',
    standardDeliveryCharge: 'Delivery Fee (₹)',
    minOrderValueLabel: 'Minimum Order Value (₹) (optional)',
    openingTimeLabel: 'Store Opening Hour',
    closingTimeLabel: 'Store Closing Hour',
    storeStatusOverrideLabel: 'Manual Store Open / Closed Override',
    overrideAuto: 'Auto (Follow Hours)',
    overrideOpen: 'Force Open',
    overrideClosed: 'Force Closed',
    cutoffHour: 'Same-Day Cutoff Hour (0–23)',
    appsScriptUrl: 'Google Apps Script URL (Optional)',
    appsScriptHelp: 'Optional — can be added later to enable automatic Gmail order alerts without modifying code.',
    saveSettings: 'Save Settings',
    settingsSaved: 'Store settings saved successfully',
    accountSectionTitle: 'Account',
    signedInAsLabel: 'Signed in as',

    // Delivery Partner App
    activeDeliveries: 'Active Deliveries',
    completedDeliveries: 'Completed',
    collectAmount: 'Collect Amount',
    paidAmount: 'Collected Amount',
    enterDeliveryPin: "Customer's 4-Digit Delivery PIN",
    completeDeliveryBtn: 'Complete Delivery',
    deliverySuccess: 'Delivery completed successfully!',
    noActiveDeliveries: 'No active deliveries assigned to you right now',
    noCompletedDeliveries: 'No completed deliveries yet',
    reducedBillNotice: 'Bill adjusted automatically for out-of-stock items',

    // Generic feedback
    savedSuccess: 'Saved successfully',
    actionError: 'Something went wrong. Please try again.',
    cameraError: 'Unable to open camera. Please grant camera permission.',
  },
} as const;

export type TranslationKey = keyof typeof translations.bn;

export function getStatusLabel(
  status: OrderStatus | 'ALL',
  t: (key: TranslationKey) => string
): string {
  switch (status) {
    case 'ALL':
      return t('all');
    case 'Pending':
      return t('statusPending');
    case 'Packing':
      return t('statusPacking');
    case 'Ready for Pickup':
      return t('statusReadyPickup');
    case 'Out for Delivery':
      return t('statusOutDelivery');
    case 'Delivered':
      return t('statusDelivered');
    case 'Cancelled':
      return t('statusCancelled');
    default:
      return status;
  }
}

export function getPaymentLabel(
  paymentMethod: string | undefined,
  t: (key: TranslationKey) => string
): string {
  const raw = (paymentMethod || '').trim();
  const normalized = raw.toLowerCase();

  if (
    !normalized ||
    normalized === 'cash' ||
    normalized === 'cod' ||
    normalized === 'cash on delivery'
  ) {
    return t('paymentCash');
  }
  if (normalized.includes('upi') && normalized.includes('store')) {
    return t('paymentUpiAtStore');
  }
  if (normalized.includes('cash') && normalized.includes('store')) {
    return t('paymentCashAtStore');
  }
  if (normalized.includes('upi')) {
    return t('paymentUpi');
  }
  if (
    normalized.includes('online') ||
    normalized.includes('prepaid') ||
    normalized.includes('paid')
  ) {
    return t('paymentOnline');
  }
  return raw;
}

interface LangContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  toggleLang: () => void;
  t: (key: TranslationKey) => string;
}

const LangContext = createContext<LangContextValue | null>(null);

export function LangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    try {
      const saved = localStorage.getItem('mm_desk_lang');
      return saved === 'en' ? 'en' : 'bn';
    } catch {
      return 'bn';
    }
  });

  const setLang = (next: Lang) => {
    setLangState(next);
    try {
      localStorage.setItem('mm_desk_lang', next);
    } catch {
      // ignore storage errors
    }
  };

  const toggleLang = () => setLang(lang === 'bn' ? 'en' : 'bn');

  const t = (key: TranslationKey): string =>
    translations[lang][key] ?? translations.bn[key];

  return (
    <LangContext.Provider value={{ lang, setLang, toggleLang, t }}>
      {children}
    </LangContext.Provider>
  );
}

export function useLang() {
  const ctx = useContext(LangContext);
  if (!ctx) throw new Error('useLang must be used inside LangProvider');
  return ctx;
}
