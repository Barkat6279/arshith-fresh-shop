const express = require('express');
const router = express.Router();
const { requireUser } = require('../utils/sessionAuth');
router.use((req,res,next) => {
  if (['GET','HEAD','OPTIONS'].includes(req.method)) return next();
  if (/\/reviews$/.test(req.path)) return requireUser()(req,res,next);
  return requireUser(true)(req,res,next);
});

const FALLBACK_CATALOG = [
  {
    "_id": "oil_groundnut_01",
    "id": "groundnut-oil-premium",
    "handle": "groundnut-oil-premium",
    "name": "Groundnut Oil (Premium Quality)",
    "title": "Groundnut Oil (Premium Quality)",
    "category": "Oils",
    "price": 399,
    "originalPrice": 512,
    "unit": "1 L",
    "image": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-08-22_at_11.41.18_AM_1.jpg?v=1757334051&width=533",
    "hoverImage": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_7.28.42_PM_1_3752719d-4e83-4d00-a8be-0c4d13076c23.jpg?v=1757334051&width=533",
    "description": "100% Cold-Pressed Wooden Chekku Groundnut Oil.",
    "rating": 4.9,
    "numReviews": 29,
    "isFeatured": true,
    "countInStock": 50,
    "images": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-08-22_at_11.41.18_AM_1.jpg?v=1757334051&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_7.28.42_PM_1_3752719d-4e83-4d00-a8be-0c4d13076c23.jpg?v=1757334051&width=533"
    ],
    "imageUrls": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-08-22_at_11.41.18_AM_1.jpg?v=1757334051&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_7.28.42_PM_1_3752719d-4e83-4d00-a8be-0c4d13076c23.jpg?v=1757334051&width=533"
    ]
  },
  {
    "_id": "oil_sunflower_01",
    "id": "sunflower-oil-premium",
    "handle": "sunflower-oil-premium",
    "name": "Sunflower Oil (Premium Quality)",
    "title": "Sunflower Oil (Premium Quality)",
    "category": "Oils",
    "price": 559,
    "originalPrice": 699,
    "unit": "1 L",
    "image": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-08-22_at_11.41.18_AM.jpg?v=1757334052&width=533",
    "hoverImage": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-28_at_4.14.16_PM_1_ee159cd3-c09a-443d-a28c-6c4b116ce904.jpg?v=1757334052&width=533",
    "description": "Pure unrefined wooden-pressed sunflower oil.",
    "rating": 4.9,
    "numReviews": 35,
    "isFeatured": true,
    "countInStock": 45,
    "images": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-08-22_at_11.41.18_AM.jpg?v=1757334052&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-28_at_4.14.16_PM_1_ee159cd3-c09a-443d-a28c-6c4b116ce904.jpg?v=1757334052&width=533"
    ],
    "imageUrls": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-08-22_at_11.41.18_AM.jpg?v=1757334052&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-28_at_4.14.16_PM_1_ee159cd3-c09a-443d-a28c-6c4b116ce904.jpg?v=1757334052&width=533"
    ]
  },
  {
    "_id": "oil_sesame_01",
    "id": "sesame-oil-premium",
    "handle": "sesame-oil-premium",
    "name": "Sesame Oil (Premium Quality)",
    "title": "Sesame Oil (Premium Quality)",
    "category": "Oils",
    "price": 115,
    "originalPrice": 147,
    "unit": "250 ml",
    "image": "/assets/images/products/sesame_oil_250ml.jpg",
    "hoverImage": "/assets/images/products/sesame_oil_500ml.jpg",
    "description": "Traditional wooden pressed gingelly sesame oil.",
    "rating": 4.9,
    "numReviews": 37,
    "isFeatured": true,
    "countInStock": 40,
    "images": [
      "/assets/images/products/sesame_oil_250ml.jpg",
      "/assets/images/products/sesame_oil_500ml.jpg",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_8.00.57_PM_64984681-9604-4e2d-9310-2e3b9187bec1.jpg?v=1757334050&width=533",
      "/assets/images/products/sesame_oil_bowl.jpg"
    ],
    "imageUrls": [
      "/assets/images/products/sesame_oil_250ml.jpg",
      "/assets/images/products/sesame_oil_500ml.jpg",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_8.00.57_PM_64984681-9604-4e2d-9310-2e3b9187bec1.jpg?v=1757334050&width=533",
      "/assets/images/products/sesame_oil_bowl.jpg"
    ]
  },
  {
    "_id": "oil_castor_01",
    "id": "castor-oil-premium",
    "handle": "castor-oil-premium",
    "name": "Castor Oil (Premium Quality)",
    "title": "Castor Oil (Premium Quality)",
    "category": "Oils",
    "price": 112,
    "originalPrice": 147,
    "unit": "250 ml",
    "image": "/assets/images/products/castor_oil_250ml.png",
    "hoverImage": "/assets/images/products/castor_oil_comparison.jpg",
    "description": "100% Pure & Organic Cold Pressed Castor Oil.",
    "rating": 4.9,
    "numReviews": 41,
    "isFeatured": true,
    "countInStock": 30,
    "images": [
      "/assets/images/products/castor_oil_250ml.png",
      "/assets/images/products/castor_oil_comparison.jpg",
      "/assets/images/products/castor_oil_benefits.jpg"
    ],
    "imageUrls": [
      "/assets/images/products/castor_oil_250ml.png",
      "/assets/images/products/castor_oil_comparison.jpg",
      "/assets/images/products/castor_oil_benefits.jpg"
    ]
  },
  {
    "_id": "oil_coconut_01",
    "id": "coconut-oil-premium",
    "handle": "coconut-oil-premium",
    "name": "Coconut Oil (Premium Quality)",
    "title": "Coconut Oil (Premium Quality)",
    "category": "Oils",
    "price": 174,
    "originalPrice": 223,
    "unit": "250 ml",
    "image": "/assets/images/products/coconut_oil_250ml.jpg",
    "hoverImage": "/assets/images/products/coconut_oil_500ml.jpg",
    "description": "Pure virgin cold-pressed coconut oil.",
    "rating": 4.9,
    "numReviews": 26,
    "isFeatured": true,
    "countInStock": 35,
    "images": [
      "/assets/images/products/coconut_oil_250ml.jpg",
      "/assets/images/products/coconut_oil_500ml.jpg",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_7.28.41_PM_887d3105-a7d1-45a3-b1b0-e0054291d902.jpg?v=1757334050&width=533",
      "/assets/images/products/coconut_oil_bowl.jpg"
    ],
    "imageUrls": [
      "/assets/images/products/coconut_oil_250ml.jpg",
      "/assets/images/products/coconut_oil_500ml.jpg",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_7.28.41_PM_887d3105-a7d1-45a3-b1b0-e0054291d902.jpg?v=1757334050&width=533",
      "/assets/images/products/coconut_oil_bowl.jpg"
    ]
  },
  {
    "_id": "ghee_cow_01",
    "id": "pure-cow-ghee-premium",
    "handle": "pure-cow-ghee-premium",
    "slug": "pure-cow-ghee-premium",
    "aliases": ["cow-ghee", "desi-cow-ghee", "a2-cow-ghee"],
    "name": "Pure Cow Ghee (Premium Quality)",
    "title": "Pure Cow Ghee (Premium Quality)",
    "category": "Ghee and Honey",
    "price": 562,
    "originalPrice": 721,
    "unit": "250 gram",
    "image": "/assets/images/products/cow_ghee_front.jpg",
    "hoverImage": "/assets/images/products/cow_ghee_back.jpg",
    "description": "Rich traditional A2 Gir cow ghee made using Vedic bilona method.",
    "rating": 4.9,
    "numReviews": 42,
    "isFeatured": true,
    "countInStock": 45,
    "images": [
      "/assets/images/products/cow_ghee_front.jpg",
      "/assets/images/products/cow_ghee_back.jpg"
    ],
    "imageUrls": [
      "/assets/images/products/cow_ghee_front.jpg",
      "/assets/images/products/cow_ghee_back.jpg"
    ]
  },
  {
    "_id": "ghee_buffalo_01",
    "id": "pure-buffalo-ghee-premium",
    "handle": "pure-buffalo-ghee-premium",
    "name": "Pure Buffalo Ghee (Premium Quality)",
    "title": "Pure Buffalo Ghee (Premium Quality)",
    "category": "Ghee and Honey",
    "price": 612,
    "originalPrice": 785,
    "unit": "250 gram",
    "image": "/assets/images/products/buffalo_ghee_front.jpg",
    "hoverImage": "/assets/images/products/buffalo_ghee_back.jpg",
    "description": "Rich traditional A2 buffalo ghee made using Vedic bilona method.",
    "rating": 4.9,
    "numReviews": 34,
    "isFeatured": true,
    "countInStock": 40,
    "images": [
      "/assets/images/products/buffalo_ghee_front.jpg",
      "/assets/images/products/buffalo_ghee_back.jpg"
    ],
    "imageUrls": [
      "/assets/images/products/buffalo_ghee_front.jpg",
      "/assets/images/products/buffalo_ghee_back.jpg"
    ]
  },
  {
    "_id": "honey_wild_01",
    "id": "natural-honey-premium",
    "handle": "natural-honey-premium",
    "slug": "natural-honey-premium",
    "aliases": ["natural-honey", "raw-wild-honey", "honey"],
    "name": "Pure Natural Honey / Raw Wild Honey (Premium Quality)",
    "title": "Pure Natural Honey / Raw Wild Honey (Premium Quality)",
    "category": "Ghee and Honey",
    "price": 162.5,
    "originalPrice": 208.5,
    "unit": "250 gram",
    "image": "/assets/images/products/natural_honey_front.jpg",
    "hoverImage": "/assets/images/products/natural_honey_back.jpg",
    "description": "100% pure raw unprocessed wild forest honey naturally harvested.",
    "rating": 4.9,
    "numReviews": 45,
    "isFeatured": true,
    "countInStock": 50,
    "images": [
      "/assets/images/products/natural_honey_front.jpg",
      "/assets/images/products/natural_honey_back.jpg"
    ],
    "imageUrls": [
      "/assets/images/products/natural_honey_front.jpg",
      "/assets/images/products/natural_honey_back.jpg"
    ]
  },
  {
    "_id": "dry_cashew_01",
    "id": "cashew-nuts-premium",
    "handle": "cashew-nuts-premium",
    "name": "Cashew Nuts (Kaju) (Premium Quality)",
    "title": "Cashew Nuts (Kaju) (Premium Quality)",
    "category": "Dry Fruits",
    "price": 329,
    "originalPrice": 422,
    "unit": "250 g",
    "image": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-05-22_at_7.45.38_PM_83923da9-b703-43bd-ae6f-6bb812afa6ba.jpg?v=1757334003&width=533",
    "description": "Whole crispy premium cashew nuts rich in antioxidants.",
    "rating": 4.8,
    "numReviews": 39,
    "isFeatured": true,
    "countInStock": 35,
    "hoverImage": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-01_at_11.45.20_AM_2927d0dd-ed7b-43f7-8eb3-0fa0fd2e9a33.jpg?v=1757334004&width=533",
    "images": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-05-22_at_7.45.38_PM_83923da9-b703-43bd-ae6f-6bb812afa6ba.jpg?v=1757334003&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-01_at_11.45.20_AM_2927d0dd-ed7b-43f7-8eb3-0fa0fd2e9a33.jpg?v=1757334004&width=533"
    ],
    "imageUrls": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-05-22_at_7.45.38_PM_83923da9-b703-43bd-ae6f-6bb812afa6ba.jpg?v=1757334003&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-01_at_11.45.20_AM_2927d0dd-ed7b-43f7-8eb3-0fa0fd2e9a33.jpg?v=1757334004&width=533"
    ]
  },
  {
    "_id": "dry_almonds_01",
    "id": "almonds-premium",
    "handle": "almonds-premium",
    "name": "Almonds (Badam) (Premium Quality)",
    "title": "Almonds (Badam) (Premium Quality)",
    "category": "Dry Fruits",
    "price": 285,
    "originalPrice": 365,
    "unit": "250 g",
    "image": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.52.28_PM_2112456d-40bc-4ca8-a380-52828943ee32.jpg?v=1757334003&width=533",
    "description": "Hand-picked California almonds packed with protein.",
    "rating": 4.9,
    "numReviews": 45,
    "isFeatured": true,
    "countInStock": 40,
    "hoverImage": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_9.53.36_AM_e4a9990f-ccf1-4aa3-a944-45faa606db78.jpg?v=1757334003&width=533",
    "images": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.52.28_PM_2112456d-40bc-4ca8-a380-52828943ee32.jpg?v=1757334003&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_9.53.36_AM_e4a9990f-ccf1-4aa3-a944-45faa606db78.jpg?v=1757334003&width=533"
    ],
    "imageUrls": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.52.28_PM_2112456d-40bc-4ca8-a380-52828943ee32.jpg?v=1757334003&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_9.53.36_AM_e4a9990f-ccf1-4aa3-a944-45faa606db78.jpg?v=1757334003&width=533"
    ]
  },
  {
    "_id": "dry_figs_01",
    "id": "figsdry-anjeer-premium",
    "handle": "figsdry-anjeer-premium",
    "name": "Figs (Dry Anjeer) (Premium Quality)",
    "title": "Figs (Dry Anjeer) (Premium Quality)",
    "category": "Dry Fruits",
    "price": 475,
    "originalPrice": 609,
    "unit": "250 g",
    "image": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-05-16_at_6.03.06_PM_34ff0f49-adf5-47c3-979c-8e5ab7a6db71.jpg?v=1757334000&width=533",
    "description": "Rich, chewy dried figs naturally packed with iron.",
    "rating": 4.9,
    "numReviews": 37,
    "isFeatured": true,
    "countInStock": 20,
    "hoverImage": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_9.53.33_AM_2_-_Copy_7c457949-8471-48e0-a565-df11eec16963.jpg?v=1757334000&width=533",
    "images": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-05-16_at_6.03.06_PM_34ff0f49-adf5-47c3-979c-8e5ab7a6db71.jpg?v=1757334000&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_9.53.33_AM_2_-_Copy_7c457949-8471-48e0-a565-df11eec16963.jpg?v=1757334000&width=533"
    ],
    "imageUrls": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-05-16_at_6.03.06_PM_34ff0f49-adf5-47c3-979c-8e5ab7a6db71.jpg?v=1757334000&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_9.53.33_AM_2_-_Copy_7c457949-8471-48e0-a565-df11eec16963.jpg?v=1757334000&width=533"
    ]
  },
  {
    "_id": "dry_walnuts_01",
    "id": "walnuts-premium",
    "handle": "walnuts-premium",
    "name": "Walnuts (Akhrot) (Premium Quality)",
    "title": "Walnuts (Akhrot) (Premium Quality)",
    "category": "Dry Fruits",
    "price": 389,
    "originalPrice": 499,
    "unit": "250 g",
    "image": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.52.28_PM_2_372210ff-499e-4854-b1ba-7ac50bb3a105.jpg?v=1757334002&width=533",
    "description": "Raw shelled California walnut halves.",
    "rating": 4.8,
    "numReviews": 30,
    "isFeatured": true,
    "countInStock": 35,
    "hoverImage": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_9.53.34_AM_bd399ac2-3177-4f8d-b549-0988071161ae.jpg?v=1757334002&width=533",
    "images": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.52.28_PM_2_372210ff-499e-4854-b1ba-7ac50bb3a105.jpg?v=1757334002&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_9.53.34_AM_bd399ac2-3177-4f8d-b549-0988071161ae.jpg?v=1757334002&width=533",
      "/assets/images/products/walnuts_bowl.jpg"
    ],
    "imageUrls": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.52.28_PM_2_372210ff-499e-4854-b1ba-7ac50bb3a105.jpg?v=1757334002&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_9.53.34_AM_bd399ac2-3177-4f8d-b549-0988071161ae.jpg?v=1757334002&width=533",
      "/assets/images/products/walnuts_bowl.jpg"
    ]
  },
  {
    "_id": "dry_pistachio_01",
    "id": "pistachio-premium",
    "handle": "pistachio-premium",
    "name": "Pistachio (With Shell) (Premium Quality)",
    "title": "Pistachio (With Shell) (Premium Quality)",
    "category": "Dry Fruits",
    "price": 394,
    "originalPrice": 505,
    "unit": "250 g",
    "image": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-05-22_at_7.45.30_PM_6c318297-0c92-4757-979e-e2f0cfce82b1.jpg?v=1757333991&width=533",
    "description": "Roasted salted pistachio in shell.",
    "rating": 4.9,
    "numReviews": 28,
    "countInStock": 30,
    "hoverImage": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_9.53.35_AM_2_-_Copy_6e558aaf-9cbf-4afa-bb29-1d03db66a34d.jpg?v=1757333991&width=533",
    "images": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-05-22_at_7.45.30_PM_6c318297-0c92-4757-979e-e2f0cfce82b1.jpg?v=1757333991&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_9.53.35_AM_2_-_Copy_6e558aaf-9cbf-4afa-bb29-1d03db66a34d.jpg?v=1757333991&width=533"
    ],
    "imageUrls": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-05-22_at_7.45.30_PM_6c318297-0c92-4757-979e-e2f0cfce82b1.jpg?v=1757333991&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_9.53.35_AM_2_-_Copy_6e558aaf-9cbf-4afa-bb29-1d03db66a34d.jpg?v=1757333991&width=533"
    ]
  },
  {
    "_id": "dry_raisins_01",
    "id": "raisins-premium",
    "handle": "raisins-premium",
    "name": "Raisins (Kishmish) (Premium Quality)",
    "title": "Raisins (Kishmish) (Premium Quality)",
    "category": "Dry Fruits",
    "price": 188,
    "originalPrice": 241,
    "unit": "250 g",
    "image": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-05-23_at_11.08.13_AM_4544f222-c407-433a-b6a9-1bdaf1c17e70.jpg?v=1757334001&width=533",
    "description": "Sweet golden green raisins.",
    "rating": 4.8,
    "numReviews": 25,
    "countInStock": 35,
    "hoverImage": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-03_at_4.21.41_PM_51b21c24-d44d-4a17-9cb4-9e8ce025d2e1.jpg?v=1757334001&width=533",
    "images": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-05-23_at_11.08.13_AM_4544f222-c407-433a-b6a9-1bdaf1c17e70.jpg?v=1757334001&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-03_at_4.21.41_PM_51b21c24-d44d-4a17-9cb4-9e8ce025d2e1.jpg?v=1757334001&width=533",
      "/assets/images/products/raisins_bowl.jpg"
    ],
    "imageUrls": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-05-23_at_11.08.13_AM_4544f222-c407-433a-b6a9-1bdaf1c17e70.jpg?v=1757334001&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-03_at_4.21.41_PM_51b21c24-d44d-4a17-9cb4-9e8ce025d2e1.jpg?v=1757334001&width=533",
      "/assets/images/products/raisins_bowl.jpg"
    ]
  },
  {
    "_id": "dry_dates_01",
    "id": "dates-khajoor-premium",
    "handle": "dates-khajoor-premium",
    "slug": "dates-khajoor-premium",
    "aliases": ["dates-premium", "dates-khajoor"],
    "name": "Dates (Khajoor) (Premium Quality)",
    "title": "Dates (Khajoor) (Premium Quality)",
    "category": "Dry Fruits",
    "price": 256,
    "originalPrice": 328,
    "unit": "250 g",
    "image": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_5.03.23_PM_21ec1f88-8a08-488f-a8ce-1967e45fef85.jpg?v=1757333990&width=533",
    "description": "Soft juicy seedless dates.",
    "rating": 4.9,
    "numReviews": 40,
    "countInStock": 40,
    "hoverImage": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-01_at_11.44.26_AM_ee10a09d-9a22-4116-ac94-d36c3e989f6e.jpg?v=1757333990&width=533",
    "images": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_5.03.23_PM_21ec1f88-8a08-488f-a8ce-1967e45fef85.jpg?v=1757333990&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-01_at_11.44.26_AM_ee10a09d-9a22-4116-ac94-d36c3e989f6e.jpg?v=1757333990&width=533",
      "/assets/images/products/dates_bowl.jpg"
    ],
    "imageUrls": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_5.03.23_PM_21ec1f88-8a08-488f-a8ce-1967e45fef85.jpg?v=1757333990&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-01_at_11.44.26_AM_ee10a09d-9a22-4116-ac94-d36c3e989f6e.jpg?v=1757333990&width=533",
      "/assets/images/products/dates_bowl.jpg"
    ]
  },
  
  {
    "_id": "podi_chana_01",
    "id": "chana-dal-spice-powder-pappula-podi-premium",
    "handle": "chana-dal-spice-powder-pappula-podi-premium",
    "slug": "chana-dal-spice-powder-pappula-podi-premium",
    "aliases": [
      "chana-dal-spice-powderpappula-podi-premium",
      "chana-dal-spice-powder-pappula-podi-premium",
      "chana-dal-spice-powder",
      "pappula-podi",
      "chana-dal-powder",
      "chana-dal"
    ],
    "name": "Chana Dal Spice Powder / Pappula Podi (Premium Quality)",
    "title": "Chana Dal Spice Powder / Pappula Podi (Premium Quality)",
    "category": "Spice Powders",
    "price": 79,
    "originalPrice": 101,
    "unit": "100 g",
    "image": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.19.01_PM_2_717030b8-c8a8-40a4-bdf0-7e516dec3029.jpg?v=1757334045&width=533",
    "description": "Authentic homemade Andhra Pappula Podi made with roasted chana dal and spices.",
    "rating": 4.9,
    "numReviews": 32,
    "isFeatured": true,
    "countInStock": 40,
    "hoverImage": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_8.11.37_PM_c2bafc14-a54c-4d90-ad91-a96218301ccf.jpg?v=1757334045&width=533",
    "images": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.19.01_PM_2_717030b8-c8a8-40a4-bdf0-7e516dec3029.jpg?v=1757334045&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_8.11.37_PM_c2bafc14-a54c-4d90-ad91-a96218301ccf.jpg?v=1757334045&width=533"
    ],
    "imageUrls": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.19.01_PM_2_717030b8-c8a8-40a4-bdf0-7e516dec3029.jpg?v=1757334045&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_8.11.37_PM_c2bafc14-a54c-4d90-ad91-a96218301ccf.jpg?v=1757334045&width=533"
    ]
  },
  {
    "_id": "podi_kobbari_01",
    "id": "kobbari-karam-podi-premium",
    "handle": "kobbari-karam-podi-premium",
    "slug": "kobbari-karam-podi-premium",
    "aliases": [
      "kobbari-karam-podi-premium",
      "kobbari-karam-podi",
      "kobbari-karam",
      "kobbari-podi"
    ],
    "name": "Kobbari Karam Podi (Premium Quality)",
    "title": "Kobbari Karam Podi (Premium Quality)",
    "category": "Spice Powders",
    "price": 79,
    "originalPrice": 101,
    "unit": "100 g",
    "image": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.19.00_PM_33a6719d-7dd6-4772-add2-2a37e2461d57.jpg?v=1757334044&width=533",
    "description": "Traditional roasted dry coconut karam podi for hot rice and ghee.",
    "rating": 4.9,
    "numReviews": 28,
    "isFeatured": true,
    "countInStock": 35,
    "hoverImage": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_8.11.38_PM_1_c7c68b45-ca76-4b30-b6dc-d9cc22cbfe3a.jpg?v=1757334044&width=533",
    "images": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.19.00_PM_33a6719d-7dd6-4772-add2-2a37e2461d57.jpg?v=1757334044&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_8.11.38_PM_1_c7c68b45-ca76-4b30-b6dc-d9cc22cbfe3a.jpg?v=1757334044&width=533"
    ],
    "imageUrls": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.19.00_PM_33a6719d-7dd6-4772-add2-2a37e2461d57.jpg?v=1757334044&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_8.11.38_PM_1_c7c68b45-ca76-4b30-b6dc-d9cc22cbfe3a.jpg?v=1757334044&width=533"
    ]
  },
  {
    "_id": "podi_nalla_01",
    "id": "nalla-karam-podi-premium",
    "handle": "nalla-karam-podi-premium",
    "slug": "nalla-karam-podi-premium",
    "aliases": [
      "nalla-karam-podi-premium",
      "nalla-karam-podi",
      "nalla-karam"
    ],
    "name": "Nalla Karam Podi (Premium Quality)",
    "title": "Nalla Karam Podi (Premium Quality)",
    "category": "Spice Powders",
    "price": 79,
    "originalPrice": 101,
    "unit": "100 g",
    "image": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.19.02_PM_c823be1b-85bf-4371-8236-9e09b3af2ef5.jpg?v=1757334045&width=533",
    "description": "Spicy authentic black karam podi for idli, dosa, and rice.",
    "rating": 4.9,
    "numReviews": 31,
    "isFeatured": true,
    "countInStock": 30,
    "hoverImage": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_8.11.37_PM_1_0fc408cf-b6bb-4f12-b4ef-41cfefa89e40.jpg?v=1757334045&width=533",
    "images": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.19.02_PM_c823be1b-85bf-4371-8236-9e09b3af2ef5.jpg?v=1757334045&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_8.11.37_PM_1_0fc408cf-b6bb-4f12-b4ef-41cfefa89e40.jpg?v=1757334045&width=533",
      "/assets/images/products/nalla_karam_benefits.jpg"
    ],
    "imageUrls": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.19.02_PM_c823be1b-85bf-4371-8236-9e09b3af2ef5.jpg?v=1757334045&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_8.11.37_PM_1_0fc408cf-b6bb-4f12-b4ef-41cfefa89e40.jpg?v=1757334045&width=533",
      "/assets/images/products/nalla_karam_benefits.jpg"
    ]
  },
  {
    "_id": "podi_garlic_01",
    "id": "garlic-powder-velluli-karam-podi-premium",
    "handle": "garlic-powder-velluli-karam-podi-premium",
    "slug": "garlic-powder-velluli-karam-podi-premium",
    "aliases": [
      "garlic-powdervelluli-karam-podi-premium",
      "garlic-powder-velluli-karam-podi-premium",
      "garlic-powder",
      "velluli-karam-podi",
      "garlic-powdervelluli"
    ],
    "name": "Garlic Powder / Vellulli Karam Podi (Premium Quality)",
    "title": "Garlic Powder / Vellulli Karam Podi (Premium Quality)",
    "category": "Spice Powders",
    "price": 79,
    "originalPrice": 101,
    "unit": "100 g",
    "image": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.19.01_PM_3_6262e177-7c59-4137-afc4-5d486daa9175.jpg?v=1757334046&width=533",
    "description": "Aromatic roasted garlic karam podi infused with authentic spices.",
    "rating": 4.9,
    "numReviews": 42,
    "isFeatured": true,
    "countInStock": 45,
    "hoverImage": "/assets/images/products/garlic_powder_back.jpg",
    "images": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.19.01_PM_3_6262e177-7c59-4137-afc4-5d486daa9175.jpg?v=1757334046&width=533",
      "/assets/images/products/garlic_powder_back.jpg",
      "/assets/images/products/vellulli_karam_benefits.jpg"
    ],
    "imageUrls": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.19.01_PM_3_6262e177-7c59-4137-afc4-5d486daa9175.jpg?v=1757334046&width=533",
      "/assets/images/products/garlic_powder_back.jpg",
      "/assets/images/products/vellulli_karam_benefits.jpg"
    ]
  },
  {
    "_id": "podi_karivepaku_01",
    "id": "karivepaku-karam-podi-premium",
    "handle": "karivepaku-karam-podi-premium",
    "slug": "karivepaku-karam-podi-premium",
    "aliases": [
      "karivepaku-karam-podi-premium",
      "karivepaku-karam-podi",
      "karivepaku-karam"
    ],
    "name": "Karivepaku Karam Podi (Curry Leaves Karam) (Premium Quality)",
    "title": "Karivepaku Karam Podi (Curry Leaves Karam) (Premium Quality)",
    "category": "Spice Powders",
    "price": 79,
    "originalPrice": 101,
    "unit": "100 g",
    "image": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.19.01_PM_1_445e71a6-1753-4790-b36c-6606bfbd7414.jpg?v=1757334043&width=533",
    "description": "Fresh curry leaves karam podi rich in iron and aroma.",
    "rating": 4.9,
    "numReviews": 27,
    "countInStock": 30,
    "hoverImage": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-04_at_9.44.36_AM_b473978a-44b3-4da2-a619-4863c0fc1e5b.jpg?v=1757334043&width=533",
    "images": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.19.01_PM_1_445e71a6-1753-4790-b36c-6606bfbd7414.jpg?v=1757334043&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-04_at_9.44.36_AM_b473978a-44b3-4da2-a619-4863c0fc1e5b.jpg?v=1757334043&width=533"
    ],
    "imageUrls": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.19.01_PM_1_445e71a6-1753-4790-b36c-6606bfbd7414.jpg?v=1757334043&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-04_at_9.44.36_AM_b473978a-44b3-4da2-a619-4863c0fc1e5b.jpg?v=1757334043&width=533"
    ]
  },
  {
    "_id": "spice_garam_masala_01",
    "id": "garam-masala-powder-premium",
    "handle": "garam-masala-powder-premium",
    "name": "Garam Masala Powder (Premium Quality)",
    "title": "Garam Masala Powder (Premium Quality)",
    "category": "Spice Powders",
    "price": 39,
    "originalPrice": 50,
    "unit": "100 g",
    "image": "/assets/images/products/garam_masala_front.jpg",
    "description": "Rich roasted aromatic garam masala powder.",
    "rating": 4.9,
    "numReviews": 35,
    "countInStock": 40,
    "hoverImage": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-04_at_9.48.34_AM_09536c73-bd98-4941-8a08-584934747509.jpg?v=1757334043&width=533",
    "images": [
      "/assets/images/products/garam_masala_front.jpg",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-04_at_9.48.34_AM_09536c73-bd98-4941-8a08-584934747509.jpg?v=1757334043&width=533"
    ],
    "imageUrls": [
      "/assets/images/products/garam_masala_front.jpg",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-04_at_9.48.34_AM_09536c73-bd98-4941-8a08-584934747509.jpg?v=1757334043&width=533"
    ]
  },
  {
    "_id": "spice_coriander_01",
    "id": "coriander-powder-premium",
    "handle": "coriander-powder-premium",
    "name": "Coriander Powder (Dhania) (Premium Quality)",
    "title": "Coriander Powder (Dhania) (Premium Quality)",
    "category": "Spice Powders",
    "price": 59,
    "originalPrice": 76,
    "unit": "100 g",
    "image": "/assets/images/products/coriander_powder_front.jpg",
    "description": "Pure aromatic freshly ground coriander powder (dhania).",
    "rating": 4.9,
    "numReviews": 33,
    "countInStock": 40,
    "hoverImage": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-05_at_11.03.37_AM_ed07471b-5860-4bfe-b13e-b611c8a1ce87.jpg?v=1757334022&width=533",
    "images": [
      "/assets/images/products/coriander_powder_front.jpg",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-05_at_11.03.37_AM_ed07471b-5860-4bfe-b13e-b611c8a1ce87.jpg?v=1757334022&width=533",
      "/assets/images/products/coriander_seeds_raw.jpg"
    ],
    "imageUrls": [
      "/assets/images/products/coriander_powder_front.jpg",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-05_at_11.03.37_AM_ed07471b-5860-4bfe-b13e-b611c8a1ce87.jpg?v=1757334022&width=533",
      "/assets/images/products/coriander_seeds_raw.jpg"
    ]
  },
  {
    "_id": "spice_chilli_soft_01",
    "id": "chilli-powder-softgrindingpremium",
    "handle": "chilli-powder-softgrindingpremium",
    "name": "Chilli Powder (Soft Grinding) (Premium Quality)",
    "title": "Chilli Powder (Soft Grinding) (Premium Quality)",
    "category": "Spice Powders",
    "price": 699,
    "originalPrice": 896,
    "unit": "1 kg",
    "image": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-31_at_7.42.30_PM_1_92dd0928-e3ea-4b36-84ec-ea82c7efd33f.jpg?v=1758619712",
    "description": "Authentic cold ground soft red chilli powder with vibrant color and pungent aroma.",
    "rating": 4.9,
    "numReviews": 38,
    "countInStock": 50,
    "hoverImage": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/ChiliPowder1img_fcb89557-d7f7-4978-b739-055e63849348.jpg?v=1759208024",
    "images": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-31_at_7.42.30_PM_1_92dd0928-e3ea-4b36-84ec-ea82c7efd33f.jpg?v=1758619712",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/ChiliPowder1img_fcb89557-d7f7-4978-b739-055e63849348.jpg?v=1759208024",
      "/assets/images/products/chilli_powder_benefits.jpg"
    ],
    "imageUrls": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-31_at_7.42.30_PM_1_92dd0928-e3ea-4b36-84ec-ea82c7efd33f.jpg?v=1758619712",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/ChiliPowder1img_fcb89557-d7f7-4978-b739-055e63849348.jpg?v=1759208024",
      "/assets/images/products/chilli_powder_benefits.jpg"
    ]
  },
  {
    "_id": "spice_mix_masala_01",
    "id": "mix-masala-premium",
    "handle": "mix-masala-premium",
    "name": "Mix Masala Powder (Premium Quality)",
    "title": "Mix Masala Powder (Premium Quality)",
    "category": "Spice Powders",
    "price": 79,
    "originalPrice": 105,
    "unit": "100 g",
    "image": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/biriyani_masala_mix_0ea70b9d-998e-45e0-88e4-dd70361ffe2e.jpg?v=1757333993&width=533",
    "description": "Traditional curry mix masala.",
    "rating": 4.9,
    "numReviews": 25,
    "countInStock": 35,
    "hoverImage": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-01_at_10.16.09_PM_758e91ab-7cdb-4df9-823b-34809ffe2742.jpg?v=1757333993&width=533",
    "images": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/biriyani_masala_mix_0ea70b9d-998e-45e0-88e4-dd70361ffe2e.jpg?v=1757333993&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-01_at_10.16.09_PM_758e91ab-7cdb-4df9-823b-34809ffe2742.jpg?v=1757333993&width=533"
    ],
    "imageUrls": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/biriyani_masala_mix_0ea70b9d-998e-45e0-88e4-dd70361ffe2e.jpg?v=1757333993&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-01_at_10.16.09_PM_758e91ab-7cdb-4df9-823b-34809ffe2742.jpg?v=1757333993&width=533"
    ]
  },
  {
    "_id": "seed_flax_01",
    "id": "flax-seeds-premium",
    "handle": "flax-seeds-premium",
    "name": "Flax Seeds (Premium Quality)",
    "title": "Flax Seeds (Premium Quality)",
    "category": "Dry Seeds",
    "price": 149,
    "originalPrice": 191,
    "unit": "250 g",
    "image": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.02_PM_2_ce2dcb8e-81dc-46c5-b343-1a14dff25208.jpg?v=1757334052&width=533",
    "description": "Raw organic flax seeds rich in Omega-3 fatty acids.",
    "rating": 4.8,
    "numReviews": 24,
    "isFeatured": true,
    "countInStock": 50,
    "hoverImage": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-02_at_2.00.16_PM_2_4f6b641a-6fe0-4060-a49a-3fbd827f8271.jpg?v=1757334053&width=533",
    "images": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.02_PM_2_ce2dcb8e-81dc-46c5-b343-1a14dff25208.jpg?v=1757334052&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-02_at_2.00.16_PM_2_4f6b641a-6fe0-4060-a49a-3fbd827f8271.jpg?v=1757334053&width=533"
    ],
    "imageUrls": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.02_PM_2_ce2dcb8e-81dc-46c5-b343-1a14dff25208.jpg?v=1757334052&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-02_at_2.00.16_PM_2_4f6b641a-6fe0-4060-a49a-3fbd827f8271.jpg?v=1757334053&width=533"
    ]
  },
  {
    "_id": "seed_chia_01",
    "id": "chia-seeds-premium",
    "handle": "chia-seeds-premium",
    "name": "Chia Seeds (Premium Quality)",
    "title": "Chia Seeds (Premium Quality)",
    "category": "Dry Seeds",
    "price": 189,
    "originalPrice": 242,
    "unit": "250 g",
    "image": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.01_PM_6b2e5750-03f7-4a0a-b4e3-9ef639891875.jpg?v=1757333987&width=533",
    "description": "Nutritious raw black chia seeds packed with fiber.",
    "rating": 4.9,
    "numReviews": 38,
    "isFeatured": true,
    "countInStock": 40,
    "hoverImage": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-04_at_9.43.11_AM_88a83afd-35c7-4178-ad6f-170645b5294e.jpg?v=1757333987&width=533",
    "images": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.01_PM_6b2e5750-03f7-4a0a-b4e3-9ef639891875.jpg?v=1757333987&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-04_at_9.43.11_AM_88a83afd-35c7-4178-ad6f-170645b5294e.jpg?v=1757333987&width=533"
    ],
    "imageUrls": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.01_PM_6b2e5750-03f7-4a0a-b4e3-9ef639891875.jpg?v=1757333987&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-04_at_9.43.11_AM_88a83afd-35c7-4178-ad6f-170645b5294e.jpg?v=1757333987&width=533"
    ]
  },
  {
    "_id": "seed_pumpkin_01",
    "id": "pumpkin-seeds-premium",
    "handle": "pumpkin-seeds-premium",
    "name": "Pumpkin Seeds (Premium Quality)",
    "title": "Pumpkin Seeds (Premium Quality)",
    "category": "Dry Seeds",
    "price": 224,
    "originalPrice": 287,
    "unit": "250 g",
    "image": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.02_PM_75dca399-7bd1-4c42-a209-50572b825bbe.jpg?v=1757334052&width=533",
    "description": "Raw shelled green pumpkin seeds rich in zinc and magnesium.",
    "rating": 4.9,
    "numReviews": 29,
    "isFeatured": true,
    "countInStock": 35,
    "hoverImage": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_7.43.35_PM_19a86791-951c-43dc-a1d8-a901b4762faf.jpg?v=1757334053&width=533",
    "images": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.02_PM_75dca399-7bd1-4c42-a209-50572b825bbe.jpg?v=1757334052&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_7.43.35_PM_19a86791-951c-43dc-a1d8-a901b4762faf.jpg?v=1757334053&width=533"
    ],
    "imageUrls": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.02_PM_75dca399-7bd1-4c42-a209-50572b825bbe.jpg?v=1757334052&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_7.43.35_PM_19a86791-951c-43dc-a1d8-a901b4762faf.jpg?v=1757334053&width=533"
    ]
  },
  {
    "_id": "seed_sunflower_01",
    "id": "sunflower-seeds-premium",
    "handle": "sunflower-seeds-premium",
    "name": "Sunflower Seeds (Premium Quality)",
    "title": "Sunflower Seeds (Premium Quality)",
    "category": "Dry Seeds",
    "price": 195,
    "originalPrice": 250,
    "unit": "250 g",
    "image": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.03_PM_1_6a153ddd-2028-47c7-8388-3b9f9c660240.jpg?v=1757333989&width=533",
    "description": "Raw peeled sunflower seeds.",
    "rating": 4.8,
    "numReviews": 25,
    "countInStock": 40,
    "hoverImage": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_7.43.36_PM_65a6bce3-18ec-4f09-a579-a554b2d9e336.jpg?v=1757333989&width=533",
    "images": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.03_PM_1_6a153ddd-2028-47c7-8388-3b9f9c660240.jpg?v=1757333989&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_7.43.36_PM_65a6bce3-18ec-4f09-a579-a554b2d9e336.jpg?v=1757333989&width=533"
    ],
    "imageUrls": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.03_PM_1_6a153ddd-2028-47c7-8388-3b9f9c660240.jpg?v=1757333989&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_7.43.36_PM_65a6bce3-18ec-4f09-a579-a554b2d9e336.jpg?v=1757333989&width=533"
    ]
  },
  {
    "_id": "seed_watermelon_01",
    "id": "watermelon-seeds-premium",
    "handle": "watermelon-seeds-premium",
    "name": "Watermelon Seeds (Premium Quality)",
    "title": "Watermelon Seeds (Premium Quality)",
    "category": "Dry Seeds",
    "price": 225,
    "originalPrice": 288,
    "unit": "250 g",
    "image": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.03_PM_97f038b4-8e5f-4d8c-92db-2f4ea8bd24c0.jpg?v=1757333989&width=533",
    "description": "Raw shelled watermelon kernels.",
    "rating": 4.9,
    "numReviews": 22,
    "countInStock": 35,
    "hoverImage": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_8.19.19_PM_2cfd8d9f-66d1-4abb-bc5d-edf3a4b587e8.jpg?v=1757333989&width=533",
    "images": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.03_PM_97f038b4-8e5f-4d8c-92db-2f4ea8bd24c0.jpg?v=1757333989&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_8.19.19_PM_2cfd8d9f-66d1-4abb-bc5d-edf3a4b587e8.jpg?v=1757333989&width=533"
    ],
    "imageUrls": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.03_PM_97f038b4-8e5f-4d8c-92db-2f4ea8bd24c0.jpg?v=1757333989&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_8.19.19_PM_2cfd8d9f-66d1-4abb-bc5d-edf3a4b587e8.jpg?v=1757333989&width=533"
    ]
  },
  {
    "_id": "seed_sabja_01",
    "id": "sabja-seeds-premium",
    "handle": "sabja-seeds-premium",
    "name": "Sabja Seeds (Basil Seeds) (Premium Quality)",
    "title": "Sabja Seeds (Basil Seeds) (Premium Quality)",
    "category": "Dry Seeds",
    "price": 189,
    "originalPrice": 242,
    "unit": "250 g",
    "image": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.02_PM_1_50ee6a3f-891c-482c-95cd-e8fb3bace709.jpg?v=1757333999&width=533",
    "description": "Natural cooling sweet basil seeds.",
    "rating": 4.8,
    "numReviews": 31,
    "countInStock": 45,
    "hoverImage": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-02_at_2.00.11_PM_1_e1ca0568-b1c3-4aac-87b5-07791bc44e34.jpg?v=1757334000&width=533",
    "images": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.02_PM_1_50ee6a3f-891c-482c-95cd-e8fb3bace709.jpg?v=1757333999&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-02_at_2.00.11_PM_1_e1ca0568-b1c3-4aac-87b5-07791bc44e34.jpg?v=1757334000&width=533"
    ],
    "imageUrls": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.02_PM_1_50ee6a3f-891c-482c-95cd-e8fb3bace709.jpg?v=1757333999&width=533",
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-02_at_2.00.11_PM_1_e1ca0568-b1c3-4aac-87b5-07791bc44e34.jpg?v=1757334000&width=533"
    ]
  },
  {
    "_id": "seed_sesame_01",
    "id": "sesame-seeds-premium",
    "handle": "sesame-seeds-premium",
    "name": "Sesame Seeds (Til) (Premium Quality)",
    "title": "Sesame Seeds (Til) (Premium Quality)",
    "category": "Dry Seeds",
    "price": 179,
    "originalPrice": 230,
    "unit": "250 g",
    "image": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-04_at_9.43.00_AM_-_Copy_ac6c63f6-9657-46dd-a729-82f10320c447.jpg?v=1757333988&width=533",
    "description": "Cleaned white sesame til seeds.",
    "rating": 4.8,
    "numReviews": 27,
    "countInStock": 45,
    "hoverImage": "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-04_at_9.43.00_AM_-_Copy_ac6c63f6-9657-46dd-a729-82f10320c447.jpg?v=1757333988&width=533",
    "images": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-04_at_9.43.00_AM_-_Copy_ac6c63f6-9657-46dd-a729-82f10320c447.jpg?v=1757333988&width=533"
    ],
    "imageUrls": [
      "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-04_at_9.43.00_AM_-_Copy_ac6c63f6-9657-46dd-a729-82f10320c447.jpg?v=1757333988&width=533"
    ]
  }
];

