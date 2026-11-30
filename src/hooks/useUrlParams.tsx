import useCurrentTab from './useCurrentTab';

interface OneUrlBlobData {
  componentDef?: string | null,
  attributes?: {
    address?: string | null,
  } | null,
  state?: string | null,
}

interface ApexArgs {
  [key: string]: string | null,
}

interface ParamData {
  apexArgs?: ApexArgs | null,
  apexPage?: string | null,
  baseUrl?: string | null,
  domain?: string | null,
  domainName?: string | null,
  homeUrl?: string | null,
  isSandbox?: boolean | null,
  isSupportedDomain?: boolean | null,
  namespaceHint?: NamespaceHint | null,
  orgKind?: string | null,
  oneBlob?: string | null,
  oneBlobDecoded?: OneUrlBlobData | null,
  pageType?: string | null,
  pageName?: string | null,
  protocol?: string | null,
  recordId?: string | null,
  sObject?: string | null,
  url?: string | null,
  vfNamespace?: string | null,
};

type NamespaceHint = 'packaged' | 'unpackaged';

const PACKAGE_NAMESPACE = 'kimbleone';

// Enhanced-domain segment after the My Domain name, e.g. mydomain--sbx.sandbox.lightning.force.com
const orgKindSegments: string[] = [
  'sandbox',
  'develop',
  'scratch',
  'demo',
  'patch',
  'trailblaze',
];

const supportedDomains: string[] = [
  '.my.salesforce.com',
  '.force.com',
  '.salesforce-setup.com',
];

const isSupportedDomain = (domain: string) => supportedDomains.reduce((acc, d) => (
  acc || domain.endsWith(d)
), false as boolean);

const getOrgKind = (domain: string) => {
  const segment = domain.split('.')[1];
  return orgKindSegments.includes(segment) ? segment : null;
};

const isVfDomain = (domain: string) => domain.includes('.vf.force.com');

// VF hosts look like {domainName}--{namespace}[.orgKind].vf.force.com, where
// namespace is 'kimbleone' for packaged pages and 'c' for unpackaged/local pages.
const getVfNamespace = (domain: string) => {
  if (!isVfDomain(domain)) return null;
  const firstLabel = domain.split('.')[0];
  const sepIndex = firstLabel.lastIndexOf('--');
  return sepIndex > 0 ? firstLabel.slice(sepIndex + 2).toLowerCase() : null;
};

const getDomainNameFromDomain = (domain: string) => {
  const firstLabel = domain.split('.')[0];

  // Strip only the trailing --{namespace} from VF hosts so sandbox names survive
  if (isVfDomain(domain)) {
    const sepIndex = firstLabel.lastIndexOf('--');
    if (sepIndex > 0) return firstLabel.slice(0, sepIndex);
  }

  return firstLabel;
};

const hasPackageNamespace = (val?: string | null) => (
  !!val && val.toLowerCase().startsWith(`${PACKAGE_NAMESPACE}__`)
);

const getNamespaceHint = (paramData: ParamData): NamespaceHint | null => {
  if (
    paramData.vfNamespace == PACKAGE_NAMESPACE
    || hasPackageNamespace(paramData.sObject)
    || hasPackageNamespace(paramData.apexPage)
  ) {
    return 'packaged';
  }

  if (
    paramData.vfNamespace == 'c'
    || paramData.orgKind == 'develop'
    || paramData.orgKind == 'scratch'
  ) {
    return 'unpackaged';
  }

  return null;
};

const getParamsFromUrl = (url?: string | null) => {
  const paramData: ParamData = {
    url,
    pageType: 'unknown',
  };
  
  if (url && url.length > 1) {
    const urlParts: string[] = url.split('/');
    paramData.domain = urlParts[2];
    paramData.domainName = getDomainNameFromDomain(paramData.domain);
    paramData.protocol = urlParts[0];
    paramData.baseUrl = paramData.domain;
    
    paramData.orgKind = getOrgKind(paramData.domain);
    paramData.isSandbox = paramData.orgKind == 'sandbox';
    paramData.vfNamespace = getVfNamespace(paramData.domain);
    paramData.homeUrl = paramData.domainName;
    if (paramData.orgKind) {
      paramData.homeUrl += `.${paramData.orgKind}`;
    }
    paramData.homeUrl += '.lightning.force.com';

    paramData.isSupportedDomain = isSupportedDomain(paramData.domain);

    if (urlParts[3] == 'lightning') {
      if (urlParts[4] == 'o') {
        paramData.pageType = 'object';
        paramData.sObject = urlParts[5];
      }
      if (urlParts[4] == 'r') {
        paramData.pageType = 'record';
        paramData.recordId = urlParts[6];
        paramData.sObject = urlParts[5];
      }
      if (urlParts[4] == 'setup') {
        paramData.pageType = 'setup';
        paramData.pageName = urlParts[5];
      }
    }
    if (urlParts[3] == 'one') {
      const oneBlobParts = urlParts[4].split('#');
      paramData.oneBlob = oneBlobParts[1];
      paramData.oneBlobDecoded = JSON.parse(atob(decodeURIComponent(oneBlobParts[1])));

      if (paramData.oneBlobDecoded?.attributes?.address) {
        const oneAddressParts = paramData.oneBlobDecoded.attributes.address.split('/');
        if (oneAddressParts[3] == 'apex') {
          paramData.pageType = 'apex';
          const apexParts = oneAddressParts[4].split('?');
          paramData.apexPage = apexParts[0];
          paramData.apexArgs = apexParts[1]?.split('&').reduce<ApexArgs>((acc, arg) => {
            const argParts = arg.split('=');
            return ({
              ...acc,
              [argParts[0]]: argParts[1],
            });
          }, {});
          if (paramData.apexArgs?.id) {
            paramData.recordId = paramData.apexArgs.id;
          }
        }
      }
    }
    if (urlParts[3] == 'apex') {
      paramData.pageType = 'apex';
      const apexParts = urlParts[4].split('?');
      paramData.apexPage = apexParts[0];
      paramData.apexArgs = apexParts[1]?.split('&').reduce<ApexArgs>((acc, arg) => {
        const argParts = arg.split('=');
        return ({
          ...acc,
          [argParts[0]]: argParts[1],
        });
      }, {});
      if (paramData.apexArgs?.id) {
        paramData.recordId = paramData.apexArgs.id;
      }
    }

    paramData.namespaceHint = getNamespaceHint(paramData);
  }

  return paramData;
};

const useUrlParams = () => {
  const tabData = useCurrentTab();

  const params = tabData ? getParamsFromUrl(tabData.url) : {};
  
  return params;
};

export type { NamespaceHint };
export default useUrlParams;
