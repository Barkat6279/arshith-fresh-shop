const { validateBangaloreDelivery } = require('./bangaloreLocation');
function calculateDeliveryFee(subtotal, location = {}, settings) {
  if (!subtotal || subtotal <= 0) {
    return { charge: 0, region: 'None', isServiceable: true, reason: 'Zero cart subtotal' };
  }

  const hasLocationInput = Boolean(
    (location.city && String(location.city).trim()) ||
    (location.state && String(location.state).trim()) ||
    (location.pincode || location.pinCode || location.postalCode)
  );

  if (hasLocationInput) {
    const locCheck = validateBangaloreDelivery(location);
    if (!locCheck.valid) {
      return {
        charge: 0,
        region: 'Unavailable',
        isServiceable: false,
        reason: locCheck.message
      };
    }
  }

  if (settings.isFreeShippingForAll) {
    return { charge: 0, region: 'Bangalore', isServiceable: true, reason: '100% Free delivery active across Bangalore' };
  }

  const freeThreshold = Number(settings.freeShippingThreshold !== undefined ? settings.freeShippingThreshold : 2000);
  if (subtotal >= freeThreshold) {
    return {
      charge: 0,
      region: 'Bangalore',
      isServiceable: true,
      reason: `Order of ₹${subtotal.toLocaleString('en-IN')} qualifies for FREE Delivery in Bangalore (above ₹${freeThreshold.toLocaleString('en-IN')})`
    };
  }

  const charge = Number(settings.bangaloreCharge !== undefined ? settings.bangaloreCharge : 50);
  return {
    charge,
    region: 'Bangalore',
    isServiceable: true,
    reason: `Flat ₹${charge} delivery fee for Bangalore`
  };
}


module.exports = { calculateDeliveryFee };
