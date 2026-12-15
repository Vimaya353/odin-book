import crypto from 'node:crypto';

// Profile picture: the user's own URL, or a Gravatar made from their email
export function avatarFor(user) {
  if (user.avatarUrl) return user.avatarUrl;
  const hash = crypto
    .createHash('sha256')
    .update(user.email.trim().toLowerCase())
    .digest('hex');
  return `https://gravatar.com/avatar/${hash}?s=160&d=identicon`;
}

// Only allow http and https links (blocks dangerous things like javascript:)
export function cleanUrl(value) {
  try {
    const url = new URL(String(value || '').trim());
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

// Send the user back to the page they came from (same website only)
export function goBack(req, res, fallback = '/') {
  try {
    const url = new URL(req.get('Referrer'));
    if (url.host === req.get('host')) {
      return res.redirect(url.pathname + url.search);
    }
  } catch {
    // no referrer, use the fallback
  }
  res.redirect(fallback);
}

// Turn "12" into 12. Anything else becomes a 404 page
export function toId(value) {
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
    throw notFound();
  }
  return id;
}

export function notFound() {
  const err = new Error('Page not found');
  err.status = 404;
  return err;
}

// Everything a post needs to be displayed: author, comments and likes
export const postInclude = {
  author: true,
  likes: true,
  comments: { include: { author: true }, orderBy: { createdAt: 'asc' } },
};