const Product = require('../models/Product');
const catalogUnavailable = res => res.status(503).json({
  success: false, code: 'CATALOG_UNAVAILABLE', provenance: 'unavailable',
  message: 'Current prices and availability cannot be confirmed. Please try again later.'
});
router.use((req, res, next) => {
  if (Product.db.readyState !== 1) return catalogUnavailable(res);
  res.setHeader('Cache-Control', 'no-store');
  next();
});
const { sendStockAlertNotification } = require('../utils/notificationService');

// Helper to format product consistently for both frontend storefront & admin dashboards
function formatProduct(p) {
  if (!p || typeof p !== 'object') return p;
  const obj = p.toObject ? p.toObject() : { ...p };
  if (obj._id) obj._id = obj._id.toString();
  obj.title = obj.title || obj.name || 'Untitled Product';
  obj.name = obj.name || obj.title || 'Untitled Product';
  obj.handle = obj.handle || obj.slug || (obj.name ? obj.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') : (obj.id || obj._id || ''));
  obj.id = obj.id || obj.handle || obj._id;
  obj.slug = obj.slug || obj.handle;

  const isCastor = String(obj.handle || obj.slug || obj.id || obj.name || obj.title || '').toLowerCase().includes('castor');
  const extracted = [];
  const addCandidate = (val) => {
    if (!val) return;
    let url = '';
    if (typeof val === 'string') {
      url = val.trim();
    } else if (typeof val === 'object') {
      url = (val.url || val.src || val.path || val.location || '').trim();
    }
    // Photos saved as data must never be turned into a page address.
    url = url.replace(/^\/+(?=data:image\/)/i, '');
    if (url.includes('arshithfresh.com/cdn/shop/files/')) {
      url = url.replace(/https?:\/\/arshithfresh\.com\/cdn\/shop\/files\//g, 'https://cdn.shopify.com/s/files/1/0858/0772/6869/files/');
    }
    if (!url || url.includes('placeholder.svg')) return;
    if (isCastor && (url.includes('11.41.18_AM_3.jpg') || url.includes('500ml') || url.includes('500_ml') || url.includes('7.28.40_PM_1'))) return;
    if (url.includes('WhatsApp_Image_2025-08-06_at_4.24.45_PM') || url.includes('WhatsApp_Image_2025-08-22_at_11.41.18_AM_2')) return;
    const normUrl = /^(\/|http|data:image\/)/i.test(url) ? url : '/' + url;
    if (!extracted.some(u => (u === normUrl || u.replace(/^\//, '') === normUrl.replace(/^\//, '')))) {
      extracted.push(normUrl);
    }
  };

  if (Array.isArray(obj.images)) obj.images.forEach(addCandidate);
  if (Array.isArray(obj.imageUrls)) obj.imageUrls.forEach(addCandidate);
  if (Array.isArray(obj.photos)) obj.photos.forEach(addCandidate);

  addCandidate(obj.image);
  addCandidate(obj.imageUrl);
  addCandidate(obj.image_url);
  addCandidate(obj.img);
  addCandidate(obj.thumbnail);
  addCandidate(obj.thumb);
  addCandidate(obj.photo);
  addCandidate(obj.src);
  addCandidate(obj.hoverImage);

  if (isCastor) {
    addCandidate('/assets/images/products/castor_oil_250ml.png');
    addCandidate('/assets/images/products/castor_oil_comparison.jpg');
    addCandidate('/assets/images/products/castor_oil_benefits.jpg');
  }

  // If no candidates, lookup in FALLBACK_CATALOG or keyword map
  if (extracted.length === 0) {
    const pId = String(obj.id || obj._id || obj.handle || obj.slug || '').toLowerCase();
    const pName = String(obj.name || obj.title || '').toLowerCase();
    const pCategory = String(obj.category || '').toLowerCase();

    if (typeof FALLBACK_CATALOG !== 'undefined' && Array.isArray(FALLBACK_CATALOG)) {
      const catMatch = FALLBACK_CATALOG.find(item => {
        const itemId = String(item.id || item._id || item.handle || item.slug || '').toLowerCase();
        const itemAliases = Array.isArray(item.aliases) ? item.aliases.map(a => String(a).toLowerCase()) : [];
        const itemName = String(item.name || item.title || '').toLowerCase();

        if (pId && (itemId === pId || itemAliases.includes(pId))) return true;
        if (pId && itemId && (itemId.includes(pId) || pId.includes(itemId))) return true;
        if (pName && itemName && (itemName === pName || itemName.includes(pName) || pName.includes(itemName))) return true;
        return false;
      });

      if (catMatch) {
        addCandidate(catMatch.image);
        addCandidate(catMatch.imageUrl);
        if (Array.isArray(catMatch.images)) catMatch.images.forEach(addCandidate);
      }
    }

    if (extracted.length === 0) {
      const combinedText = `${pId} ${pName} ${pCategory}`.toLowerCase();
      const KEYWORD_IMAGE_MAP = [
        { keys: ['flax'], url: 'https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.52.28_PM_3_18ce6eb7-bb03-4cc0-843e-c6e0bf3e0a29.jpg?v=1757334005&width=533' },
        { keys: ['chia'], url: 'https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-05-22_at_7.45.38_PM_1_5a2dd782-b7e9-4467-9bb3-93cfc319c5c2.jpg?v=1757334005&width=533' },
        { keys: ['pumpkin'], url: 'https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.52.28_PM_1_a2bcbc97-5a21-4f36-93a8-6f6a78248a3c.jpg?v=1757334006&width=533' },
        { keys: ['sunflower seed', 'sunflower-seed'], url: 'https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.52.28_PM_1_a2bcbc97-5a21-4f36-93a8-6f6a78248a3c.jpg?v=1757334006&width=533' },
        { keys: ['watermelon seed', 'watermelon-seed'], url: 'https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.52.28_PM_1_a2bcbc97-5a21-4f36-93a8-6f6a78248a3c.jpg?v=1757334006&width=533' },
        { keys: ['sabja', 'basil seed'], url: 'https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-05-22_at_7.45.38_PM_1_5a2dd782-b7e9-4467-9bb3-93cfc319c5c2.jpg?v=1757334005&width=533' },
        { keys: ['poppy', 'khasa'], url: 'https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-05-22_at_7.45.38_PM_1_5a2dd782-b7e9-4467-9bb3-93cfc319c5c2.jpg?v=1757334005&width=533' },
        { keys: ['groundnut oil', 'groundnut-oil'], url: 'https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-08-22_at_11.41.18_AM_1.jpg?v=1757334051&width=533' },
        { keys: ['sunflower oil', 'sunflower-oil'], url: 'https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-08-22_at_11.41.18_AM.jpg?v=1757334052&width=533' },
        { keys: ['sesame oil', 'sesame-oil'], url: '/assets/images/products/sesame_oil_250ml.jpg' },
        { keys: ['castor'], url: '/assets/images/products/castor_oil_250ml.png' },
        { keys: ['coconut oil', 'coconut-oil'], url: '/assets/images/products/coconut_oil_250ml.jpg' },
        { keys: ['neem'], url: '/assets/images/products/sesame_oil_bowl.jpg' },
        { keys: ['ghee', 'honey'], url: 'https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-09-15_at_4.34.52_PM.jpg?v=1757934372&width=533' },
        { keys: ['cashew', 'kaju'], url: 'https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-05-22_at_7.45.38_PM_83923da9-b7e9-4467-9bb3-93cfc319c5c2.jpg?v=1757334003&width=533' },
        { keys: ['almond', 'badam'], url: 'https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.52.28_PM_2112456d-40bc-4ca8-a380-52828943ee32.jpg?v=1757334003&width=533' },
        { keys: ['fig', 'anjeer'], url: 'https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-05-16_at_6.03.06_PM_34ff0f49-adf5-47c3-979c-8e5ab7a6db71.jpg?v=1757334000&width=533' },
        { keys: ['walnut', 'akhrot'], url: 'https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.52.28_PM_2_372210ff-499e-4854-b1ba-7ac50bb3a105.jpg?v=1757334002&width=533' },
        { keys: ['pistachio', 'pista'], url: 'https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-05-22_at_7.45.38_PM_83923da9-b7e9-4467-9bb3-93cfc319c5c2.jpg?v=1757334003&width=533' },
        { keys: ['raisin', 'kishmish'], url: 'https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.52.28_PM_2112456d-40bc-4ca8-a380-52828943ee32.jpg?v=1757334003&width=533' },
        { keys: ['date', 'khajoor'], url: 'https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-05-16_at_6.03.06_PM_34ff0f49-adf5-47c3-979c-8e5ab7a6db71.jpg?v=1757334000&width=533' },
        { keys: ['chana', 'pappula'], url: 'https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-10_at_3.02.27_PM_4.jpg?v=1757333956&width=533' },
        { keys: ['nalla'], url: 'https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-10_at_3.02.27_PM_2_ad9e67d2-ec10-4ed3-89ef-fa55c91be8df.jpg?v=1757333955&width=533' },
        { keys: ['kobbari'], url: 'https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-31_at_7.42.30_PM_1_92dd0928-e3ea-4b36-84ec-ea82c7efd33f.jpg?v=1758619712&width=533' },
        { keys: ['karivepaku', 'garlic', 'velluli'], url: 'https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-10_at_3.02.27_PM_1_a625cb73-82ef-4d39-b9ee-eebfb4a8b7ea.jpg?v=1757333954&width=533' },
        { keys: ['podi', 'karam', 'powder', 'masala', 'chilli'], url: 'https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-01_at_7.59.11_PM_1_30a1bf5b-4da7-42a6-92d6-9f209d0d91c0.jpg?v=1757333996&width=533' },
        { keys: ['pickle', 'avakai'], url: 'https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-08-20_at_12.12.10_PM_1_7e869e3d-6430-4313-8bcd-0f07e53ad1ed.jpg?v=1757333951' },
        { keys: ['seed'], url: 'https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.52.28_PM_3_18ce6eb7-bb03-4cc0-843e-c6e0bf3e0a29.jpg?v=1757334005&width=533' },
        { keys: ['oil'], url: 'https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-08-22_at_11.41.18_AM_1.jpg?v=1757334051&width=533' }
      ];

      for (const mapItem of KEYWORD_IMAGE_MAP) {
        if (mapItem.keys.some(k => combinedText.includes(k))) {
          addCandidate(mapItem.url);
          break;
        }
      }
    }
  }

  const formattedImages = extracted.map(url => {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:image/')) {
      return url;
    }
    if (url.startsWith('//')) {
      return 'https:' + url;
    }
    return url.startsWith('/') ? url : '/' + url;
  }).filter(Boolean);

  obj.images = formattedImages.map(url => ({ url, alt: obj.name }));
  obj.image = formattedImages.length > 0 ? formattedImages[0] : '';
  obj.imageUrls = formattedImages;

  return obj;
}

const listingFields = [
  '_id', 'id', 'name', 'title', 'handle', 'slug', 'category', 'subcategory', 'tags',
  'price', 'salePrice', 'regularPrice', 'originalPrice', 'unit', 'weight', 'size',
  'countInStock', 'stock', 'variants', 'brand', 'description', 'rating',
  'numReviews', 'status', 'isFeatured', 'createdAt', 'updatedAt'
];
const embeddedPhoto = /^data:(image\/(?:png|jpeg|webp|gif|avif));base64,/i;
function readPhoto(url) {
  if (typeof url !== 'string' || url.length > 24 * 1024 * 1024) return null;
  const match = embeddedPhoto.exec(url);
  return match && { mime: match[1].toLowerCase(), offset: match[0].length };
}
function storefrontProduct(product, listing) {
  const formatted = formatProduct(product);
  const imageUrls = formatted.imageUrls.map((url, index) => {
    if (!readPhoto(url) || !/^[a-f\d]{24}$/i.test(formatted._id || '')) return url;
    const stamp = new Date(formatted.updatedAt || 0).getTime() || 0;
    return '/api/products/' + formatted._id + '/photo/' + index + '?v=' + stamp;
  });
  const originalHover = formatted.hoverImage;
  const hoverIndex = formatted.imageUrls.indexOf(typeof originalHover === 'string' ? originalHover.trim() : originalHover);
  const hoverImage = imageUrls[1] || (hoverIndex >= 0 ? imageUrls[hoverIndex] : originalHover);
  if (listing) {
    const item = Object.fromEntries(listingFields.filter(key => formatted[key] !== undefined).map(key => [key, formatted[key]]));
    return { ...item, image: imageUrls[0] || '', hoverImage: hoverImage || '' };
  }
  const { images, imageUrls: legacyImageUrls, ...detail } = formatted;
  // Use one canonical gallery on detail pages. The first image still has a
  // scalar alias for cart and wishlist compatibility, but supported blobs are URLs.
  return { ...detail, image: imageUrls[0] || '', hoverImage: hoverImage || '',
    images: imageUrls.map(url => ({ url, alt: formatted.name })) };
}

router.get('/:id/photo/:index', async (req, res) => {
  const { id, index } = req.params;
  if (!/^[a-f\d]{24}$/i.test(id) || !/^\d{1,3}$/.test(index)) return res.sendStatus(404);
  try {
    const product = await Product.findById(id).select('-reviews').lean();
    if (!product || ['draft', 'archived'].includes(product.status)) return res.sendStatus(404);
    const url = formatProduct(product).imageUrls[Number(index)];
    const photo = readPhoto(url);
    if (!photo) return res.sendStatus(404);
    const encoded = url.slice(photo.offset);
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) return res.sendStatus(404);
    res.set('Cache-Control', 'public, max-age=300');
    res.set('X-Content-Type-Options', 'nosniff');
    return res.type(photo.mime).send(Buffer.from(encoded, 'base64'));
  } catch (_) { return res.sendStatus(503); }
});

// @route   GET /api/products
// @desc    Get all products (with optional keyword search & category filter)
router.get('/', async (req, res) => {
  try {
    const { keyword, category } = req.query;
    if ([keyword, category].some(value => value !== undefined && (typeof value !== 'string' || value.length > 150))) {
      return res.status(400).json({ message: 'Invalid catalog filter' });
    }
    const literal = value => value.trim().replace(/[.*+?^$()|[\]{}\\]/g, '\\$&');
    const filter = {};

    if (category && category !== 'All') {
      filter.category = { $regex: literal(category), $options: 'i' };
    }

    if (keyword) {
      filter.$or = [
        { name: { $regex: literal(keyword), $options: 'i' } },
        { description: { $regex: literal(keyword), $options: 'i' } },
        { brand: { $regex: literal(keyword), $options: 'i' } },
      ];
    }

    const listing = req.query.view === 'listing';
    if (listing) filter.status = { $nin: ['archived', 'draft'] };
    const selected = Product.find(filter);
    if (listing) selected.select('-reviews -__v');
    const products = await selected;

    // Canonical display priority order matching original homepage layout
    const PRIORITY_ORDER = [
      'groundnut oil',
      'sunflower oil',
      'sesame oil',
      'castor oil',
      'coconut oil',
      'buffalo ghee',
      'cashew',
      'almond',
      'fig',
      'flax',
      'chia',
      'pumpkin',
      'chana dal',
      'garlic powder',
      'kandi podi',
      'cloves',
      'cardamom',
      'rock salt'
    ];

    products.sort((a, b) => {
      const nameA = (a.name || '').toLowerCase();
      const nameB = (b.name || '').toLowerCase();

      let idxA = PRIORITY_ORDER.findIndex(p => nameA.includes(p));
      let idxB = PRIORITY_ORDER.findIndex(p => nameB.includes(p));

      if (idxA === -1) idxA = 999;
      if (idxB === -1) idxB = 999;

      return idxA - idxB;
    });

    res.json(listing ? products.map(product => storefrontProduct(product, true)) : products.map(formatProduct));
  } catch (error) {
    return catalogUnavailable(res);
  }
});

// @route   GET /api/products/version
// @desc    Small stamp that changes whenever a product is added, edited, sold or removed.
//          Open shop pages ask for this often, and load the full list only when it changes.
let catalogStamp = null, catalogStampAt = 0;
router.get('/version', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    const now = Date.now();
    if (!catalogStamp || now - catalogStampAt > 3000) {
      catalogStampAt = now;
      catalogStamp = Product.aggregate([{ $group: { _id: null, count: { $sum: 1 }, last: { $max: '$updatedAt' } } }])
        .then(([row]) => row ? row.count + '-' + (new Date(row.last || 0).getTime() || 0) : '0');
    }
    res.json({ version: await catalogStamp });
  } catch (error) {
    catalogStamp = null;
    return catalogUnavailable(res);
  }
});

// @route   GET /api/products/new?since=<time from the last answer>
// @desc    Products customers can see that were added since then. The Android app asks this in the background.
const ANNOUNCE_FOR = 7 * 24 * 60 * 60 * 1000;
let newProducts = null, newProductsAt = 0;
router.get('/new', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const since = req.query.since === undefined ? null : Number(req.query.since);
  if (since !== null && !Number.isFinite(since)) return res.status(400).json({ message: 'Invalid time' });
  try {
    if (!newProducts || Date.now() - newProductsAt > 10000) {
      const now = newProductsAt = Date.now();
      newProducts = Product.find({ publishedAt: { $gt: new Date(now - ANNOUNCE_FOR), $lte: new Date(now) }, status: { $nin: ['archived', 'draft'] } })
        .select('name publishedAt').sort({ publishedAt: -1 }).limit(20).lean()
        .then(products => ({ now, products: products.map(p => ({ id: String(p._id), name: p.name, at: p.publishedAt.getTime() })) }));
    }
    const { now, products } = await newProducts;
    // The time given back is the time of the search, so nothing added after it is missed.
    res.json({ now, products: since === null ? [] : products.filter(p => p.at > since).map(({ id, name }) => ({ id, name })) });
  } catch (error) {
    newProducts = null;
    return catalogUnavailable(res);
  }
});

