/* ============================================================
   Amsyar Bakery — Catalog, Promo Codes & Sample Seed Orders
   ============================================================ */

window.AMSYAR_DATA = {
  currency: "RM",
  deliveryFee: 8.0,
  freeDeliveryThreshold: 80.0,
  taxRate: 0.06, // 6% SST

  promoCodes: {
    AMSYAR10: {
      code: "AMSYAR10",
      type: "percent",
      value: 10,
      minSpend: 0,
      label: "10% off your order"
    },
    FRESH15: {
      code: "FRESH15",
      type: "percent",
      value: 15,
      minSpend: 60,
      label: "15% off orders RM 60+"
    },
    SAVE8: {
      code: "SAVE8",
      type: "fixed",
      value: 8,
      minSpend: 40,
      label: "RM 8.00 off orders RM 40+"
    }
  },

  categories: {
    all: "All Bakes",
    cakes: "Cakes",
    pastries: "Pastries",
    breads: "Breads",
    boxes: "Gift Boxes"
  },

  products: [
    {
      id: "basque-cheesecake",
      name: "Basque Burnt Cheesecake",
      category: "cakes",
      image: "images/burnt-cheesecake.jpg",
      badge: "Best Seller",
      badgeType: "accent",
      rating: "4.9",
      reviews: 184,
      featuredRank: 1,
      description:
        "Baked at high heat for a deeply caramelized top and a luscious, custardy cream cheese center. Made with pure Madagascar vanilla and zero crust.",
      tags: ["Vegetarian", "Gluten-Free", "Served Chilled"],
      variants: [
        { id: "slice", label: "Single Slice", subtitle: "Serves 1", price: 18.0 },
        { id: "box4", label: "Box of 4 Slices", subtitle: "Save RM 4", price: 68.0 },
        { id: "whole7", label: "Whole 7\" Cake", subtitle: "Serves 8–10", price: 128.0 }
      ]
    },
    {
      id: "pandan-gula-melaka",
      name: "Pandan Gula Melaka Cake",
      category: "cakes",
      image: "images/pandan-cake.jpg",
      badge: "House Signature",
      badgeType: "fresh",
      rating: "4.9",
      reviews: 212,
      featuredRank: 2,
      description:
        "Cloud-soft fresh pandan sponge layered with whipped mascarpone cream, toasted shredded coconut, and slow-reduced Malacca palm sugar drizzle.",
      tags: ["Halal", "Less Sweet Option", "Local Favorite"],
      variants: [
        { id: "slice", label: "Single Slice", subtitle: "Serves 1", price: 16.0 },
        { id: "box4", label: "Box of 4 Slices", subtitle: "Save RM 4", price: 60.0 },
        { id: "whole7", label: "Whole 7\" Cake", subtitle: "Serves 8–10", price: 118.0 }
      ]
    },
    {
      id: "chocolate-fudge-cake",
      name: "Dark Chocolate Fudge Cake",
      category: "cakes",
      image: "images/chocolate-cake.jpg",
      badge: "Rich & Decadent",
      badgeType: "default",
      rating: "4.8",
      reviews: 149,
      featuredRank: 4,
      description:
        "Four moist layers of 70% dark Belgian cocoa sponge wrapped in silky whipped chocolate ganache. Deeply chocolatey without being overly sweet.",
      tags: ["70% Dark Cocoa", "Halal", "Birthday Favorite"],
      variants: [
        { id: "slice", label: "Single Slice", subtitle: "Serves 1", price: 17.0 },
        { id: "box4", label: "Box of 4 Slices", subtitle: "Save RM 4", price: 64.0 },
        { id: "whole7", label: "Whole 7\" Cake", subtitle: "Serves 8–10", price: 122.0 }
      ]
    },
    {
      id: "butter-croissant",
      name: "Classic Butter Croissant",
      category: "pastries",
      image: "images/croissant.jpg",
      badge: "Baked Hourly",
      badgeType: "accent",
      rating: "4.9",
      reviews: 263,
      featuredRank: 3,
      description:
        "Three-day cold-fermented dough laminated with Normandy cultured butter for shattering golden flakes and a tender, open honeycomb crumb.",
      tags: ["Cultured Butter", "Best Warm", "Fresh Daily"],
      variants: [
        { id: "single", label: "Single Pastry", subtitle: "1 piece", price: 9.0 },
        { id: "box4", label: "Box of 4", subtitle: "Save RM 3", price: 33.0 },
        { id: "box6", label: "Box of 6", subtitle: "Save RM 6", price: 48.0 }
      ]
    },
    {
      id: "almond-croissant",
      name: "Twice-Baked Almond Croissant",
      category: "pastries",
      image: "images/almond-croissant.jpg",
      badge: "Fan Favorite",
      badgeType: "default",
      rating: "4.9",
      reviews: 138,
      featuredRank: 5,
      description:
        "Our flaky butter croissant dipped in vanilla syrup, generously filled with house-made roasted almond frangipane, and baked with toasted almond flakes.",
      tags: ["Contains Nuts", "Rich Filling", "Dusting of Sugar"],
      variants: [
        { id: "single", label: "Single Pastry", subtitle: "1 piece", price: 13.0 },
        { id: "box2", label: "Pair (2 pcs)", subtitle: "Save RM 2", price: 24.0 },
        { id: "box4", label: "Box of 4", subtitle: "Save RM 6", price: 46.0 }
      ]
    },
    {
      id: "country-sourdough",
      name: "Country Sourdough Boule",
      category: "breads",
      image: "images/sourdough.jpg",
      badge: "36h Ferment",
      badgeType: "fresh",
      rating: "4.8",
      reviews: 117,
      featuredRank: 6,
      description:
        "Naturally leavened organic wheat loaf with a blistered, caramelized crust and a tangy, airy crumb. Ideal for morning toast or tartines.",
      tags: ["Vegan", "Natural Starter", "No Preservatives"],
      variants: [
        { id: "half", label: "Half Loaf", subtitle: "~400g", price: 11.0 },
        { id: "whole-unsliced", label: "Whole Loaf", subtitle: "~800g, unsliced", price: 19.0 },
        { id: "whole-sliced", label: "Whole Loaf (Sliced)", subtitle: "~800g, thick cut", price: 19.0 }
      ]
    },
    {
      id: "morning-bake-box",
      name: "Amsyar Morning Bake Box",
      category: "boxes",
      image: "images/hero.jpg",
      badge: "Best Value",
      badgeType: "accent",
      rating: "5.0",
      reviews: 94,
      featuredRank: 7,
      description:
        "Curated tasting assortment ideal for meetings, family mornings, or gifting — featuring our butter & almond croissants, cake slices, and sourdough.",
      tags: ["Great for Sharing", "Gift Ribbon Included", "Save 12%"],
      variants: [
        { id: "classic", label: "Classic Box (6 pcs)", subtitle: "Serves 3–4", price: 62.0 },
        { id: "family", label: "Family Box (12 pcs)", subtitle: "Serves 6–8", price: 114.0 }
      ]
    }
  ],

  statusSteps: [
    { key: "confirmed", label: "Order Placed" },
    { key: "baking", label: "Baking Fresh" },
    { key: "ready", label: "Ready / Packed" },
    { key: "completed", label: "Completed" }
  ],

  // Pre-seeded realistic sample orders so "View Orders" is immediately rich and interactive
  seedOrders: [
    {
      id: "AMB-2048",
      createdAt: "2026-12-31T10:15:00+08:00",
      status: "baking",
      fulfillment: "pickup",
      slot: "Today, 2:00 PM – 3:00 PM",
      customer: {
        name: "Amsyar Hakim",
        phone: "012-345 6789",
        email: "amsyar@example.my",
        address: ""
      },
      payment: {
        method: "duitnow",
        label: "DuitNow QR",
        ref: "DN202612311015",
        paid: true
      },
      items: [
        {
          productId: "pandan-gula-melaka",
          name: "Pandan Gula Melaka Cake",
          variantLabel: "Box of 4 Slices",
          image: "images/pandan-cake.jpg",
          price: 60.0,
          qty: 1,
          note: "Extra gula melaka drizzle"
        },
        {
          productId: "butter-croissant",
          name: "Classic Butter Croissant",
          variantLabel: "Box of 4",
          image: "images/croissant.jpg",
          price: 33.0,
          qty: 1,
          note: ""
        }
      ],
      promoCode: "AMSYAR10",
      subtotal: 93.0,
      discount: 9.3,
      deliveryFee: 0.0,
      tax: 5.02,
      total: 88.72
    },
    {
      id: "AMB-2031",
      createdAt: "2026-12-28T14:40:00+08:00",
      status: "completed",
      fulfillment: "delivery",
      slot: "Delivered, 4:15 PM",
      customer: {
        name: "Nurul Izzati",
        phone: "017-890 2231",
        email: "nurul.izzati@example.my",
        address: "18 Jalan Maarof, Bangsar, 59000 Kuala Lumpur"
      },
      payment: {
        method: "card",
        label: "Credit Card (•••• 4242)",
        ref: "CH-984312",
        paid: true
      },
      items: [
        {
          productId: "basque-cheesecake",
          name: "Basque Burnt Cheesecake",
          variantLabel: "Whole 7\" Cake",
          image: "images/burnt-cheesecake.jpg",
          price: 128.0,
          qty: 1,
          note: "Include Happy Birthday candle"
        }
      ],
      promoCode: null,
      subtotal: 128.0,
      discount: 0.0,
      deliveryFee: 0.0,
      tax: 7.68,
      total: 135.68
    }
  ]
};
