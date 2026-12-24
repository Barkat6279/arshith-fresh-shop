const express = require('express');
const router = express.Router();
const { requireUser } = require('../utils/sessionAuth');
router.use((req, res, next) => {
  if (req.method === 'GET' && req.path === '/active') return next();
  return requireUser(true)(req, res, next);
});
const Banner = require('../models/Banner');
const Coupon = require('../models/Coupon');

// The store must never show a promo code that checkout would refuse.
async function codeWorks(code) {
  return !!code && !!(await Coupon.exists({ code: String(code).trim().toUpperCase(), ...Coupon.usable() }));
}
// Tells the admin page when a live banner's code is not a usable discount.
const codeMissing = async banner => !!(banner.isActive && banner.couponCode) && !(await codeWorks(banner.couponCode).catch(() => true));


// const bannerTypes = ['homepage_festive', 'popup_festive', 'homepage_regular','popup_regular'];
// const bannerTypes=  ['homepage_festive', 'popup_festive',  'homepage_regualar', 'popup_regualar'];


// @route GET/api/banners

// Default initial banner data
const defaultBannerData = {
  title: 'Festive Offers Are Here!',
  subtitle: 'Celebrate More. Save More. Shop Your Favorites.',
  badgeText: 'Grand Festive Celebration',
  discountText: 'UP TO 40% OFF',
  couponCode: 'FESTIVE40',
  buttonText: 'SHOP NOW',
  buttonLink: 'pages/collections.html?category=all',
  image: 'assets/images/festive-dussehra-banner.jpg',
  bannerType: 'homepage_festive',
  isActive: false,
  showPopupModal: false,
  deal1Title: '20% OFF on Fresh Fruits',
  deal1Sub: 'Almonds, Cashews & Native Organic Fruits',
  deal1Badge: '20% OFF',
  deal1Link: 'pages/categories/dry-fruits-nuts.html',
  deal1Image: 'https://cdn.shopify.com/s/files/1/0858/0772/6869/collections/seeds_dry_fruits_nuts_webp_200x200_crop_center.jpg?v=1746963459',
  deal2Title: '30% OFF on Vegetables',
  deal2Sub: 'Farm Vegetables & Pure Cooking Essentials',
  deal2Badge: '30% OFF',
  deal2Link: 'pages/categories/cooking-essentials.html',
  deal2Image: 'https://cdn.shopify.com/s/files/1/0858/0772/6869/collections/groceries_200x200_crop_center.jpg?v=1746965740',
  deal3Title: '40% OFF on Combo Offers',
  deal3Sub: 'A2 Bilona Ghee + Wood-Pressed Oils Hamper',
  deal3Badge: '40% OFF',
  deal3Link: 'pages/collections.html?category=all',
  deal3Image: 'https://cdn.shopify.com/s/files/1/0858/0772/6869/collections/ghee_1_200x200_crop_center.jpg?v=1746964905'
};

// @route  GET /api/banners/:id
// @desc  Get a specific banner by ID

 //  router.get('/:id', async (req,res) => {
  //  try {
  //   const banner = await Banner.findById(req.params.id);}}})})

// @route   GET /api/banners
// @desc    Get all banners
router.get('/', async (req, res) => {
  try {
    const banners = await Banner.find({}).sort({ updatedAt: -1, createdAt: -1 });
    // If no banner exists, seed the default banner
    if (banners.length === 0) {
      const seeded = await Banner.create(defaultBannerData);
      return res.json([seeded]);
    }
    res.json(banners);
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error retrieving banners', error: error.message });
  }
});

function sanitizeBanner(b) {
  if (!b) return b;
  const doc = b.toObject ? b.toObject() : { ...b };
  const fixUrl = (url, fallback) => {
    if (!url) return fallback;
    if (url.includes('arshithfresh.com/cdn/shop/')) {
      return url.replace('https://arshithfresh.com/cdn/shop/', 'https://cdn.shopify.com/s/files/1/0858/0772/6869/');
    }
    return url;
  };
  doc.deal1Image = fixUrl(doc.deal1Image, defaultBannerData.deal1Image);
  doc.deal2Image = fixUrl(doc.deal2Image, defaultBannerData.deal2Image);
  doc.deal3Image = fixUrl(doc.deal3Image, defaultBannerData.deal3Image);
  return doc;
}

