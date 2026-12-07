import * as React from 'react';
import { useNavigate } from 'react-router';

/**
 * Intercepts clicks on the core console YAML editor cancel button (#cancel)
 * and navigates back instead of the default behavior.
 */
export const useResourceYAMLEditorCancelNavigation = (
  cancelRedirectURL?: string
): void => {
  const navigate = useNavigate();

  React.useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (target.closest('#cancel')) {
        event.preventDefault();
        event.stopPropagation();
        if (cancelRedirectURL) {
          navigate(cancelRedirectURL);
        } else {
          navigate(-1);
        }
      }
    };

    document.addEventListener('click', handleClick, true);
    return () => document.removeEventListener('click', handleClick, true);
  }, [cancelRedirectURL, navigate]);
};
