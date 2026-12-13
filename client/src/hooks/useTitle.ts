import { useEffect } from 'react';

export const SITE_TITLE = 'NearBuzz — events near you';

/** Names the browser tab after the page. Without a title, just the site's name. */
export function useTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} · NearBuzz` : SITE_TITLE;
  }, [title]);
}
