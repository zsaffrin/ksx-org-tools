import { createContext, FC, ReactNode, useEffect, useState } from 'react';
import { AppStateContextType } from '../@types/AppState';
import useUrlParams from '../hooks/useUrlParams';

const AppStateContext = createContext<AppStateContextType | null>(null);

const storageKey = (domainName: string) => `ksx:unpackaged:${domainName}`;

const readStoredUnpackaged = (domainName?: string | null) => {
  if (!domainName) return null;
  try {
    const stored = localStorage.getItem(storageKey(domainName));
    return stored == null ? null : stored == 'true';
  } catch {
    return null;
  }
};

const writeStoredUnpackaged = (domainName: string | null | undefined, val: boolean) => {
  if (!domainName) return;
  try {
    localStorage.setItem(storageKey(domainName), String(val));
  } catch {
    // storage unavailable; the mode just won't persist
  }
};

const AppStateProvider: FC<{
  children: ReactNode,
}> = ({ children }) => {
  const { domainName, namespaceHint } = useUrlParams();
  const [isUnpackagedOrg, setIsUnpackagedOrg] = useState<boolean>(false);
  const [showCopyLinks, setShowCopyLinks] = useState<boolean>(false);

  // Resolve mode per org: a namespaced URL proves the package is installed,
  // otherwise use the user's remembered choice, then any unpackaged hint.
  useEffect(() => {
    if (!domainName) return;
    if (namespaceHint == 'packaged') {
      setIsUnpackagedOrg(false);
      return;
    }
    const stored = readStoredUnpackaged(domainName);
    setIsUnpackagedOrg(stored ?? namespaceHint == 'unpackaged');
  }, [domainName, namespaceHint]);

  const toggleUnpackagedOrg = (val?: boolean) => {
    const next = typeof val == 'boolean' ? val : !isUnpackagedOrg;
    setIsUnpackagedOrg(next);
    writeStoredUnpackaged(domainName, next);
  };

  const toggleShowCopyLinks = (val?: boolean) => {
    setShowCopyLinks(typeof val == 'boolean' ? val : !showCopyLinks);
  };

  return (
    <AppStateContext.Provider value={{
      isUnpackagedOrg,
      toggleUnpackagedOrg,
      showCopyLinks,
      toggleShowCopyLinks,
    }}>
      {children}
    </AppStateContext.Provider>
  );
};

export {
  AppStateContext,
  AppStateProvider,
};