// @route   GET /api/products/:id
// @desc    Get single product by ID, _id, handle, slug, or title search
router.get('/:id', async (req, res) => {
  try {
    const rawParam = (req.params.id || '').trim();
    if (!rawParam) {
      return res.status(400).json({ message: 'Product ID required' });
    }

    let product = null;

    // 1. Try finding by Mongoose ObjectId if 24-char hex string
    if (rawParam.match(/^[0-9a-fA-F]{24}$/)) {
      product = await Product.findById(rawParam);
    }

    // 2. Try finding by exact handle, slug, or id in MongoDB
    if (!product) {
      product = await Product.findOne({
        $or: [
          { handle: rawParam },
          { slug: rawParam },
          { id: rawParam }
        ]
      });
    }

    // 3. Try finding by exact normalized alphanumeric key in MongoDB
    if (!product) {
      const cleanKey = rawParam.toLowerCase().replace(/[^a-z0-9]/g, '');
      const allDocs = await Product.find({});
      product = allDocs.find(p => {
        const pIdKey = String(p.id || p._id || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        const pHandleKey = String(p.handle || p.slug || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        const pNameKey = String(p.name || p.title || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        return (pIdKey && pIdKey === cleanKey) || (pHandleKey && pHandleKey === cleanKey) || (pNameKey && pNameKey === cleanKey);
      });
    }

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    if (req.query.view === 'detail' && ['archived', 'draft'].includes(product.status)) {
      return res.status(404).json({ message: 'Product not found' });
    }
    res.json(req.query.view === 'detail' ? storefrontProduct(product, false) : formatProduct(product));
  } catch (error) {
    return catalogUnavailable(res);
  }
});

// @route   POST /api/products
// @desc    Create a new product (Admin)
router.post('/', async (req, res) => {
  try {
    const data = { ...req.body };

    // Support field aliases
    if (!data.name && data.title) {
      data.name = data.title;
    }
    if (!data.name) {
      data.name = 'New Product';
    }
    if (!data.category) {
      data.category = data.type || data.productType || 'General';
    }
    if (data.price === undefined || data.price === null || isNaN(Number(data.price))) {
      data.price = 0;
    } else {
      data.price = Number(data.price);
    }

    // Normalize images array
    if (Array.isArray(data.images)) {
      data.images = data.images.map(img => {
        if (typeof img === 'string') return { url: img.trim(), alt: '' };
        if (img && typeof img === 'object') return { url: (img.url || '').trim(), alt: (img.alt || '').trim() };
        return null;
      }).filter(img => img && img.url);

      const seen = new Set();
      data.images = data.images.filter(img => {
        if (seen.has(img.url)) return false;
        seen.add(img.url);
        return true;
      });

      if (data.images.length > 0) {
        data.image = data.images[0].url;
      }
    } else if (data.image && typeof data.image === 'string' && data.image.trim()) {
      data.images = [{ url: data.image.trim(), alt: '' }];
    }

    delete data.publishedAt;
    const newProduct = new Product(data);
    const savedProduct = await newProduct.save();
    res.status(201).json(formatProduct(savedProduct));
  } catch (error) {
    console.error('Error creating product');
    res.status(400).json({ message: 'Error creating product' });
  }
});

// =========================================================================
// BULK OPERATIONS (MUST BE DEFINED BEFORE /:id ROUTES)
// =========================================================================

// @route   POST /api/products/bulk-delete
// @desc    Bulk delete products (Admin)
router.post('/bulk-delete', async (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ message: 'Please provide an array of product IDs' });
    }
    const result = await Product.deleteMany({ _id: { $in: ids } });
    res.json({ success: true, message: `Successfully deleted ${result.deletedCount} products`, count: result.deletedCount });
  } catch (error) {
    res.status(500).json({ message: 'Error performing bulk product delete' });
  }
});

