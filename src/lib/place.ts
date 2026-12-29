import type { Location } from 'react-router'

/**
 * The name under which the scroll position of a page is kept. An address that is opened directly
 * always has the key "default", so without its path the next one would open in the same place.
 */
export const placeOf = ({ key, pathname }: Location) => (key === 'default' ? pathname : key)
