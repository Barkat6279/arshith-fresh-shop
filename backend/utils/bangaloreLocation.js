const EXTRA_BANGALORE_PINCODES = new Set(['562107', '562110', '562114']);

/**
 * Checks whether a 6-digit PIN code belongs to Bangalore (560xxx or Bangalore outskirts).
 */
function isBangalorePincode(pincode = '') {
  const pin = String(pincode || '').trim().replace(/[^0-9]/g, '');
  if (!/^[1-9][0-9]{5}$/.test(pin)) return false;
  return pin.startsWith('560') || EXTRA_BANGALORE_PINCODES.has(pin);
}

/**
 * Checks whether a city string represents Bangalore / Bengaluru.
 */
function isBangaloreCity(city = '') {
  const clean = String(city || '').trim().toLowerCase();
  if (!clean) return false;
  return clean.includes('bangalore') || clean.includes('bengaluru');
}

/**
 * Checks whether a state string is Karnataka.
 */
function isKarnatakaState(state = '') {
  const clean = String(state || '').trim().toLowerCase();
  if (!clean) return false;
  return clean === 'karnataka' || clean.includes('karnataka');
}

/**
 * Validates that a delivery address/location is within Bangalore only.
 * Any provided field (state, city, pincode) that contradicts Bangalore fails validation.
 */
function validateBangaloreDelivery(location = {}) {
  const state = String(location.state || '').trim();
  const city = String(location.city || '').trim();
  const rawPin = String(location.pincode || location.pinCode || location.postalCode || '').trim();
  const cleanPin = rawPin.replace(/[^0-9]/g, '');

  if (state && !isKarnatakaState(state)) {
    return {
      valid: false,
      message: 'We currently deliver orders only in Bangalore (Bengaluru), Karnataka.'
    };
  }

  if (city && !isBangaloreCity(city)) {
    return {
      valid: false,
      message: 'Orders are delivered in Bangalore (Bengaluru) only. Please enter a Bangalore delivery address.'
    };
  }

  if (rawPin && !isBangalorePincode(cleanPin)) {
    return {
      valid: false,
      message: 'Delivery is available only for Bangalore PIN codes (560xxx).'
    };
  }

  if (!city && !cleanPin) {
    return {
      valid: false,
      message: 'Please provide a Bangalore city or 6-digit Bangalore PIN code (560xxx).'
    };
  }

  return { valid: true, message: 'Bangalore delivery available.' };
}

module.exports = {
  isBangalorePincode,
  isBangaloreCity,
  isKarnatakaState,
  validateBangaloreDelivery
};
