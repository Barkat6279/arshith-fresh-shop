// Review pictures come from anyone, so each one is checked and saved again as a small JPEG.
// Saving it again also removes hidden details such as the place where the photo was taken.
const sharp = require('sharp');
const MAX_PICTURES = 4;
const DATA_PICTURE = /^data:image\/(?:jpeg|jpg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/;

class PictureError extends Error {}

// `saved` holds the pictures already on this review; those stay exactly as they are.
async function cleanReviewPictures(images, saved = []) {
  if (!Array.isArray(images)) return [];
  const wanted = images.filter(image => typeof image === 'string' && image.trim()).map(image => image.trim());
  if (wanted.length > MAX_PICTURES) throw new PictureError(`Please add no more than ${MAX_PICTURES} photos.`);
  const result = [];
  for (const image of wanted) {
    const kept = saved.find(item => item === image || (item.startsWith('/') && image.endsWith(item)));
    if (kept) { result.push(kept); continue; }
    const match = DATA_PICTURE.exec(image);
    if (!match) throw new PictureError('Only JPG, PNG and WebP photos can be added.');
    try {
      const small = await sharp(Buffer.from(match[1], 'base64'), { limitInputPixels: 30e6 })
        .rotate().resize(1000, 1000, { fit: 'inside', withoutEnlargement: true })
        .flatten({ background: '#ffffff' }).jpeg({ quality: 78 }).toBuffer();
      result.push('data:image/jpeg;base64,' + small.toString('base64'));
    } catch { throw new PictureError('One of the photos could not be read. Please choose another photo.'); }
  }
  return result;
}
module.exports = { cleanReviewPictures, PictureError, MAX_PICTURES };