// @route   GET /api/banners/active
// @desc    Get the current active banner for Homepage & Festive Popup
router.get('/active', async (req, res) => {
  try {
    const activeBanner = await Banner.findOne({ isActive: true }).sort({ updatedAt: -1 });
    if (!activeBanner) {
      return res.json({ success: true, banner: null });
    }
    const banner = sanitizeBanner(activeBanner);
    if (!(await codeWorks(banner.couponCode))) banner.couponCode = '';
    res.json({ success: true, banner });
  } catch (error) {
    console.error('Error fetching active banner:', error);
    res.json({ success: true, banner: null });
  }
});

// @route   POST /api/banners
// @desc    Create a new banner (Admin)
router.post('/', async (req, res) => {
  try {
    const data = { ...req.body };
    if (!data.title || !data.title.trim()) {
      return res.status(400).json({ success: false, message: 'Banner title is required' });
    }

    // If set to active, deactivate others of same bannerType
    if (data.isActive) {
      await Banner.updateMany({ bannerType: data.bannerType || 'homepage_festive' }, { isActive: false });
    }

    const banner = new Banner(data);
    const saved = await banner.save();
    console.log(`✅ Saved new banner to MongoDB: "${saved.title}" (ID: ${saved._id})`);
    res.status(201).json({ success: true, banner: saved, codeMissing: await codeMissing(saved) });
  } catch (error) {
    console.error('❌ Error creating banner:', error.message);
    res.status(400).json({ success: false, message: 'Error creating banner', error: error.message });
  }
});

// @route   PUT /api/banners/:id
// @desc    Update an existing banner (Admin)
 // @desc update an existing banner (Admin)
 // @route  put / api / banners / : id 
 // @ts- check the async function for updating a banner by it s id 
 // migrating the code to the new version of the bannerRoutes.js file and the 

router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const data = { ...req.body };

    if (data.isActive) {
      await Banner.updateMany({ _id: { $ne: id }, bannerType: data.bannerType || 'homepage_festive' }, { isActive: false });
    }

    const updated = await Banner.findByIdAndUpdate(id, data, { returnDocument: 'after', runValidators: true });
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Banner not found' });
    }

    console.log(`✅ Updated banner in MongoDB: "${updated.title}" (ID: ${updated._id})`);
    res.json({ success: true, banner: updated, codeMissing: await codeMissing(updated) });
  } catch (error) {
    console.error('❌ Error updating banner:', error.message);
    res.status(400).json({ success: false, message: 'Error updating banner', error: error.message });
  }
});

// @route   PATCH /api/banners/:id/toggle
// @desc    Toggle banner active status
router.patch('/:id/toggle', async (req, res) => {
  try {
    const { id } = req.params;
    const banner = await Banner.findById(id);
    if (!banner) {
      return res.status(404).json({ success: false, message: 'Banner not found' });
    }

    const newStatus = !banner.isActive;
    if (newStatus) {
      await Banner.updateMany({ _id: { $ne: id }, bannerType: banner.bannerType }, { isActive: false });
    }
    banner.isActive = newStatus;
    await banner.save();

    res.json({ success: true, banner, codeMissing: await codeMissing(banner) });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error toggling banner status', error: error.message });
  }
});

// @route   DELETE /api/banners/:id
// @desc    Delete a banner (Admin)
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await Banner.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Banner not found' });
    }
    console.log(`🗑️ Deleted banner: "${deleted.title}" (ID: ${deleted._id})`);
    res.json({ success: true, message: 'Banner deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error deleting banner', error: error.message });
  }
});

module.exports = router;