// @route   PUT /api/products/bulk-stock
// @desc    Bulk update stock quantities (Admin)
router.put('/bulk-stock', async (req, res) => {
  try {
    const { ids, quantity, operation } = req.body; // operation: 'set' | 'add'
    if (!Array.isArray(ids) || ids.length === 0 || quantity === undefined) {
      return res.status(400).json({ message: 'Please provide product IDs and quantity' });
    }

    const targetQty = Number(quantity);
    let updatedCount = 0;

    const products = await Product.find({ _id: { $in: ids } });
    for (const p of products) {
      const cur = Number(p.countInStock || 0);
      const newSt = operation === 'add' ? Math.max(0, cur + targetQty) : Math.max(0, targetQty);
      p.countInStock = newSt;
      await p.save();
      updatedCount++;

      // Trigger low stock / out of stock email alert to admin if stock <= 10
      if (newSt <= 10) {
        sendStockAlertNotification({ product: p, newStock: newSt }).catch(err => {
          console.error('Error sending stock alert notification on bulk stock update');
        });
      }
    }

    res.json({ success: true, message: `Updated stock for ${updatedCount} products`, count: updatedCount });
  } catch (error) {
    res.status(500).json({ message: 'Error updating bulk stock' });
  }
});

// @route   PUT /api/products/bulk-category
// @desc    Bulk update category / subcategory (Admin)
router.put('/bulk-category', async (req, res) => {
  try {
    const { ids, category, subcategory } = req.body;
    if (!Array.isArray(ids) || ids.length === 0 || !category) {
      return res.status(400).json({ message: 'Please provide product IDs and a category' });
    }
    const updateFields = { category };
    if (subcategory !== undefined) updateFields.subcategory = subcategory;

    const result = await Product.updateMany(
      { _id: { $in: ids } },
      { $set: updateFields }
    );
    res.json({ success: true, message: `Updated category for ${result.modifiedCount} products`, count: result.modifiedCount });
  } catch (error) {
    res.status(500).json({ message: 'Error updating bulk category' });
  }
});

