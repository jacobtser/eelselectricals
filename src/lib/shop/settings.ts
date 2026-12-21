/**
 * Shop settings the owner still has to decide. Anything left as null stays hidden on the site,
 * so nothing is promised to customers before it is agreed.
 */

/** Order value in GHS above which Greater Accra delivery is free. The blueprint suggests 500. */
export const FREE_DELIVERY_THRESHOLD: number | null = null;

/** Name of the browser event fired when something is added to the cart (opens the mini cart). */
export const CART_ADDED_EVENT = "eels:cart-added";
