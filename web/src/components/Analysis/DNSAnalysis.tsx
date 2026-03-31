import React, { useRef } from 'react';
import { IconButton } from '@neo4j-ndl/react';
import { PlayIconSolid } from '@neo4j-ndl/react/icons';
import { Card, CardRef } from '../Cards/Card';
import { Card as CardType } from '../../types';


// Make sure to end the help content strings with .trim() to avoid markdown rendering issues
const dnsAnalysisCards: CardType[] = [
    {
        id: 'azure-managed-domains',
        title: 'Azure Managed Domains',
        query: `MATCH (d:VerifiedDomain) 
                RETURN { data : collect(d.name) } AS result`,
        type: 'module',
        apiEndpoint: '/api/analysis/domain-availability',
        help: `# Azure Managed Domains

## Overview
Performs DNS and RDAP checks against verified domains to see if they can be hijacked.`.trim(),
        short_description: 'Domain availability analysis for Azure managed domains'
    },
    {
        id: 'federated-identity-credential-domains',
        title: 'Federated Identity Credential Domains',
        query: `MATCH (a:GraphApplication)-[:FEDERATED_CREDENTIAL]->(n:FederatedIdentityCredential)
                WITH DISTINCT a, n.issuer AS issuer
                ORDER BY a.displayName, a.appId, issuer
                WITH a, collect(issuer) AS issuers
                WITH a, issuers ORDER BY a.displayName, a.appId
                WITH collect({
                    appId: a.appId,
                    displayName: a.displayName,
                    publisherDomain: a.publisherDomain,
                    issuers: issuers
                    }) AS federatedCredentials
                RETURN { data: federatedCredentials } AS result`,
        type: 'module',
        apiEndpoint: '/api/analysis/federated-identity-credential-domains',
        help: `# Federated Identity Credential Domains

## Overview
Performs DNS and RDAP checks against FIC domains to see if they can be hijacked. This is likely not exploitable without the certificate and key used to configure the credential.`.trim(),
        short_description: 'Domain availability analysis for Federated Identity Credential issuer domains'
    },
    {
        id: 'service-principal-login-urls',
        title: 'Service Principal Login URLs',
        query: `MATCH (s:GraphServicePrincipal)
                WHERE s.loginUrl IS NOT NULL AND s.loginUrl <> ""
                WITH collect({
                appId: s.appId,
                displayName: s.displayName,
                loginUrl: s.loginUrl
                }) AS servicePrincipals
                RETURN { data: servicePrincipals } AS result`,
        type: 'module',
        apiEndpoint: '/api/analysis/service-principal-login-urls',
        help: `# Service Principal Login URLs

## Overview
Performs DNS and RDAP checks against service principal login URLs to see if they can be hijacked.`.trim(),
        short_description: 'Domain availability analysis for Service Principal login URLs'
    },
    {
        id: 'reply-url-domains',
        title: 'Reply URL Domains',

        // Ignore Microsoft tenants since we're focused on organization apps :)
        query: `MATCH (s:GraphServicePrincipal)
                // WHERE NOT s.appOwnerOrganizationId IN [
                //     "f8cdef31-a31e-4b4a-93e4-5f571e91255a",
                //     "72f988bf-86f1-41af-91ab-2d7cd011db47"
                // ]
                UNWIND s.replyUrls AS replyUrl
                WITH s, replyUrl WHERE replyUrl STARTS WITH "http://" OR replyUrl STARTS WITH "https://"
                WITH s, collect(replyUrl) AS replyUrls

                WITH collect({
                    id: s.id,
                    appId: s.appId,
                    appTenantId: s.appOwnerOrganizationId,
                    displayName: s.displayName,
                    replyUrls: replyUrls
                }) AS servicePrincipalReplyUrls

                RETURN { data : servicePrincipalReplyUrls } AS result`,
        type: 'module',
        apiEndpoint: '/api/analysis/reply-url-domains',
        help: `# Reply URL Domains

## Overview
Performs DNS and RDAP checks against reply URLs to see if they can be hijacked.`.trim(),
        short_description: 'Domain availability analysis for Reply URL domains'
    },
    {
        id: 'application-redirect-uris',
        title: 'Application Redirect URIs',
        query: `MATCH (s:GraphApplication)
                WHERE s.redirectUris IS NOT NULL AND size(s.redirectUris) > 0

                UNWIND s.redirectUris AS redirectUri
                WITH s, redirectUri WHERE redirectUri STARTS WITH "http://" OR redirectUri STARTS WITH "https://"
                WITH s, collect(redirectUri) AS redirectUris WHERE size(redirectUris) > 0 

                WITH collect({
                    appId: s.appId,
                    publisherDomain: s.publisherDomain,
                    signInAudience: s.signInAudience,
                    displayName: s.displayName,
                    redirectUris: redirectUris
                }) AS appRedirectUris

                RETURN { data: appRedirectUris } AS result`,
        type: 'module',
        apiEndpoint: '/api/analysis/redirect-uri-domains',
        help: `# Application Redirect URIs

## Overview
Performs DNS and RDAP checks against redirect URIs to see if they can be hijacked.`.trim(),
        short_description: 'Domain availability analysis for Application Redirect URI domains'
    }
];

export const DNSAnalysis: React.FC = () => {
    const cardRefs = useRef<(CardRef | null)[]>([]);

    const handleRunAllModules = () => {
        cardRefs.current.forEach((cardRef) => {
            if (cardRef?.runModule) {
                cardRef.runModule();
            }
        });
    };

    return (
        <div className="p-6 space-y-6 bg-[var(--theme-background-light)] text-[var(--theme-text)]">
            <div className="mb-6">
                <div className="flex items-center gap-3 mb-2">
                    <IconButton
                        size="medium"
                        onClick={handleRunAllModules}
                        description="Run all DNS analysis modules"
                        className="text-[var(--theme-primary)] transition hover:bg-[var(--theme-primary)] hover:text-white"
                    >
                        <PlayIconSolid />
                    </IconButton>
                    <h2 className="text-2xl font-bold text-[var(--theme-text)]">DNS Analysis</h2>
                </div>
                <p className="text-[var(--theme-text-secondary)]">
                    Perform DNS lookups and find potential takeovers.
                </p>
            </div>

            <div className="grid grid-cols-1 gap-6">
                {dnsAnalysisCards.map((card, index) => (
                    <Card
                        key={card.id}
                        ref={(el: CardRef | null) => { cardRefs.current[index] = el; }}
                        card={card}
                        tabId="dns-analysis"
                    />
                ))}
            </div>
        </div>
    );
};