import { AnalysisCard } from '../../Cards/Base/AnalysisCard';
import * as processors from '../processors';

export const ANALYSIS_CONFIGS = {
    '/api/analysis/domain-availability': {
        component: AnalysisCard,
        processor: processors.processManagedDomainResults,
        sortKey: 'Domain' as const,
    },
    '/api/analysis/federated-identity-credential-domains': {
        component: AnalysisCard,
        processor: processors.processFederatedIdentityCredentialResults,
        sortKey: 'Issuer' as const,
    },
    '/api/analysis/reply-url-domains': {
        component: AnalysisCard,
        processor: processors.processReplyUrlDomainResults,
        sortKey: 'Reply URL' as const,
    },
    '/api/analysis/service-principal-login-urls': {
        component: AnalysisCard,
        processor: processors.processServicePrincipalLoginUrlResults,
        sortKey: 'Login URL' as const,
    },
    '/api/analysis/redirect-uri-domains': {
        component: AnalysisCard,
        processor: processors.processAppRedirectUriDomainResults,
        sortKey: 'Redirect URI' as const,
    }
} as const;

export type AnalysisEndpoint = keyof typeof ANALYSIS_CONFIGS;