// @route   ALL /api/products/sync-pricing
// @desc    Sync MongoDB products with exact website sale prices (22% OFF) and original strike prices (MRP)
router.all('/sync-pricing', async (req, res) => {
  try {
    const CANONICAL_PRICING = [
      // Oils
      { match: /groundnut oil/i, origPrice: 499, salePrice: 389 },
      { match: /sunflower oil/i, origPrice: 699, salePrice: 559 },
      { match: /sesame oil/i, origPrice: 147, salePrice: 115 },
      { match: /castor oil/i, origPrice: 147, salePrice: 112 },
      { match: /coconut oil/i, origPrice: 223, salePrice: 174 },

      // Ghee & Honey
      { match: /buffalo ghee/i, origPrice: 3060, salePrice: 2387 },
      { match: /cow ghee/i, origPrice: 2810, salePrice: 2192 },
      { match: /natural honey|raw wild honey/i, origPrice: 810, salePrice: 632 },

      // Cooking Essentials
      { match: /besan/i, origPrice: 140, salePrice: 109 },

      // Spices & Powders
      { match: /garam masala/i, origPrice: 59, salePrice: 46 },
      { match: /coriander/i, origPrice: 39, salePrice: 30 },
      { match: /chana dal|pappula podi/i, origPrice: 79, salePrice: 62 },
      { match: /garlic powder|vellul/i, origPrice: 79, salePrice: 62 },
      { match: /kobbari karam/i, origPrice: 79, salePrice: 62 },
      { match: /nalla karam/i, origPrice: 79, salePrice: 62 },
      { match: /karivepaku/i, origPrice: 79, salePrice: 62 },
      { match: /chilli.*soft|soft.*chilli|chilli.*powder.*soft/i, origPrice: 699, salePrice: 545 },

      // Dry Fruits
      { match: /almond|badam/i, origPrice: 365, salePrice: 285 },
      { match: /cashew|kaju/i, origPrice: 422, salePrice: 329 },
      { match: /fig|anjeer/i, origPrice: 609, salePrice: 475 },
      { match: /pistachio|pista/i, origPrice: 505, salePrice: 394 },
      { match: /walnut|akhrot/i, origPrice: 499, salePrice: 389 },
      { match: /raisin|kishmish/i, origPrice: 241, salePrice: 188 },
      { match: /date|khajoor/i, origPrice: 328, salePrice: 256 },

      // Seeds
      { match: /flax/i, origPrice: 191, salePrice: 149 },
      { match: /chia/i, origPrice: 242, salePrice: 189 },
      { match: /pumpkin/i, origPrice: 287, salePrice: 224 },
      { match: /sunflower seed/i, origPrice: 250, salePrice: 195 },
      { match: /watermelon/i, origPrice: 288, salePrice: 225 },
      { match: /sabja|basil seed/i, origPrice: 242, salePrice: 189 },
      { match: /sesame seed|til seed/i, origPrice: 230, salePrice: 179 },

      // Cooking Essentials & Spices
      { match: /besan/i, origPrice: 140, salePrice: 109 },
      { match: /chilli\s*powder/i, origPrice: 896, salePrice: 699 },
      { match: /coriander/i, origPrice: 76, salePrice: 59 },
      { match: /garam\s*masala/i, origPrice: 50, salePrice: 39 },
      { match: /pappula\s*podi|chana\s*dal/i, origPrice: 101, salePrice: 79 },
      { match: /kobbari/i, origPrice: 101, salePrice: 79 },
      { match: /nalla\s*karam/i, origPrice: 101, salePrice: 79 },
      { match: /garlic.*karam|vellulli/i, origPrice: 101, salePrice: 79 },
      { match: /karivepaku/i, origPrice: 101, salePrice: 79 }
    ];

    const allProducts = await Product.find({});
    let updatedCount = 0;
    const details = [];

    for (const p of allProducts) {
      const pName = (p.name || p.title || '').trim();
      const pHandle = (p.handle || '').trim();

      const matchedRule = CANONICAL_PRICING.find(r => r.match.test(pName) || r.match.test(pHandle));
      let orig = 0;
      let sale = 0;

      if (matchedRule) {
        orig = matchedRule.origPrice;
        sale = matchedRule.salePrice;
      } else {
        orig = Number(p.originalPrice || p.price || 100);
        sale = Math.round(orig * 0.78);
      }

      p.originalPrice = orig;
      p.price = sale;
      await p.save();
      updatedCount++;
      details.push({ handle: p.handle, name: p.name, originalPrice: orig, salePrice: sale, discount: '22% OFF' });
    }

    try {
      const Faq = require('../models/Faq');
      const FAQ_DATA = require('../data/faqData');
      const { invalidateFaqCache } = require('../utils/chatEngine');
      await Faq.deleteMany({});
      await Faq.insertMany(FAQ_DATA.map((item, idx) => ({ ...item, isPublished: true, order: item.order || idx + 1 })));
      if (typeof invalidateFaqCache === 'function') invalidateFaqCache();
    } catch(e) {
      console.warn('FAQ sync warning');
    }

    res.json({
      success: true,
      message: `🎉 Successfully updated ${updatedCount} products with exact website sale & strike prices!`,
      updatedCount,
      products: details
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error syncing product prices' });
  }
});

// @route   PUT /api/products/bulk-status
// @desc    Bulk update status (Active, Draft, Archived) (Admin)
router.put('/bulk-status', async (req, res) => {
  try {
    const { ids, status } = req.body;
    if (!Array.isArray(ids) || ids.length === 0 || !['active','draft','archived'].includes(String(status).toLowerCase())) {
      return res.status(400).json({ message: 'Please provide product IDs and a status' });
    }
    const goingLive = String(status).toLowerCase() === 'active';
    await Product.updateMany(
      { _id: { $in: ids }, publishedAt: null, status: goingLive ? { $ne: 'active' } : 'active' },
      { $set: { publishedAt: goingLive ? new Date() : new Date(0) } }
    );
    const result = await Product.updateMany(
      { _id: { $in: ids } },
      { $set: { status } }
    );
    res.json({ success: true, message: `Updated status to "${status}" for ${result.modifiedCount} products`, count: result.modifiedCount });
  } catch (error) {
    res.status(500).json({ message: 'Error updating bulk status' });
  }
});

// =========================================================================
// PARAMETERIZED /:id ROUTES
// =========================================================================

// @route   PUT /api/products/:id
// @desc    Update an existing product (Admin)
router.put('/:id', async (req, res) => {
  try {
    const rawId = (req.params.id || '').trim();
    if (!rawId) {
      return res.status(400).json({ success: false, message: 'Product ID required' });
    }

    let product = null;
    if (rawId.match(/^[0-9a-fA-F]{24}$/)) {
      product = await Product.findById(rawId);
    }
    if (!product) {
      product = await Product.findOne({
        $or: [
          { handle: rawId },
          { slug: rawId },
          { id: rawId }
        ]
      });
    }

    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    const data = req.body;

    if (data.name !== undefined && data.name.trim()) {
      product.name = data.name.trim();
      product.title = data.name.trim();
    } else if (data.title !== undefined && data.title.trim()) {
      product.name = data.title.trim();
      product.title = data.title.trim();
    }

    if (data.handle !== undefined && data.handle.trim()) {
      product.handle = data.handle.trim();
      product.slug = data.handle.trim();
    }
    if (data.category !== undefined && data.category.trim()) product.category = data.category.trim();
    if (data.subcategory !== undefined) product.subcategory = data.subcategory.trim();
    if (data.brand !== undefined) product.brand = data.brand.trim();
    if (data.unit !== undefined) product.unit = data.unit.trim();
    if (data.description !== undefined) product.description = data.description.trim();
    if (data.status !== undefined) product.status = data.status.trim();
    if (data.isFeatured !== undefined) product.isFeatured = Boolean(data.isFeatured);

    if (data.countInStock !== undefined && !isNaN(Number(data.countInStock))) {
      product.countInStock = Math.max(0, Number(data.countInStock));
    }

    // Selling Price and Original/MRP Price
    if (data.price !== undefined && !isNaN(Number(data.price))) {
      product.price = Number(data.price);
    }
    if (data.originalPrice !== undefined && !isNaN(Number(data.originalPrice))) {
      product.originalPrice = Number(data.originalPrice);
    }
    if (data.compareAtPrice !== undefined && !isNaN(Number(data.compareAtPrice))) {
      product.compareAtPrice = Number(data.compareAtPrice);
      if (!product.originalPrice) product.originalPrice = Number(data.compareAtPrice);
    }

    // Media & Images
    if (Array.isArray(data.images) && data.images.length > 0) {
      product.images = data.images.map(img => {
        if (typeof img === 'string') return { url: img.trim(), alt: product.name };
        if (img && typeof img === 'object') return { url: (img.url || '').trim(), alt: (img.alt || product.name).trim() };
        return null;
      }).filter(img => img && img.url);

      if (product.images.length > 0) {
        product.image = product.images[0].url;
      }
    } else if (data.image && typeof data.image === 'string' && data.image.trim()) {
      product.image = data.image.trim();
      product.images = [{ url: data.image.trim(), alt: product.name }];
    }

    const saved = await product.save();
    const formatted = formatProduct(saved);
    return res.status(200).json({ success: true, message: 'Product updated successfully', ...formatted, product: formatted });
  } catch (error) {
    console.error('Error updating product');
    return res.status(500).json({ success: false, message: 'Error updating product' });
  }
});

// @route   PATCH /api/products/:id
// @desc    Patch an existing product (Admin)
router.patch('/:id', async (req, res) => {
  try {
    const rawId = (req.params.id || '').trim();
    if (!rawId) {
      return res.status(400).json({ success: false, message: 'Product ID required' });
    }

    let product = null;
    if (rawId.match(/^[0-9a-fA-F]{24}$/)) {
      product = await Product.findById(rawId);
    }
    if (!product) {
      product = await Product.findOne({
        $or: [
          { handle: rawId },
          { slug: rawId },
          { id: rawId }
        ]
      });
    }

    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    const data = req.body;
    const numbers = ['price', 'originalPrice', 'countInStock'];
    const labels = ['name', 'unit', 'category'];
    if (!data || ![...numbers, ...labels].some(field => data[field] !== undefined) ||
        numbers.some(field => data[field] !== undefined && (!['number','string'].includes(typeof data[field]) ||
          !String(data[field]).trim() || !Number.isFinite(Number(data[field])) || Number(data[field]) < 0)) ||
        labels.some(field => data[field] !== undefined && (typeof data[field] !== 'string' || !data[field].trim()))) {
      return res.status(400).json({ message: 'Invalid product update' });
    }
    if (data.price !== undefined && !isNaN(Number(data.price))) {
      product.price = Number(data.price);
    }
    if (data.originalPrice !== undefined && !isNaN(Number(data.originalPrice))) {
      product.originalPrice = Number(data.originalPrice);
    }
    if (data.countInStock !== undefined && !isNaN(Number(data.countInStock))) {
      product.countInStock = Math.max(0, Number(data.countInStock));
    }
    if (data.name !== undefined) product.name = data.name.trim();
    if (data.unit !== undefined) product.unit = data.unit.trim();
    if (data.category !== undefined) product.category = data.category.trim();

    const saved = await product.save();
    const formatted = formatProduct(saved);
    return res.status(200).json({ success: true, message: 'Product patched successfully', ...formatted, product: formatted });
  } catch (error) {
    return res.status(503).json({ success: false, message: 'Could not update product' });
  }
});

// @route   DELETE /api/products/:id
// @desc    Delete a product (Admin)
router.delete('/:id', async (req, res) => {
  try {
    const rawId = (req.params.id || '').trim();
    if (!rawId) {
      return res.status(400).json({ success: false, message: 'Product ID required' });
    }

    let product = null;
    if (rawId.match(/^[0-9a-fA-F]{24}$/)) {
      product = await Product.findById(rawId);
    }
    if (!product) {
      product = await Product.findOne({
        $or: [
          { handle: rawId },
          { slug: rawId },
          { id: rawId }
        ]
      });
    }

    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    await Product.deleteOne({ _id: product._id });
    return res.status(200).json({ success: true, message: 'Product deleted successfully' });
  } catch (error) {
    console.error('Error deleting product');
    return res.status(500).json({ success: false, message: 'Error deleting product' });
  }
});

// @route   GET /api/products/:id/reviews
// @desc    Get all reviews for a product
router.get('/:id/reviews', async (req, res) => {
  try {
    const rawId = (req.params.id || '').trim();
    let product = null;

    if (rawId.match(/^[0-9a-fA-F]{24}$/)) {
      product = await Product.findById(rawId);
    }
    if (!product && rawId) {
      const cleanSlug = rawId.replace(/-/g, ' ').trim();
      product = await Product.findOne({ name: { $regex: cleanSlug, $options: 'i' } });
    }

    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    const reviews = (product.reviews && product.reviews.length > 0) ? product.reviews : [];
    res.json({
      success: true,
      productId: product._id,
      rating: product.rating || 0,
      numReviews: (product.reviews && product.reviews.length > 0) ? product.reviews.length : 0,
      reviews
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error fetching reviews' });
  }
});

// @route   POST /api/products/:id/reviews
// @desc    Create a new review for a product
router.post('/:id/reviews', require('../utils/rateLimit').limitRequests({ max: 20, windowMs: 15 * 60000, extra: { success: false } }), async (req, res) => {
  try {
    const { name, rating, title, comment } = req.body;
    const rawId = (req.params.id || '').trim();

    if (!rating || !comment || !name) {
      return res.status(400).json({
        success: false,
        message: 'Please provide name, star rating, and review description'
      });
    }
    if ([name, comment, title || ''].some(value => typeof value !== 'string') || name.length > 100 || comment.length > 2000 || (title || '').length > 150 ||
        !(Number(rating) >= 1 && Number(rating) <= 5)) {
      return res.status(400).json({ success: false, message: 'Please check the review details and try again.' });
    }

    let product = null;
    if (rawId.match(/^[0-9a-fA-F]{24}$/)) {
      product = await Product.findById(rawId);
    }
    if (!product && rawId) {
      const cleanSlug = rawId.replace(/-/g, ' ').trim();
      product = await Product.findOne({ name: { $regex: cleanSlug, $options: 'i' } });
    }

    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    const newReview = {
      name: name.trim(),
      rating: Number(rating),
      title: (title || '').trim() || `${Number(rating)} Star Rating`,
      comment: comment.trim(),
      createdAt: new Date()
    };

    if (!Array.isArray(product.reviews)) {
      product.reviews = [];
    }

    product.reviews.unshift(newReview);
    product.numReviews = product.reviews.length;
    
    // Recalculate average rating
    const totalRating = product.reviews.reduce((acc, item) => item.rating + acc, 0);
    product.rating = Math.round((totalRating / product.reviews.length) * 10) / 10;

    await product.save();

    res.status(201).json({
      success: true,
      message: '🎉 Review submitted successfully! Thank you for your feedback.',
      review: newReview,
      product: {
        _id: product._id,
        rating: product.rating,
        numReviews: product.numReviews,
        reviews: product.reviews
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error adding review' });
  }
});

module.exports = router;
