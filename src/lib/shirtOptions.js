// Which extras a shirt can be ordered with.
//
// Israeli Premier League shirts come in one version and without league
// patches, and retro shirts are made in the fan version only. The product page
// and quick add both ask here, so a shirt cannot offer an option in one and not
// the other.

// Clubs used when a shirt has no league filled in. A shirt whose league is set
// goes by its league: an Israeli club's Champions League shirt is not a
// Premier League one.
const ISRAELI_LEAGUE_CLUBS = ['ביתר ירושלים', 'הפועל באר שבע', 'הפועל חיפה', 'הפועל פתח תקווה', 'הפועל תל אביב', 'מכבי חיפה', 'מכבי תל אביב'];

export function isIsraeliLeagueShirt(shirt) {
  const league = String(shirt?.league || '').trim();
  if (league) return league === 'ליגת העל';
  return ISRAELI_LEAGUE_CLUBS.includes(String(shirt?.club || '').trim());
}

export const allowsPlayerVersion = (shirt) => !shirt?.is_retro && !isIsraeliLeagueShirt(shirt);

export const allowsPatches = (shirt) => !isIsraeliLeagueShirt(shirt);

// Long sleeves and matching shorts: neither for Israeli league shirts, and
// neither for retro. A retro shirt reproduces a shirt that was worn, in the
// cut it was worn in, so there is no long-sleeved version of it to order and
// no matching shorts made to go with it.
export const allowsLongSleeve = (shirt) => !shirt?.is_retro && !isIsraeliLeagueShirt(shirt);
export const allowsShorts = (shirt) => !shirt?.is_retro && !isIsraeliLeagueShirt(shirt);

// A kids kit (src/lib/kidsKit.js) is made to order as a shirt-and-shorts set,
// and two kinds of shirt cannot be had that way: a retro design, which is only
// made in adult sizes, and a shirt held in Israel, where the stock is the
// product and the stock is adult.
//
// The stock check reads the size map directly rather than going through
// ShippingBadge, which is a component: what may be ordered is a fact about the
// shirt, and belongs with the other rules here.
export const allowsKids = (shirt) => {
  // The owner can say it outright for a given shirt (admin: kids_option).
  if (shirt?.kids_option === 'no') return false;
  if (shirt?.kids_option === 'yes') return true;
  if (shirt?.is_retro) return false;
  const stock = shirt?.local_stock_sizes;
  const inIsrael = stock && typeof stock === 'object' && Object.values(stock).some(q => Number(q) > 0);
  return !inIsrael;
};
